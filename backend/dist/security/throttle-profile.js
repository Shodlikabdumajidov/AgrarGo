"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ThrottleProfile = exports.THROTTLE_PROFILE_KEY = void 0;
const common_1 = require("@nestjs/common");
exports.THROTTLE_PROFILE_KEY = 'throttle:profile';
const ThrottleProfile = (name) => (0, common_1.SetMetadata)(exports.THROTTLE_PROFILE_KEY, name);
exports.ThrottleProfile = ThrottleProfile;
//# sourceMappingURL=throttle-profile.js.map