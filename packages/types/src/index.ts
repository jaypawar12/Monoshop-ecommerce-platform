export type Category = string;

export const CATEGORIES: Category[] = ['Fruits', 'Vegetable', 'Dairy Product'];

export const AREAS = [
  'Adajan',
  'Althan',
  'Amroli',
  'Athwalines',
  'Bamroli',
  'Bhatar',
  'Bhimrad',
  'City Light',
  'Dindoli',
  'Dumas',
  'Ghod Dod Road',
  'Godadara',
  'Gopipura',
  'Hazira',
  'Jahangirabad',
  'Jahangirpura',
  'Kamrej',
  'Kapodra',
  'Katargam',
  'Kosad',
  'Limbayat',
  'Magdalla',
  'Majura Gate',
  'Nanpura',
  'Pal',
  'Palanpur',
  'Pandesara',
  'Parle Point',
  'Parvat Patiya',
  'Piplod',
  'Punagam',
  'Rander',
  'Rundh',
  'Sachin',
  'Sarthana',
  'Sayan',
  'Udhana',
  'Uttran',
  'Varachha',
  'Ved Road',
  'Vesu',
  'VIP Road',
] as const;
export type Area = (typeof AREAS)[number];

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
  area?: Area;
  cycleId?: string;
  cycleLabel?: string;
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

export type UserApprovalStatus =
  | 'PENDING_ADMIN'
  | 'PENDING_HANDLER'
  | 'APPROVED'
  | 'REJECTED_ADMIN'
  | 'REJECTED_HANDLER';

export type ApprovalActorRole = 'ADMIN' | 'COMMUNITY_HANDLER';

export type UserRole = 'USER' | 'COMMUNITY_HANDLER' | 'ADMIN' | 'SUPER_ADMIN';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  address?: string;
  area?: Area;
  role?: UserRole;
  assignedHandlerId?: string | null;
  assignedHandlerName?: string | null;
  approvalStatus: UserApprovalStatus;
  approvalNote?: string;
  adminApprovedBy?: string | null;
  adminApprovedAt?: number | null;
  handlerApprovedBy?: string | null;
  handlerApprovedAt?: number | null;
  rejectedBy?: ApprovalActorRole | null;
  lastSeenAt?: number | null;
  isOnline?: boolean;
  createdAt: number;
}

export type WeekDay = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sun ... 6 = Sat

export const WEEK_DAYS: { value: WeekDay; label: string; short: string }[] = [
  { value: 0, label: 'Sunday', short: 'Sun' },
  { value: 1, label: 'Monday', short: 'Mon' },
  { value: 2, label: 'Tuesday', short: 'Tue' },
  { value: 3, label: 'Wednesday', short: 'Wed' },
  { value: 4, label: 'Thursday', short: 'Thu' },
  { value: 5, label: 'Friday', short: 'Fri' },
  { value: 6, label: 'Saturday', short: 'Sat' },
];

export type ScheduleOverride = 'AUTO' | 'FORCE_OPEN' | 'FORCE_CLOSED';

export interface AreaSchedule {
  area: Area;
  enabled: boolean;
  startDay: WeekDay;
  startTime: string; // "HH:MM" (24h)
  endDay: WeekDay;
  endTime: string; // "HH:MM" (24h)
  override: ScheduleOverride;
  updatedBy?: string | null;
  updatedAt: number;
}

export interface AreaScheduleStatus {
  area: Area;
  isOpen: boolean;
  reason: string;
  schedule: AreaSchedule | null;
}

export interface AreaCycleSummary {
  cycleId: string;
  cycleLabel: string;
  area: Area;
  orderCount: number;
  cancelledCount: number;
  totalRevenue: number;
  totalItems: number;
  startAt: number;
  endAt: number;
  orders: Order[];
}
