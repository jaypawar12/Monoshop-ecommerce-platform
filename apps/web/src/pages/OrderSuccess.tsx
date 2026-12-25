import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, ArrowRight, ShoppingBag } from 'lucide-react';

export default function OrderSuccess() {
  const { id } = useParams<{ id?: string }>();
  const location = useLocation();
  const state = location.state as { orderId?: string; total?: number } | null;
  const orderId = id || state?.orderId || '';

  return (
    <div className="container">
      <div className="success-card">
        <div className="success-icon">
          <CheckCircle2 size={60} strokeWidth={1.8} />
        </div>
        <h1>Order Placed!</h1>
        <p style={{ color: 'var(--text-muted)', margin: '8px 0 18px' }}>
          Thank you for shopping with MonoShop. Your order has been received.
        </p>

        {orderId && (
          <div
            style={{
              background: 'var(--bg)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)',
              padding: '12px 16px',
              marginBottom: '16px',
              fontSize: '14px',
            }}
          >
            <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '12px' }}>
              Order ID
            </span>
            <strong style={{ color: 'var(--primary-dark)', fontSize: '16px' }}>
              {orderId}
            </strong>
          </div>
        )}

        {state?.total !== undefined && (
          <p style={{ fontWeight: 700, margin: '0 0 10px' }}>
            Total Amount: <span style={{ color: 'var(--primary-dark)' }}>₹{state.total}</span>
          </p>
        )}

        <div className="success-actions">
          {orderId && (
            <Link to={`/track/${orderId}`} className="btn-primary">
              Track Order Live <ArrowRight size={16} />
            </Link>
          )}
          <Link to="/" className="btn-outline">
            <ShoppingBag size={16} /> Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
