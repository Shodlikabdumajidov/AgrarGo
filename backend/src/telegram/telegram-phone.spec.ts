import { normalizeUzPhone } from './telegram.service';

describe('normalizeUzPhone (Telegram kontakt raqami)', () => {
  it("+ bor-yo'q, bo'shliq va qavslar bilan ham bir xil format", () => {
    for (const raw of ['998901234567', '+998901234567', '+998 (90) 123-45-67', '998 90 123 45 67']) expect(normalizeUzPhone(raw)).toBe('+998901234567');
  });
  it("O'zbekiston raqami bo'lmasa yoki uzunligi noto'g'ri bo'lsa null", () => {
    for (const raw of ['', '79161234567', '+99890123456', '+9989012345678', 'abc', undefined as any]) expect(normalizeUzPhone(raw)).toBeNull();
  });
});
