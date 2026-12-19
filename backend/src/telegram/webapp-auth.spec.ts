import { signInitData, verifyInitData } from './webapp-auth';

const TOKEN = '1234567890:AAFakeTokenFakeTokenFakeTokenFake_12';
const NOW = 1_800_000_000;
const user = JSON.stringify({ id: 777001, first_name: 'Ali', username: 'ali_agro', language_code: 'uz' });
const fields = (over: Record<string, string> = {}) => ({ auth_date: String(NOW - 60), query_id: 'AAH123', user, ...over });

describe('Telegram initData tekshiruvi (HMAC-SHA256)', () => {
  it("to'g'ri imzolangan initData qabul qilinadi va foydalanuvchi qaytadi", () => {
    const r = verifyInitData(signInitData(fields(), TOKEN), TOKEN, 86400, NOW);
    expect(r).toMatchObject({ ok: true, user: { id: 777001, first_name: 'Ali' }, authDate: NOW - 60, queryId: 'AAH123' });
  });

  it('Telegram hujjatidagi algoritmga mos: maydon tartibi (alifbo) va hash chiqarib tashlanishi', () => {
    // Boshqa tartibda berilgan maydonlar ham bir xil imzo beradi
    const a = signInitData({ user, auth_date: String(NOW), query_id: 'Q' }, TOKEN);
    const b = signInitData({ query_id: 'Q', auth_date: String(NOW), user }, TOKEN);
    expect(new URLSearchParams(a).get('hash')).toBe(new URLSearchParams(b).get('hash'));
    expect(verifyInitData(a, TOKEN, 86400, NOW).ok).toBe(true);
  });

  it("qalbaki so'rovlar rad etiladi: noto'g'ri token, o'zgartirilgan maydon, hash yo'q/noto'g'ri, bo'sh", () => {
    const good = signInitData(fields(), TOKEN);
    expect(verifyInitData(good, 'boshqa:token', 86400, NOW)).toEqual({ ok: false, reason: 'bad_hash' });
    const tampered = new URLSearchParams(good); tampered.set('user', JSON.stringify({ id: 1, first_name: 'Admin' }));
    expect(verifyInitData(tampered.toString(), TOKEN, 86400, NOW)).toEqual({ ok: false, reason: 'bad_hash' });
    const extra = new URLSearchParams(good); extra.set('is_admin', '1');
    expect(verifyInitData(extra.toString(), TOKEN, 86400, NOW)).toEqual({ ok: false, reason: 'bad_hash' });
    const noHash = new URLSearchParams(good); noHash.delete('hash');
    expect(verifyInitData(noHash.toString(), TOKEN, 86400, NOW)).toEqual({ ok: false, reason: 'no_hash' });
    const shortHash = new URLSearchParams(good); shortHash.set('hash', 'abc');
    expect(verifyInitData(shortHash.toString(), TOKEN, 86400, NOW)).toEqual({ ok: false, reason: 'no_hash' });
    for (const bad of ['', undefined, null, 'x'.repeat(9000)]) expect(verifyInitData(bad as any, TOKEN, 86400, NOW)).toEqual({ ok: false, reason: 'missing' });
    expect(verifyInitData(good, '', 86400, NOW)).toEqual({ ok: false, reason: 'missing' });
  });

  it("replay himoyasi: eskirgan yoki kelajakdagi auth_date rad etiladi", () => {
    expect(verifyInitData(signInitData(fields({ auth_date: String(NOW - 86401) }), TOKEN), TOKEN, 86400, NOW)).toEqual({ ok: false, reason: 'expired' });
    expect(verifyInitData(signInitData(fields({ auth_date: String(NOW - 86399) }), TOKEN), TOKEN, 86400, NOW).ok).toBe(true);
    expect(verifyInitData(signInitData(fields({ auth_date: String(NOW + 3600) }), TOKEN), TOKEN, 86400, NOW)).toEqual({ ok: false, reason: 'from_future' });
    const { auth_date, ...noDate } = fields();
    expect(verifyInitData(signInitData(noDate as any, TOKEN), TOKEN, 86400, NOW)).toEqual({ ok: false, reason: 'no_auth_date' });
  });

  it("imzo to'g'ri bo'lsa ham user yo'q yoki buzuq bo'lsa rad etiladi", () => {
    expect(verifyInitData(signInitData({ auth_date: String(NOW) }, TOKEN), TOKEN, 86400, NOW)).toEqual({ ok: false, reason: 'no_user' });
    expect(verifyInitData(signInitData(fields({ user: '{bu json emas' }), TOKEN), TOKEN, 86400, NOW)).toEqual({ ok: false, reason: 'no_user' });
    expect(verifyInitData(signInitData(fields({ user: JSON.stringify({ id: 'abc' }) }), TOKEN), TOKEN, 86400, NOW)).toEqual({ ok: false, reason: 'no_user' });
  });
});
