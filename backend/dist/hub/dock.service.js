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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DockService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const app_env_module_1 = require("../config/app-env.module");
const prisma_service_1 = require("../prisma/prisma.service");
const dock_time_1 = require("./dock-time");
const ACTIVE = [client_1.DockApptStatus.BOOKED, client_1.DockApptStatus.ARRIVED];
const APPT_INCLUDE = {
    hub: { select: { id: true, name: true } },
    dock: { select: { id: true, number: true, name: true } },
    bookedBy: { select: { fullName: true, phone: true, role: true } },
    intake: { select: { declaredKg: true, product: { select: { name: true } } } },
    orders: { select: { id: true, quantityKg: true, product: { select: { name: true } } } },
};
let DockService = class DockService {
    constructor(prisma, env) {
        this.prisma = prisma;
        this.env = env;
    }
    get off() { return this.env.DOCK_UTC_OFFSET_MIN; }
    brief(a) {
        return { id: a.id, status: a.status, purpose: a.purpose, hubName: a.hub.name, dockNumber: a.dock.number, dockName: a.dock.name, startsAt: a.startsAt, endsAt: a.endsAt, timeSlot: (0, dock_time_1.slotLabel)(a.startsAt, a.endsAt, this.off), date: (0, dock_time_1.localDate)(a.startsAt, this.off) };
    }
    full(a, staff) {
        return {
            ...this.brief(a), vehiclePlate: a.vehiclePlate, note: a.note, cancelReason: a.cancelReason, arrivedAt: a.arrivedAt, completedAt: a.completedAt, hubId: a.hub.id, dockId: a.dock.id,
            ...(staff && {
                bookedBy: { name: a.bookedBy.fullName, phone: a.bookedBy.phone, role: a.bookedBy.role },
                intake: a.intake ? { productName: a.intake.product.name, declaredKg: Number(a.intake.declaredKg) } : null,
                orders: a.orders.map((o) => ({ id: o.id, productName: o.product.name, quantityKg: Number(o.quantityKg) })),
            }),
            orderCount: a.orders.length,
        };
    }
    hoursOf(h) { return { slotMinutes: h.slotMinutes, openTime: (0, dock_time_1.hhmm)(h.dockOpenMin), closeTime: (0, dock_time_1.hhmm)(h.dockCloseMin) }; }
    assertStaff(user, hubId) {
        if (user.role === client_1.Role.ADMIN)
            return;
        if (user.role === client_1.Role.DISPATCHER && (!user.hubId || user.hubId === hubId))
            return;
        throw new common_1.ForbiddenException("Bu Hub rampalarini boshqarish huquqingiz yo'q");
    }
    async hubOrThrow(hubId, db = this.prisma) {
        const hub = await db.hub.findUnique({ where: { id: hubId }, include: { docks: { orderBy: { number: 'asc' } } } });
        if (!hub)
            throw new common_1.NotFoundException('Hub topilmadi');
        return hub;
    }
    async overview(hubId) {
        const hub = await this.hubOrThrow(hubId);
        return {
            hub: { id: hub.id, name: hub.name, isActive: hub.isActive, ...this.hoursOf(hub), requireDockBooking: hub.requireDockBooking },
            utcOffsetMin: this.off,
            docks: hub.docks.map((d) => ({ id: d.id, number: d.number, name: d.name, isActive: d.isActive })),
        };
    }
    async addDock(user, hubId, dto) {
        this.assertStaff(user, hubId);
        await this.hubOrThrow(hubId);
        const number = dto.number ?? ((await this.prisma.hubDock.aggregate({ where: { hubId }, _max: { number: true } }))._max.number ?? 0) + 1;
        try {
            await this.prisma.hubDock.create({ data: { hubId, number, name: dto.name || null } });
        }
        catch (e) {
            if (e instanceof client_1.Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
                throw new common_1.ConflictException(`${number}-sonli rampa allaqachon mavjud`);
            throw e;
        }
        return this.overview(hubId);
    }
    async futureActive(dockId, db = this.prisma) {
        return db.dockAppointment.count({ where: { dockId, slotLock: { not: null }, endsAt: { gt: new Date() } } });
    }
    async dockOrThrow(hubId, dockId) {
        const d = await this.prisma.hubDock.findFirst({ where: { id: dockId, hubId } });
        if (!d)
            throw new common_1.NotFoundException('Rampa topilmadi');
        return d;
    }
    async updateDock(user, hubId, dockId, dto) {
        this.assertStaff(user, hubId);
        const d = await this.dockOrThrow(hubId, dockId);
        if (dto.isActive === false && d.isActive) {
            const n = await this.futureActive(dockId);
            if (n > 0)
                throw new common_1.ConflictException(`Bu rampada ${n} ta kelgusi yozuv bor. Avval ularni bekor qiling yoki boshqa rampaga o'tkazing`);
        }
        await this.prisma.hubDock.update({ where: { id: dockId }, data: { ...(dto.name !== undefined && { name: dto.name || null }), ...(dto.isActive !== undefined && { isActive: dto.isActive }) } });
        return this.overview(hubId);
    }
    async removeDock(user, hubId, dockId) {
        this.assertStaff(user, hubId);
        await this.dockOrThrow(hubId, dockId);
        const n = await this.futureActive(dockId);
        if (n > 0)
            throw new common_1.ConflictException(`Bu rampada ${n} ta kelgusi yozuv bor. Avval ularni bekor qiling`);
        const history = await this.prisma.dockAppointment.count({ where: { dockId } });
        if (history > 0)
            await this.prisma.hubDock.update({ where: { id: dockId }, data: { isActive: false } });
        else
            await this.prisma.hubDock.delete({ where: { id: dockId } });
        return { ...(await this.overview(hubId)), removed: history === 0, deactivated: history > 0 };
    }
    async updateSettings(user, hubId, dto) {
        this.assertStaff(user, hubId);
        const hub = await this.hubOrThrow(hubId);
        const open = dto.openTime !== undefined ? (0, dock_time_1.parseHHMM)(dto.openTime) : hub.dockOpenMin;
        const close = dto.closeTime !== undefined ? (0, dock_time_1.parseHHMM)(dto.closeTime) : hub.dockCloseMin;
        const slot = dto.slotMinutes ?? hub.slotMinutes;
        if (open === null || close === null)
            throw new common_1.BadRequestException("Vaqt HH:MM ko'rinishida bo'lsin");
        if (open >= close)
            throw new common_1.BadRequestException("Ochilish vaqti yopilishdan oldin bo'lishi kerak");
        if (close - open < slot)
            throw new common_1.BadRequestException("Ish vaqti kamida bitta slotga yetishi kerak");
        const next = { slotMinutes: slot, dockOpenMin: open, dockCloseMin: close };
        const future = await this.prisma.dockAppointment.findMany({ where: { hubId, slotLock: { not: null }, endsAt: { gt: new Date() } }, select: { startsAt: true, endsAt: true } });
        const bad = future.filter((a) => !(0, dock_time_1.isOnGrid)(a.startsAt, next, this.off) || a.endsAt.getTime() - a.startsAt.getTime() !== slot * 60_000).length;
        if (bad > 0 && (dto.slotMinutes !== undefined || dto.openTime !== undefined || dto.closeTime !== undefined)) {
            const changed = slot !== hub.slotMinutes || open !== hub.dockOpenMin || close !== hub.dockCloseMin;
            if (changed)
                throw new common_1.ConflictException(`Kelgusida ${bad} ta yozuv bor: yangi jadvalga to'g'ri kelmaydi. Avval ularni bekor qiling`);
        }
        await this.prisma.hub.update({ where: { id: hubId }, data: { slotMinutes: slot, dockOpenMin: open, dockCloseMin: close, ...(dto.requireDockBooking !== undefined && { requireDockBooking: dto.requireDockBooking }) } });
        return this.overview(hubId);
    }
    checkDate(date, past) {
        if (!(0, dock_time_1.isDateStr)(date))
            throw new common_1.BadRequestException("Sana YYYY-MM-DD ko'rinishida bo'lsin");
        if (past)
            return;
        const today = (0, dock_time_1.localDate)(new Date(), this.off);
        if (date < today)
            throw new common_1.BadRequestException("O'tgan kunni tanlab bo'lmaydi");
        const max = (0, dock_time_1.localDate)(new Date(Date.now() + this.env.DOCK_MAX_DAYS_AHEAD * 86_400_000), this.off);
        if (date > max)
            throw new common_1.BadRequestException(`Rampani ko'pi bilan ${this.env.DOCK_MAX_DAYS_AHEAD} kun oldin band qilish mumkin`);
    }
    dayRange(date) {
        const from = (0, dock_time_1.localDayStart)(date, this.off);
        return { from, to: new Date(from.getTime() + 86_400_000) };
    }
    async slots(user, hubId, date) {
        this.checkDate(date, false);
        const hub = await this.hubOrThrow(hubId);
        if (!hub.isActive)
            throw new common_1.NotFoundException('Hub faol emas');
        const { from, to } = this.dayRange(date);
        const appts = await this.prisma.dockAppointment.findMany({ where: { hubId, slotLock: { not: null }, startsAt: { lt: to }, endsAt: { gt: from } }, select: { dockId: true, startsAt: true, endsAt: true, bookedById: true } });
        const grid = (0, dock_time_1.daySlots)(date, hub, this.off);
        const now = Date.now();
        const docks = hub.docks.filter((d) => d.isActive).map((d) => ({
            id: d.id, number: d.number, name: d.name,
            slots: grid.map((g) => {
                const hit = appts.find((a) => a.dockId === d.id && (0, dock_time_1.overlaps)(a.startsAt, a.endsAt, g.startsAt, g.endsAt));
                const status = g.endsAt.getTime() <= now ? 'past' : hit ? (hit.bookedById === user.id ? 'mine' : 'busy') : 'free';
                return { startsAt: g.startsAt, endsAt: g.endsAt, timeSlot: (0, dock_time_1.slotLabel)(g.startsAt, g.endsAt, this.off), status };
            }),
        }));
        const free = grid.map((g, i) => ({ startsAt: g.startsAt, timeSlot: (0, dock_time_1.slotLabel)(g.startsAt, g.endsAt, this.off), freeDocks: docks.filter((d) => d.slots[i].status === 'free').length, past: g.endsAt.getTime() <= now }));
        return { hub: { id: hub.id, name: hub.name, ...this.hoursOf(hub), requireDockBooking: hub.requireDockBooking }, date, docks, free };
    }
    async schedule(user, hubId, date) {
        this.assertStaff(user, hubId);
        this.checkDate(date, true);
        const hub = await this.hubOrThrow(hubId);
        const { from, to } = this.dayRange(date);
        const rows = await this.prisma.dockAppointment.findMany({ where: { hubId, status: { not: client_1.DockApptStatus.CANCELLED }, startsAt: { lt: to }, endsAt: { gt: from } }, include: APPT_INCLUDE, orderBy: { startsAt: 'asc' } });
        return {
            hub: { id: hub.id, name: hub.name, isActive: hub.isActive, ...this.hoursOf(hub), requireDockBooking: hub.requireDockBooking }, date, utcOffsetMin: this.off,
            openMin: hub.dockOpenMin, closeMin: hub.dockCloseMin,
            docks: hub.docks.filter((d) => d.isActive || rows.some((r) => r.dockId === d.id)).map((d) => ({ id: d.id, number: d.number, name: d.name, isActive: d.isActive })),
            appointments: rows.map((r) => ({ ...this.full(r, true), startMin: Math.round((r.startsAt.getTime() - from.getTime()) / 60_000), endMin: Math.round((r.endsAt.getTime() - from.getTime()) / 60_000) })),
        };
    }
    async mine(user) {
        const rows = await this.prisma.dockAppointment.findMany({ where: { bookedById: user.id, endsAt: { gt: new Date(Date.now() - 86_400_000) }, status: { not: client_1.DockApptStatus.CANCELLED } }, include: APPT_INCLUDE, orderBy: { startsAt: 'asc' }, take: 50 });
        return rows.map((r) => this.full(r, false));
    }
    async book(user, dto) {
        const id = await this.prisma.$transaction((tx) => this.bookTx(tx, user, { ...dto, startsAt: new Date(dto.startsAt) }));
        return this.get(user, id);
    }
    async bookTx(tx, user, dto) {
        await tx.$executeRaw `SELECT pg_advisory_xact_lock(hashtext(${'dock:' + dto.hubId}))`;
        const hub = await this.hubOrThrow(dto.hubId, tx);
        if (!hub.isActive)
            throw new common_1.NotFoundException('Hub topilmadi yoki faol emas');
        const docks = hub.docks.filter((d) => d.isActive);
        if (!docks.length)
            throw new common_1.ConflictException("Bu Hub'da hozircha rampa (darvoza) yo'q");
        if (Number.isNaN(dto.startsAt.getTime()))
            throw new common_1.BadRequestException("Vaqt noto'g'ri");
        if (!(0, dock_time_1.isOnGrid)(dto.startsAt, hub, this.off))
            throw new common_1.BadRequestException(`Vaqt slot jadvaliga mos emas (${(0, dock_time_1.hhmm)(hub.dockOpenMin)}–${(0, dock_time_1.hhmm)(hub.dockCloseMin)}, har ${hub.slotMinutes} daqiqa)`);
        const startsAt = dto.startsAt, endsAt = new Date(startsAt.getTime() + hub.slotMinutes * 60_000);
        if (endsAt.getTime() <= Date.now())
            throw new common_1.BadRequestException("Bu vaqt o'tib ketgan");
        if (startsAt.getTime() > Date.now() + this.env.DOCK_MAX_DAYS_AHEAD * 86_400_000)
            throw new common_1.BadRequestException(`Rampani ko'pi bilan ${this.env.DOCK_MAX_DAYS_AHEAD} kun oldin band qilish mumkin`);
        let intakeId = null;
        if (dto.purpose === client_1.DockPurpose.INTAKE) {
            if (!user.farmer)
                throw new common_1.ForbiddenException('Yuk topshirish uchun fermer bo\'lishingiz kerak');
            if (!dto.intakeId)
                throw new common_1.BadRequestException('Topshirish (intake) identifikatori kerak');
            const intake = await tx.hubIntake.findFirst({ where: { id: dto.intakeId, farmerId: user.farmer.id } });
            if (!intake)
                throw new common_1.NotFoundException('Topshirish topilmadi');
            if (intake.hubId !== hub.id)
                throw new common_1.BadRequestException('Topshirish boshqa Hub uchun e\'lon qilingan');
            if (intake.status !== client_1.HubIntakeStatus.ANNOUNCED)
                throw new common_1.ConflictException("Bu topshirish allaqachon ko'rib chiqilgan");
            await tx.dockAppointment.updateMany({ where: { intakeId: intake.id, slotLock: { not: null } }, data: { status: client_1.DockApptStatus.CANCELLED, slotLock: null, cancelReason: "Vaqt o'zgartirildi" } });
            await tx.dockAppointment.updateMany({ where: { intakeId: intake.id }, data: { intakeId: null } });
            intakeId = intake.id;
        }
        else {
            if (user.role !== client_1.Role.DRIVER || !user.driver)
                throw new common_1.ForbiddenException('Yuk olish uchun haydovchi bo\'lishingiz kerak');
            if (!user.driver.courierMode || user.driver.courierHubId !== hub.id)
                throw new common_1.ForbiddenException("Avval shu Hub uchun «Shahar ichi kuryeri» rejimini yoqing");
        }
        const mine = await tx.dockAppointment.findMany({ where: { bookedById: user.id, slotLock: { not: null }, endsAt: { gt: new Date() } }, select: { startsAt: true, endsAt: true } });
        if (mine.some((a) => (0, dock_time_1.overlaps)(a.startsAt, a.endsAt, startsAt, endsAt)))
            throw new common_1.ConflictException('Siz shu vaqtda boshqa rampaga yozilgansiz');
        if (mine.length >= this.env.DOCK_MAX_ACTIVE_PER_USER)
            throw new common_1.ConflictException(`Bir vaqtda ${this.env.DOCK_MAX_ACTIVE_PER_USER} tadan ortiq faol yozuv bo'lishi mumkin emas`);
        const candidates = dto.dockId ? docks.filter((d) => d.id === dto.dockId) : docks;
        if (dto.dockId && !candidates.length)
            throw new common_1.NotFoundException('Rampa topilmadi yoki faol emas');
        const busy = await tx.dockAppointment.findMany({ where: { dockId: { in: candidates.map((d) => d.id) }, slotLock: { not: null }, startsAt: { lt: endsAt }, endsAt: { gt: startsAt } }, select: { dockId: true } });
        const busyIds = new Set(busy.map((b) => b.dockId));
        const dock = candidates.find((d) => !busyIds.has(d.id));
        if (!dock)
            throw new common_1.ConflictException(dto.dockId ? 'Bu rampa shu vaqtda band' : "Shu vaqtda bo'sh rampa qolmadi. Boshqa vaqtni tanlang");
        try {
            const a = await tx.dockAppointment.create({
                data: { hubId: hub.id, dockId: dock.id, purpose: dto.purpose, startsAt, endsAt, bookedById: user.id, vehiclePlate: dto.vehiclePlate?.toUpperCase() || null, note: dto.note || null, intakeId },
                select: { id: true },
            });
            return a.id;
        }
        catch (e) {
            if (e instanceof client_1.Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
                throw new common_1.ConflictException('Bu rampa shu vaqtda band');
            throw e;
        }
    }
    async load(id) {
        const a = await this.prisma.dockAppointment.findUnique({ where: { id }, include: APPT_INCLUDE });
        if (!a)
            throw new common_1.NotFoundException('Rampa yozuvi topilmadi');
        return a;
    }
    isStaff(user, hubId) {
        return user.role === client_1.Role.ADMIN || (user.role === client_1.Role.DISPATCHER && (!user.hubId || user.hubId === hubId));
    }
    async get(user, id) {
        const a = await this.load(id);
        const staff = this.isStaff(user, a.hubId);
        if (!staff && a.bookedById !== user.id)
            throw new common_1.NotFoundException('Rampa yozuvi topilmadi');
        return this.full(a, staff);
    }
    async cancel(user, id, reason) {
        const a = await this.load(id);
        const staff = this.isStaff(user, a.hubId);
        if (!staff && a.bookedById !== user.id)
            throw new common_1.NotFoundException('Rampa yozuvi topilmadi');
        const from = staff ? ACTIVE : [client_1.DockApptStatus.BOOKED];
        const r = await this.prisma.dockAppointment.updateMany({ where: { id, status: { in: from } }, data: { status: client_1.DockApptStatus.CANCELLED, slotLock: null, cancelReason: reason || (staff ? 'Hub bekor qildi' : 'Band qiluvchi bekor qildi') } });
        if (r.count === 0)
            throw new common_1.ConflictException("Bu yozuvni endi bekor qilib bo'lmaydi");
        return this.get(user, id);
    }
    async transition(user, id, from, data, err) {
        const a = await this.load(id);
        this.assertStaff(user, a.hubId);
        const r = await this.prisma.dockAppointment.updateMany({ where: { id, status: { in: from } }, data });
        if (r.count === 0)
            throw new common_1.ConflictException(err);
        return this.get(user, id);
    }
    arrive(user, id) {
        return this.transition(user, id, [client_1.DockApptStatus.BOOKED], { status: client_1.DockApptStatus.ARRIVED, arrivedAt: new Date() }, 'Yozuv holati o\'zgargan');
    }
    complete(user, id) {
        return this.transition(user, id, ACTIVE, { status: client_1.DockApptStatus.DONE, slotLock: null, completedAt: new Date() }, 'Yozuv holati o\'zgargan');
    }
    noShow(user, id) {
        return this.transition(user, id, [client_1.DockApptStatus.BOOKED], { status: client_1.DockApptStatus.NO_SHOW, slotLock: null }, 'Faqat kutilayotgan yozuvni «kelmadi» deb belgilash mumkin');
    }
    async closeForIntake(tx, intakeId, status, reason) {
        await tx.dockAppointment.updateMany({
            where: { intakeId, slotLock: { not: null } },
            data: status === 'DONE' ? { status: client_1.DockApptStatus.DONE, slotLock: null, completedAt: new Date() } : { status: client_1.DockApptStatus.CANCELLED, slotLock: null, cancelReason: reason || 'Topshirish bekor qilindi' },
        });
    }
    async attachPickup(tx, p) {
        const hub = await tx.hub.findUniqueOrThrow({ where: { id: p.hubId }, select: { requireDockBooking: true } });
        const now = Date.now(), grace = this.env.DOCK_GRACE_MIN * 60_000;
        const inWindow = (a) => a.startsAt.getTime() - grace <= now && now <= a.endsAt.getTime() + grace;
        let appt = null;
        if (p.appointmentId) {
            appt = await tx.dockAppointment.findFirst({ where: { id: p.appointmentId, bookedById: p.userId, hubId: p.hubId, purpose: client_1.DockPurpose.PICKUP, status: { in: ACTIVE } } });
            if (!appt)
                throw new common_1.NotFoundException('Rampa yozuvi topilmadi yoki faol emas');
        }
        else {
            const mine = await tx.dockAppointment.findMany({ where: { bookedById: p.userId, hubId: p.hubId, purpose: client_1.DockPurpose.PICKUP, status: { in: ACTIVE } }, orderBy: { startsAt: 'asc' } });
            appt = mine.find(inWindow) ?? null;
        }
        if (hub.requireDockBooking) {
            if (!appt)
                throw new common_1.ConflictException("Bu Hub'dan yuk olish uchun avval rampa va vaqtni band qiling");
            if (!inWindow(appt))
                throw new common_1.ConflictException(now < appt.startsAt.getTime() ? "Rampa vaqtingiz hali kelmadi. Belgilangan vaqtda keling" : "Rampa vaqtingiz o'tib ketgan. Yangi vaqt band qiling");
        }
        if (!appt)
            return null;
        const attached = await tx.localOrder.count({ where: { pickupApptId: appt.id } });
        if (attached + (p.addCount ?? 1) > p.maxOrders)
            throw new common_1.ConflictException(`Bitta rampa yozuvida ${p.maxOrders} tadan ortiq buyurtma olinmaydi`);
        if (appt.status === client_1.DockApptStatus.BOOKED)
            await tx.dockAppointment.updateMany({ where: { id: appt.id, status: client_1.DockApptStatus.BOOKED }, data: { status: client_1.DockApptStatus.ARRIVED, arrivedAt: new Date() } });
        return appt.id;
    }
};
exports.DockService = DockService;
exports.DockService = DockService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, Object])
], DockService);
//# sourceMappingURL=dock.service.js.map