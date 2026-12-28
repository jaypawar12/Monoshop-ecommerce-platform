import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Apple,
  Carrot,
  Milk,
  Tag,
  Plus,
  Trash2,
  RefreshCw,
  ArrowRight,
} from "lucide-react";
import type { Product } from "@mono/types";
import {
  fetchCategories,
  createCategory,
  removeCategory,
  fetchProducts,
} from "@mono/api-client";

function getCategoryIcon(cat: string) {
  if (cat === "Fruits") return <Apple size={24} strokeWidth={2} />;
  if (cat === "Vegetable") return <Carrot size={24} strokeWidth={2} />;
  if (cat === "Dairy Product") return <Milk size={24} strokeWidth={2} />;
  return <Tag size={22} strokeWidth={2} />;
}

export default function Categories() {
  const [categories, setCategories] = useState<string[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [newCategory, setNewCategory] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const [cats, prods] = await Promise.all([
        fetchCategories(),
        fetchProducts(),
      ]);
      setCategories(cats);
      setProducts(prods);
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

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const name = newCategory.trim();
    if (!name) return;
    setSaving(true);
    try {
      const updated = await createCategory(name);
      setCategories(updated);
      setNewCategory("");
      setError("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: string) => {
    if (!confirm(`Delete category "${cat}"?`)) return;
    try {
      const updated = await removeCategory(cat);
      setCategories(updated);
      setError("");
    } catch (err) {
      alert((err as Error).message);
    }
  };

  const categoryStats = useMemo(() => {
    return categories.map((cat) => {
      const items = products.filter((p) => p.category === cat);
      const visibleCount = items.filter((p) => !p.isHidden).length;
      const hiddenCount = items.filter((p) => p.isHidden).length;
      const totalStock = items.reduce((s, p) => s + p.stock, 0);
      const inventoryValue = items.reduce((s, p) => s + p.price * p.stock, 0);
      const avgPrice =
        items.length > 0
          ? Math.round(items.reduce((s, p) => s + p.price, 0) / items.length)
          : 0;
      const lowStockCount = items.filter((p) => p.stock <= 5).length;

      return {
        cat,
        count: items.length,
        visibleCount,
        hiddenCount,
        totalStock,
        inventoryValue,
        avgPrice,
        lowStockCount,
      };
    });
  }, [categories, products]);

  const totalVisible = products.filter((p) => !p.isHidden).length;
  const totalHidden = products.filter((p) => p.isHidden).length;
  const totalInventoryValue = products.reduce(
    (s, p) => s + p.price * p.stock,
    0,
  );

  return (
    <div>
      {/* Header */}
      <div className="admin-header">
        <div>
          <h1>Categories Management</h1>
          <p className="admin-subtitle">
            Add, manage & review product categories across your store
          </p>
        </div>
        <button className="btn" onClick={() => void load()}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {/* Add Category Bar */}
      <form
        onSubmit={handleAdd}
        className="catalog-toolbar"
        style={{ marginBottom: 20 }}
      >
        <input
          className="search-input"
          placeholder="Enter new category name (e.g. Bakery, Snacks, Beverages)..."
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value)}
          required
        />
        <button className="btn btn-primary" type="submit" disabled={saving}>
          <Plus size={16} /> {saving ? "Adding..." : "Add Category"}
        </button>
      </form>

      {/* Summary Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Categories</div>
          <div className="stat-value">{categories.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Visible Products</div>
          <div className="stat-value success">{totalVisible}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Hidden Products</div>
          <div className="stat-value danger">{totalHidden}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Inventory Value</div>
          <div className="stat-value">₹{totalInventoryValue}</div>
        </div>
      </div>

      {error && <p className="error">{error}</p>}

      {loading ? (
        <div className="empty">
          <p>Loading categories...</p>
        </div>
      ) : (
        <div className="catalog-grid">
          {categoryStats.map((item) => (
            <div
              className="dash-panel"
              key={item.cat}
              style={{ display: "flex", flexDirection: "column", gap: 14 }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: "var(--radius-sm)",
                      background: "var(--primary-50)",
                      color: "var(--primary-dark)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {getCategoryIcon(item.cat)}
                  </div>
                  <div>
                    <h2 style={{ fontSize: 18, fontWeight: 700 }}>{item.cat}</h2>
                    <span className="dash-muted">
                      {item.count} total products
                    </span>
                  </div>
                </div>
                <button
                  className="btn btn-sm btn-danger-outline"
                  onClick={() => handleDelete(item.cat)}
                  title={
                    item.count > 0
                      ? "Move or delete products first"
                      : "Delete category"
                  }
                >
                  <Trash2 size={14} />
                </button>
              </div>

              <div className="order-items" style={{ marginBottom: 0 }}>
                <div className="summary-row">
                  <span>Visible / Hidden</span>
                  <strong>
                    {item.visibleCount} / {item.hiddenCount}
                  </strong>
                </div>
                <div className="summary-row">
                  <span>Total Stock Qty</span>
                  <strong>{item.totalStock}</strong>
                </div>
                <div className="summary-row">
                  <span>Avg. Price</span>
                  <strong>₹{item.avgPrice}</strong>
                </div>
                <div className="summary-row total" style={{ fontSize: 15 }}>
                  <strong>Inventory Value</strong>
                  <strong style={{ color: "var(--primary-dark)" }}>
                    ₹{item.inventoryValue}
                  </strong>
                </div>
              </div>

              <Link
                to={`/products?category=${encodeURIComponent(item.cat)}`}
                className="btn btn-primary"
                style={{ width: "100%", marginTop: "auto" }}
              >
                View {item.cat} <ArrowRight size={15} />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
