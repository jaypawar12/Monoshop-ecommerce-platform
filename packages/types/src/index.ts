export type Category = string;

export const CATEGORIES: Category[] = ['Fruits', 'Vegetable', 'Dairy Product'];

export interface Product {
  id: string;
  name: string;
  price: number;
  category: Category;
  imageUrl: string;
  stock: number;
  description: string;
  isHidden?: boolean;
  createdAt: number;
}

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  qty: number;
  imageUrl?: string;
}

export type OrderStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'PACKAGING'
  | 'DISPATCHING'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'CANCELLED';

export const ORDER_STATUS_FLOW: OrderStatus[] = [
  'PENDING',
  'ACCEPTED',
  'PACKAGING',
  'DISPATCHING',
  'IN_TRANSIT',
  'DELIVERED',
];

export const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Order Placed',
  CONFIRMED: 'Order Accepted', // legacy support
  ACCEPTED: 'Order Accepted',
  PACKAGING: 'Packaging',
  DISPATCHING: 'Dispatching',
  IN_TRANSIT: 'In Transit',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

export interface Order {
  id: string;
  customerName: string;
  phone: string;
  address: string;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  statusHistory?: StatusHistoryEntry[];
  createdAt: number;
}

export interface StatusHistoryEntry {
  status: OrderStatus;
  timestamp: number;
}

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  qty: number;
  imageUrl: string;
}

export type UserApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type UserRole = 'USER' | 'ADMIN';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  address?: string;
  role?: UserRole;
  approvalStatus: UserApprovalStatus;
  approvalNote?: string;
  lastSeenAt?: number | null;
  isOnline?: boolean;
  createdAt: number;
}
