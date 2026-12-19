"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.splitSql = splitSql;
exports.applyMigrationsManually = applyMigrationsManually;
exports.autoMigrate = autoMigrate;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const crypto_1 = require("crypto");
const child_process_1 = require("child_process");
const fs_1 = require("fs");
const path_1 = require("path");
const MIGRATIONS_DIR = (0, path_1.join)(__dirname, '..', '..', 'prisma', 'migrations');
const log = new common_1.Logger('Migrate');
function splitSql(sql) {
    const noComments = sql.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n');
    const out = [];
    let cur = '';
    let inStr = false, dollar = false;
    for (let i = 0; i < noComments.length; i++) {
        const ch = noComments[i];
        if (!dollar && ch === "'")
            inStr = !inStr;
        if (!inStr && noComments.startsWith('$$', i)) {
            dollar = !dollar;
            cur += '$$';
            i++;
            continue;
        }
        if (ch === ';' && !inStr && !dollar) {
            if (cur.trim())
                out.push(cur.trim());
            cur = '';
        }
        else
            cur += ch;
    }
    if (cur.trim())
        out.push(cur.trim());
    return out;
}
function viaCli(databaseUrl) {
    let bin;
    try {
        bin = require.resolve('prisma/build/index.js');
    }
    catch {
        return false;
    }
    const r = (0, child_process_1.spawnSync)(process.execPath, [bin, 'migrate', 'deploy', '--schema', (0, path_1.join)(MIGRATIONS_DIR, '..', 'schema.prisma')], { env: { ...process.env, DATABASE_URL: databaseUrl }, encoding: 'utf8', timeout: 120_000 });
    if (r.status === 0)
        return true;
    log.warn(`prisma migrate deploy xato bilan tugadi (${r.status ?? r.error?.message}): ${(r.stderr || r.stdout || '').slice(-300)}`);
    return false;
}
async function applyMigrationsManually(prisma, dir = MIGRATIONS_DIR) {
    const applied = [];
    await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "_prisma_migrations" ("id" VARCHAR(36) PRIMARY KEY NOT NULL, "checksum" VARCHAR(64) NOT NULL, "finished_at" TIMESTAMPTZ, "migration_name" VARCHAR(255) NOT NULL, "logs" TEXT, "rolled_back_at" TIMESTAMPTZ, "started_at" TIMESTAMPTZ NOT NULL DEFAULT now(), "applied_steps_count" INTEGER NOT NULL DEFAULT 0)`);
    {
        const done = new Set((await prisma.$queryRawUnsafe('SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL')).map((r) => r.migration_name));
        const names = (0, fs_1.readdirSync)(dir).filter((d) => (0, fs_1.statSync)((0, path_1.join)(dir, d)).isDirectory() && (0, fs_1.existsSync)((0, path_1.join)(dir, d, 'migration.sql'))).sort();
        for (const name of names) {
            if (done.has(name))
                continue;
            const sql = (0, fs_1.readFileSync)((0, path_1.join)(dir, name, 'migration.sql'), 'utf8');
            const stmts = splitSql(sql);
            await prisma.$transaction([
                ...stmts.map((s) => prisma.$executeRawUnsafe(s)),
                prisma.$executeRawUnsafe(`INSERT INTO "_prisma_migrations" ("id","checksum","migration_name","finished_at","applied_steps_count") VALUES ($1,$2,$3,now(),1)`, (0, crypto_1.randomUUID)(), (0, crypto_1.createHash)('sha256').update(sql).digest('hex'), name),
            ]);
            applied.push(name);
        }
    }
    return applied;
}
async function autoMigrate(env) {
    if (env.NODE_ENV === 'test' || !env.AUTO_MIGRATE)
        return;
    try {
        if (viaCli(env.DATABASE_URL)) {
            log.log('Migratsiyalar dolzarb (prisma migrate deploy)');
            return;
        }
        const prisma = new client_1.PrismaClient({ datasources: { db: { url: env.DATABASE_URL } } });
        try {
            const applied = await applyMigrationsManually(prisma);
            log.log(applied.length ? `Qo'llangan migratsiyalar: ${applied.join(', ')}` : 'Migratsiyalar dolzarb');
        }
        finally {
            await prisma.$disconnect();
        }
    }
    catch (e) {
        log.error(`Avto-migratsiya bajarilmadi: ${e.message}`);
    }
}
//# sourceMappingURL=auto-migrate.js.map