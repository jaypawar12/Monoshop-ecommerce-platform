import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import { readDB, writeDB, type StoredUser } from './db.js';
import {
  AREAS,
  WEEK_DAYS,
  type Area,
  type AreaCycleSummary,
  type AreaSchedule,
  type AreaScheduleStatus,
  type Product,
  type Order,
  type OrderStatus,
  type ScheduleOverride,
  type UserApprovalStatus,
  type UserRole,
  type WeekDay,
} from '@mono/types';

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

const VALID_STATUSES: OrderStatus[] = [
  'PENDING',
  'ACCEPTED',
  'PACKAGING',
  'DISPATCHING',
  'IN_TRANSIT',
  'DELIVERED',
  'CANCELLED',
];

const VALID_USER_STATUSES: UserApprovalStatus[] = [
  'PENDING_ADMIN',
  'PENDING_HANDLER',
  'APPROVED',
  'REJECTED_ADMIN',
  'REJECTED_HANDLER',
];

const VALID_USER_ROLES: UserRole[] = [
  'USER',
  'COMMUNITY_HANDLER',
  'ADMIN',
  'SUPER_ADMIN',
];

const ONLINE_WINDOW_MS = 2 * 60 * 1000; // 2 minutes

function isValidArea(val: unknown): val is Area {
  return typeof val === 'string' && (AREAS as readonly string[]).includes(val);
}

function isAdminTier(role?: UserRole): boolean {
  return role === 'ADMIN' || role === 'SUPER_ADMIN';
}

function timeToMinutes(timeStr: string): number {
  const [h, m] = String(timeStr || '00:00').split(':').map(Number);
  const hh = Number.isFinite(h) ? Math.min(23, Math.max(0, h)) : 0;
  const mm = Number.isFinite(m) ? Math.min(59, Math.max(0, m)) : 0;
  return hh * 60 + mm;
}

