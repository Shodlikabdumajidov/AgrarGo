"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.haversineSql = exports.RadiusQuery = void 0;
exports.parseRadius = parseRadius;
exports.boundingBox = boundingBox;
exports.idsWithinRadius = idsWithinRadius;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const num = ({ value }) => (value === '' || value === undefined || value === null ? undefined : Number(value));
class RadiusQuery {
}
exports.RadiusQuery = RadiusQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(num),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(-90),
    (0, class_validator_1.Max)(90),
    __metadata("design:type", Number)
], RadiusQuery.prototype, "lat", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(num),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(-180),
    (0, class_validator_1.Max)(180),
    __metadata("design:type", Number)
], RadiusQuery.prototype, "lng", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(num),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(500),
    __metadata("design:type", Number)
], RadiusQuery.prototype, "radiusKm", void 0);
function parseRadius(q) {
    const given = [q.lat, q.lng, q.radiusKm].filter((v) => v !== undefined).length;
    if (given === 0)
        return null;
    if (given < 3)
        throw new common_1.BadRequestException('Radiusli qidiruv uchun lat, lng va radiusKm birgalikda yuborilishi kerak');
    return { lat: q.lat, lng: q.lng, radiusKm: q.radiusKm };
}
const haversineSql = (latCol, lngCol, lat, lng) => client_1.Prisma.sql `(2 * 6371 * asin(sqrt(least(1, power(sin(radians(${client_1.Prisma.raw(latCol)} - ${lat}) / 2), 2) + cos(radians(${lat})) * cos(radians(${client_1.Prisma.raw(latCol)})) * power(sin(radians(${client_1.Prisma.raw(lngCol)} - ${lng}) / 2), 2)))))`;
exports.haversineSql = haversineSql;
function boundingBox(r) {
    const dLat = r.radiusKm / 111.32;
    const dLng = r.radiusKm / (111.32 * Math.max(0.01, Math.cos((r.lat * Math.PI) / 180)));
    return { minLat: r.lat - dLat, maxLat: r.lat + dLat, minLng: r.lng - dLng, maxLng: r.lng + dLng };
}
async function idsWithinRadius(db, table, r, latCol, lngCol, extraWhere = client_1.Prisma.sql `TRUE`) {
    const b = boundingBox(r);
    const dist = (0, exports.haversineSql)(`"${latCol}"`, `"${lngCol}"`, r.lat, r.lng);
    const rows = await db.$queryRaw(client_1.Prisma.sql `
    SELECT id, ${dist} AS "distanceKm" FROM ${client_1.Prisma.raw(`"${table}"`)}
    WHERE ${extraWhere}
      AND ${client_1.Prisma.raw(`"${latCol}"`)} BETWEEN ${b.minLat} AND ${b.maxLat}
      AND ${client_1.Prisma.raw(`"${lngCol}"`)} BETWEEN ${b.minLng} AND ${b.maxLng}
      AND ${dist} <= ${r.radiusKm}
    ORDER BY "distanceKm" ASC LIMIT 500`);
    return rows.map((x) => ({ id: x.id, distanceKm: Math.round(Number(x.distanceKm) * 10) / 10 }));
}
//# sourceMappingURL=geo-search.js.map