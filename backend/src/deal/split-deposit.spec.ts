import { Prisma } from '@prisma/client';
import { splitDeposit } from './deal.rules';

describe('splitDeposit (Decimal, float xatosiz)', () => {
  it("bo'nak + qoldiq = jami aniq tenglik, ROUND_HALF_UP", () => {
    for (const [total, pct] of [['1005', 15], ['12345.67', 15], ['0.1', 10], ['999999999999.99', 20], ['1003.33', 15]] as const) {
      const r = splitDeposit(total, pct);
      expect(r.depositAmount.add(r.remainingAmount).equals(new Prisma.Decimal(total))).toBe(true);
      expect(r.depositAmount.decimalPlaces()).toBe(0);
    }
    expect(splitDeposit('1005', 15).depositAmount.toString()).toBe('151'); // 150.75 -> 151
    expect(splitDeposit('1010', 15).depositAmount.toString()).toBe('152'); // 151.5 -> 152 (float'da 151.49999.. bo'lishi mumkin edi)
  });
});
