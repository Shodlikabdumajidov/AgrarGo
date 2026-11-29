"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.configureApp = configureApp;
const common_1 = require("@nestjs/common");
const helmet_1 = __importDefault(require("helmet"));
const app_env_module_1 = require("./config/app-env.module");
const cors_1 = require("./config/cors");
const env_validation_1 = require("./config/env.validation");
const profile_service_1 = require("./profile/profile.service");
function configureApp(app) {
    const env = app.get(app_env_module_1.APP_ENV);
    const production = env.NODE_ENV === 'production';
    if (env.TRUST_PROXY > 0)
        app.set('trust proxy', env.TRUST_PROXY);
    app.disable('x-powered-by');
    app.use((0, helmet_1.default)({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
    app.enableCors((0, cors_1.buildCorsOptions)(env.CORS_ORIGINS, production));
    app.useGlobalPipes(new common_1.ValidationPipe({ whitelist: true, transform: true }));
    app.useStaticAssets(profile_service_1.UPLOADS_DIR, { prefix: '/uploads', index: false, dotfiles: 'deny' });
    app.enableShutdownHooks();
    const logger = new common_1.Logger('Config');
    for (const w of (0, env_validation_1.envWarnings)(env))
        logger.warn(w);
}
//# sourceMappingURL=app.setup.js.map