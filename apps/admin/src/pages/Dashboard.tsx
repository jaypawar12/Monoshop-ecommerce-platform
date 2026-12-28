import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { type Order, type Product } from "@mono/types";
import {
  fetchOrders,
  fetchProducts,
  fetchCategories,
} from "@mono/api-client";

export default function Dashboard() {
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const [p, o, c] = await Promise.all([
        fetchProducts(),
        fetchOrders(),
        fetchCategories(),
      ]);
      setProducts(p);
      setOrders(o);
      setCategories(c);
      setError("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const stats = useMemo(() => {
    const revenue = orders
      .filter((o) => o.status !== "CANCELLED")
      .reduce((s, o) => s + o.total, 0);
    const pendingOrders = orders.filter((o) => o.status === "PENDING").length;
    const lowStock = products.filter((p) => p.stock <= 5).length;
    return {
      revenue,
      totalOrders: orders.length,
      pendingOrders,
      totalProducts: products.length,
      lowStock,
    };
  }, [products, orders]);

  const categoryBreakdown = useMemo(() => {
    const total = products.length || 1;
    return categories.map((cat) => {
      const count = products.filter((p) => p.category === cat).length;
      const pct = Math.round((count / total) * 100);
      return { cat, count, pct };
    });
  }, [products, categories]);

  const recentOrders = orders;
  const lowStockItems = products.filter((p) => p.stock <= 5);

  return (
    <div>
      <div className="admin-header">
        <div>
          <h1>Dashboard Overview</h1>
          <p className="admin-subtitle">
            Welcome back — here is your store summary
          </p>
        </div>
        <div className="header-actions">
          <button className="btn" onClick={() => void load()}>
            Refresh
          </button>
          <Link to="/products" className="btn btn-primary">
            Manage Catalog
          </Link>
        </div>
      </div>

      {error && <p className="error">{error}</p>}

      {loading ? (
        <div className="empty">
          <p>Loading dashboard...</p>
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">Total Revenue</div>
              <div className="stat-value success">₹{stats.revenue}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Total Orders</div>
              <div className="stat-value">{stats.totalOrders}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Catalog Products</div>
              <div className="stat-value">{stats.totalProducts}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Low / Out of Stock</div>
              <div
                className={`stat-value ${stats.lowStock > 0 ? "warn" : "success"}`}
              >
                {stats.lowStock}
              </div>
            </div>
          </div>

          {/* Main 2-column Dashboard Grid */}
          <div className="dash-grid">
            {/* Recent Orders */}
            <div className="dash-panel">
              <div className="dash-panel-head">
                <h2>Recent Orders</h2>
                <Link to="/orders" className="btn-link">
                  View All →
                </Link>
              </div>
              {recentOrders.length === 0 ? (
                <p className="dash-muted">
                  No orders yet. Customer orders will show here.
                </p>
              ) : (
                <div className="dash-list dash-list-scroll">
                  {recentOrders.map((o) => (
                    <div key={o.id} className="dash-list-row">
                      <div>
                        <Link to={`/orders/${o.id}`} className="btn-link">
                          {o.customerName}
                        </Link>
                        <div className="dash-muted">{o.id}</div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <strong>₹{o.total}</strong>
                        <div>
                          <span className="status">{o.status}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Category Breakdown */}
            <div className="dash-panel">
              <div className="dash-panel-head">
                <h2>Catalog by Category</h2>
                <Link to="/categories" className="btn-link">
                  Manage Categories →
                </Link>
              </div>
              {categoryBreakdown.length === 0 ? (
                <p className="dash-muted">No categories yet.</p>
              ) : (
                <div className="cat-bars">
                  {categoryBreakdown.map((item) => (
                    <div key={item.cat} className="cat-bar-item">
                      <div className="cat-bar-label">
                        <span>{item.cat}</span>
                        <strong>
                          {item.count} {item.count === 1 ? "item" : "items"} ·{" "}
                          {item.pct}%
                        </strong>
                      </div>
                      <div className="cat-bar-track">
                        <div
                          className="cat-bar-fill"
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Low Stock Alerts */}
          <div className="dash-panel" style={{ marginTop: 20 }}>
            <div className="dash-panel-head">
              <h2>Low Stock Alerts</h2>
              <Link to="/products" className="btn-link">
                Restock in Catalog →
              </Link>
            </div>
            {lowStockItems.length === 0 ? (
              <p className="dash-muted">All products are well stocked.</p>
            ) : (
              <div className="dash-list dash-list-scroll">
                {lowStockItems.map((p) => (
                  <div key={p.id} className="dash-list-row">
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 12 }}
                    >
                      {p.imageUrl ? (
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          style={{
                            width: 40,
                            height: 40,
                            objectFit: "cover",
                            borderRadius: "var(--radius-sm)",
                          }}
                        />
                      ) : (
                        <div
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: "var(--radius-sm)",
                            background: "var(--bg)",
                          }}
                        />
                      )}
                      <div>
                        <strong>{p.name}</strong>
                        <div className="dash-muted">
                          {p.category} • ₹{p.price}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`stock-pill ${p.stock <= 0 ? "out" : "low"}`}
                      style={{ position: "static" }}
                    >
                      {p.stock <= 0 ? "Out of Stock" : `Only ${p.stock} left`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
