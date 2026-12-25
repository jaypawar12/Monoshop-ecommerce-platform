import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { CartItem, Product } from '@mono/types';
import { getCart, saveCart } from '../lib/storage';

interface CartCtx {
  cart: CartItem[];
  addToCart: (p: Product, qty?: number) => void;
  updateQty: (id: string, qty: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
  total: number;
  count: number;
}

const Ctx = createContext<CartCtx | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>(() => getCart());

  useEffect(() => {
    saveCart(cart);
  }, [cart]);

  const addToCart = (p: Product, qty = 1) => {
    if (p.stock <= 0) return;
    setCart(prev => {
      const existing = prev.find(i => i.productId === p.id);
      if (existing) {
        const nextQty = Math.min(p.stock, existing.qty + qty);
        return prev.map(i => (i.productId === p.id ? { ...i, qty: nextQty } : i));
      }
      return [
        ...prev,
        {
          productId: p.id,
          name: p.name,
          price: p.price,
          qty: Math.min(p.stock, Math.max(1, qty)),
          imageUrl: p.imageUrl,
        },
      ];
    });
  };

  const updateQty = (id: string, qty: number) => {
    if (qty <= 0) {
      setCart(prev => prev.filter(i => i.productId !== id));
      return;
    }
    setCart(prev => prev.map(i => (i.productId === id ? { ...i, qty } : i)));
  };

  const removeFromCart = (id: string) => {
    setCart(prev => prev.filter(i => i.productId !== id));
  };

  const clearCart = () => setCart([]);

  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const count = cart.reduce((s, i) => s + i.qty, 0);

  return (
    <Ctx.Provider value={{ cart, addToCart, updateQty, removeFromCart, clearCart, total, count }}>
      {children}
    </Ctx.Provider>
  );
}

export function useCart() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useCart must be inside CartProvider');
  return ctx;
}
