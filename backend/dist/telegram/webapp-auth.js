"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyInitData = verifyInitData;
exports.signInitData = signInitData;
const crypto_1 = require("crypto");
function verifyInitData(initData, botToken, maxAgeSec, nowSec = Math.floor(Date.now() / 1000)) {
    if (!initData || typeof initData !== 'string' || initData.length > 8192 || !botToken)
        return { ok: false, reason: 'missing' };
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    if (!hash || !/^[0-9a-f]{64}$/i.test(hash))
        return { ok: false, reason: 'no_hash' };
    const pairs = [];
    params.forEach((v, k) => { if (k !== 'hash')
        pairs.push(`${k}=${v}`); });
    pairs.sort();
    const secret = (0, crypto_1.createHmac)('sha256', 'WebAppData').update(botToken).digest();
    const calc = (0, crypto_1.createHmac)('sha256', secret).update(pairs.join('\n')).digest();
    const given = Buffer.from(hash, 'hex');
    if (given.length !== calc.length || !(0, crypto_1.timingSafeEqual)(given, calc))
        return { ok: false, reason: 'bad_hash' };
    const authDate = Number(params.get('auth_date'));
    if (!Number.isFinite(authDate) || authDate <= 0)
        return { ok: false, reason: 'no_auth_date' };
    if (authDate > nowSec + 60)
        return { ok: false, reason: 'from_future' };
    if (nowSec - authDate > maxAgeSec)
        return { ok: false, reason: 'expired' };
    let user;
    try {
        user = JSON.parse(params.get('user') ?? '');
    }
    catch {
        return { ok: false, reason: 'no_user' };
    }
    if (!user || typeof user.id !== 'number' || !Number.isSafeInteger(user.id))
        return { ok: false, reason: 'no_user' };
    return { ok: true, user, authDate, queryId: params.get('query_id') ?? undefined };
}
function signInitData(fields, botToken) {
    const pairs = Object.entries(fields).map(([k, v]) => `${k}=${v}`).sort();
    const secret = (0, crypto_1.createHmac)('sha256', 'WebAppData').update(botToken).digest();
    const hash = (0, crypto_1.createHmac)('sha256', secret).update(pairs.join('\n')).digest('hex');
    const p = new URLSearchParams(fields);
    p.set('hash', hash);
    return p.toString();
}
//# sourceMappingURL=webapp-auth.js.map