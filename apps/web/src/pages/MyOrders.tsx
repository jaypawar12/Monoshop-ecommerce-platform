import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Phone,
  Package,
  Calendar,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { fetchOrdersByPhone } from '@mono/api-client';
import type { Order } from '@mono/types';
import { ORDER_STATUS_LABELS } from '@mono/types';

const STORAGE_KEY = 'ms_last_phone';

function normalizeStatusKey(status: string): string {
  return status === 'CONFIRMED' ? 'ACCEPTED' : status;
}

export default function MyOrders() {
  const [phone, setPhone] = useState(() => localStorage.getItem(STORAGE_KEY) ?? '');
  const [searchedPhone, setSearchedPhone] = useState(
    () => localStorage.getItem(STORAGE_KEY) ?? ''
  );
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadOrders = async (targetPhone: string) => {
    const clean = targetPhone.trim();
    if (!clean) return;

    setLoading(true);
    setError('');
    try {
      const data = await fetchOrdersByPhone(clean);
      setOrders(data);
      setSearchedPhone(clean);
      localStorage.setItem(STORAGE_KEY, clean);
    } catch {
      setError('Could not load orders. Please check if the API server is running.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      loadOrders(saved);
    }
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    loadOrders(phone);
  };

  return (
    <div className="container my-orders-page">
      <div className="track-header">
        <h1>My Orders</h1>
        <p>Enter your phone number to view all your orders and track them live.</p>
      </div>

      <form className="track-search" onSubmit={handleSubmit}>
        <div className="track-input-wrap">
          <Phone size={18} className="track-search-icon" />
          <input
            type="tel"
            placeholder="Enter phone number (e.g. 9876543210)"
            value={phone}
            onChange={e => setPhone(e.target.value)}
            required
          />
        </div>
        <button type="submit" className="btn-primary" disabled={loading}>
          <Search size={16} /> Find Orders
        </button>
      </form>

      {error && <div className="track-state track-error">{error}</div>}

      {loading && <div className="track-state">Finding your orders...</div>}

      {!loading && !error && searchedPhone && orders.length === 0 && (
        <div className="empty">
          <Package size={36} style={{ color: 'var(--text-muted)', marginBottom: 10 }} />
          <h2>No orders found</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: 18 }}>
            No orders matched phone number <strong>{searchedPhone}</strong>.
          </p>
          <Link to="/" className="btn-primary">
            Start Shopping
          </Link>
        </div>
      )}

      {!loading && !error && orders.length > 0 && (
        <>
          <div className="my-orders-bar">
            <span>
              Showing <strong>{orders.length}</strong>{' '}
              {orders.length === 1 ? 'order' : 'orders'} for{' '}
              <strong>{searchedPhone}</strong>
            </span>
            <button
              type="button"
              className="btn-outline"
              onClick={() => loadOrders(searchedPhone)}
            >
              <RefreshCw size={14} /> Refresh
            </button>
          </div>

          <div className="my-orders-list">
            {orders.map(order => {
              const statusKey = normalizeStatusKey(order.status);
              const label = ORDER_STATUS_LABELS[order.status] ?? order.status;

              return (
                <div key={order.id} className="my-order-card">
                  <div className="my-order-top">
                    <div>
                      <span className="track-order-label">Order ID</span>
                      <div className="my-order-id">{order.id}</div>
                      <div className="my-order-date">
                        <Calendar size={13} />{' '}
                        {new Date(order.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <span className={`status-pill status-${statusKey.toLowerCase()}`}>
                      {label}
                    </span>
                  </div>

                  <div className="my-order-items">
                    {order.items.map((item, idx) => (
                      <div key={`${item.productId}-${idx}`} className="my-order-item-row">
                        <span>
                          {item.name} × {item.qty}
                        </span>
                        <strong>₹{item.price * item.qty}</strong>
                      </div>
                    ))}
                  </div>

                  <div className="my-order-footer">
                    <div className="my-order-total">
                      <span>Total</span>
                      <strong>₹{order.total}</strong>
                    </div>
                    <Link to={`/track/${order.id}`} className="btn-primary">
                      Track Live <ArrowRight size={15} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
