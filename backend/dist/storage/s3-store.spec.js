"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const http_1 = require("http");
const s3_store_1 = require("./s3-store");
describe('S3Store (@aws-sdk/client-s3)', () => {
    let srv;
    let store;
    const files = new Map();
    const auth = [];
    beforeAll(async () => {
        srv = (0, http_1.createServer)((q, r) => {
            const c = [];
            q.on('data', (d) => c.push(d));
            q.on('end', () => {
                const k = (q.url ?? '').split('?')[0];
                if (q.headers.authorization)
                    auth.push(q.headers.authorization);
                if (q.method === 'PUT') {
                    files.set(k, { b: Buffer.concat(c), ct: q.headers['content-type'] });
                    r.writeHead(200, { ETag: '"x"' });
                    return r.end();
                }
                const f = files.get(k);
                if (!f) {
                    r.writeHead(404, { 'content-type': 'application/xml' });
                    return r.end('<Error><Code>NoSuchKey</Code></Error>');
                }
                if (q.method === 'DELETE') {
                    files.delete(k);
                    r.writeHead(204);
                    return r.end();
                }
                r.writeHead(200, { 'content-type': f.ct ?? 'application/octet-stream', 'content-length': f.b.length });
                r.end(q.method === 'HEAD' ? undefined : f.b);
            });
        });
        await new Promise((ok) => srv.listen(0, ok));
        store = new s3_store_1.S3Store({ endpoint: `http://127.0.0.1:${srv.address().port}`, bucket: 'bkt', region: 'us-west-004', accessKey: 'AK', secretKey: 'SK' });
    });
    afterAll(async () => { store.destroy(); await new Promise((ok) => srv.close(ok)); });
    it('put/get/exists/signedUrl/delete', async () => {
        const data = Buffer.from('chek-rasmi');
        expect(await store.put('receipts/a.png', data, 'image/png')).toBe('s3://bkt/receipts/a.png');
        expect(auth.some((a) => a.startsWith('AWS4-HMAC-SHA256 Credential=AK/') && a.includes('/us-west-004/s3/aws4_request'))).toBe(true);
        expect((await store.get('receipts/a.png')).data.equals(data)).toBe(true);
        expect(await store.exists('receipts/a.png')).toBe(true);
        const url = await store.signedUrl('receipts/a.png', 60);
        expect(url).toContain('X-Amz-Signature=');
        expect(Buffer.from(await (await fetch(url)).arrayBuffer()).equals(data)).toBe(true);
        await store.delete('receipts/a.png');
        expect(await store.exists('receipts/a.png')).toBe(false);
        expect(await store.get('receipts/a.png')).toBeNull();
    });
});
//# sourceMappingURL=s3-store.spec.js.map