function getDayLabel(day: WeekDay): string {
  return WEEK_DAYS.find(d => d.value === day)?.label ?? 'Day';
}

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatShortDate(d: Date): string {
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function getCycleInfoForArea(
  area: Area,
  schedule: AreaSchedule | null,
  refDate = new Date()
): { cycleId: string; cycleLabel: string; startAt: number; endAt: number } {
  const useSched = Boolean(schedule && schedule.enabled);
  const startDay = useSched ? schedule!.startDay : 1; // Monday
  const startMins = useSched ? timeToMinutes(schedule!.startTime) : 0;
  const endDay = useSched ? schedule!.endDay : 0; // Sunday
  const endMins = useSched ? timeToMinutes(schedule!.endTime) : 23 * 60 + 59;

  const refDay = refDate.getDay();
  const refMins = refDate.getHours() * 60 + refDate.getMinutes();

  let daysSinceStart = (refDay - startDay + 7) % 7;
  if (daysSinceStart === 0 && refMins < startMins) {
    daysSinceStart = 7;
  }

  const startDate = new Date(refDate);
  startDate.setDate(refDate.getDate() - daysSinceStart);
  startDate.setHours(Math.floor(startMins / 60), startMins % 60, 0, 0);

  let spanDays = (endDay - startDay + 7) % 7;
  if (spanDays === 0 && endMins < startMins) {
    spanDays = 7;
  }

  const endDate = new Date(startDate);
  endDate.setDate(startDate.getDate() + spanDays);
  endDate.setHours(Math.floor(endMins / 60), endMins % 60, 59, 999);

  const cycleId = `${area}_${toDateKey(startDate)}_to_${toDateKey(endDate)}`;
  const cycleLabel = `${formatShortDate(startDate)} – ${formatShortDate(endDate)}`;
  return {
    cycleId,
    cycleLabel,
    startAt: startDate.getTime(),
    endAt: endDate.getTime(),
  };
}

function evaluateAreaSchedule(
  area: Area,
  schedule: AreaSchedule | null,
  now = new Date()
): AreaScheduleStatus {
  if (!schedule || !schedule.enabled) {
    return {
      area,
      isOpen: true,
      reason: 'Ordering is open all week.',
      schedule: schedule ?? null,
    };
  }

  if (schedule.override === 'FORCE_OPEN') {
    return {
      area,
      isOpen: true,
      reason: 'Manually opened by Community Handler.',
      schedule,
    };
  }

  if (schedule.override === 'FORCE_CLOSED') {
    return {
      area,
      isOpen: false,
      reason: `Ordering for ${area} is temporarily closed by your Community Handler.`,
      schedule,
    };
  }

  const start = schedule.startDay * 1440 + timeToMinutes(schedule.startTime);
  const end = schedule.endDay * 1440 + timeToMinutes(schedule.endTime);
  const curr = now.getDay() * 1440 + now.getHours() * 60 + now.getMinutes();

  const isOpen =
    start <= end ? curr >= start && curr <= end : curr >= start || curr <= end;

  if (isOpen) {
    return {
      area,
      isOpen: true,
      reason: `Orders open until ${getDayLabel(schedule.endDay)} at ${schedule.endTime}.`,
      schedule,
    };
  }

  return {
    area,
    isOpen: false,
    reason: `Ordering for ${area} is closed right now. Window opens ${getDayLabel(schedule.startDay)} at ${schedule.startTime} (until ${getDayLabel(schedule.endDay)} ${schedule.endTime}).`,
    schedule,
  };
}

function normalizeApprovalStatus(status?: string): UserApprovalStatus {
  if (status === 'APPROVED') return 'APPROVED';
  if (status === 'PENDING_HANDLER') return 'PENDING_HANDLER';
  if (status === 'REJECTED_HANDLER') return 'REJECTED_HANDLER';
  if (status === 'REJECTED' || status === 'REJECTED_ADMIN') {
    return 'REJECTED_ADMIN';
  }
  return 'PENDING_ADMIN';
}

function findHandlerForArea(users: StoredUser[], area?: Area) {
  if (!area) return null;
  return (
    users.find(
      u => (u.role ?? 'USER') === 'COMMUNITY_HANDLER' && u.area === area
    ) ?? null
  );
}

function syncAreaAssignments(users: StoredUser[]) {
  for (const u of users) {
    const role: UserRole = u.role ?? 'USER';
    if (role !== 'USER') {
      u.assignedHandlerId = null;
      u.assignedHandlerName = null;
      continue;
    }

    const st = normalizeApprovalStatus(u.approvalStatus);
    if (st === 'PENDING_ADMIN' || st === 'REJECTED_ADMIN') {
      u.assignedHandlerId = null;
      u.assignedHandlerName = null;
      continue;
    }

    const existingHandler = u.assignedHandlerId
      ? users.find(
          h => h.id === u.assignedHandlerId && (h.role ?? 'USER') === 'COMMUNITY_HANDLER'
        )
      : null;

    if (existingHandler) {
      u.assignedHandlerName = existingHandler.name;
    } else {
      const areaHandler = findHandlerForArea(users, u.area);
      u.assignedHandlerId = areaHandler ? areaHandler.id : null;
      u.assignedHandlerName = areaHandler ? areaHandler.name : null;
    }
  }
}

function toPublicUser(user: StoredUser, users: StoredUser[]) {
  const { passwordHash: _removed, ...pub } = user;
  const lastSeenAt = pub.lastSeenAt ?? null;
  const role: UserRole = pub.role ?? 'USER';
  const approvalStatus: UserApprovalStatus =
    role === 'USER'
      ? normalizeApprovalStatus(pub.approvalStatus)
      : 'APPROVED';

  let assignedHandlerId: string | null = pub.assignedHandlerId ?? null;
  let assignedHandlerName: string | null = pub.assignedHandlerName ?? null;

  if (role === 'USER' && assignedHandlerId) {
    const matched = users.find(
      h => h.id === assignedHandlerId && (h.role ?? 'USER') === 'COMMUNITY_HANDLER'
    );
    if (matched) {
      assignedHandlerName = matched.name;
    } else {
      assignedHandlerId = null;
      assignedHandlerName = null;
    }
  } else if (role !== 'USER') {
    assignedHandlerId = null;
    assignedHandlerName = null;
  }

  return {
    ...pub,
    role,
    approvalStatus,
    assignedHandlerId,
    assignedHandlerName,
    lastSeenAt,
    isOnline:
      typeof lastSeenAt === 'number' && Date.now() - lastSeenAt <= ONLINE_WINDOW_MS,
  };
}

// ---------- AUTH ----------
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const hashBuffer = crypto.scryptSync(password, salt, 64);
  const keyBuffer = Buffer.from(key, 'hex');
  if (hashBuffer.length !== keyBuffer.length) return false;
  return crypto.timingSafeEqual(hashBuffer, keyBuffer);
}

