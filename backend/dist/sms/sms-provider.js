"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SimulatedSmsProvider = exports.SMS_PROVIDER = void 0;
const common_1 = require("@nestjs/common");
exports.SMS_PROVIDER = 'SMS_PROVIDER_ADAPTER';
const logger = new common_1.Logger('SMS');
class SimulatedSmsProvider {
    constructor(logBody) {
        this.logBody = logBody;
        this.name = 'simulated';
    }
    async send(to, text) {
        if (this.logBody)
            logger.warn(`[SIMULATSIYA] ${to} raqamiga SMS: ${text}`);
        else
            logger.warn(`[SIMULATSIYA] ${to.slice(0, 7)}*** raqamiga SMS yuborilmadi (haqiqiy provayder ulanmagan)`);
    }
}
exports.SimulatedSmsProvider = SimulatedSmsProvider;
//# sourceMappingURL=sms-provider.js.map