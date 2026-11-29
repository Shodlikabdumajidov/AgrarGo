"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PrismaService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const fs_1 = require("fs");
const path_1 = require("path");
const MIGRATIONS_DIR = (0, path_1.join)(__dirname, '..', '..', 'prisma', 'migrations');
let PrismaService = class PrismaService extends client_1.PrismaClient {
    constructor() {
        super(...arguments);
        this.logger = new common_1.Logger('Prisma');
    }
    async onModuleInit() {
        await this.$connect();
        if (process.env.NODE_ENV !== 'test')
            await this.warnAboutPendingMigrations();
    }
    async onModuleDestroy() {
        await this.$disconnect();
    }
    async warnAboutPendingMigrations() {
        if (!(0, fs_1.existsSync)(MIGRATIONS_DIR))
            return;
        const onDisk = (0, fs_1.readdirSync)(MIGRATIONS_DIR).filter((d) => (0, fs_1.statSync)((0, path_1.join)(MIGRATIONS_DIR, d)).isDirectory());
        let applied = [];
        try {
            const rows = await this.$queryRaw `SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL`;
            applied = rows.map((r) => r.migration_name);
        }
        catch {
        }
        const pending = onDisk.filter((m) => !applied.includes(m));
        if (!pending.length)
            return;
        const msg = `Bazada qo'llanmagan migratsiyalar bor (${pending.join(', ')}). Ro'yxatdan o'tish/kirish 500 xato berishi mumkin. Bajaring: npx prisma migrate deploy`;
        if (process.env.NODE_ENV === 'production')
            throw new Error(msg);
        this.logger.error(msg);
    }
};
exports.PrismaService = PrismaService;
exports.PrismaService = PrismaService = __decorate([
    (0, common_1.Injectable)()
], PrismaService);
//# sourceMappingURL=prisma.service.js.map