app.post('/auth/signup', async (req, res) => {
  const { name, email, phone, password, area } = req.body ?? {};
  const cleanName = String(name ?? '').trim();
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const cleanPhone = String(phone ?? '').trim();
  const cleanPass = String(password ?? '');

  if (!cleanName || !cleanEmail || !cleanPhone || cleanPass.length < 6) {
    return res.status(400).json({
      ok: false,
      message: 'Please fill all fields (password must be at least 6 characters).',
    });
  }

  if (!isValidArea(area)) {
    return res.status(400).json({
      ok: false,
      message: 'Please select a valid area.',
    });
  }

  const db = await readDB();
  db.users = db.users ?? [];

  if (db.users.some(u => u.email.toLowerCase() === cleanEmail)) {
    return res.status(409).json({
      ok: false,
      message: 'An account with this email already exists.',
    });
  }

  const newUser: StoredUser = {
    id: 'u_' + Date.now(),
    name: cleanName,
    email: cleanEmail,
    phone: cleanPhone,
    area,
    role: 'USER',
    assignedHandlerId: null,
    assignedHandlerName: null,
    approvalStatus: 'PENDING_ADMIN',
    rejectedBy: null,
    passwordHash: hashPassword(cleanPass),
    lastSeenAt: null,
    createdAt: Date.now(),
  };

  db.users.push(newUser);
  await writeDB(db);

  res.status(201).json({
    ok: true,
    pendingApproval: true,
    message:
      'Signup request sent! Admin will review your account and assign a Community Handler shortly.',
    user: toPublicUser(newUser, db.users),
  });
});

// User Storefront Login (USER + COMMUNITY_HANDLER)
app.post('/auth/user-login', async (req, res) => {
  const { email, password } = req.body ?? {};
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const cleanPass = String(password ?? '');

  if (!cleanEmail || !cleanPass) {
    return res.status(400).json({
      ok: false,
      message: 'Email and password are required.',
    });
  }

  const db = await readDB();
  db.users = db.users ?? [];
  const user = db.users.find(u => u.email.toLowerCase() === cleanEmail);

  if (!user || !verifyPassword(cleanPass, user.passwordHash)) {
    return res.status(401).json({
      ok: false,
      message: 'Invalid email or password.',
    });
  }

  user.role = user.role ?? 'USER';
  user.approvalStatus =
    user.role === 'USER'
      ? normalizeApprovalStatus(user.approvalStatus)
      : 'APPROVED';
  user.lastSeenAt = Date.now();
  await writeDB(db);

  res.json({ ok: true, user: toPublicUser(user, db.users) });
});

// Admin Panel Login (ADMIN + SUPER_ADMIN ONLY)
app.post('/auth/login', async (req, res) => {
  const { email, password } = req.body ?? {};
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const cleanPass = String(password ?? '');

  if (cleanEmail === 'admin@shop.com' && cleanPass === 'admin123') {
    return res.json({
      ok: true,
      email: cleanEmail,
      role: 'SUPER_ADMIN' as UserRole,
      area: null,
      name: 'Super Admin',
    });
  }

  const db = await readDB();
  db.users = db.users ?? [];
  const user = db.users.find(u => u.email.toLowerCase() === cleanEmail);
  const role: UserRole = user?.role ?? 'USER';

  if (
    user &&
    isAdminTier(role) &&
    verifyPassword(cleanPass, user.passwordHash)
  ) {
    return res.json({
      ok: true,
      id: user.id,
      name: user.name,
      email: user.email,
      role,
      area: user.area ?? null,
    });
  }

  return res.status(401).json({
    ok: false,
    message: 'Only Admin or Super Admin accounts can log in here.',
  });
});

// ---------- USERS MANAGEMENT (ADMIN + SUPER_ADMIN + HANDLER PORTAL) ----------
app.get('/admin/users', async (req, res) => {
  const db = await readDB();
  const list = db.users ?? [];
  const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const areaFilter = typeof req.query.area === 'string' ? req.query.area.trim() : '';
  const roleFilter = typeof req.query.role === 'string' ? req.query.role.trim() : '';
  const stageFilter = typeof req.query.stage === 'string' ? req.query.stage.trim() : '';

  let users = list.map(u => toPublicUser(u, list));

  if (stageFilter === 'handler') {
    users = users.filter(
      u =>
        u.approvalStatus === 'PENDING_HANDLER' ||
        u.approvalStatus === 'APPROVED' ||
        u.approvalStatus === 'REJECTED_HANDLER'
    );
  }
  if (statusFilter && VALID_USER_STATUSES.includes(statusFilter as UserApprovalStatus)) {
    users = users.filter(u => u.approvalStatus === statusFilter);
  }
  if (areaFilter && isValidArea(areaFilter)) {
    users = users.filter(u => u.area === areaFilter);
  }
  if (roleFilter && VALID_USER_ROLES.includes(roleFilter as UserRole)) {
    users = users.filter(u => u.role === roleFilter);
  }

  users.sort((a, b) => b.createdAt - a.createdAt);
  res.json(users);
});

