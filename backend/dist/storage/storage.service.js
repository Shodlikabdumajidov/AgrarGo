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
exports.StorageService = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const fs_1 = require("fs");
const path_1 = require("path");
const app_env_module_1 = require("../config/app-env.module");
const sha = (b) => (0, crypto_1.createHash)('sha256').update(b).digest('hex');
const hmac = (k, d) => (0, crypto_1.createHmac)('sha256', k).update(d).digest();
let StorageService = class StorageService {
    constructor(env) {
        this.env = env;
        this.logger = new common_1.Logger('Storage');
    }
    localPath(key) {
        const base = (0, path_1.isAbsolute)(this.env.STORAGE_LOCAL_DIR) ? this.env.STORAGE_LOCAL_DIR : (0, path_1.join)(process.cwd(), this.env.STORAGE_LOCAL_DIR);
        const full = (0, path_1.resolve)(base, key);
        if (!full.startsWith((0, path_1.resolve)(base)))
            throw new Error('Noto\'g\'ri saqlov kaliti');
        return full;
    }
    async put(key, data, contentType) {
        if (this.env.STORAGE_DRIVER === 's3') {
            const res = await this.s3('PUT', key, data, contentType);
            if (!res.ok)
                throw new Error(`S3 PUT ${res.status}`);
            return `s3://${this.env.S3_BUCKET}/${key}`;
        }
        const full = this.localPath(key);
        await fs_1.promises.mkdir((0, path_1.dirname)(full), { recursive: true });
        await fs_1.promises.writeFile(full, data);
        return `local://${key}`;
    }
    async get(url) {
        const ct = (k) => (k.endsWith('.png') ? 'image/png' : k.endsWith('.webp') ? 'image/webp' : 'image/jpeg');
        if (url.startsWith('local://')) {
            const key = url.slice(8);
            try {
                return { data: await fs_1.promises.readFile(this.localPath(key)), contentType: ct(key) };
            }
            catch {
                return null;
            }
        }
        const m = /^s3:\/\/[^/]+\/(.+)$/.exec(url);
        if (!m || this.env.STORAGE_DRIVER !== 's3')
            return null;
        const res = await this.s3('GET', m[1]);
        return res.ok ? { data: Buffer.from(await res.arrayBuffer()), contentType: res.headers.get('content-type') ?? ct(m[1]) } : null;
    }
    async s3(method, key, body = Buffer.alloc(0), contentType) {
        const { S3_ENDPOINT: ep, S3_BUCKET: bucket, S3_REGION: region, S3_ACCESS_KEY: ak, S3_SECRET_KEY: sk } = this.env;
        const host = new URL(ep).host;
        const path = `/${bucket}/${key.split('/').map(encodeURIComponent).join('/')}`;
        const now = new Date();
        const amz = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
        const day = amz.slice(0, 8);
        const payloadHash = sha(body);
        const headers = { host, 'x-amz-content-sha256': payloadHash, 'x-amz-date': amz, ...(contentType ? { 'content-type': contentType } : {}) };
        const names = Object.keys(headers).sort();
        const canonical = [method, path, '', ...names.map((n) => `${n}:${headers[n]}`), '', names.join(';'), payloadHash].join('\n');
        const scope = `${day}/${region}/s3/aws4_request`;
        const toSign = ['AWS4-HMAC-SHA256', amz, scope, sha(canonical)].join('\n');
        const kSig = hmac(hmac(hmac(hmac(`AWS4${sk}`, day), region), 's3'), 'aws4_request');
        const auth = `AWS4-HMAC-SHA256 Credential=${ak}/${scope}, SignedHeaders=${names.join(';')}, Signature=${(0, crypto_1.createHmac)('sha256', kSig).update(toSign).digest('hex')}`;
        const { host: _h, ...send } = headers;
        void _h;
        return fetch(`${ep}${path}`, { method, headers: { ...send, Authorization: auth }, body: method === 'PUT' ? new Uint8Array(body) : undefined, signal: AbortSignal.timeout(20_000) });
    }
};
exports.StorageService = StorageService;
exports.StorageService = StorageService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [Object])
], StorageService);
//# sourceMappingURL=storage.service.js.map