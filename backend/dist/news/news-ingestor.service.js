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
exports.NewsIngestorService = void 0;
const common_1 = require("@nestjs/common");
const app_env_module_1 = require("../config/app-env.module");
const prisma_service_1 = require("../prisma/prisma.service");
const news_ai_service_1 = require("./news-ai.service");
const news_feed_1 = require("./news-feed");
const news_service_1 = require("./news.service");
const MAX_AGE_MS = 5 * 86_400_000;
const MAX_NEW_PER_FEED = 5;
const MAX_NEW_PER_RUN = 12;
let NewsIngestorService = class NewsIngestorService {
    constructor(prisma, ai, news, env) {
        this.prisma = prisma;
        this.ai = ai;
        this.news = news;
        this.env = env;
        this.logger = new common_1.Logger('NewsIngest');
        this.fetchImpl = (...a) => fetch(...a);
        this.timer = null;
        this.boot = null;
        this.running = false;
    }
    get feeds() { return (0, news_feed_1.parseFeedList)(this.env.NEWS_FEEDS); }
    onModuleInit() {
        if (this.env.NODE_ENV === 'test' || !this.env.NEWS_INGEST_ENABLED)
            return;
        this.boot = setTimeout(() => { void this.run().catch(() => undefined); }, 20_000);
        this.timer = setInterval(() => { void this.run().catch(() => undefined); }, this.env.NEWS_INGEST_INTERVAL_MIN * 60_000);
        this.boot.unref?.();
        this.timer.unref?.();
    }
    onModuleDestroy() { if (this.timer)
        clearInterval(this.timer); if (this.boot)
        clearTimeout(this.boot); }
    async fetchXml(f) {
        const res = await this.fetchImpl(f.url, { headers: { 'user-agent': 'AgrarGoBot/1.0 (+news aggregator)', accept: 'application/rss+xml, application/xml, text/xml, */*' }, signal: AbortSignal.timeout(12_000), redirect: 'follow' });
        if (!res.ok)
            throw new Error(`HTTP ${res.status}`);
        return res.text();
    }
    async run() {
        const out = { fetched: 0, matched: 0, created: 0, duplicates: 0, failedFeeds: [], aiSources: {} };
        if (this.running)
            return { ...out, running: true };
        this.running = true;
        try {
            const cutoff = Date.now() - MAX_AGE_MS;
            for (const feed of this.feeds) {
                if (out.created >= MAX_NEW_PER_RUN)
                    break;
                let items;
                try {
                    items = (0, news_feed_1.parseFeed)(await this.fetchXml(feed));
                }
                catch (e) {
                    out.failedFeeds.push(feed.name);
                    this.logger.warn(`${feed.name}: ${e.message}`);
                    continue;
                }
                out.fetched += items.length;
                const fresh = items.filter((it) => (!it.publishedAt || it.publishedAt.getTime() >= cutoff) && (0, news_feed_1.matchKeywords)(it.title, it.description).matched);
                out.matched += fresh.length;
                const known = new Set((await this.prisma.agroNews.findMany({ where: { sourceUrl: { in: fresh.map((f) => f.link) } }, select: { sourceUrl: true } })).map((r) => r.sourceUrl));
                let created = 0;
                for (const it of fresh) {
                    if (known.has(it.link)) {
                        out.duplicates++;
                        continue;
                    }
                    if (created >= MAX_NEW_PER_FEED || out.created >= MAX_NEW_PER_RUN)
                        break;
                    try {
                        const a = await this.ai.analyze({ title: it.title, text: it.description, sourceName: feed.name });
                        await this.news.createFromAnalysis(a, { publishedAt: it.publishedAt && it.publishedAt.getTime() <= Date.now() ? it.publishedAt : new Date(), sourceUrl: it.link, sourceName: feed.name });
                        created++;
                        out.created++;
                        out.aiSources[a.source] = (out.aiSources[a.source] ?? 0) + 1;
                    }
                    catch (e) {
                        if (e?.code === 'P2002')
                            out.duplicates++;
                        else
                            this.logger.warn(`${feed.name}: "${it.title.slice(0, 50)}" saqlanmadi: ${e.message}`);
                    }
                }
            }
            if (out.created)
                this.logger.log(`RSS: ${out.created} ta yangi yangilik (${JSON.stringify(out.aiSources)})`);
            return out;
        }
        finally {
            this.running = false;
        }
    }
};
exports.NewsIngestorService = NewsIngestorService;
exports.NewsIngestorService = NewsIngestorService = __decorate([
    (0, common_1.Injectable)(),
    __param(3, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, news_ai_service_1.NewsAiService, news_service_1.NewsService, Object])
], NewsIngestorService);
//# sourceMappingURL=news-ingestor.service.js.map