app.patch('/admin/users/:id/approval', async (req, res) => {
  const db = await readDB();
  db.users = db.users ?? [];
  const user = db.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ ok: false, message: 'User not found' });

  const {
    status,
    actorRole,
    actorArea,
    actorEmail,
    assignedHandlerId,
    assignedHandlerName,
  } = req.body ?? {};

  const targetRole: UserRole = user.role ?? 'USER';

  if (actorRole !== 'COMMUNITY_HANDLER' && !isAdminTier(actorRole)) {
    return res.status(403).json({ ok: false, message: 'Unauthorized action.' });
  }

  // STEP 2: COMMUNITY_HANDLER
  if (actorRole === 'COMMUNITY_HANDLER') {
    if (targetRole !== 'USER' || user.area !== actorArea) {
      return res.status(403).json({
        ok: false,
        message: 'You can only approve or reject users in your assigned area.',
      });
    }

    const currentStatus = normalizeApprovalStatus(user.approvalStatus);
    if (currentStatus === 'PENDING_ADMIN' || currentStatus === 'REJECTED_ADMIN') {
      return res.status(403).json({
        ok: false,
        message: 'Admin must accept and assign this user before you can review.',
      });
    }

    if (status === 'APPROVED') {
      user.approvalStatus = 'APPROVED';
      user.handlerApprovedBy = actorEmail || 'COMMUNITY_HANDLER';
      user.handlerApprovedAt = Date.now();
      user.rejectedBy = null;
    } else if (status === 'REJECTED_HANDLER') {
      user.approvalStatus = 'REJECTED_HANDLER';
      user.rejectedBy = 'COMMUNITY_HANDLER';
    } else {
      return res.status(400).json({ ok: false, message: 'Invalid approval status' });
    }

    await writeDB(db);
    return res.json({ ok: true, user: toPublicUser(user, db.users) });
  }

  // STEP 1: ADMIN / SUPER_ADMIN
  if (actorRole !== 'SUPER_ADMIN' && isAdminTier(targetRole)) {
    return res.status(403).json({
      ok: false,
      message: 'Only Super Admin can manage Admin or Super Admin accounts.',
    });
  }

  if (status === 'PENDING_HANDLER') {
    const handlerId = assignedHandlerId || user.assignedHandlerId;
    if (!handlerId) {
      return res.status(400).json({
        ok: false,
        message: 'Please assign a Community Handler before accepting.',
      });
    }

    const handler = db.users.find(
      u => u.id === handlerId && (u.role ?? 'USER') === 'COMMUNITY_HANDLER'
    );
    if (!handler) {
      return res.status(400).json({
        ok: false,
        message: 'Selected Community Handler not found.',
      });
    }

    user.assignedHandlerId = handler.id;
    user.assignedHandlerName = assignedHandlerName || handler.name;
    if (handler.area) user.area = handler.area;
    user.approvalStatus = 'PENDING_HANDLER';
    user.adminApprovedBy = actorEmail || actorRole;
    user.adminApprovedAt = Date.now();
    user.rejectedBy = null;
  } else if (status === 'REJECTED_ADMIN') {
    user.approvalStatus = 'REJECTED_ADMIN';
    user.rejectedBy = 'ADMIN';
  } else {
    return res.status(400).json({
      ok: false,
      message:
        'Admin can accept & assign a handler (PENDING_HANDLER) or reject (REJECTED_ADMIN). Final approval is done by the Community Handler.',
    });
  }

  await writeDB(db);
  res.json({ ok: true, user: toPublicUser(user, db.users) });
});

app.patch('/admin/users/:id/role', async (req, res) => {
  const db = await readDB();
  db.users = db.users ?? [];
  const user = db.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ ok: false, message: 'User not found' });

  const { role, actorRole } = req.body ?? {};
  if (!VALID_USER_ROLES.includes(role)) {
    return res.status(400).json({
      ok: false,
      message: 'Invalid role. Use USER, COMMUNITY_HANDLER, ADMIN, or SUPER_ADMIN.',
    });
  }

  const targetRole: UserRole = user.role ?? 'USER';

  if (actorRole !== 'SUPER_ADMIN') {
    if (isAdminTier(role)) {
      return res.status(403).json({
        ok: false,
        message: 'Only Super Admin can assign Admin or Super Admin roles.',
      });
    }
    if (isAdminTier(targetRole)) {
      return res.status(403).json({
        ok: false,
        message: 'Only Super Admin can modify Admin or Super Admin accounts.',
      });
    }
  }

  user.role = role;
  if (role === 'COMMUNITY_HANDLER' || isAdminTier(role)) {
    user.approvalStatus = 'APPROVED';
    user.rejectedBy = null;
  }

  syncAreaAssignments(db.users);
  await writeDB(db);

  res.json({ ok: true, user: toPublicUser(user, db.users) });
});

