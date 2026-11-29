"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const bcrypt = __importStar(require("bcrypt"));
async function main() {
    const args = process.argv.slice(2);
    const roleArg = args.find((a) => a.startsWith('--role='))?.slice('--role='.length) ?? 'ADMIN';
    const [phone, ...nameParts] = args.filter((a) => !a.startsWith('--role='));
    const fullName = nameParts.join(' ').trim();
    const password = process.env.ADMIN_PASSWORD ?? '';
    const problems = [];
    const adminRoleArg = args.find((a) => a.startsWith('--admin-role='))?.slice('--admin-role='.length) ?? 'SUPER_ADMIN';
    if (roleArg === 'ADMIN' && !['SUPER_ADMIN', 'SAFETY_ADMIN', 'FINANCE_ADMIN', 'HUB_ADMIN'].includes(adminRoleArg))
        problems.push("--admin-role: SUPER_ADMIN | SAFETY_ADMIN | FINANCE_ADMIN | HUB_ADMIN");
    if (roleArg !== 'ADMIN' && roleArg !== 'DISPATCHER')
        problems.push("--role faqat ADMIN yoki DISPATCHER bo'lishi mumkin");
    if (!/^\+998\d{9}$/.test(phone ?? ''))
        problems.push('telefon +998XXXXXXXXX formatida bo\'lishi kerak');
    if (fullName.length < 2)
        problems.push('ism va familiyani kiriting');
    if (password.length < 12)
        problems.push('ADMIN_PASSWORD kamida 12 belgi bo\'lishi kerak');
    if (problems.length) {
        console.error(`Xato: ${problems.join('; ')}\nFoydalanish: ADMIN_PASSWORD='...' npm run admin:create -- +998901234567 "Ism Familiya"`);
        process.exit(1);
    }
    const prisma = new client_1.PrismaClient();
    try {
        const existing = await prisma.user.findUnique({ where: { phone }, select: { role: true } });
        if (existing) {
            console.error(`Xato: bu raqam allaqachon ${existing.role} sifatida ro'yxatdan o'tgan (bitta raqam — bitta rol)`);
            process.exit(1);
        }
        const user = await prisma.user.create({
            data: { phone, fullName, role: roleArg, ...(roleArg === 'ADMIN' && { adminRole: adminRoleArg }), passwordHash: await bcrypt.hash(password, 10) },
            select: { id: true, phone: true, fullName: true, role: true, adminRole: true },
        });
        console.log(`${roleArg} yaratildi:`, user);
    }
    finally {
        await prisma.$disconnect();
    }
}
main().catch((e) => {
    console.error(e);
    process.exit(1);
});
//# sourceMappingURL=create-admin.js.map