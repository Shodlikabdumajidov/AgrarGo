"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const core_1 = require("@nestjs/core");
const throttler_1 = require("@nestjs/throttler");
const admin_module_1 = require("./admin/admin.module");
const settings_module_1 = require("./settings/settings.module");
const auth_module_1 = require("./auth/auth.module");
const booking_module_1 = require("./booking/booking.module");
const complaint_module_1 = require("./complaint/complaint.module");
const leaderboard_module_1 = require("./leaderboard/leaderboard.module");
const news_module_1 = require("./news/news.module");
const offer_module_1 = require("./offer/offer.module");
const app_env_module_1 = require("./config/app-env.module");
const health_controller_1 = require("./health/health.controller");
const documents_module_1 = require("./documents/documents.module");
const kyc_module_1 = require("./kyc/kyc.module");
const trust_module_1 = require("./trust/trust.module");
const pricing_module_1 = require("./pricing/pricing.module");
const driver_post_module_1 = require("./driver-post/driver-post.module");
const guide_module_1 = require("./guide/guide.module");
const rates_module_1 = require("./rates/rates.module");
const agro_store_module_1 = require("./agro-store/agro-store.module");
const cashback_module_1 = require("./cashback/cashback.module");
const hub_module_1 = require("./hub/hub.module");
const local_module_1 = require("./local/local.module");
const market_price_module_1 = require("./market-price/market-price.module");
const marketplace_module_1 = require("./marketplace/marketplace.module");
const call_request_module_1 = require("./call-request/call-request.module");
const storage_module_1 = require("./storage/storage.module");
const deal_module_1 = require("./deal/deal.module");
const batch_module_1 = require("./batch/batch.module");
const payment_module_1 = require("./payment/payment.module");
const prisma_module_1 = require("./prisma/prisma.module");
const product_module_1 = require("./product/product.module");
const agent_module_1 = require("./agent/agent.module");
const tare_module_1 = require("./tare/tare.module");
const profile_module_1 = require("./profile/profile.module");
const app_throttler_guard_1 = require("./security/app-throttler.guard");
const throttling_1 = require("./security/throttling");
const reports_module_1 = require("./reports/reports.module");
const reviews_module_1 = require("./reviews/reviews.module");
const shipment_module_1 = require("./shipment/shipment.module");
const subscription_module_1 = require("./subscription/subscription.module");
const sms_module_1 = require("./sms/sms.module");
const ebol_module_1 = require("./ebol/ebol.module");
const safety_module_1 = require("./safety/safety.module");
const finance_module_1 = require("./finance/finance.module");
const telegram_module_1 = require("./telegram/telegram.module");
const warehouse_module_1 = require("./warehouse/warehouse.module");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: process.env.NODE_ENV === 'test' }),
            app_env_module_1.AppEnvModule,
            sms_module_1.SmsModule,
            storage_module_1.StorageModule,
            deal_module_1.DealModule,
            batch_module_1.BatchModule,
            ebol_module_1.EBolModule,
            safety_module_1.SafetyModule,
            finance_module_1.FinanceModule,
            telegram_module_1.TelegramModule,
            call_request_module_1.CallRequestModule,
            throttler_1.ThrottlerModule.forRootAsync({
                inject: [app_env_module_1.APP_ENV],
                useFactory: (env) => ({ throttlers: (0, throttling_1.buildThrottlers)(env) }),
            }),
            prisma_module_1.PrismaModule,
            auth_module_1.AuthModule,
            offer_module_1.OfferModule,
            product_module_1.ProductModule,
            agent_module_1.AgentModule,
            tare_module_1.TareModule,
            marketplace_module_1.MarketplaceModule,
            profile_module_1.ProfileModule,
            booking_module_1.BookingModule,
            complaint_module_1.ComplaintModule,
            leaderboard_module_1.LeaderboardModule,
            news_module_1.NewsModule,
            shipment_module_1.ShipmentModule,
            payment_module_1.PaymentModule,
            subscription_module_1.SubscriptionModule,
            market_price_module_1.MarketPriceModule,
            driver_post_module_1.DriverPostModule,
            guide_module_1.GuideModule,
            rates_module_1.RatesModule,
            agro_store_module_1.AgroStoreModule,
            hub_module_1.HubModule,
            cashback_module_1.CashbackModule,
            local_module_1.LocalModule,
            documents_module_1.DocumentsModule,
            reports_module_1.ReportsModule,
            trust_module_1.TrustModule,
            pricing_module_1.PricingModule,
            kyc_module_1.KycModule,
            warehouse_module_1.WarehouseModule,
            settings_module_1.SettingsModule,
            reviews_module_1.ReviewsModule,
            admin_module_1.AdminModule,
        ],
        controllers: [health_controller_1.HealthController],
        providers: [{ provide: core_1.APP_GUARD, useClass: app_throttler_guard_1.AppThrottlerGuard }],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map