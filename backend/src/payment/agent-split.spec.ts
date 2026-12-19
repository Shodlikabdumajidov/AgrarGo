import { Prisma } from '@prisma/client';
import { agentSplit, AGENT_RATE_MAX, AGENT_RATE_MIN, partialSplit } from './escrow-math';

const D = (v: Prisma.Decimal.Value) => new Prisma.Decimal(v);

describe('agentSplit (3 tomonlama zero-leakage)', () => {
  it('2% komissiya: butun so\'mga yaxlitlanadi, ayirma dehqonga', () => {
    const s = agentSplit('1000000.00', 0.02);
    expect(s.agentPayout.toString()).toBe('20000');
    expect(s.farmerNetPayout.toString()).toBe('980000');
  });
  it('HALF_UP: 12345 * 0.02 = 246.9 -> 247', () => {
    const s = agentSplit('12345', 0.02);
    expect(s.agentPayout.toString()).toBe('247');
    expect(s.farmerNetPayout.toString()).toBe('12098');
  });
  it('0 summa va chegaraviy ulushlar', () => {
    expect(agentSplit(0, 0.02).agentPayout.toString()).toBe('0');
    expect(agentSplit('100', AGENT_RATE_MIN).agentPayout.toString()).toBe('1'); // 0.5 -> 1 (half-up)
    expect(agentSplit('1000', AGENT_RATE_MAX).agentPayout.toString()).toBe('50');
  });
  it("noto'g'ri kiritishlar RangeError", () => {
    expect(() => agentSplit(-1, 0.02)).toThrow(RangeError);
    expect(() => agentSplit(100, 0.06)).toThrow(RangeError);
    expect(() => agentSplit(100, -0.01)).toThrow(RangeError);
  });
  it('1000 ta tasodifiy son: agentPayout + farmerNetPayout === fermerGrossPayout (to\'liq Escrow)', () => {
    for (let i = 0; i < 1000; i++) {
      const gross = D(Math.floor(Math.random() * 5e9) + 1).add(D(Math.floor(Math.random() * 100)).div(100));
      const rate = D(Math.round((AGENT_RATE_MIN + Math.random() * (AGENT_RATE_MAX - AGENT_RATE_MIN)) * 1e4) / 1e4);
      const s = agentSplit(gross, rate);
      expect(s.agentPayout.add(s.farmerNetPayout).eq(gross)).toBe(true);
      expect(s.agentPayout.gte(0) && s.farmerNetPayout.gte(0)).toBe(true);
      expect(s.agentPayout.decimalPlaces()).toBe(0);
    }
  });
  it('1000 ta tasodifiy son: Partial Escrow bilan birga (fermer + xaridor + agent = mahsulot summasi)', () => {
    for (let i = 0; i < 1000; i++) {
      const amount = D(Math.floor(Math.random() * 9e8) + 1000).add(D(Math.floor(Math.random() * 100)).div(100));
      const total = Math.floor(Math.random() * 20000) + 10;
      const acc = Math.floor(Math.random() * (total - 1)) + (Math.random() < 0.1 ? 0 : 1);
      const rate = [0.005, 0.01, 0.02, 0.035, 0.05][i % 5];
      const p = partialSplit({ totalProductAmount: amount, totalQuantity: total, acceptedQuantity: acc, deliveryFee: 100000, reason: 'LOW_QUALITY' });
      const a = agentSplit(p.fermerPayout, rate);
      expect(a.agentPayout.add(a.farmerNetPayout).eq(p.fermerPayout)).toBe(true);
      expect(a.agentPayout.add(a.farmerNetPayout).add(p.buyerRefund).eq(amount)).toBe(true);
    }
  });
});
