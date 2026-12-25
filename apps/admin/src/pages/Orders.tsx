import { useEffect, useMemo, useState } from "react";
import { ORDER_STATUS_LABELS, type Order, type OrderStatus } from "@mono/types";
import { fetchOrders, updateOrderStatus } from "@mono/api-client";
import { Clock, MapPin, Phone, User } from "lucide-react";
import { Link } from "react-router-dom";

const STATUS_OPTIONS: OrderStatus[] = [
  "PENDING",
  "ACCEPTED",
  "PACKAGING",
  "DISPATCHING",
  "IN_TRANSIT",
  "DELIVERED",
  "CANCELLED",
];

export default function Orders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchOrders();
      setOrders(data);
      setError("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleStatusChange = async (id: string, status: OrderStatus) => {
    try {
      const updated = await updateOrderStatus(id, status);
      setOrders((prev) => prev.map((o) => (o.id === id ? updated : o)));
    } catch (err) {
      alert((err as Error).message);
    }
  };

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q),
    );
  }, [orders, search]);

  const stats = useMemo(() => {
    const totalOrders = orders.length;
    const totalRevenue = orders
      .filter((o) => o.status !== "CANCELLED")
      .reduce((s, o) => s + o.total, 0);
    const totalItems = orders.reduce(
      (s, o) => s + o.items.reduce((sum, i) => sum + i.qty, 0),
      0,
    );
    return { totalOrders, totalRevenue, totalItems };
  }, [orders]);

  return (
    <div>
      <div className="admin-header">
        <div>
          <h1>Orders Managment</h1>
          <p className="admin-subtitle">
            Track customer orders, revenue, and delivery status
          </p>
        </div>
        <button className="btn" onClick={load}>
          Refresh
        </button>
      </div>

      {/* Stats */}
      <div
        className="stats-grid"
        style={{ gridTemplateColumns: "repeat(3, 1fr)" }}
      >
        <div className="stat-card">
          <div className="stat-label">Total Orders</div>
          <div className="stat-value">{stats.totalOrders}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Revenue</div>
          <div className="stat-value success">₹{stats.totalRevenue}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Items Sold</div>
          <div className="stat-value">{stats.totalItems}</div>
        </div>
      </div>

      {/* Search */}
      <div className="catalog-toolbar">
        <input
          className="search-input"
          placeholder="Search by Order ID, customer name, or phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {error && <p className="error">{error}</p>}

      {loading ? (
        <div className="empty">
          <p>Loading orders...</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="empty">
          <h2>
            {orders.length === 0 ? "No orders yet" : "No matching orders"}
          </h2>
          <p>
            {orders.length === 0
              ? "Customer orders placed from the shop will appear here."
              : "Try a different search query."}
          </p>
        </div>
      ) : (
        filteredOrders.map((o) => (
          <div key={o.id} className="order-card">
            <div className="order-head">
              <Link
                to={`/orders/${o.id}`}
                className="btn-link"
                style={{ fontSize: 15 }}
              >
                {o.id} →
              </Link>

              <select
                value={o.status}
                onChange={(e) =>
                  handleStatusChange(o.id, e.target.value as OrderStatus)
                }
                style={{
                  padding: "6px 10px",
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--border)",
                  background: "var(--surface)",
                  fontWeight: 700,
                  fontSize: 12,
                  color: "var(--primary-dark)",
                  cursor: "pointer",
                }}
              >
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {ORDER_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
            <div className="order-meta">
              <span
                style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
              >
                <User size={14} /> {o.customerName}
              </span>
              <span
                style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
              >
                <Phone size={14} /> {o.phone}
              </span>
              <span
                style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
              >
                <MapPin size={14} /> {o.address}
              </span>
              <span
                style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
              >
                <Clock size={14} /> {new Date(o.createdAt).toLocaleString()}
              </span>
            </div>

            <div className="order-items">
              {o.items.map((i) => (
                <div key={i.productId} className="summary-row">
                  <span>
                    {i.name} × {i.qty}
                  </span>
                  <span>₹{i.price * i.qty}</span>
                </div>
              ))}
            </div>
            <div className="summary-row total">
              <strong>Total</strong>
              <strong>₹{o.total}</strong>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
