"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.S3Store = void 0;
const client_s3_1 = require("@aws-sdk/client-s3");
const s3_request_presigner_1 = require("@aws-sdk/s3-request-presigner");
class S3Store {
    constructor(cfg) {
        this.cfg = cfg;
        this.client = new client_s3_1.S3Client({
            endpoint: cfg.endpoint, region: cfg.region, forcePathStyle: true,
            credentials: { accessKeyId: cfg.accessKey, secretAccessKey: cfg.secretKey },
            requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
            maxAttempts: 3,
        });
    }
    async put(key, data, contentType) {
        await this.client.send(new client_s3_1.PutObjectCommand({ Bucket: this.cfg.bucket, Key: key, Body: data, ContentType: contentType, ContentLength: data.length }));
        return `s3://${this.cfg.bucket}/${key}`;
    }
    async get(key) {
        try {
            const r = await this.client.send(new client_s3_1.GetObjectCommand({ Bucket: this.cfg.bucket, Key: key }));
            return { data: Buffer.from(await r.Body.transformToByteArray()), contentType: r.ContentType ?? 'application/octet-stream' };
        }
        catch (e) {
            if (e?.name === 'NoSuchKey' || e?.$metadata?.httpStatusCode === 404)
                return null;
            throw e;
        }
    }
    async exists(key) {
        try {
            await this.client.send(new client_s3_1.HeadObjectCommand({ Bucket: this.cfg.bucket, Key: key }));
            return true;
        }
        catch (e) {
            if (e?.$metadata?.httpStatusCode === 404 || e?.name === 'NotFound')
                return false;
            throw e;
        }
    }
    async delete(key) { await this.client.send(new client_s3_1.DeleteObjectCommand({ Bucket: this.cfg.bucket, Key: key })); }
    async signedUrl(key, ttlSeconds = 900) {
        return (0, s3_request_presigner_1.getSignedUrl)(this.client, new client_s3_1.GetObjectCommand({ Bucket: this.cfg.bucket, Key: key }), { expiresIn: ttlSeconds });
    }
    destroy() { this.client.destroy(); }
}
exports.S3Store = S3Store;
//# sourceMappingURL=s3-store.js.map