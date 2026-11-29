"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildCorsOptions = buildCorsOptions;
function buildCorsOptions(origins, production) {
    const base = {
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        exposedHeaders: ['Retry-After'],
        credentials: false,
        maxAge: 600,
    };
    if (!production && origins.length === 0)
        return { ...base, origin: true };
    const allowed = new Set(origins);
    return {
        ...base,
        origin: (origin, callback) => callback(null, !origin || allowed.has(origin)),
    };
}
//# sourceMappingURL=cors.js.map