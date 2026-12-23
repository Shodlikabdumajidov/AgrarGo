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
const fs_1 = require("fs");
const path_1 = require("path");
const app_env_module_1 = require("../config/app-env.module");
const s3_store_1 = require("./s3-store");
const ctOf = (k) => (k.endsWith('.png') ? 'image/png' : k.endsWith('.webp') ? 'image/webp' : 'image/jpeg');
let StorageService = class StorageService {
    constructor(env) {
        this.env = env;
        this.s3 = null;
    }
    store() {
        return (this.s3 ??= new s3_store_1.S3Store({ endpoint: this.env.S3_ENDPOINT, bucket: this.env.S3_BUCKET, region: this.env.S3_REGION, accessKey: this.env.S3_ACCESS_KEY, secretKey: this.env.S3_SECRET_KEY }));
    }
    localPath(key) {
        const base = (0, path_1.isAbsolute)(this.env.STORAGE_LOCAL_DIR) ? this.env.STORAGE_LOCAL_DIR : (0, path_1.join)(process.cwd(), this.env.STORAGE_LOCAL_DIR);
        const full = (0, path_1.resolve)(base, key);
        if (!full.startsWith((0, path_1.resolve)(base)))
            throw new Error("Noto'g'ri saqlov kaliti");
        return full;
    }
    keyOf(url) {
        if (url.startsWith('local://'))
            return { driver: 'local', key: url.slice(8) };
        const m = /^s3:\/\/[^/]+\/(.+)$/.exec(url);
        return m ? { driver: 's3', key: m[1] } : null;
    }
    async put(key, data, contentType) {
        if (this.env.STORAGE_DRIVER === 's3')
            return this.store().put(key, data, contentType);
        const full = this.localPath(key);
        await fs_1.promises.mkdir((0, path_1.dirname)(full), { recursive: true });
        await fs_1.promises.writeFile(full, data);
        return `local://${key}`;
    }
    async get(url) {
        const k = this.keyOf(url);
        if (!k)
            return null;
        if (k.driver === 'local') {
            try {
                return { data: await fs_1.promises.readFile(this.localPath(k.key)), contentType: ctOf(k.key) };
            }
            catch {
                return null;
            }
        }
        if (this.env.STORAGE_DRIVER !== 's3')
            return null;
        const r = await this.store().get(k.key);
        return r ? { data: r.data, contentType: r.contentType.startsWith('image/') ? r.contentType : ctOf(k.key) } : null;
    }
    async delete(url) {
        const k = this.keyOf(url);
        if (!k)
            return;
        if (k.driver === 'local') {
            await fs_1.promises.rm(this.localPath(k.key), { force: true });
            return;
        }
        if (this.env.STORAGE_DRIVER === 's3')
            await this.store().delete(k.key);
    }
    async signedUrl(url, ttlSeconds = 900) {
        const k = this.keyOf(url);
        return k && k.driver === 's3' && this.env.STORAGE_DRIVER === 's3' ? this.store().signedUrl(k.key, ttlSeconds) : null;
    }
};
exports.StorageService = StorageService;
exports.StorageService = StorageService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [Object])
], StorageService);
//# sourceMappingURL=storage.service.js.map