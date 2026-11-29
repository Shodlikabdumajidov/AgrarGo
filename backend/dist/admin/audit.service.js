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
Object.defineProperty(exports, "__esModule", { value: true });
exports.NoStoreInterceptor = exports.StaffAuditInterceptor = exports.AuditService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const rxjs_1 = require("rxjs");
const prisma_service_1 = require("../prisma/prisma.service");
let AuditService = class AuditService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async log(actor, action, entity, entityId, details) {
        try {
            await this.prisma.auditLog.create({
                data: { actorId: actor.id, actorName: actor.fullName, actorRole: actor.role, action, entity, entityId: entityId ?? null, details },
            });
        }
        catch (e) {
            console.error('[audit] yozib bo\'lmadi', e);
        }
    }
};
exports.AuditService = AuditService;
exports.AuditService = AuditService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AuditService);
let StaffAuditInterceptor = class StaffAuditInterceptor {
    constructor(audit) {
        this.audit = audit;
    }
    intercept(ctx, next) {
        const req = ctx.switchToHttp().getRequest();
        const user = req.user;
        const mutating = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method);
        if (!mutating || !user || (user.role !== client_1.Role.ADMIN && user.role !== client_1.Role.DISPATCHER))
            return next.handle();
        return next.handle().pipe((0, rxjs_1.tap)(() => {
            const route = String(req.route?.path ?? req.path).replace(/^\//, '');
            const entity = route.split('/')[0] || 'system';
            const id = req.params?.id ?? req.params?.bookingId ?? null;
            void this.audit.log(user, `${req.method} /${route}`, entity, id, undefined);
        }));
    }
};
exports.StaffAuditInterceptor = StaffAuditInterceptor;
exports.StaffAuditInterceptor = StaffAuditInterceptor = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [AuditService])
], StaffAuditInterceptor);
let NoStoreInterceptor = class NoStoreInterceptor {
    intercept(ctx, next) {
        ctx.switchToHttp().getResponse().setHeader('Cache-Control', 'no-store');
        return next.handle();
    }
};
exports.NoStoreInterceptor = NoStoreInterceptor;
exports.NoStoreInterceptor = NoStoreInterceptor = __decorate([
    (0, common_1.Injectable)()
], NoStoreInterceptor);
//# sourceMappingURL=audit.service.js.map