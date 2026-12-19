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
exports.NewsService = exports.NEWS_REGIONS = void 0;
exports.insightRoleFor = insightRoleFor;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const app_env_module_1 = require("../config/app-env.module");
const prisma_service_1 = require("../prisma/prisma.service");
const news_ai_service_1 = require("./news-ai.service");
const news_seed_1 = require("./news-seed");
exports.NEWS_REGIONS = ['Respublika', 'Toshkent', 'Toshkent viloyati', 'Samarqand', "Farg'ona", 'Andijon', 'Namangan', 'Buxoro', 'Navoiy', 'Jizzax', 'Sirdaryo', 'Qashqadaryo', 'Surxondaryo', 'Xorazm', "Qoraqalpog'iston"];
const STAFF = [client_1.Role.ADMIN, client_1.Role.DISPATCHER];
function insightRoleFor(role) {
    switch (role) {
        case client_1.Role.FARMER:
        case client_1.Role.AGRO_SUPPLIER: return 'farmer';
        case client_1.Role.DRIVER: return 'driver';
        case client_1.Role.MARKET:
        case client_1.Role.CONSUMER: return 'market';
        case client_1.Role.ADMIN:
        case client_1.Role.DISPATCHER: return 'all';
        default: return null;
    }
}
const tri = (n, p) => ({ uz: n[p + 'Uz'], ru: n[p + 'Ru'], en: n[p + 'En'] });
let NewsService = class NewsService {
    constructor(prisma, ai, env) {
        this.prisma = prisma;
        this.ai = ai;
        this.env = env;
        this.logger = new common_1.Logger('News');
    }
    async onModuleInit() {
        if (this.env.NODE_ENV === 'test')
            return;
        try {
            await this.ensureSeed();
        }
        catch (e) {
            this.logger.warn(`Seed bajarilmadi: ${e.message}`);
        }
    }
    async ensureSeed() {
        if ((await this.prisma.agroNews.count()) > 0)
            return 0;
        const now = Date.now();
        for (const s of news_seed_1.SEED_NEWS) {
            await this.prisma.agroNews.create({
                data: {
                    titleUz: s.title.uz, titleRu: s.title.ru, titleEn: s.title.en,
                    summaryUz: s.summary.uz, summaryRu: s.summary.ru, summaryEn: s.summary.en,
                    category: s.category, region: s.region, publishedAt: new Date(now - s.hoursAgo * 3_600_000), aiSource: 'seed',
                    aiInsightFarmerUz: s.insights.farmer.uz, aiInsightFarmerRu: s.insights.farmer.ru, aiInsightFarmerEn: s.insights.farmer.en,
                    aiInsightDriverUz: s.insights.driver.uz, aiInsightDriverRu: s.insights.driver.ru, aiInsightDriverEn: s.insights.driver.en,
                    aiInsightMarketUz: s.insights.market.uz, aiInsightMarketRu: s.insights.market.ru, aiInsightMarketEn: s.insights.market.en,
                },
            });
        }
        return news_seed_1.SEED_NEWS.length;
    }
    serialize(n, user) {
        const base = {
            id: n.id,
            titleUz: n.titleUz, titleRu: n.titleRu, titleEn: n.titleEn,
            summaryUz: n.summaryUz, summaryRu: n.summaryRu, summaryEn: n.summaryEn,
            category: n.category, region: n.region, publishedAt: n.publishedAt,
            sourceName: n.sourceName ?? null, sourceUrl: n.sourceUrl ?? null,
        };
        if (!user)
            return base;
        const r = insightRoleFor(user.role);
        if (user.role && STAFF.includes(user.role)) {
            base.isActive = n.isActive;
            base.aiSource = n.aiSource;
        }
        if (r === 'all')
            base.aiInsights = { farmer: tri(n, 'aiInsightFarmer'), driver: tri(n, 'aiInsightDriver'), market: tri(n, 'aiInsightMarket') };
        else if (r)
            base.aiInsight = { role: r.toUpperCase(), ...tri(n, 'aiInsight' + r[0].toUpperCase() + r.slice(1)) };
        else
            base.aiInsight = null;
        return base;
    }
    async list(user, q) {
        const staff = !!user && STAFF.includes(user.role);
        const where = {};
        if (!(staff && q.includeInactive))
            where.isActive = true;
        if (q.category)
            where.category = q.category;
        if (q.region)
            where.region = q.region;
        const rows = await this.prisma.agroNews.findMany({ where, orderBy: { publishedAt: 'desc' }, take: q.limit ?? 30 });
        const regions = (await this.prisma.agroNews.findMany({ where: { isActive: true }, distinct: ['region'], select: { region: true } })).map((r) => r.region).sort((a, b) => a.localeCompare(b));
        return { items: rows.map((n) => this.serialize(n, user)), regions };
    }
    rowData(a) {
        const i = a.insights;
        return {
            titleUz: a.title.uz, titleRu: a.title.ru, titleEn: a.title.en, summaryUz: a.summary.uz, summaryRu: a.summary.ru, summaryEn: a.summary.en,
            category: a.category, region: a.region, aiSource: a.source,
            aiInsightFarmerUz: i.farmer.uz, aiInsightFarmerRu: i.farmer.ru, aiInsightFarmerEn: i.farmer.en,
            aiInsightDriverUz: i.driver.uz, aiInsightDriverRu: i.driver.ru, aiInsightDriverEn: i.driver.en,
            aiInsightMarketUz: i.market.uz, aiInsightMarketRu: i.market.ru, aiInsightMarketEn: i.market.en,
        };
    }
    async createFromAnalysis(a, extra) {
        return this.prisma.agroNews.create({ data: { ...this.rowData(a), publishedAt: extra.publishedAt ?? new Date(), sourceUrl: extra.sourceUrl ?? null, sourceName: extra.sourceName ?? null } });
    }
    async create(dto, user) {
        const region = dto.region || 'Respublika';
        const a = await this.ai.analyze({ title: dto.titleUz, text: dto.summaryUz, sourceName: 'AgrarGo', known: { category: dto.category, region, titleRu: dto.titleRu, titleEn: dto.titleEn, summaryUz: dto.summaryUz, summaryRu: dto.summaryRu, summaryEn: dto.summaryEn } });
        const fixed = { ...a, title: { uz: dto.titleUz, ru: dto.titleRu ?? a.title.ru, en: dto.titleEn ?? a.title.en }, summary: { uz: dto.summaryUz, ru: dto.summaryRu ?? a.summary.ru, en: dto.summaryEn ?? a.summary.en }, category: dto.category, region };
        const row = await this.prisma.agroNews.create({ data: { ...this.rowData(fixed), publishedAt: dto.publishedAt ? new Date(dto.publishedAt) : new Date(), isActive: dto.isActive ?? true } });
        return this.serialize(row, user);
    }
    async update(id, dto, user) {
        const cur = await this.prisma.agroNews.findUnique({ where: { id } });
        if (!cur)
            throw new common_1.NotFoundException('Yangilik topilmadi');
        const { regenerateInsights, publishedAt, ...rest } = dto;
        const data = { ...rest };
        if (publishedAt)
            data.publishedAt = new Date(publishedAt);
        const textChanged = ['titleUz', 'summaryUz', 'category', 'region'].some((k) => rest[k] !== undefined && rest[k] !== cur[k]);
        if (regenerateInsights || textChanged) {
            const m = { ...cur, ...rest };
            const a = await this.ai.analyze({ title: m.titleUz, text: m.summaryUz, sourceName: m.sourceName ?? 'AgrarGo', known: { category: m.category, region: m.region, titleRu: m.titleRu, titleEn: m.titleEn, summaryUz: m.summaryUz, summaryRu: m.summaryRu, summaryEn: m.summaryEn } });
            const i = a.insights;
            Object.assign(data, {
                aiSource: a.source,
                aiInsightFarmerUz: i.farmer.uz, aiInsightFarmerRu: i.farmer.ru, aiInsightFarmerEn: i.farmer.en,
                aiInsightDriverUz: i.driver.uz, aiInsightDriverRu: i.driver.ru, aiInsightDriverEn: i.driver.en,
                aiInsightMarketUz: i.market.uz, aiInsightMarketRu: i.market.ru, aiInsightMarketEn: i.market.en,
            });
        }
        return this.serialize(await this.prisma.agroNews.update({ where: { id }, data }), user);
    }
    async remove(id) {
        const r = await this.prisma.agroNews.deleteMany({ where: { id } });
        if (!r.count)
            throw new common_1.NotFoundException('Yangilik topilmadi');
        return { ok: true };
    }
};
exports.NewsService = NewsService;
exports.NewsService = NewsService = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, news_ai_service_1.NewsAiService, Object])
], NewsService);
//# sourceMappingURL=news.service.js.map