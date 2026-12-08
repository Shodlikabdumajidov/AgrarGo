import { randomInt } from 'crypto';

/**
 * Raqamli Metrologiya va Standartlashtirish Pasporti: sof (toza) funksiyalar.
 *  - GOST 8.417 (SI): faqat kg / tonna (vazn) va mm (kalibr) — nostandart birliklar ("qop", "chelak") rad etiladi
 *  - GOST 17812-72 / GOST 21133-87: qadoq turi va tara og'irligi; Netto = Brutto - yashiklar soni x tara
 *  - O'z DSt 8.003:2005: tarozi qiyoslash sertifikati — xatolik 0.5% (qiyoslangan) yoki ±2.0% (qiyoslanmagan)
 *  - O'z DSt / GOST navlar: Oliy / 1-nav / 2-nav (kalibr va nuqson chegaralari)
 *  - GS1 uslubidagi raqamli pasport kodi: AGR-STD-YYYY-XXXX
 */

export type PackagingTypeName = 'PLASTIC_CRATE_STD' | 'WOOD_CRATE_STD' | 'PALLET_BOX_STD' | 'BULK_NO_TARE';
export type QualityGradeName = 'PREMIUM' | 'FIRST' | 'SECOND';

export const PACKAGING: Record<PackagingTypeName, { tareKg: number; standard: string; label: string }> = {
  PLASTIC_CRATE_STD: { tareKg: 1.4, standard: 'GOST 17812-72', label: "Standart plastik yashik (600x400x200 mm)" },
  WOOD_CRATE_STD: { tareKg: 2.8, standard: 'GOST 17812-72', label: "Standart yog'och yashik" },
  PALLET_BOX_STD: { tareKg: 18.0, standard: 'GOST 21133-87', label: 'Yashik-poddon' },
  BULK_NO_TARE: { tareKg: 0, standard: 'GOST 8.417', label: "Idishsiz / to'kma yuk" },
};

export const GRADES: Record<QualityGradeName, { minMm: number; maxMm: number | null; maxDefectPct: number; label: string }> = {
  PREMIUM: { minMm: 75, maxMm: null, maxDefectPct: 0, label: 'Oliy nav' },
  FIRST: { minMm: 60, maxMm: 74, maxDefectPct: 5, label: '1-nav' },
  SECOND: { minMm: 45, maxMm: 59, maxDefectPct: 10, label: '2-nav' },
};

export const VERIFIED_TOLERANCE_PCT = 0.5; // O'z DSt 8.003:2005: davlat qiyoslovidan o'tgan tarozi
export const UNVERIFIED_TOLERANCE_PCT = 2.0; // qiyoslanmagan: ±2.0% metrologik og'ish zaxirasi
export const DEFAULT_TEMP_C = '+2°C ... +6°C';

/** GOST 8.417: ruxsat etilgan vazn birliklari. Qaytaradi: 1 birlik necha kg. */
const WEIGHT_UNITS: Record<string, number> = { kg: 1, t: 1000, tonna: 1000 };
export function weightUnitFactor(unit?: string | null): number {
  const u = String(unit ?? 'kg').trim().toLowerCase();
  if (!(u in WEIGHT_UNITS)) throw new MetrologyError(`Nostandart o'lchov birligi: "${unit}". GOST 8.417 (SI) bo'yicha faqat kg yoki tonna ruxsat etiladi`);
  return WEIGHT_UNITS[u];
}
export function assertCaliberUnit(unit?: string | null) {
  const u = String(unit ?? 'mm').trim().toLowerCase();
  if (u !== 'mm') throw new MetrologyError(`Nostandart kalibr birligi: "${unit}". GOST 8.417 (SI) bo'yicha faqat mm ruxsat etiladi`);
}

export class MetrologyError extends Error {}

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

