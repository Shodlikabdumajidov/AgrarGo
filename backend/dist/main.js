"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@nestjs/core");
const app_module_1 = require("./app.module");
const app_setup_1 = require("./app.setup");
const app_env_module_1 = require("./config/app-env.module");
const env_validation_1 = require("./config/env.validation");
const auto_migrate_1 = require("./prisma/auto-migrate");
async function bootstrap() {
    try {
        await (0, auto_migrate_1.autoMigrate)((0, env_validation_1.validateEnv)(process.env));
    }
    catch { }
    const app = await core_1.NestFactory.create(app_module_1.AppModule);
    (0, app_setup_1.configureApp)(app);
    await app.listen(app.get(app_env_module_1.APP_ENV).PORT, '0.0.0.0');
}
bootstrap();
//# sourceMappingURL=main.js.map