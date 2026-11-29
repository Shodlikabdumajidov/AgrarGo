"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.NewsAiService = void 0;
const common_1 = require("@nestjs/common");
const app_env_module_1 = require("../config/app-env.module");
const news_feed_1 = require("./news-feed");
const news_templates_1 = require("./news-templates");
const ROLES = ['farmer', 'driver', 'market'];
const LANGS = ['uz', 'ru', 'en'];
const CATS = ['ROADS', 'AGRO', 'MARKET', 'LOGISTICS'];
const REGIONS = Object.keys(news_templates_1.REGION_NAMES);
const trim = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…');
let NewsAiService = class NewsAiService {
    constructor(env) {
        this.env = env;
        this.logger = new common_1.Logger('NewsAI');
        this.fetchImpl = (...a) => fetch(...a);
    }
    providers() {
        const p = [];
        if (this.env.GEMINI_API_KEY)
            p.push('gemini');
        if (this.env.GROQ_API_KEY)
            p.push('groq');
        if (this.env.ANTHROPIC_API_KEY)
            p.push('llm');
        return p;
    }
    get llmEnabled() { return this.providers().length > 0; }
    async analyze(input) {
        const prompt = this.prompt(input);
        for (const p of this.providers()) {
            try {
                const raw = await this.call(p, prompt);
                const a = this.parse(raw, input, p);
                if (a)
                    return a;
                this.logger.warn(`${p}: javob yaroqsiz, keyingi provayderga o'tildi`);
            }
            catch (e) {
                this.logger.warn(`${p}: ${e.message} — keyingi provayderga o'tildi`);
            }
        }
        return this.template(input);
    }
    prompt(i) {
        const k = i.known ?? {};
        return [
            'You are an agro-logistics analyst for Uzbekistan. Read the news item below (it may be in Uzbek Latin, Uzbek Cyrillic or Russian) and produce ONE JSON object.',
            `Source: ${i.sourceName ?? 'AgrarGo'}`,
            `Title: ${i.title}`,
            i.text ? `Text: ${trim(i.text, 1200)}` : '',
            k.category ? `Category is FIXED: ${k.category}` : `Pick "category" from: ROADS (roads, traffic, weather on routes), AGRO (farming, crops, harvest), MARKET (markets, prices, export, food), LOGISTICS (freight, trucks, fuel, warehouses).`,
            k.region ? `Region is FIXED: ${k.region}` : `Pick "region" from: ${REGIONS.join(', ')} (use "Respublika" when nationwide or unclear).`,
            'Write "title" and "summary" in uz (Uzbek Latin), ru (Russian) and en (English): title up to 140 chars, summary 1–2 sentences up to 300 chars, faithful to the source, no invented facts.',
            'Write "insights": practical advice/warning for each role, each in uz, ru and en, 1–3 concrete sentences (max 380 chars): farmer (harvest, timing, pricing, storage), driver (road/time/route warnings, safety, fuel, best departure window), market (sourcing, stock, contracts, price risk). Base it on THIS news; no invented statistics.',
            'Answer with ONLY JSON in exactly this shape:',
            '{"category":"","region":"","title":{"uz":"","ru":"","en":""},"summary":{"uz":"","ru":"","en":""},"insights":{"farmer":{"uz":"","ru":"","en":""},"driver":{"uz":"","ru":"","en":""},"market":{"uz":"","ru":"","en":""}}}',
        ].filter(Boolean).join('\n');
    }
    async post(url, headers, body) {
        const res = await this.fetchImpl(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(25_000) });
        if (!res.ok)
            throw new Error(res.status === 429 ? 'limit tugadi (HTTP 429)' : `HTTP ${res.status}`);
        return res.json();
    }
    async call(p, prompt) {
        if (p === 'gemini') {
            const j = await this.post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.env.GEMINI_MODEL)}:generateContent`, { 'x-goog-api-key': this.env.GEMINI_API_KEY }, { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.3, responseMimeType: 'application/json', maxOutputTokens: 4096 } });
            return (j?.candidates?.[0]?.content?.parts ?? []).map((x) => x?.text ?? '').join('');
        }
        if (p === 'groq') {
            const j = await this.post('https://api.groq.com/openai/v1/chat/completions', { authorization: `Bearer ${this.env.GROQ_API_KEY}` }, { model: this.env.GROQ_MODEL, temperature: 0.3, max_tokens: 3000, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: prompt }] });
            return j?.choices?.[0]?.message?.content ?? '';
        }
        const j = await this.post('https://api.anthropic.com/v1/messages', { 'x-api-key': this.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' }, { model: this.env.NEWS_AI_MODEL, max_tokens: 3000, messages: [{ role: 'user', content: prompt }] });
        return (j?.content ?? []).map((c) => c?.text ?? '').join('');
    }
    parse(raw, input, source) {
        const m = (raw || '').match(/\{[\s\S]*\}/);
        if (!m)
            return null;
        let j;
        try {
            j = JSON.parse(m[0]);
        }
        catch {
            return null;
        }
        const insights = {};
        for (const role of ROLES) {
            insights[role] = {};
            for (const lang of LANGS) {
                const v = j?.insights?.[role]?.[lang];
                if (typeof v !== 'string' || v.trim().length < 20 || v.length > 900)
                    return null;
                insights[role][lang] = v.trim();
            }
        }
        const k = input.known ?? {};
        const pick = (o, l, max) => (typeof o?.[l] === 'string' && o[l].trim().length >= 5 ? trim(o[l].trim(), max) : null);
        const title = {}, summary = {};
        for (const l of LANGS) {
            const t = pick(j.title, l, 200), sm = pick(j.summary, l, 600);
            if (!input.known && (!t || !sm))
                return null;
            const baseSum = trim(input.text || input.title, 300);
            title[l] = t ?? (l === 'ru' ? k.titleRu : l === 'en' ? k.titleEn : undefined) ?? (0, news_feed_1.toLatin)(input.title);
            summary[l] = sm ?? (l === 'uz' ? k.summaryUz : l === 'ru' ? k.summaryRu : k.summaryEn) ?? baseSum;
        }
        const category = k.category ?? (CATS.includes(j.category) ? j.category : (0, news_feed_1.guessCategory)(input.title, input.text));
        const region = k.region ?? (typeof j.region === 'string' && REGIONS.includes(j.region) ? j.region : (0, news_feed_1.guessRegion)(input.title, input.text));
        return { category, region, title, summary, insights, source };
    }
    template(input) {
        const k = input.known ?? {};
        const text = [input.title, input.text, k.summaryUz].filter(Boolean).join(' ');
        const category = k.category ?? (0, news_feed_1.guessCategory)(input.title, input.text);
        const region = k.region ?? (0, news_feed_1.guessRegion)(input.title, input.text);
        const uzTitle = (0, news_feed_1.toLatin)(input.title);
        const uzSum = k.summaryUz ?? trim((0, news_feed_1.toLatin)(input.text || input.title), 300);
        return {
            category, region,
            title: { uz: uzTitle, ru: k.titleRu ?? uzTitle, en: k.titleEn ?? uzTitle },
            summary: { uz: uzSum, ru: k.summaryRu ?? uzSum, en: k.summaryEn ?? uzSum },
            insights: (0, news_templates_1.templateInsights)({ category, region, text: (0, news_feed_1.normalize)(text) }),
            source: 'template',
        };
    }
};
exports.NewsAiService = NewsAiService;
exports.NewsAiService = NewsAiService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [Object])
], NewsAiService);
//# sourceMappingURL=news-ai.service.js.map