export interface NetInput { packagingType: PackagingTypeName; crateCount?: number | null; grossWeightKg: number }
export interface NetResult { unitTareKg: number; tareKg: number; grossWeightKg: number; netWeightKg: number; crateCount: number }

/** Netto = Brutto - yashiklar soni x tara (idishsiz yukda tara = 0). Netto 0 dan katta bo'lishi shart. */
export function computeNet(i: NetInput): NetResult {
  const p = PACKAGING[i.packagingType];
  if (!p) throw new MetrologyError("Qadoq turi noto'g'ri");
  const gross = Number(i.grossWeightKg);
  if (!(gross > 0)) throw new MetrologyError("Brutto vazn 0 dan katta bo'lishi kerak (kg)");
  const bulk = i.packagingType === 'BULK_NO_TARE';
  const crates = bulk ? 0 : Number(i.crateCount ?? 0);
  if (!bulk && !(Number.isInteger(crates) && crates >= 1)) throw new MetrologyError("Yashiklar soni butun son va kamida 1 bo'lishi kerak");
  const tare = r2(crates * p.tareKg);
  const net = r2(gross - tare);
  if (!(net > 0)) throw new MetrologyError("Tara og'irligi Brutto vazndan oshib ketdi: Netto 0 dan katta bo'lishi kerak");
  return { unitTareKg: p.tareKg, tareKg: tare, grossWeightKg: r2(gross), netWeightKg: net, crateCount: crates };
}

/** O'z DSt 8.003:2005: sertifikat raqami bo'lsa — qiyoslangan (±0.5%), bo'lmasa ±2.0%. */
export function verifyScale(cert?: string | null) {
  const c = (cert ?? '').trim();
  if (!c) return { scaleCertNumber: null as string | null, isMetrologicallyVerified: false, tolerancePercent: UNVERIFIED_TOLERANCE_PCT };
  if (!/^[A-Za-z0-9][A-Za-z0-9\-\/]{5,39}$/.test(c)) throw new MetrologyError("Qiyoslash sertifikati raqami noto'g'ri (masalan: UZ-NIM-2026-4812)");
  return { scaleCertNumber: c.toUpperCase(), isMetrologicallyVerified: true, tolerancePercent: VERIFIED_TOLERANCE_PCT };
}

/** Nav chegaralarini tekshiradi (kalibr mm va nuqson %). */
export function checkGrade(grade: QualityGradeName, caliberMm?: number | null, defectPercent?: number | null) {
  const g = GRADES[grade];
  if (!g) throw new MetrologyError("Nav noto'g'ri");
  if (caliberMm !== undefined && caliberMm !== null) {
    if (caliberMm < g.minMm || (g.maxMm !== null && caliberMm > g.maxMm)) throw new MetrologyError(`${g.label} uchun kalibr ${g.maxMm === null ? '≥ ' + g.minMm : g.minMm + '–' + g.maxMm} mm bo'lishi kerak`);
  }
  if (defectPercent !== undefined && defectPercent !== null && defectPercent > g.maxDefectPct) throw new MetrologyError(`${g.label} uchun nuqson ${g.maxDefectPct}% dan oshmasligi kerak`);
}

/** GS1 uslubidagi unikal pasport kodi: AGR-STD-2026-XXXX (4 ta belgi: A-Z va 2-9, chalkash O/I/0/1 siz) */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function genPassportCode(now = new Date(), rnd: (n: number) => number = (n) => randomInt(n)): string {
  let s = '';
  for (let i = 0; i < 4; i++) s += ALPHABET[rnd(ALPHABET.length)];
  return `AGR-STD-${now.getUTCFullYear()}-${s}`;
}
export const PASSPORT_RE = /^AGR-STD-\d{4}-[A-Z2-9]{4}$/;

export interface MetrologyDto {
  weightUnit?: string; caliberUnit?: string; quantityKg?: number; qualityGrade?: QualityGradeName; caliberMm?: number; defectPercent?: number;
  recommendedTempC?: string; packagingType?: PackagingTypeName; crateCount?: number; grossWeightKg?: number; scaleCertNumber?: string;
}

