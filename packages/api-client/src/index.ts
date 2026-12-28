import type {
  Area,
  AreaCycleSummary,
  AreaSchedule,
  AreaScheduleStatus,
  Product,
  Order,
  OrderStatus,
  ScheduleOverride,
  User,
  UserApprovalStatus,
  UserRole,
  WeekDay,
} from '@mono/types';

export const API_BASE = 'http://localhost:3001';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.message) msg = data.message;
    } catch { /* ignore */ }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export async function fetchUser(id: string): Promise<{ ok: boolean; user: User }> {
  return request(`/users/${encodeURIComponent(id)}`);
}

export async function reapplyUserApproval(
  id: string,
  note: string
): Promise<{ ok: boolean; message?: string; user: User }> {
  return request(`/users/${encodeURIComponent(id)}/reapply`, {
    method: 'POST',
    body: JSON.stringify({ note }),
  });
}

export async function updateUserProfile(
  id: string,
  data: { name?: string; phone?: string; address?: string; area?: Area }
): Promise<{ ok: boolean; user: User }> {
  return request(`/users/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function sendUserHeartbeat(id: string): Promise<{ ok: boolean; lastSeenAt?: number }> {
  return request(`/users/${encodeURIComponent(id)}/heartbeat`, {
    method: 'POST',
  });
}

export async function adminLogin(
  email: string,
  password: string
): Promise<{
  ok: boolean;
  email: string;
  role: UserRole;
  area?: Area | null;
  name?: string;
  id?: string;
}> {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function userSignup(data: {
  name: string;
  email: string;
  phone: string;
  area: Area;
  password: string;
}): Promise<{ ok: boolean; pendingApproval?: boolean; message?: string; user: User }> {
  return request('/auth/signup', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function userLogin(
  email: string,
  password: string
): Promise<{ ok: boolean; user: User }> {
  return request('/auth/user-login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function fetchAdminUsers(params?: {
  status?: UserApprovalStatus;
  area?: Area;
  role?: UserRole;
  stage?: 'handler';
}): Promise<User[]> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.area) qs.set('area', params.area);
  if (params?.role) qs.set('role', params.role);
  if (params?.stage) qs.set('stage', params.stage);
  const query = qs.toString() ? `?${qs.toString()}` : '';
  return request(`/admin/users${query}`);
}

export async function updateUserApproval(
  id: string,
  status: UserApprovalStatus,
  actor?: {
    role?: UserRole;
    area?: Area | null;
    email?: string | null;
    assignedHandlerId?: string;
    assignedHandlerName?: string;
  }
): Promise<{ ok: boolean; user: User }> {
  return request(`/admin/users/${encodeURIComponent(id)}/approval`, {
    method: 'PATCH',
    body: JSON.stringify({
      status,
      actorRole: actor?.role,
      actorArea: actor?.area,
      actorEmail: actor?.email,
      assignedHandlerId: actor?.assignedHandlerId,
      assignedHandlerName: actor?.assignedHandlerName,
    }),
  });
}

export async function updateUserRole(
  id: string,
  role: UserRole,
  actorRole?: UserRole
): Promise<{ ok: boolean; user: User }> {
  return request(`/admin/users/${encodeURIComponent(id)}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role, actorRole }),
  });
}

export async function updateUserArea(
  id: string,
  area: Area,
  actorRole?: UserRole
): Promise<{ ok: boolean; user: User }> {
  return request(`/admin/users/${encodeURIComponent(id)}/area`, {
    method: 'PATCH',
    body: JSON.stringify({ area, actorRole }),
  });
}

export async function createAdminAccount(data: {
  name: string;
  email: string;
  phone: string;
  password: string;
  area?: Area;
  role?: 'ADMIN' | 'SUPER_ADMIN';
  actorRole?: UserRole;
}): Promise<{ ok: boolean; user: User }> {
  return request('/admin/create-admin', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function fetchAreaSchedules(): Promise<AreaSchedule[]> {
  return request('/area-schedules');
}

export async function fetchAreaScheduleStatus(
  area: Area
): Promise<AreaScheduleStatus> {
  return request(`/area-schedules/${encodeURIComponent(area)}/status`);
}

export async function fetchAreaCycles(
  area: Area
): Promise<AreaCycleSummary[]> {
  return request(`/area-schedules/${encodeURIComponent(area)}/cycles`);
}

export async function saveAreaSchedule(
  area: Area,
  payload: {
    enabled: boolean;
    startDay: WeekDay;
    startTime: string;
    endDay: WeekDay;
    endTime: string;
    override: ScheduleOverride;
    actorRole?: UserRole;
    actorArea?: Area | null;
    actorEmail?: string | null;
  }
): Promise<{ ok: boolean; schedule: AreaSchedule; status: AreaScheduleStatus }> {
  return request(`/area-schedules/${encodeURIComponent(area)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function fetchProducts(): Promise<Product[]> {
  return request('/products');
}

export async function fetchProduct(id: string): Promise<Product> {
  return request(`/products/${id}`);
}

export async function createProduct(data: Partial<Product>): Promise<Product> {
  return request('/products', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateProduct(id: string, data: Partial<Product>): Promise<Product> {
  return request(`/products/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function removeProduct(id: string): Promise<{ ok: boolean }> {
  return request(`/products/${id}`, { method: 'DELETE' });
}

export async function fetchOrders(): Promise<Order[]> {
  return request('/orders');
}

export async function fetchOrdersByPhone(phone: string): Promise<Order[]> {
  return request(`/orders?phone=${encodeURIComponent(phone.trim())}`);
}

export async function fetchOrder(id: string): Promise<Order> {
  return request(`/orders/${encodeURIComponent(id)}`);
}

export async function createOrder(
  data: Omit<Order, 'id' | 'status' | 'createdAt'> & { userId?: string }
): Promise<Order> {
  return request('/orders', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateOrderStatus(id: string, status: OrderStatus): Promise<Order> {
  return request(`/orders/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function cancelOrder(id: string): Promise<Order> {
  return request(`/orders/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
  });
}

export async function fetchCategories(): Promise<string[]> {
  return request('/categories');
}

export async function createCategory(name: string): Promise<string[]> {
  return request('/categories', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export async function removeCategory(name: string): Promise<string[]> {
  return request(`/categories/${encodeURIComponent(name)}`, {
    method: 'DELETE',
  });
}
