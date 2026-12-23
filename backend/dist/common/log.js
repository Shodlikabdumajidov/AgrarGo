"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.logEvent = logEvent;
function logEvent(scope, event, data = {}, level = 'warn') {
    if (process.env.NODE_ENV === 'test' && !process.env.LOG_JSON)
        return;
    const line = JSON.stringify({ ts: new Date().toISOString(), level, scope, event, ...data });
    (level === 'error' ? console.error : console.log)(line);
}
//# sourceMappingURL=log.js.map