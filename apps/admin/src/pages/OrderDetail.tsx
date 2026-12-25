import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, User, Phone, MapPin, Calendar } from 'lucide-react';
import { fetchOrder, updateOrderStatus } from '@mono/api-client';
import type { Order, OrderStatus } from '@mono/types';
import { ORDER_STATUS_LABELS } from '@mono/types';

const STATUS_OPTIONS: OrderStatus[] = [
  'PENDING',
  'ACCEPTED',
  'PACKAGING',
  'DISPATCHING',
  'IN_TRANSIT',
  'DELIVERED',
  'CANCELLED',
];

export default function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    fetchOrder(id)
      .then(setOrder)
      .finally(() => setLoading(false));
  }, [id]);

  const handleStatusChange = async (nextStatus: OrderStatus) => {
    if (!order) return;
    setSaving(true);
    try {
      const updated = await updateOrderStatus(order.id, nextStatus);
      setOrder(updated);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="page"><p>Loading order...</p></div>;
  if (!order) return <div className="page"><p>Order not found.</p></div>;

  const currentStatus =
    (order.status as string) === 'CONFIRMED' ? 'ACCEPTED' : order.status;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <Link to="/orders" className="back-link">
            <ArrowLeft size={16} /> Back to Orders
          </Link>
          <h1>Order {order.id}</h1>
        </div>

        <div className="order-status-control">
          <span className={`status-pill status-${currentStatus.toLowerCase()}`}>
            {ORDER_STATUS_LABELS[order.status] ?? order.status}
          </span>
          <select
            className="status-select"
            value={currentStatus}
            disabled={saving}
            onChange={e => handleStatusChange(e.target.value as OrderStatus)}
          >
            {STATUS_OPTIONS.map(st => (
              <option key={st} value={st}>
                {ORDER_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="panel">
          <h3>Customer Info</h3>
          <div className="meta-list">
            <p><User size={15} /> {order.customerName}</p>
            <p><Phone size={15} /> {order.phone}</p>
            <p><MapPin size={15} /> {order.address}</p>
            <p><Calendar size={15} /> {new Date(order.createdAt).toLocaleString()}</p>
          </div>
        </div>

        <div className="panel">
          <h3>Items ({order.items.length})</h3>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item, idx) => (
                  <tr key={`${item.productId}-${idx}`}>
                    <td>{item.name}</td>
                    <td>{item.qty}</td>
                    <td>₹{item.price}</td>
                    <td><strong>₹{item.price * item.qty}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="order-total-row">
            <span>Total</span>
            <strong>₹{order.total}</strong>
          </div>
        </div>
      </div>
    </div>
  );
}