app.patch('/admin/users/:id/area', async (req, res) => {
  const db = await readDB();
  db.users = db.users ?? [];
  const user = db.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ ok: false, message: 'User not found' });

  const { area, actorRole } = req.body ?? {};
  if (!isValidArea(area)) {
    return res.status(400).json({
      ok: false,
      message: 'Invalid area.',
    });
  }

  const targetRole: UserRole = user.role ?? 'USER';
  if (actorRole !== 'SUPER_ADMIN' && isAdminTier(targetRole)) {
    return res.status(403).json({
      ok: false,
      message: 'Only Super Admin can modify Admin or Super Admin accounts.',
    });
  }

  user.area = area;
  syncAreaAssignments(db.users);
  await writeDB(db);

  res.json({ ok: true, user: toPublicUser(user, db.users) });
});

app.post('/admin/create-admin', async (req, res) => {
  const { name, email, phone, password, area, role, actorRole } = req.body ?? {};

  if (actorRole !== 'SUPER_ADMIN') {
    return res.status(403).json({
      ok: false,
      message: 'Only Super Admin can create new Admin accounts.',
    });
  }

  const cleanName = String(name ?? '').trim();
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const cleanPhone = String(phone ?? '').trim();
  const cleanPass = String(password ?? '');
  const nextRole: UserRole = role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'ADMIN';

  if (!cleanName || !cleanEmail || !cleanPhone || cleanPass.length < 6) {
    return res.status(400).json({
      ok: false,
      message: 'Please fill all fields (password must be at least 6 characters).',
    });
  }

  if (area && !isValidArea(area)) {
    return res.status(400).json({
      ok: false,
      message: 'Please select a valid area.',
    });
  }

  const db = await readDB();
  db.users = db.users ?? [];

  if (db.users.some(u => u.email.toLowerCase() === cleanEmail)) {
    return res.status(409).json({
      ok: false,
      message: 'An account with this email already exists.',
    });
  }

  const newAdmin: StoredUser = {
    id: 'u_' + Date.now(),
    name: cleanName,
    email: cleanEmail,
    phone: cleanPhone,
    area: area || undefined,
    role: nextRole,
    assignedHandlerId: null,
    assignedHandlerName: null,
    approvalStatus: 'APPROVED',
    passwordHash: hashPassword(cleanPass),
    lastSeenAt: null,
    createdAt: Date.now(),
  };

  db.users.push(newAdmin);
  await writeDB(db);

  res.status(201).json({
    ok: true,
    user: toPublicUser(newAdmin, db.users),
  });
});

// ---------- AREA SCHEDULES (WEEKLY SHOPPING WINDOW & CYCLES) ----------
app.get('/area-schedules', async (_req, res) => {
  const db = await readDB();
  res.json(db.areaSchedules ?? []);
});

app.get('/area-schedules/:area/status', async (req, res) => {
  const area = decodeURIComponent(req.params.area);
  if (!isValidArea(area)) {
    return res.status(400).json({ ok: false, message: 'Invalid area.' });
  }
  const db = await readDB();
  const schedule = (db.areaSchedules ?? []).find(s => s.area === area) ?? null;
  res.json(evaluateAreaSchedule(area, schedule));
});

