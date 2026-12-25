import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import { readDB, writeDB } from './db.js';
import type {
  Product,
  Order,
  OrderStatus,
  UserApprovalStatus,
  UserRole,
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
  'PENDING',
  'APPROVED',
  'REJECTED',
];

const VALID_USER_ROLES: UserRole[] = ['USER', 'ADMIN'];

const ONLINE_WINDOW_MS = 2 * 60 * 1000; // 2 minutes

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
  const { name, email, phone, password } = req.body ?? {};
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

  const db = await readDB();
  db.users = db.users ?? [];

  if (db.users.some(u => u.email.toLowerCase() === cleanEmail)) {
    return res.status(409).json({
      ok: false,
      message: 'An account with this email already exists.',
    });
  }

  const newUser = {
    id: 'u_' + Date.now(),
    name: cleanName,
    email: cleanEmail,
    phone: cleanPhone,
    role: 'USER' as UserRole,
    approvalStatus: 'PENDING' as UserApprovalStatus,
    passwordHash: hashPassword(cleanPass),
    lastSeenAt: null,
    createdAt: Date.now(),
  };

  db.users.push(newUser);
  await writeDB(db);

  const { passwordHash: _removed, ...publicUser } = newUser;
  res.status(201).json({
    ok: true,
    pendingApproval: true,
    message: 'Signup request sent to admin. You can browse now and order once approved.',
    user: publicUser,
  });
});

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
  const user = (db.users ?? []).find(u => u.email.toLowerCase() === cleanEmail);

  if (!user || !verifyPassword(cleanPass, user.passwordHash)) {
    return res.status(401).json({
      ok: false,
      message: 'Invalid email or password.',
    });
  }

  user.role = user.role ?? 'USER';
  user.approvalStatus = user.approvalStatus ?? 'APPROVED';
  user.lastSeenAt = Date.now();
  await writeDB(db);

  const { passwordHash: _removed, ...publicUser } = user;
  res.json({ ok: true, user: publicUser });
});

app.post('/auth/login', async (req, res) => {
  const { email, password } = req.body ?? {};
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const cleanPass = String(password ?? '');

  if (cleanEmail === 'admin@shop.com' && cleanPass === 'admin123') {
    return res.json({ ok: true, email: cleanEmail });
  }

  const db = await readDB();
  const user = (db.users ?? []).find(u => u.email.toLowerCase() === cleanEmail);
  if (
    user &&
    (user.role ?? 'USER') === 'ADMIN' &&
    verifyPassword(cleanPass, user.passwordHash)
  ) {
    return res.json({ ok: true, email: user.email });
  }

  return res.status(401).json({ ok: false, message: 'Invalid credentials' });
});

// ---------- ADMIN USER APPROVALS & ROLES ----------
app.get('/admin/users', async (req, res) => {
  const db = await readDB();
  const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const now = Date.now();

  let users = (db.users ?? []).map(({ passwordHash: _removed, ...publicUser }) => {
    const lastSeenAt = publicUser.lastSeenAt ?? null;
    return {
      ...publicUser,
      role: publicUser.role ?? 'USER',
      approvalStatus: publicUser.approvalStatus ?? 'APPROVED',
      lastSeenAt,
      isOnline: typeof lastSeenAt === 'number' && now - lastSeenAt <= ONLINE_WINDOW_MS,
    };
  });

  if (statusFilter && VALID_USER_STATUSES.includes(statusFilter as UserApprovalStatus)) {
    users = users.filter(u => u.approvalStatus === statusFilter);
  }

  users.sort((a, b) => b.createdAt - a.createdAt);
  res.json(users);
});

app.patch('/admin/users/:id/approval', async (req, res) => {
  const db = await readDB();
  db.users = db.users ?? [];
  const user = db.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ ok: false, message: 'User not found' });

  const { status } = req.body ?? {};
  if (!VALID_USER_STATUSES.includes(status)) {
    return res.status(400).json({ ok: false, message: 'Invalid approval status' });
  }

  user.approvalStatus = status;
  await writeDB(db);

  const { passwordHash: _removed, ...publicUser } = user;
  res.json({
    ok: true,
    user: {
      ...publicUser,
      role: publicUser.role ?? 'USER',
    },
  });
});

app.patch('/admin/users/:id/role', async (req, res) => {
  const db = await readDB();
  db.users = db.users ?? [];
  const user = db.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ ok: false, message: 'User not found' });

  const { role } = req.body ?? {};
  if (!VALID_USER_ROLES.includes(role)) {
    return res.status(400).json({ ok: false, message: 'Invalid role. Use USER or ADMIN.' });
  }

  user.role = role;
  await writeDB(db);

  const { passwordHash: _removed, ...publicUser } = user;
  res.json({
    ok: true,
    user: {
      ...publicUser,
      role: publicUser.role ?? 'USER',
      approvalStatus: publicUser.approvalStatus ?? 'APPROVED',
    },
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
  const items = Array.isArray(body.items) ? body.items : [];

  for (const item of items) {
    const product = db.products.find(p => p.id === item.productId);
    if (product) {
      product.stock = Math.max(0, product.stock - Number(item.qty ?? 0));
    }
  }

  const now = Date.now();
  const order: Order = {
    id: 'ord_' + now,
    customerName: body.customerName,
    phone: body.phone,
    address: body.address,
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
  const user = (db.users ?? []).find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ ok: false, message: 'User not found' });

  const { passwordHash: _removed, ...publicUser } = user;
  res.json({
    ok: true,
    user: {
      ...publicUser,
      role: publicUser.role ?? 'USER',
      approvalStatus: publicUser.approvalStatus ?? 'APPROVED',
    },
  });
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

  user.approvalStatus = 'PENDING';
  user.approvalNote = note;
  await writeDB(db);

  const { passwordHash: _removed, ...publicUser } = user;
  res.json({
    ok: true,
    message: 'Request submitted! Admin will review your account shortly.',
    user: {
      ...publicUser,
      role: publicUser.role ?? 'USER',
    },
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

  const { name, phone, address } = req.body ?? {};
  if (name !== undefined) user.name = String(name).trim() || user.name;
  if (phone !== undefined) user.phone = String(phone).trim() || user.phone;
  if (address !== undefined) user.address = String(address).trim();

  await writeDB(db);
  const { passwordHash: _removed, ...publicUser } = user;
  res.json({
    ok: true,
    user: {
      ...publicUser,
      role: publicUser.role ?? 'USER',
    },
  });
});

app.listen(PORT, () => {
  console.log(`✅ API running at http://localhost:${PORT}`);
});
