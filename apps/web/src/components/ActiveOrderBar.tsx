import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Truck, ArrowRight, X } from 'lucide-react';
import { fetchOrdersByPhone } from '@mono/api-client';
import type { Order } from '@mono/types';
import { ORDER_STATUS_LABELS } from '@mono/types';
import { useUserAuth } from '../context/UserAuthContext';

function normalizePhone(value?: string | null): string {
  return (value ?? '').replace(/\D/g, '');
}

function isActiveOrder(order: Order): boolean {
  return order.status !== 'DELIVERED' && order.status !== 'CANCELLED';
}

export default function ActiveOrderBar() {
  const { user } = useUserAuth();
  const location = useLocation();
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [dismissedId, setDismissedId] = useState<string | null>(null);

  const phone = user?.phone?.trim() || '';
  const userDigits = normalizePhone(phone);

  useEffect(() => {
    if (!user || !userDigits) {
      setActiveOrder(null);
      return;
    }

    let cancelled = false;

    const load = async () => {
      try {
        const orders = await fetchOrdersByPhone(phone);
        if (cancelled) return;
        const latestActive =
          orders.find(
            (o) =>
              isActiveOrder(o) &&
              normalizePhone(o.phone) === userDigits
          ) ?? null;
        setActiveOrder(latestActive);
      } catch {
        // silent fail so navbar stays clean if API is momentarily down
      }
    };

    void load();
    const interval = setInterval(() => void load(), 8000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [user, phone, userDigits, location.pathname]);

  // Hide if logged out, no active order, user closed it, or already viewing that order's tracking page
  if (!user || !activeOrder) return null;
  if (dismissedId === activeOrder.id) return null;
  if (location.pathname === `/track/${activeOrder.id}`) return null;

  const statusLabel = ORDER_STATUS_LABELS[activeOrder.status] ?? activeOrder.status;
  const itemCount = activeOrder.items.reduce((sum, i) => sum + i.qty, 0);

  return (
    <div className="active-order-bar" role="status" aria-live="polite">
      <div className="active-order-inner">
        <div className="active-order-left">
          <span className="active-order-dot" />
          <Truck size={16} className="active-order-icon" />
          <span className="active-order-text">
            <strong>{statusLabel}</strong>
            <span className="active-order-sep">•</span>
            <span>Order {activeOrder.id}</span>
            <span className="active-order-sep hide-sm">•</span>
            <span className="hide-sm">
              {itemCount} {itemCount === 1 ? 'item' : 'items'} · ₹{activeOrder.total}
            </span>
          </span>
        </div>

        <div className="active-order-right">
          <Link to={`/track/${activeOrder.id}`} className="active-order-link">
            <span>Track Live</span>
            <ArrowRight size={14} />
          </Link>
          <button
            type="button"
            className="active-order-close"
            onClick={() => setDismissedId(activeOrder.id)}
            aria-label="Hide active order banner"
          >
            <X size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