app.get('/area-schedules/:area/cycles', async (req, res) => {
  const area = decodeURIComponent(req.params.area);
  if (!isValidArea(area)) {
    return res.status(400).json({ ok: false, message: 'Invalid area.' });
  }

  const db = await readDB();
  const schedule = (db.areaSchedules ?? []).find(s => s.area === area) ?? null;
  const areaPhones = new Set(
    (db.users ?? [])
      .filter(u => u.area === area)
      .map(u => String(u.phone ?? '').replace(/\D/g, ''))
      .filter(Boolean)
  );

  const map = new Map<string, AreaCycleSummary>();

  for (const order of db.orders) {
    const cleanPhone = String(order.phone ?? '').replace(/\D/g, '');
    const belongsToArea =
      order.area === area || (!order.area && cleanPhone && areaPhones.has(cleanPhone));
    if (!belongsToArea) continue;

    const info = getCycleInfoForArea(area, schedule, new Date(order.createdAt));
    const cycleId = order.cycleId || info.cycleId;
    const cycleLabel = order.cycleLabel || info.cycleLabel;

    let summary = map.get(cycleId);
    if (!summary) {
      summary = {
        cycleId,
        cycleLabel,
        area,
        orderCount: 0,
        cancelledCount: 0,
        totalRevenue: 0,
        totalItems: 0,
        startAt: info.startAt,
        endAt: info.endAt,
        orders: [],
      };
      map.set(cycleId, summary);
    }

    summary.orders.push(order);
    summary.orderCount += 1;
    if (order.status === 'CANCELLED') {
      summary.cancelledCount += 1;
    } else {
      summary.totalRevenue += Number(order.total ?? 0);
      summary.totalItems += (order.items ?? []).reduce(
        (sum, item) => sum + Number(item.qty ?? 0),
        0
      );
    }
  }

  const result = Array.from(map.values())
    .map(c => ({
      ...c,
      orders: c.orders.sort((a, b) => b.createdAt - a.createdAt),
    }))
    .sort((a, b) => b.startAt - a.startAt);

  res.json(result);
});

app.put('/area-schedules/:area', async (req, res) => {
  const area = decodeURIComponent(req.params.area);
  if (!isValidArea(area)) {
    return res.status(400).json({ ok: false, message: 'Invalid area.' });
  }

  const {
    enabled,
    startDay,
    startTime,
    endDay,
    endTime,
    override,
    actorRole,
    actorArea,
    actorEmail,
  } = req.body ?? {};

  const allowedHandler =
    actorRole === 'COMMUNITY_HANDLER' && actorArea === area;
  if (!allowedHandler && !isAdminTier(actorRole)) {
    return res.status(403).json({
      ok: false,
      message: 'Only the assigned Community Handler or Admin can update this schedule.',
    });
  }

  const validDays: WeekDay[] = [0, 1, 2, 3, 4, 5, 6];
  const validOverrides: ScheduleOverride[] = ['AUTO', 'FORCE_OPEN', 'FORCE_CLOSED'];

  const sDay = Number(startDay) as WeekDay;
  const eDay = Number(endDay) as WeekDay;
  if (!validDays.includes(sDay) || !validDays.includes(eDay)) {
    return res.status(400).json({ ok: false, message: 'Invalid day selected.' });
  }

  const nextSchedule: AreaSchedule = {
    area,
    enabled: Boolean(enabled),
    startDay: sDay,
    startTime:
      typeof startTime === 'string' && /^\d{2}:\d{2}$/.test(startTime)
        ? startTime
        : '09:00',
    endDay: eDay,
    endTime:
      typeof endTime === 'string' && /^\d{2}:\d{2}$/.test(endTime)
        ? endTime
        : '20:00',
    override: validOverrides.includes(override) ? override : 'AUTO',
    updatedBy: actorEmail ?? actorRole ?? null,
    updatedAt: Date.now(),
  };

  const db = await readDB();
  db.areaSchedules = db.areaSchedules ?? [];
  const idx = db.areaSchedules.findIndex(s => s.area === area);
  if (idx >= 0) db.areaSchedules[idx] = nextSchedule;
  else db.areaSchedules.push(nextSchedule);

  await writeDB(db);

  res.json({
    ok: true,
    schedule: nextSchedule,
    status: evaluateAreaSchedule(area, nextSchedule),
  });
});

// ---------- PRODUCTS ----------
app.get('/products', async (_req, res) => {
  const db = await readDB();
  res.json(db.products);
});

app.get('/products/:id', async (req, res) => {
  const db = await readDB();
  const p = db.products.find(p => p.id === req.params.id);
  if (!p) return res.status(404).json({ message: 'Not found' });
  res.json(p);
});

app.post('/products', async (req, res) => {
  const db = await readDB();
  const body = req.body ?? {};
  const product: Product = {
    id: 'p_' + Date.now(),
    name: body.name,
    price: Number(body.price),
    category: body.category,
    imageUrl:
      body.imageUrl ||
      `https://placehold.co/300x300?text=${encodeURIComponent(body.name ?? 'Product')}`,
    stock: Number(body.stock ?? 0),
    description: body.description ?? '',
    createdAt: Date.now(),
  };
  db.products.unshift(product);
  await writeDB(db);
  res.json(product);
});

