"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BADGES = void 0;
exports.evaluateBadges = evaluateBadges;
exports.trustStatus = trustStatus;
exports.driverRank = driverRank;
const client_1 = require("@prisma/client");
const ratingOk = (min, minCount) => (m) => m.rating.count >= minCount && m.rating.avg >= min;
exports.BADGES = [
    { id: 'verified_pro', group: 'DRIVER', tier: 'master', icon: '🆔', weight: 60, target: 1, value: (m) => (m.verified ? 1 : 0) },
    { id: 'speedy', group: 'DRIVER', tier: 'master', icon: '⚡', weight: 50, target: 10, value: (m) => m.driver.onTime },
    { id: 'safe_hauler', group: 'DRIVER', tier: 'pro', icon: '🛡', weight: 70, target: 25, value: (m) => m.driver.delivered, also: (m) => m.driver.damageReports === 0 },
    { id: 'rookie', group: 'DRIVER', tier: 'master', icon: '🥉', weight: 10, target: 1, value: (m) => m.driver.delivered },
    { id: 'master_driver', group: 'DRIVER', tier: 'pro', icon: '🥈', weight: 75, target: 25, value: (m) => m.driver.delivered },
    { id: 'legendary_pro', group: 'DRIVER', tier: 'legendary', icon: '🥇', weight: 95, target: 100, value: (m) => m.driver.delivered, also: ratingOk(4.9, 10) },
    { id: 'night_rider', group: 'DRIVER', tier: 'pro', icon: '🌙', weight: 55, target: 5, value: (m) => m.driver.nightLong },
    { id: 'reefer_expert', group: 'DRIVER', tier: 'pro', icon: '❄️', weight: 65, target: 10, value: (m) => m.driver.reefer },
    { id: 'eco_return', group: 'DRIVER', tier: 'master', icon: '🔄', weight: 45, target: 10, value: (m) => m.driver.ecoReturn },
    { id: 'top_rated', group: 'DRIVER', tier: 'legendary', icon: '🌟', weight: 90, target: 50, value: (m) => m.driver.fiveStars },
    { id: 'long_distance', group: 'DRIVER', tier: 'pro', icon: '🛣', weight: 62, target: 3000, value: (m) => m.driver.km },
    { id: 'eld_master', group: 'DRIVER', tier: 'pro', icon: '📋', weight: 58, target: 14, value: (m) => m.driver.eldStreak },
    { id: 'friendly', group: 'DRIVER', tier: 'master', icon: '🤝', weight: 40, target: 15, value: (m) => m.driver.friendly },
    { id: 'emergency', group: 'DRIVER', tier: 'master', icon: '🚀', weight: 52, target: 5, value: (m) => m.driver.urgent },
    { id: 'vip_champion', group: 'DRIVER', tier: 'legendary', icon: '🏛', weight: 100, target: 50, value: (m) => m.driver.delivered,
        also: (m) => m.verified && m.driver.subActive && m.driver.paidMonths >= 12 },
    { id: 'quality_guarantee', group: 'FARMER', tier: 'pro', icon: '🌾', weight: 80, target: 10, value: (m) => m.rating.count, also: ratingOk(4.7, 10) },
    { id: 'big_harvest', group: 'FARMER', tier: 'pro', icon: '🚜', weight: 70, target: 50000, value: (m) => m.farmer.weightKg },
    { id: 'honest_farmer', group: 'FARMER', tier: 'master', icon: '🏅', weight: 75, target: 10, value: (m) => m.deals, also: (m) => m.verified && m.farmer.decided > 0 && m.farmer.rejected / m.farmer.decided <= 0.1 },
    { id: 'fast_loader', group: 'FARMER', tier: 'master', icon: '⚡', weight: 60, target: 10, value: (m) => m.farmer.fastApprovals },
    { id: 'escrow_master', group: 'MARKET', tier: 'pro', icon: '💰', weight: 85, target: 10, value: (m) => m.market.paidPayments, also: (m) => m.market.refunded === 0 },
    { id: 'bulk_buyer', group: 'MARKET', tier: 'master', icon: '🛒', weight: 65, target: 20000, value: (m) => m.market.weightKg },
    { id: 'reliable_partner', group: 'MARKET', tier: 'pro', icon: '🤝', weight: 75, target: 10, value: (m) => m.deals, also: ratingOk(4.5, 5) },
];
const groupOf = (role) => (role === client_1.Role.DRIVER ? 'DRIVER' : role === client_1.Role.FARMER ? 'FARMER' : role === client_1.Role.MARKET ? 'MARKET' : null);
function evaluateBadges(m) {
    const g = groupOf(m.role);
    return exports.BADGES.filter((b) => b.group === g).map((b) => {
        const current = Math.round(b.value(m) * 100) / 100;
        const unlocked = current >= b.target && (b.also ? b.also(m) : true);
        return { id: b.id, group: b.group, tier: b.tier, icon: b.icon, weight: b.weight, current, target: b.target, progress: Math.min(1, current / b.target), unlocked };
    });
}
function trustStatus(m) {
    if (m.ageDays > 180 && m.verified && m.deals >= 30 && m.rating.count >= 5 && m.rating.avg >= 4.8)
        return 'VETERAN';
    if (m.ageDays > 30 && m.verified && m.deals >= 5)
        return 'REGULAR';
    return 'NEW';
}
function driverRank(states) {
    const has = (id) => states.some((s) => s.id === id && s.unlocked);
    return has('legendary_pro') ? 'LEGENDARY' : has('master_driver') ? 'MASTER' : has('rookie') ? 'ROOKIE' : null;
}
//# sourceMappingURL=badges.js.map