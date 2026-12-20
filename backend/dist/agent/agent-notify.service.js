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
exports.AgentNotifyService = void 0;
const common_1 = require("@nestjs/common");
const app_env_module_1 = require("../config/app-env.module");
const prisma_service_1 = require("../prisma/prisma.service");
const sms_provider_1 = require("../sms/sms-provider");
const agent_messages_1 = require("./agent-messages");
const SWEEP_MS = 5 * 60_000;
let AgentNotifyService = class AgentNotifyService {
    constructor(prisma, sms, env) {
        this.prisma = prisma;
        this.sms = sms;
        this.env = env;
        this.logger = new common_1.Logger('AgentSms');
        this.timer = null;
    }
    onModuleInit() {
        if (this.env.NODE_ENV === 'test')
            return;
        this.timer = setInterval(() => { void this.flush({}); }, SWEEP_MS);
        this.timer.unref?.();
    }
    onModuleDestroy() { if (this.timer)
        clearInterval(this.timer); }
    async flushForBooking(bookingId) {
        const pay = await this.prisma.payment.findUnique({ where: { bookingId }, select: { id: true } });
        return pay ? this.flush({ paymentId: pay.id }) : 0;
    }
    async flush(where) {
        let sent = 0;
        try {
            const rows = await this.prisma.agentEarning.findMany({
                where: { smsSentAt: null, managedFarmerId: { not: null }, ...where },
                include: { agent: { select: { fullName: true } }, managedFarmer: { select: { phone: true, language: true } } },
                take: 50,
            });
            for (const r of rows) {
                if (!r.managedFarmer)
                    continue;
                const claimed = await this.prisma.agentEarning.updateMany({ where: { id: r.id, smsSentAt: null }, data: { smsSentAt: new Date() } });
                if (claimed.count === 0)
                    continue;
                try {
                    const res = await this.sms.send(r.managedFarmer.phone, (0, agent_messages_1.buildAgentSms)((0, agent_messages_1.normLang)(r.managedFarmer.language), { kind: 'SOLD', product: r.productName, amount: (0, agent_messages_1.fmtMoney)(r.farmerNet), agent: r.agent.fullName, partial: r.partial }));
                    if (res && res.delivered === false) {
                        this.logger.warn(`Agent SMS yetkazilmadi (${r.id}): ${r.managedFarmer.phone.slice(0, 7)}*** Telegram botni ulamagan`);
                        continue;
                    }
                    sent++;
                }
                catch (e) {
                    await this.prisma.agentEarning.update({ where: { id: r.id }, data: { smsSentAt: null } }).catch(() => undefined);
                    this.logger.error(`SMS yuborilmadi (${r.id}): ${e.message}`);
                }
            }
        }
        catch (e) {
            this.logger.error(`SMS navbati: ${e.message}`);
        }
        return sent;
    }
    async partialProposed(shipmentId) {
        try {
            const s = await this.prisma.shipment.findUnique({ where: { id: shipmentId }, select: { booking: { select: { product: { select: { name: true, managedFarmer: { select: { phone: true, language: true } }, createdByAgent: { select: { fullName: true } } } } } } } });
            const p = s?.booking?.product;
            if (!p?.managedFarmer || !p.createdByAgent)
                return false;
            const res = await this.sms.send(p.managedFarmer.phone, (0, agent_messages_1.buildAgentSms)((0, agent_messages_1.normLang)(p.managedFarmer.language), { kind: 'PARTIAL_PROPOSED', product: p.name, agent: p.createdByAgent.fullName }));
            if (res && res.delivered === false) {
                this.logger.warn(`Qisman qabul xabari yetkazilmadi: ${p.managedFarmer.phone.slice(0, 7)}*** Telegram botni ulamagan`);
                return false;
            }
            return true;
        }
        catch (e) {
            this.logger.error(`Qisman qabul SMS: ${e.message}`);
            return false;
        }
    }
};
exports.AgentNotifyService = AgentNotifyService;
exports.AgentNotifyService = AgentNotifyService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(sms_provider_1.SMS_PROVIDER)),
    __param(2, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, Object, Object])
], AgentNotifyService);
//# sourceMappingURL=agent-notify.service.js.map