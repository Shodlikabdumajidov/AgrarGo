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
exports.GuideController = void 0;
const common_1 = require("@nestjs/common");
const guide_content_1 = require("./guide-content");
const guide_pdf_1 = require("./guide-pdf");
const lang = (v) => (guide_content_1.LANGS.includes(v) ? v : 'uz');
const role = (v) => (guide_content_1.GUIDE_ROLES.includes(v) ? v : undefined);
let GuideController = class GuideController {
    get(l, r) {
        return (0, guide_content_1.guideFor)(lang(l), role(r));
    }
    async pdf(res, l, r) {
        const lg = lang(l), rl = role(r);
        const buf = await (0, guide_pdf_1.buildGuidePdf)(lg, rl);
        res.set({
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename="AgrarGo-guide-${lg}${rl ? '-' + rl.toLowerCase() : ''}.pdf"`,
            'Content-Length': String(buf.length),
            'Cache-Control': 'public, max-age=300',
        });
        res.end(buf);
    }
};
exports.GuideController = GuideController;
__decorate([
    (0, common_1.Get)(),
    (0, common_1.Header)('Cache-Control', 'public, max-age=300'),
    __param(0, (0, common_1.Query)('lang')),
    __param(1, (0, common_1.Query)('role')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], GuideController.prototype, "get", null);
__decorate([
    (0, common_1.Get)('pdf'),
    __param(0, (0, common_1.Res)()),
    __param(1, (0, common_1.Query)('lang')),
    __param(2, (0, common_1.Query)('role')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], GuideController.prototype, "pdf", null);
exports.GuideController = GuideController = __decorate([
    (0, common_1.Controller)('guide')
], GuideController);
//# sourceMappingURL=guide.controller.js.map