app.put('/products/:id', async (req, res) => {
  const db = await readDB();
  const idx = db.products.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ message: 'Not found' });

  const body = req.body ?? {};
  db.products[idx] = {
    ...db.products[idx],
    ...body,
    id: db.products[idx].id,
    price: body.price !== undefined ? Number(body.price) : db.products[idx].price,
    stock: body.stock !== undefined ? Number(body.stock) : db.products[idx].stock,
  };
  await writeDB(db);
  res.json(db.products[idx]);
});

app.delete('/products/:id', async (req, res) => {
  const db = await readDB();
  const before = db.products.length;
  db.products = db.products.filter(p => p.id !== req.params.id);
  await writeDB(db);
  res.json({ ok: true, deleted: before - db.products.length });
});

// ---------- ORDERS ----------
app.get('/orders', async (req, res) => {
  const db = await readDB();
  const rawPhone = typeof req.query.phone === 'string' ? req.query.phone.trim() : '';

  let orders = [...db.orders].sort((a, b) => b.createdAt - a.createdAt);

  if (rawPhone) {
    const cleanQuery = rawPhone.replace(/\D/g, '');
    orders = orders.filter(o =>
      (o.phone ?? '').replace(/\D/g, '').includes(cleanQuery)
    );
  }

  res.json(orders);
});

app.get('/orders/:id', async (req, res) => {
  const db = await readDB();
  const order = db.orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });
  res.json(order);
});

app.post('/orders', async (req, res) => {
  const db = await readDB();
  const body = req.body ?? {};

  // 2-step approval guard for shoppers
  const cleanPhone = String(body.phone ?? '').replace(/\D/g, '');
  const shopper = (db.users ?? []).find(
    u =>
      (body.userId && u.id === body.userId) ||
      (cleanPhone && u.phone.replace(/\D/g, '') === cleanPhone)
  );
  if (shopper && (shopper.role ?? 'USER') === 'USER') {
    const status = normalizeApprovalStatus(shopper.approvalStatus);
    if (status !== 'APPROVED') {
      return res.status(403).json({
        ok: false,
        message:
          status === 'PENDING_HANDLER'
            ? 'Waiting for Community Handler approval before placing an order.'
            : 'Both Admin and Community Handler approval are required before placing an order.',
      });
    }

    // Weekly shopping window guard for shopper's area
    if (shopper.area) {
      const areaSchedule =
        (db.areaSchedules ?? []).find(s => s.area === shopper.area) ?? null;
      const scheduleStatus = evaluateAreaSchedule(shopper.area, areaSchedule);
      if (!scheduleStatus.isOpen) {
        return res.status(403).json({
          ok: false,
          message: scheduleStatus.reason,
        });
      }
    }
  }

  const items = Array.isArray(body.items) ? body.items : [];

  for (const item of items) {
    const product = db.products.find(p => p.id === item.productId);
    if (product) {
      product.stock = Math.max(0, product.stock - Number(item.qty ?? 0));
    }
  }

  const now = Date.now();
  const orderArea: Area | undefined =
    shopper?.area && isValidArea(shopper.area)
      ? shopper.area
      : isValidArea(body.area)
        ? body.area
        : undefined;
  const orderAreaSchedule = orderArea
    ? (db.areaSchedules ?? []).find(s => s.area === orderArea) ?? null
    : null;
  const cycleInfo = orderArea
    ? getCycleInfoForArea(orderArea, orderAreaSchedule, new Date(now))
    : null;

  const order: Order = {
    id: 'ord_' + now,
    customerName: body.customerName,
    phone: body.phone,
    address: body.address,
    area: orderArea,
    cycleId: cycleInfo?.cycleId,
    cycleLabel: cycleInfo?.cycleLabel,
    items: body.items,
    total: Number(body.total),
    status: 'PENDING',
    statusHistory: [{ status: 'PENDING', timestamp: now }],
    createdAt: now,
  };

  db.orders.unshift(order);
  await writeDB(db);
  res.json(order);
});

app.patch('/orders/:id/status', async (req, res) => {
  const db = await readDB();
  const order = db.orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });

  const { status } = req.body ?? {};
  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({ message: 'Invalid status' });
  }

  const prevStatus = order.status;
  if (!order.statusHistory) {
    order.statusHistory = [{ status: order.status, timestamp: order.createdAt }];
  }
  if (prevStatus !== status) {
    order.statusHistory.push({ status, timestamp: Date.now() });
  }

  if (prevStatus !== 'CANCELLED' && status === 'CANCELLED') {
    for (const item of order.items) {
      const product = db.products.find(p => p.id === item.productId);
      if (product) {
        product.stock = Number(product.stock ?? 0) + Number(item.qty ?? 0);
      }
    }
  }

  order.status = status;
  await writeDB(db);
  res.json(order);
});