/**
 * DTO -> saqlanadigan metrologik maydonlar. quantityKg (sotiladigan miqdor) qadoq ma'lumoti berilgan bo'lsa Netto ga tenglashtiriladi:
 * e'lon narxi faqat Netto bo'yicha hisoblanadi (xaridor yashik og'irligi uchun to'lamaydi).
 */
export function metrologyData(dto: MetrologyDto): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const f = weightUnitFactor(dto.weightUnit); assertCaliberUnit(dto.caliberUnit);
  if (dto.quantityKg !== undefined) out.quantityKg = r2(Number(dto.quantityKg) * f);
  if (dto.qualityGrade) { checkGrade(dto.qualityGrade, dto.caliberMm, dto.defectPercent); out.qualityGrade = dto.qualityGrade; }
  if (dto.caliberMm !== undefined) out.caliberMm = dto.caliberMm;
  if (dto.defectPercent !== undefined) out.defectPercent = dto.defectPercent;
  if (dto.qualityGrade || dto.recommendedTempC !== undefined) out.recommendedTempC = (dto.recommendedTempC ?? '').trim() || DEFAULT_TEMP_C;
  if (dto.packagingType) {
    if (dto.grossWeightKg === undefined) throw new MetrologyError('Brutto vaznni kiriting (kg)');
    const n = computeNet({ packagingType: dto.packagingType, crateCount: dto.crateCount, grossWeightKg: Number(dto.grossWeightKg) * f });
    Object.assign(out, { packagingType: dto.packagingType, crateCount: n.crateCount, unitTareKg: n.unitTareKg, grossWeightKg: n.grossWeightKg, netWeightKg: n.netWeightKg, quantityKg: n.netWeightKg });
  }
  if (dto.scaleCertNumber !== undefined) Object.assign(out, verifyScale(dto.scaleCertNumber));
  return out;
}

/** Raqamli Yuk Yorlig'i (QR-pasport) uchun ochiq ko'rinish: shaxsiy ma'lumotsiz */
export function passportView(p: {
  passportCode: string | null; name: string; category: string; qualityGrade: QualityGradeName | null; caliberMm: number | null; netWeightKg: unknown; grossWeightKg: unknown;
  packagingType: PackagingTypeName | null; crateCount: number | null; unitTareKg: unknown; recommendedTempC: string | null; isMetrologicallyVerified: boolean; tolerancePercent: unknown;
  scaleCertNumber: string | null; quantityKg: unknown; ownerId: string; viaAgent: boolean; createdAt: Date;
}) {
  const pk = p.packagingType ? PACKAGING[p.packagingType] : null;
  return {
    passportCode: p.passportCode, product: p.name, category: p.category,
    owner: { kind: p.viaAgent ? 'AGENT' : 'FARMER', ref: (p.viaAgent ? 'A-' : 'F-') + p.ownerId.replace(/-/g, '').slice(0, 6).toUpperCase() },
    qualityGrade: p.qualityGrade, grade: p.qualityGrade ? { ...GRADES[p.qualityGrade] } : null, caliberMm: p.caliberMm,
    netWeightKg: p.netWeightKg === null ? null : String(p.netWeightKg), grossWeightKg: p.grossWeightKg === null ? null : String(p.grossWeightKg), quantityKg: String(p.quantityKg),
    packagingType: p.packagingType, packaging: pk ? { standard: pk.standard, label: pk.label, tareKg: pk.tareKg } : null, crateCount: p.crateCount,
    recommendedTempC: p.recommendedTempC ?? DEFAULT_TEMP_C, isMetrologicallyVerified: p.isMetrologicallyVerified, tolerancePercent: String(p.tolerancePercent), scaleCertNumber: p.scaleCertNumber,
    issuedAt: p.createdAt,
  };
}
