import fs from 'node:fs/promises';
import path from 'node:path';
import type { Product, Order, User, AreaSchedule } from '@mono/types';

const DB_PATH = path.join(process.cwd(), 'db.json');

export const DEFAULT_CATEGORIES: string[] = [
  'Fruits',
  'Vegetable',
  'Dairy Product',
];

export interface DBData {
  products: Product[];
  orders: Order[];
  categories?: string[];
  users?: StoredUser[];
  areaSchedules?: AreaSchedule[];
}

const SEED_PRODUCTS: Product[] = [
  { id: 'f1', name: 'Apple', price: 120, category: 'Fruits', imageUrl: 'https://placehold.co/300x300?text=Apple', stock: 50, description: 'Fresh red apple', createdAt: Date.now() },
  { id: 'f2', name: 'Banana', price: 60, category: 'Fruits', imageUrl: 'https://placehold.co/300x300?text=Banana', stock: 100, description: 'Ripe banana', createdAt: Date.now() },
  { id: 'f3', name: 'Mango', price: 150, category: 'Fruits', imageUrl: 'https://placehold.co/300x300?text=Mango', stock: 30, description: 'Sweet mango', createdAt: Date.now() },
  { id: 'v1', name: 'Tomato', price: 40, category: 'Vegetable', imageUrl: 'https://placehold.co/300x300?text=Tomato', stock: 80, description: 'Fresh tomato', createdAt: Date.now() },
  { id: 'v2', name: 'Potato', price: 30, category: 'Vegetable', imageUrl: 'https://placehold.co/300x300?text=Potato', stock: 120, description: 'Farm potato', createdAt: Date.now() },
  { id: 'v3', name: 'Onion', price: 35, category: 'Vegetable', imageUrl: 'https://placehold.co/300x300?text=Onion', stock: 90, description: 'Red onion', createdAt: Date.now() },
  { id: 'd1', name: 'Milk 1L', price: 70, category: 'Dairy Product', imageUrl: 'https://placehold.co/300x300?text=Milk', stock: 60, description: 'Fresh cow milk', createdAt: Date.now() },
  { id: 'd2', name: 'Paneer 250g', price: 90, category: 'Dairy Product', imageUrl: 'https://placehold.co/300x300?text=Paneer', stock: 40, description: 'Soft paneer', createdAt: Date.now() },
  { id: 'd3', name: 'Butter 100g', price: 55, category: 'Dairy Product', imageUrl: 'https://placehold.co/300x300?text=Butter', stock: 50, description: 'Salted butter', createdAt: Date.now() },
];

export async function readDB(): Promise<DBData> {
  try {
    const raw = await fs.readFile(DB_PATH, 'utf-8');
    const data = JSON.parse(raw) as DBData;
    if (!Array.isArray(data.categories) || data.categories.length === 0) {
      data.categories = [...DEFAULT_CATEGORIES];
    }
    if (!Array.isArray(data.users)) {
      data.users = [];
    }
    if (!Array.isArray(data.areaSchedules)) {
      data.areaSchedules = [];
    }
    return data;
  } catch {
    const initial: DBData = {
      products: SEED_PRODUCTS,
      orders: [],
      categories: [...DEFAULT_CATEGORIES],
      users: [],
      areaSchedules: [],
    };
    await fs.writeFile(DB_PATH, JSON.stringify(initial, null, 2));
    return initial;
  }
}

export async function writeDB(data: DBData): Promise<void> {
  await fs.writeFile(DB_PATH, JSON.stringify(data, null, 2));
}

export interface StoredUser extends User {
  passwordHash: string;
  lastSeenAt?: number | null;
}
