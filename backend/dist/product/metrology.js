"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PASSPORT_RE = exports.MetrologyError = exports.DEFAULT_TEMP_C = exports.UNVERIFIED_TOLERANCE_PCT = exports.VERIFIED_TOLERANCE_PCT = exports.GRADES = exports.PACKAGING = void 0;
exports.weightUnitFactor = weightUnitFactor;
exports.assertCaliberUnit = assertCaliberUnit;
exports.computeNet = computeNet;
exports.verifyScale = verifyScale;
exports.checkGrade = checkGrade;
exports.genPassportCode = genPassportCode;
exports.metrologyData = metrologyData;
exports.passportView = passportView;
const crypto_1 = require("crypto");
exports.PACKAGING = {
    PLASTIC_CRATE_STD: { tareKg: 1.4, standard: 'GOST 17812-72', label: "Standart plastik yashik (600x400x200 mm)" },
    WOOD_CRATE_STD: { tareKg: 2.8, standard: 'GOST 17812-72', label: "Standart yog'och yashik" },
    PALLET_BOX_STD: { tareKg: 18.0, standard: 'GOST 21133-87', label: 'Yashik-poddon' },
    BULK_NO_TARE: { tareKg: 0, standard: 'GOST 8.417', label: "Idishsiz / to'kma yuk" },
};
exports.GRADES = {
    PREMIUM: { minMm: 75, maxMm: null, maxDefectPct: 0, label: 'Oliy nav' },
    FIRST: { minMm: 60, maxMm: 74, maxDefectPct: 5, label: '1-nav' },
    SECOND: { minMm: 45, maxMm: 59, maxDefectPct: 10, label: '2-nav' },
};
exports.VERIFIED_TOLERANCE_PCT = 0.5;
exports.UNVERIFIED_TOLERANCE_PCT = 2.0;
exports.DEFAULT_TEMP_C = '+2°C ... +6°C';
const WEIGHT_UNITS = { kg: 1, t: 1000, tonna: 1000 };
function weightUnitFactor(unit) {
    const u = String(unit ?? 'kg').trim().toLowerCase();
    if (!(u in WEIGHT_UNITS))
        throw new MetrologyError(`Nostandart o'lchov birligi: "${unit}". GOST 8.417 (SI) bo'yicha faqat kg yoki tonna ruxsat etiladi`);
    return WEIGHT_UNITS[u];
}
function assertCaliberUnit(unit) {
    const u = String(unit ?? 'mm').trim().toLowerCase();
    if (u !== 'mm')
        throw new MetrologyError(`Nostandart kalibr birligi: "${unit}". GOST 8.417 (SI) bo'yicha faqat mm ruxsat etiladi`);
}
class MetrologyError extends Error {
}
exports.MetrologyError = MetrologyError;
const r2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;
function computeNet(i) {
    const p = exports.PACKAGING[i.packagingType];
    if (!p)
        throw new MetrologyError("Qadoq turi noto'g'ri");
    const gross = Number(i.grossWeightKg);
    if (!(gross > 0))
        throw new MetrologyError("Brutto vazn 0 dan katta bo'lishi kerak (kg)");
    const bulk = i.packagingType === 'BULK_NO_TARE';
    const crates = bulk ? 0 : Number(i.crateCount ?? 0);
    if (!bulk && !(Number.isInteger(crates) && crates >= 1))
        throw new MetrologyError("Yashiklar soni butun son va kamida 1 bo'lishi kerak");
    const tare = r2(crates * p.tareKg);
    const net = r2(gross - tare);
    if (!(net > 0))
        throw new MetrologyError("Tara og'irligi Brutto vazndan oshib ketdi: Netto 0 dan katta bo'lishi kerak");
    return { unitTareKg: p.tareKg, tareKg: tare, grossWeightKg: r2(gross), netWeightKg: net, crateCount: crates };
}
function verifyScale(cert) {
    const c = (cert ?? '').trim();
    if (!c)
        return { scaleCertNumber: null, isMetrologicallyVerified: false, tolerancePercent: exports.UNVERIFIED_TOLERANCE_PCT };
    if (!/^[A-Za-z0-9][A-Za-z0-9\-\/]{5,39}$/.test(c))
        throw new MetrologyError("Qiyoslash sertifikati raqami noto'g'ri (masalan: UZ-NIM-2026-4812)");
    return { scaleCertNumber: c.toUpperCase(), isMetrologicallyVerified: true, tolerancePercent: exports.VERIFIED_TOLERANCE_PCT };
}
function checkGrade(grade, caliberMm, defectPercent) {
    const g = exports.GRADES[grade];
    if (!g)
        throw new MetrologyError("Nav noto'g'ri");
    if (caliberMm !== undefined && caliberMm !== null) {
        if (caliberMm < g.minMm || (g.maxMm !== null && caliberMm > g.maxMm))
            throw new MetrologyError(`${g.label} uchun kalibr ${g.maxMm === null ? '≥ ' + g.minMm : g.minMm + '–' + g.maxMm} mm bo'lishi kerak`);
    }
    if (defectPercent !== undefined && defectPercent !== null && defectPercent > g.maxDefectPct)
        throw new MetrologyError(`${g.label} uchun nuqson ${g.maxDefectPct}% dan oshmasligi kerak`);
}
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function genPassportCode(now = new Date(), rnd = (n) => (0, crypto_1.randomInt)(n)) {
    let s = '';
    for (let i = 0; i < 4; i++)
        s += ALPHABET[rnd(ALPHABET.length)];
    return `AGR-STD-${now.getUTCFullYear()}-${s}`;
}
exports.PASSPORT_RE = /^AGR-STD-\d{4}-[A-Z2-9]{4}$/;
function metrologyData(dto) {
    const out = {};
    const f = weightUnitFactor(dto.weightUnit);
    assertCaliberUnit(dto.caliberUnit);
    if (dto.quantityKg !== undefined)
        out.quantityKg = r2(Number(dto.quantityKg) * f);
    if (dto.qualityGrade) {
        checkGrade(dto.qualityGrade, dto.caliberMm, dto.defectPercent);
        out.qualityGrade = dto.qualityGrade;
    }
    if (dto.caliberMm !== undefined)
        out.caliberMm = dto.caliberMm;
    if (dto.defectPercent !== undefined)
        out.defectPercent = dto.defectPercent;
    if (dto.qualityGrade || dto.recommendedTempC !== undefined)
        out.recommendedTempC = (dto.recommendedTempC ?? '').trim() || exports.DEFAULT_TEMP_C;
    if (dto.packagingType) {
        if (dto.grossWeightKg === undefined)
            throw new MetrologyError('Brutto vaznni kiriting (kg)');
        const n = computeNet({ packagingType: dto.packagingType, crateCount: dto.crateCount, grossWeightKg: Number(dto.grossWeightKg) * f });
        Object.assign(out, { packagingType: dto.packagingType, crateCount: n.crateCount, unitTareKg: n.unitTareKg, grossWeightKg: n.grossWeightKg, netWeightKg: n.netWeightKg, quantityKg: n.netWeightKg });
    }
    if (dto.scaleCertNumber !== undefined)
        Object.assign(out, verifyScale(dto.scaleCertNumber));
    return out;
}
function passportView(p) {
    const pk = p.packagingType ? exports.PACKAGING[p.packagingType] : null;
    return {
        passportCode: p.passportCode, product: p.name, category: p.category,
        owner: { kind: p.viaAgent ? 'AGENT' : 'FARMER', ref: (p.viaAgent ? 'A-' : 'F-') + p.ownerId.replace(/-/g, '').slice(0, 6).toUpperCase() },
        qualityGrade: p.qualityGrade, grade: p.qualityGrade ? { ...exports.GRADES[p.qualityGrade] } : null, caliberMm: p.caliberMm,
        netWeightKg: p.netWeightKg === null ? null : String(p.netWeightKg), grossWeightKg: p.grossWeightKg === null ? null : String(p.grossWeightKg), quantityKg: String(p.quantityKg),
        packagingType: p.packagingType, packaging: pk ? { standard: pk.standard, label: pk.label, tareKg: pk.tareKg } : null, crateCount: p.crateCount,
        recommendedTempC: p.recommendedTempC ?? exports.DEFAULT_TEMP_C, isMetrologicallyVerified: p.isMetrologicallyVerified, tolerancePercent: String(p.tolerancePercent), scaleCertNumber: p.scaleCertNumber,
        issuedAt: p.createdAt,
    };
}
//# sourceMappingURL=metrology.js.map