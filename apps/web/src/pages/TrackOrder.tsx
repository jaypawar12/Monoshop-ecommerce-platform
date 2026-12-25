import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Search,
  ClipboardCheck,
  CheckCircle2,
  Package,
  Send,
  Truck,
  Home,
  XCircle,
  RefreshCw,
  MapPin,
  Phone,
  User,
  Clock,
  PackageSearch,
} from 'lucide-react';
import { cancelOrder, fetchOrder } from '@mono/api-client';
import type { Order, OrderStatus } from '@mono/types';

const TRACK_STEPS: {
  key: OrderStatus;
  label: string;
  desc: string;
  Icon: typeof ClipboardCheck;
}[] = [
  { key: 'PENDING', label: 'Order Placed', desc: 'We received your order', Icon: ClipboardCheck },
  { key: 'ACCEPTED', label: 'Order Accepted', desc: 'Store confirmed your order', Icon: CheckCircle2 },
  { key: 'PACKAGING', label: 'Packaging', desc: 'Items are being packed', Icon: Package },
  { key: 'DISPATCHING', label: 'Dispatching', desc: 'Ready for pickup', Icon: Send },
  { key: 'IN_TRANSIT', label: 'In Transit', desc: 'On the way to you', Icon: Truck },
  { key: 'DELIVERED', label: 'Delivered', desc: 'Delivered successfully', Icon: Home },
];

function normalizeStatus(status: string): OrderStatus {
  if (status === 'CONFIRMED') return 'ACCEPTED';
  return status as OrderStatus;
}

function formatTime(ts?: number): string {
  if (!ts) return '';
  return new Date(ts).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function TrackOrder() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();

  const [inputId, setInputId] = useState(id ?? '');
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  useEffect(() => {
    setInputId(id ?? '');
  }, [id]);

  useEffect(() => {
    if (!id) {
      setOrder(null);
      setError('');
      return;
    }

    let cancelled = false;

    const loadOrder = async (showLoader = false) => {
      if (showLoader) setLoading(true);
      try {
        const data = await fetchOrder(id);
        if (!cancelled) {
          setOrder(data);
          setError('');
          setLastUpdated(new Date());
        }
      } catch {
        if (!cancelled) {
          setOrder(null);
          setError('Order not found');
        }
      } finally {
        if (!cancelled && showLoader) setLoading(false);
      }
    };

    loadOrder(true);
    const interval = setInterval(() => loadOrder(false), 5000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [id]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = inputId.trim();
    if (!trimmed) {
      navigate('/track');
      return;
    }
    navigate(`/track/${trimmed}`);
  };

  const handleCancel = async () => {
    if (!order) return;
    const ok = window.confirm('Are you sure you want to cancel this order?');
    if (!ok) return;

    setCancelling(true);
    setError('');
    try {
      const updated = await cancelOrder(order.id);
      setOrder(updated);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel order.');
    } finally {
      setCancelling(false);
    }
  };

  const normalizedStatus = order ? normalizeStatus(order.status) : null;
  const isCancelled = normalizedStatus === 'CANCELLED';
  const canCancel = normalizedStatus === 'PENDING' || normalizedStatus === 'ACCEPTED';
  const currentIdx = normalizedStatus
    ? TRACK_STEPS.findIndex(s => s.key === normalizedStatus)
    : -1;

  // Map status -> timestamp
  const historyMap: Partial<Record<OrderStatus, number>> = {};
  if (order) {
    historyMap.PENDING = order.createdAt;
    for (const entry of order.statusHistory ?? []) {
      const key = normalizeStatus(entry.status);
      historyMap[key] = entry.timestamp;
    }
  }

  return (
    <div className="container track-page">
      <div className="track-header">
        <h1>Track Your Order</h1>
        <p>Enter your Order ID to see live status updates every 5 seconds.</p>
      </div>

      <form className="track-search" onSubmit={handleSubmit}>
        <div className="track-input-wrap">
          <Search size={18} className="track-search-icon" />
          <input
            type="text"
            placeholder="e.g. ord_1797938453469"
            value={inputId}
            onChange={e => setInputId(e.target.value)}
          />
        </div>
        <button type="submit" className="btn-primary">
          Track Live
        </button>
      </form>

      {loading && <div className="track-state">Loading order status...</div>}

      {/* Unified empty / not-found state */}
      {!loading && !order && (
        <div className="track-state">
          <PackageSearch
            size={40}
            strokeWidth={1.6}
            style={{ color: error ? 'var(--danger)' : 'var(--text-muted)', marginBottom: 10 }}
          />
          <h3 style={{ margin: '0 0 6px', color: error ? 'var(--danger)' : 'var(--text)' }}>
            Order not found
          </h3>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)' }}>
            Please enter a valid Order ID to track your order live.
          </p>
        </div>
      )}

      {!loading && order && (
        <div className="track-card">
          <div className="track-card-top">
            <div>
              <span className="track-order-label">Order ID</span>
              <h2 className="track-order-id">{order.id}</h2>
            </div>
            <div className="track-live-meta">
              {!isCancelled && normalizedStatus !== 'DELIVERED' && (
                <span className="live-badge">
                  <span className="live-dot" /> Live
                </span>
              )}
              {lastUpdated && (
                <span className="track-updated">
                  <RefreshCw size={12} /> {lastUpdated.toLocaleTimeString()}
                </span>
              )}
              {canCancel && (
                <button
                  type="button"
                  className="btn-danger-outline"
                  onClick={handleCancel}
                  disabled={cancelling}
                >
                  <XCircle size={15} /> {cancelling ? 'Cancelling...' : 'Cancel Order'}
                </button>
              )}
            </div>
          </div>

          {isCancelled ? (
            <div className="track-cancelled">
              <XCircle size={28} />
              <div>
                <strong>
                  Order Cancelled
                  {historyMap.CANCELLED ? ` · ${formatTime(historyMap.CANCELLED)}` : ''}
                </strong>
                <p>This order has been cancelled and item stock has been restored.</p>
              </div>
            </div>
          ) : (
            <div className="track-stepper track-stepper-6">
              {TRACK_STEPS.map((step, idx) => {
                const done = idx < currentIdx;
                const active = idx === currentIdx;
                const Icon = step.Icon;
                const stepTime = historyMap[step.key];

                return (
                  <div
                    key={step.key}
                    className={`track-step ${done ? 'done' : ''} ${active ? 'active' : ''}`}
                  >
                    <div className="track-step-circle">
                      <Icon size={18} />
                    </div>
                    <div className="track-step-text">
                      <span className="track-step-title">{step.label}</span>
                      <span className="track-step-desc">{step.desc}</span>
                      {stepTime && (done || active) && (
                        <span className="track-step-time">
                          <Clock size={10} /> {formatTime(stepTime)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="track-details-grid">
            <div className="track-info-box">
              <h3>Customer Details</h3>
              <p><User size={15} /> {order.customerName}</p>
              <p><Phone size={15} /> {order.phone}</p>
              <p><MapPin size={15} /> {order.address}</p>
            </div>

            <div className="track-info-box">
              <h3>Order Summary</h3>
              <ul className="track-items-list">
                {order.items.map((item, idx) => (
                  <li key={`${item.productId}-${idx}`}>
                    <span>{item.name} × {item.qty}</span>
                    <strong>₹{item.price * item.qty}</strong>
                  </li>
                ))}
              </ul>
              <div className="track-total">
                <span>Total</span>
                <strong>₹{order.total}</strong>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
