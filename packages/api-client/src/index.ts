import type {
  Product,
  Order,
  OrderStatus,
  User,
  UserApprovalStatus,
  UserRole,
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
  data: { name?: string; phone?: string; address?: string }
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
): Promise<{ ok: boolean; email: string }> {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function userSignup(data: {
  name: string;
  email: string;
  phone: string;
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

export async function fetchAdminUsers(status?: UserApprovalStatus): Promise<User[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return request(`/admin/users${query}`);
}

export async function updateUserApproval(
  id: string,
  status: UserApprovalStatus
): Promise<{ ok: boolean; user: User }> {
  return request(`/admin/users/${encodeURIComponent(id)}/approval`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function updateUserRole(
  id: string,
  role: UserRole
): Promise<{ ok: boolean; user: User }> {
  return request(`/admin/users/${encodeURIComponent(id)}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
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
  data: Omit<Order, 'id' | 'status' | 'createdAt'>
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
