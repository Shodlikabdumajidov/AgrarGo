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
exports.ReviewsService = exports.MAX_COMMENT = exports.MIN_COMMENT = void 0;
exports.cleanComment = cleanComment;
const common_1 = require("@nestjs/common");
const app_env_module_1 = require("../config/app-env.module");
const prisma_service_1 = require("../prisma/prisma.service");
const review_dto_1 = require("./dto/review.dto");
exports.MIN_COMMENT = 10;
exports.MAX_COMMENT = 500;
function cleanComment(raw) {
    const text = raw
        .normalize('NFC')
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    if (text.length < exports.MIN_COMMENT)
        throw new common_1.BadRequestException(`Izoh kamida ${exports.MIN_COMMENT} ta belgidan iborat bo'lishi kerak`);
    if (text.length > exports.MAX_COMMENT)
        throw new common_1.BadRequestException(`Izoh ${exports.MAX_COMMENT} ta belgidan oshmasligi kerak`);
    if (/(https?:\/\/|www\.|t\.me\/|@[a-z0-9_]{4,}|\b[a-z0-9-]+\.(com|uz|ru|org|net|info|biz|xyz|top)\b)/i.test(text)) {
        throw new common_1.BadRequestException("Izohda havola yoki aloqa manzili bo'lishi mumkin emas");
    }
    if (/(.)\1{9,}/u.test(text) || new Set(text.toLowerCase().replace(/\s/g, '')).size < 5) {
        throw new common_1.BadRequestException("Izoh mazmunli matn bo'lishi kerak");
    }
    return text;
}
const maskName = (full) => {
    const [first = '', ...rest] = full.trim().split(/\s+/);
    const last = rest[rest.length - 1];
    return last ? `${first} ${last[0].toUpperCase()}.` : first;
};
const PROFILE = {
    user: { select: { fullName: true, farmer: { select: { region: true } }, market: { select: { region: true } }, driver: { select: { region: true } } } },
};
let ReviewsService = class ReviewsService {
    constructor(prisma, env) {
        this.prisma = prisma;
        this.env = env;
    }
    view(r) {
        return {
            id: r.id,
            name: maskName(r.user.fullName),
            role: r.role,
            region: r.user.farmer?.region ?? r.user.market?.region ?? r.user.driver?.region ?? null,
            rating: r.rating,
            comment: r.comment,
            createdAt: r.createdAt,
        };
    }
    async list(query) {
        const where = { isApproved: true };
        const [rows, grouped] = await Promise.all([
            this.prisma.review.findMany({
                where: { ...where, ...(query.role && { role: query.role }) },
                orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
                take: query.limit ?? 12,
                include: PROFILE,
            }),
            this.prisma.review.groupBy({ by: ['role', 'rating'], where, _count: { _all: true } }),
        ]);
        const round = (n) => Math.round(n * 10) / 10;
        const summarize = (roles) => {
            const part = grouped.filter((g) => roles.includes(g.role));
            const count = part.reduce((n, g) => n + g._count._all, 0);
            const sum = part.reduce((n, g) => n + g.rating * g._count._all, 0);
            return {
                count,
                average: count ? round(sum / count) : 0,
                distribution: [1, 2, 3, 4, 5].map((r) => ({ rating: r, count: part.filter((g) => g.rating === r).reduce((n, g) => n + g._count._all, 0) })),
            };
        };
        return {
            items: rows.map((r) => this.view(r)),
            stats: {
                ...summarize(review_dto_1.REVIEW_ROLES),
                byRole: Object.fromEntries(review_dto_1.REVIEW_ROLES.map((r) => [r, summarize([r])])),
            },
        };
    }
    async mine(userId) {
        const r = await this.prisma.review.findUnique({ where: { userId }, select: { id: true, rating: true, comment: true, isApproved: true, createdAt: true, updatedAt: true } });
        return { review: r };
    }
    async upsert(user, dto) {
        if (!review_dto_1.REVIEW_ROLES.includes(user.role))
            throw new common_1.ForbiddenException('Sharhni faqat fermer, haydovchi yoki market qoldira oladi');
        const comment = cleanComment(dto.comment);
        const dup = await this.prisma.review.findFirst({ where: { comment, userId: { not: user.id }, createdAt: { gt: new Date(Date.now() - 3600_000) } }, select: { id: true } });
        if (dup)
            throw new common_1.ConflictException("Bunday izoh yaqinda qoldirilgan. O'z fikringizni yozing");
        const isApproved = this.env.REVIEWS_AUTO_APPROVE;
        const row = await this.prisma.review.upsert({
            where: { userId: user.id },
            create: { userId: user.id, role: user.role, rating: dto.rating, comment, isApproved },
            update: { rating: dto.rating, comment, isApproved },
            include: PROFILE,
        });
        return { ...this.view(row), isApproved: row.isApproved };
    }
    async removeMine(userId) {
        await this.prisma.review.deleteMany({ where: { userId } });
        return { ok: true };
    }
    async adminList(q) {
        const page = q.page ?? 1, limit = q.limit ?? 20;
        const where = q.state ? { isApproved: q.state === 'approved' } : {};
        const [items, total] = await Promise.all([
            this.prisma.review.findMany({
                where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit,
                include: { user: { select: { fullName: true, phone: true } } },
            }),
            this.prisma.review.count({ where }),
        ]);
        return {
            items: items.map((r) => ({ id: r.id, role: r.role, rating: r.rating, comment: r.comment, isApproved: r.isApproved, createdAt: r.createdAt, author: { fullName: r.user.fullName, phone: r.user.phone } })),
            total, page, limit,
        };
    }
    async adminSetApproval(id, isApproved) {
        const r = await this.prisma.review.updateMany({ where: { id }, data: { isApproved } });
        if (r.count === 0)
            throw new common_1.NotFoundException('Sharh topilmadi');
        return { id, isApproved };
    }
    async adminDelete(id) {
        const r = await this.prisma.review.deleteMany({ where: { id } });
        if (r.count === 0)
            throw new common_1.NotFoundException('Sharh topilmadi');
        return { ok: true };
    }
};
exports.ReviewsService = ReviewsService;
exports.ReviewsService = ReviewsService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, Object])
], ReviewsService);
//# sourceMappingURL=reviews.service.js.map