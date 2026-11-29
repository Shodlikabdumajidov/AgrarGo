"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const sms_provider_1 = require("./sms-provider");
describe('SimulatedSmsProvider', () => {
    let warn;
    beforeEach(() => { warn = jest.spyOn(common_1.Logger.prototype, 'warn').mockImplementation(() => undefined); });
    afterEach(() => warn.mockRestore());
    it("development'da xabar matnini (kodni) jurnalga yozadi", async () => {
        await new sms_provider_1.SimulatedSmsProvider(true).send('+998901234567', 'kod 123456');
        expect(warn.mock.calls.flat().join(' ')).toContain('123456');
    });
    it("production'da kodni jurnalga yozmaydi va raqamni niqoblaydi", async () => {
        await new sms_provider_1.SimulatedSmsProvider(false).send('+998901234567', 'kod 123456');
        const logged = warn.mock.calls.flat().join(' ');
        expect(logged).not.toContain('123456');
        expect(logged).not.toContain('+998901234567');
        expect(logged).toContain('+998901***');
    });
});
//# sourceMappingURL=sms-provider.spec.js.map