app.post('/orders/:id/cancel', async (req, res) => {
  const db = await readDB();
  const order = db.orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });

  const current = (order.status as string) === 'CONFIRMED' ? 'ACCEPTED' : order.status;
  if (current !== 'PENDING' && current !== 'ACCEPTED') {
    return res.status(400).json({
      message: 'Order can only be cancelled before packaging starts.',
    });
  }

  if (!order.statusHistory) {
    order.statusHistory = [{ status: order.status, timestamp: order.createdAt }];
  }
  order.statusHistory.push({ status: 'CANCELLED', timestamp: Date.now() });

  for (const item of order.items) {
    const product = db.products.find(p => p.id === item.productId);
    if (product) {
      product.stock = Number(product.stock ?? 0) + Number(item.qty ?? 0);
    }
  }

  order.status = 'CANCELLED';
  await writeDB(db);
  res.json(order);
});

// ---------- CATEGORIES ----------
app.get('/categories', async (_req, res) => {
  const db = await readDB();
  res.json(db.categories ?? []);
});

app.post('/categories', async (req, res) => {
  const db = await readDB();
  const name = String(req.body?.name ?? '').trim();
  if (!name) return res.status(400).json({ message: 'Category name is required' });

  const list = db.categories ?? [];
  const exists = list.some(c => c.toLowerCase() === name.toLowerCase());
  if (exists) return res.status(400).json({ message: 'Category already exists' });

  list.push(name);
  db.categories = list;
  await writeDB(db);
  res.json(list);
});

app.delete('/categories/:name', async (req, res) => {
  const db = await readDB();
  const target = decodeURIComponent(req.params.name);
  const usedCount = db.products.filter(p => p.category === target).length;

  if (usedCount > 0) {
    return res.status(400).json({
      message: `Cannot delete "${target}" — ${usedCount} product(s) use this category.`,
    });
  }

  db.categories = (db.categories ?? []).filter(c => c !== target);
  await writeDB(db);
  res.json(db.categories);
});

// ---------- USERS ----------
app.get('/users/:id', async (req, res) => {
  const db = await readDB();
  const list = db.users ?? [];
  const user = list.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ ok: false, message: 'User not found' });

  res.json({ ok: true, user: toPublicUser(user, list) });
});

app.post('/users/:id/reapply', async (req, res) => {
  const db = await readDB();
  db.users = db.users ?? [];
  const user = db.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ ok: false, message: 'User not found' });

  const note = String(req.body?.note ?? '').trim();
  if (!note) {
    return res.status(400).json({
      ok: false,
      message: 'Please enter a short description before submitting.',
    });
  }

  const prevStatus = normalizeApprovalStatus(user.approvalStatus);
  user.approvalStatus =
    prevStatus === 'REJECTED_HANDLER' ? 'PENDING_HANDLER' : 'PENDING_ADMIN';
  user.rejectedBy = null;
  user.approvalNote = note;
  await writeDB(db);

  res.json({
    ok: true,
    message:
      user.approvalStatus === 'PENDING_HANDLER'
        ? 'Request resubmitted to your Community Handler for review.'
        : 'Request resubmitted to Admin for review.',
    user: toPublicUser(user, db.users),
  });
});

app.post('/users/:id/heartbeat', async (req, res) => {
  const db = await readDB();
  db.users = db.users ?? [];
  const user = db.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ ok: false, message: 'User not found' });

  user.lastSeenAt = Date.now();
  await writeDB(db);
  res.json({ ok: true, lastSeenAt: user.lastSeenAt });
});

app.put('/users/:id', async (req, res) => {
  const db = await readDB();
  db.users = db.users ?? [];
  const user = db.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ ok: false, message: 'User not found' });

  const { name, phone, address, area } = req.body ?? {};
  if (name !== undefined) user.name = String(name).trim() || user.name;
  if (phone !== undefined) user.phone = String(phone).trim() || user.phone;
  if (address !== undefined) user.address = String(address).trim();
  if (area !== undefined) {
    if (!isValidArea(area)) {
      return res.status(400).json({ ok: false, message: 'Invalid area.' });
    }
    user.area = area;
    syncAreaAssignments(db.users);
  }

  await writeDB(db);
  res.json({ ok: true, user: toPublicUser(user, db.users) });
});

app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`);
});
