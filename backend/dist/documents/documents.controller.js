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
exports.OrderDocumentsController = exports.DocumentsController = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const current_user_decorator_1 = require("../common/current-user.decorator");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const documents_service_1 = require("./documents.service");
const pdf_layout_1 = require("./pdf-layout");
let DocumentsController = class DocumentsController {
    constructor(docs) {
        this.docs = docs;
    }
    send(res, pdf, name, inline = false) {
        res.set({
            'Content-Type': 'application/pdf',
            'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${name}"`,
            'Content-Length': String(pdf.length),
            'Cache-Control': 'no-store',
        });
        res.end(pdf);
    }
    async ttn(user, id, lang, res) {
        this.send(res, await this.docs.ttn(user, id, (0, pdf_layout_1.parseLang)(lang, 'uz')), `TTN-${id.slice(0, 8).toUpperCase()}.pdf`);
    }
    async bol(user, id, inline, lang, res) {
        this.send(res, await this.docs.bol(user, id, (0, pdf_layout_1.parseLang)(lang, 'en')), `BOL-${id.slice(0, 8).toUpperCase()}.pdf`, inline === '1' || inline === 'true');
    }
    async receipt(user, id, lang, res) {
        this.send(res, await this.docs.receipt(user, id, (0, pdf_layout_1.parseLang)(lang, 'uz')), `Chek-${id.slice(0, 8).toUpperCase()}.pdf`);
    }
    async verify(kind, id, code, format, download, lang, res) {
        if (kind === 'bol' && format !== 'json') {
            const pdf = await this.docs.publicBol(id, code.slice(0, 40), (0, pdf_layout_1.parseLang)(lang, 'en'));
            if (!pdf)
                return res.status(404).type('text/plain').send('Hujjat topilmadi yoki kod noto\'g\'ri / Document not found or invalid code');
            res.set({
                'Content-Type': 'application/pdf',
                'Content-Disposition': `${download === '1' || download === 'true' ? 'attachment' : 'inline'}; filename="BOL-${id.slice(0, 8).toUpperCase()}.pdf"`,
                'Content-Length': String(pdf.length),
                'Cache-Control': 'no-store',
            });
            return res.end(pdf);
        }
        if (kind !== 'ttn' && kind !== 'receipt' && kind !== 'bol')
            return res.json({ valid: false });
        return res.json(await this.docs.verify(kind, id, code.slice(0, 40)));
    }
};
exports.DocumentsController = DocumentsController;
__decorate([
    (0, common_1.Get)('ttn/:shipmentId'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER, client_1.Role.DRIVER, client_1.Role.MARKET, client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('shipmentId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Query)('lang')),
    __param(3, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object, Object]),
    __metadata("design:returntype", Promise)
], DocumentsController.prototype, "ttn", null);
__decorate([
    (0, common_1.Get)('bol/:id'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER, client_1.Role.DRIVER, client_1.Role.MARKET, client_1.Role.DISPATCHER, client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Query)('inline')),
    __param(3, (0, common_1.Query)('lang')),
    __param(4, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], DocumentsController.prototype, "bol", null);
__decorate([
    (0, common_1.Get)('receipt/:shipmentId'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER, client_1.Role.DRIVER, client_1.Role.MARKET, client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('shipmentId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Query)('lang')),
    __param(3, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object, Object]),
    __metadata("design:returntype", Promise)
], DocumentsController.prototype, "receipt", null);
__decorate([
    (0, common_1.Get)('verify/:kind/:shipmentId/:code'),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, common_1.Param)('kind')),
    __param(1, (0, common_1.Param)('shipmentId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Param)('code')),
    __param(3, (0, common_1.Query)('format')),
    __param(4, (0, common_1.Query)('download')),
    __param(5, (0, common_1.Query)('lang')),
    __param(6, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, Object, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], DocumentsController.prototype, "verify", null);
exports.DocumentsController = DocumentsController = __decorate([
    (0, common_1.Controller)('documents'),
    __metadata("design:paramtypes", [documents_service_1.DocumentsService])
], DocumentsController);
let OrderDocumentsController = class OrderDocumentsController {
    constructor(docs) {
        this.docs = docs;
    }
    async serve(user, id, kind, download, lang, res) {
        const pdf = await this.docs.bol(user, id, (0, pdf_layout_1.parseLang)(lang, 'en'));
        const asAttachment = download === '1' || download === 'true';
        res.set({
            'Content-Type': 'application/pdf',
            'Content-Disposition': `${asAttachment ? 'attachment' : 'inline'}; filename="${kind === 'bol' ? 'BOL' : 'Invoice'}-${id.slice(0, 8).toUpperCase()}.pdf"`,
            'Content-Length': String(pdf.length),
            'Cache-Control': 'no-store',
        });
        res.end(pdf);
    }
    bol(user, id, download, lang, res) {
        return this.serve(user, id, 'bol', download, lang, res);
    }
    invoice(user, id, download, lang, res) {
        return this.serve(user, id, 'invoice', download, lang, res);
    }
};
exports.OrderDocumentsController = OrderDocumentsController;
__decorate([
    (0, common_1.Get)(':id/bol.pdf'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Query)('download')),
    __param(3, (0, common_1.Query)('lang')),
    __param(4, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], OrderDocumentsController.prototype, "bol", null);
__decorate([
    (0, common_1.Get)(':id/invoice.pdf'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Query)('download')),
    __param(3, (0, common_1.Query)('lang')),
    __param(4, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], OrderDocumentsController.prototype, "invoice", null);
exports.OrderDocumentsController = OrderDocumentsController = __decorate([
    (0, common_1.Controller)('orders'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER, client_1.Role.DRIVER, client_1.Role.MARKET, client_1.Role.DISPATCHER, client_1.Role.ADMIN),
    __metadata("design:paramtypes", [documents_service_1.DocumentsService])
], OrderDocumentsController);
//# sourceMappingURL=documents.controller.js.map