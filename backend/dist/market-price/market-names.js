"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MARKET_NAMES = exports.MARKET_GROUPS = void 0;
exports.MARKET_GROUPS = [
    { region: 'Toshkent', markets: ['Toshkent Food City', "Qo'yliq dehqon bozori", 'Chorsu dehqon bozori'] },
    { region: 'Samarqand', markets: ['Samarqand Siyob dehqon bozori', 'Samarqand ulgurji savdo bazasi', "Samarqand Temiryo'l dehqon bozori"] },
    { region: 'Jizzax', markets: ["Jizzax Markaziy dehqon bozori (Ko'k bozor)", 'Jizzax Eski shahar dehqon bozori'] },
];
exports.MARKET_NAMES = exports.MARKET_GROUPS.flatMap((g) => g.markets);
//# sourceMappingURL=market-names.js.map