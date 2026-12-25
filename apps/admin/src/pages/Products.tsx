import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Pencil,
  Trash2,
  Plus,
  RefreshCw,
  LayoutGrid,
  Table2,
  Eye,
  EyeOff,
} from "lucide-react";
import { CATEGORIES, type Category, type Product } from "@mono/types";
import {
  fetchProducts,
  fetchCategories,
  createProduct,
  updateProduct,
  removeProduct,
} from "@mono/api-client";

const EMPTY_FORM = {
  name: "",
  price: 0,
  category: "Fruits" as Category,
  imageUrl: "",
  stock: 10,
  description: "",
};

function getStockStatus(stock: number) {
  if (stock <= 0) return { label: "Out of Stock", cls: "out" };
  if (stock <= 5) return { label: "Low Stock", cls: "low" };
  return { label: "In Stock", cls: "in" };
}

export default function Products() {
  const [searchParams] = useSearchParams();
  const initialCat = searchParams.get("category");

  const [categories, setCategories] = useState<string[]>(CATEGORIES);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Catalog controls
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<"All" | Category>(
    initialCat || "All"
  );
  const [viewMode, setViewMode] = useState<"grid" | "table">("table");

  // Add / Edit modal
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = async () => {
    setLoading(true);
    try {
      const [prods, cats] = await Promise.all([
        fetchProducts(),
        fetchCategories(),
      ]);
      setProducts(prods);
      if (cats.length > 0) setCategories(cats);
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

  useEffect(() => {
    if (initialCat) setSelectedCategory(initialCat);
  }, [initialCat]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat =
        selectedCategory === "All" || p.category === selectedCategory;
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.description ?? "").toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [products, search, selectedCategory]);

  const stats = useMemo(() => {
    return {
      total: products.length,
      inStock: products.filter((p) => p.stock > 5).length,
      lowStock: products.filter((p) => p.stock > 0 && p.stock <= 5).length,
      hidden: products.filter((p) => p.isHidden).length,
    };
  }, [products]);

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      category: categories[0] ?? "Fruits",
    });
    setShowModal(true);
  };

  const openEditModal = (p: Product) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      price: p.price,
      category: p.category,
      imageUrl: p.imageUrl,
      stock: p.stock,
      description: p.description ?? "",
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      category: categories[0] ?? "Fruits",
    });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.price) return;
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        name: form.name.trim(),
        description: form.description.trim(),
      };
      if (editingId) {
        await updateProduct(editingId, payload);
      } else {
        await createProduct(payload);
      }
      closeModal();
      await load();
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleVisibility = async (p: Product) => {
    try {
      const updated = await updateProduct(p.id, { isHidden: !p.isHidden });
      setProducts((prev) =>
        prev.map((item) => (item.id === p.id ? updated : item))
      );
    } catch (err) {
      alert((err as Error).message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this product?")) return;
    try {
      await removeProduct(id);
      await load();
    } catch (err) {
      alert((err as Error).message);
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="admin-header">
        <div>
          <h1>Product Catalog</h1>
          <p className="admin-subtitle">
            Manage your store items, categories, pricing, stock & visibility
          </p>
        </div>
        <div className="header-actions">
          <button className="btn" onClick={load}>
            <RefreshCw size={15} /> Refresh
          </button>
          <button className="btn btn-primary" onClick={openAddModal}>
            <Plus size={16} /> Add Product
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Products</div>
          <div className="stat-value">{stats.total}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">In Stock</div>
          <div className="stat-value success">{stats.inStock}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Low Stock</div>
          <div className="stat-value warn">{stats.lowStock}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Hidden</div>
          <div className="stat-value danger">{stats.hidden}</div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="catalog-toolbar">
        <input
          className="search-input"
          placeholder="Search products by name, category, or description..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="filter-chips">
          <button
            className={`chip ${selectedCategory === "All" ? "active" : ""}`}
            onClick={() => setSelectedCategory("All")}
          >
            All ({products.length})
          </button>
          {categories.map((c) => {
            const count = products.filter((p) => p.category === c).length;
            return (
              <button
                key={c}
                className={`chip ${selectedCategory === c ? "active" : ""}`}
                onClick={() => setSelectedCategory(c)}
              >
                {c} ({count})
              </button>
            );
          })}
        </div>
        <div className="view-toggle">
          <button
            className={viewMode === "table" ? "active" : ""}
            onClick={() => setViewMode("table")}
            title="Table view"
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <Table2 size={15} /> Table
          </button>
          <button
            className={viewMode === "grid" ? "active" : ""}
            onClick={() => setViewMode("grid")}
            title="Grid view"
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <LayoutGrid size={15} /> Grid
          </button>
        </div>
      </div>

      {error && <p className="error">{error}</p>}

      {/* Content */}
      {loading ? (
        <div className="empty">
          <p>Loading catalog...</p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="empty">
          <h2>No matching products</h2>
          <p>Try clearing your search/filter or add a new product.</p>
        </div>
      ) : viewMode === "grid" ? (
        <div className="catalog-grid">
          {filteredProducts.map((p) => {
            const status = getStockStatus(p.stock);
            return (
              <div
                className="catalog-card"
                key={p.id}
                style={{ opacity: p.isHidden ? 0.6 : 1 }}
              >
                <div className="catalog-img-wrap">
                  {p.imageUrl ? (
                    <img src={p.imageUrl} alt={p.name} />
                  ) : (
                    <div className="catalog-placeholder">No Image</div>
                  )}
                  <span className={`stock-pill ${p.isHidden ? "out" : status.cls}`}>
                    {p.isHidden ? "Hidden" : status.label}
                  </span>
                </div>
                <div className="catalog-body">
                  <span className="cat-badge">{p.category}</span>
                  <div className="catalog-title">{p.name}</div>
                  <p className="catalog-desc">
                    {p.description || "No description added yet."}
                  </p>
                  <div className="catalog-footer">
                    <div>
                      <div className="catalog-price">₹{p.price}</div>
                      <div className="catalog-stock-text">Qty: {p.stock}</div>
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        className="btn btn-sm"
                        onClick={() => handleToggleVisibility(p)}
                        title={p.isHidden ? "Show in shop" : "Hide from shop"}
                        aria-label={p.isHidden ? `Show ${p.name}` : `Hide ${p.name}`}
                      >
                        {p.isHidden ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                      <button
                        className="btn btn-sm"
                        onClick={() => openEditModal(p)}
                        title="Edit product"
                        aria-label={`Edit ${p.name}`}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        className="btn btn-sm btn-danger-outline"
                        onClick={() => handleDelete(p.id)}
                        title="Delete product"
                        aria-label={`Delete ${p.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((p) => {
                const status = getStockStatus(p.stock);
                return (
                  <tr key={p.id} style={{ opacity: p.isHidden ? 0.6 : 1 }}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        {p.imageUrl ? (
                          <img src={p.imageUrl} alt={p.name} />
                        ) : (
                          <div
                            style={{
                              width: 48,
                              height: 48,
                              borderRadius: "var(--radius-sm)",
                              background: "var(--bg)",
                            }}
                          />
                        )}
                        <strong>{p.name}</strong>
                      </div>
                    </td>
                    <td>
                      <span className="cat-badge">{p.category}</span>
                    </td>
                    <td>
                      <strong>₹{p.price}</strong>
                    </td>
                    <td>{p.stock}</td>
                    <td>
                      <span
                        className={`stock-pill ${p.isHidden ? "out" : status.cls}`}
                        style={{ position: "static" }}
                      >
                        {p.isHidden ? "Hidden" : status.label}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          className="btn btn-sm"
                          onClick={() => handleToggleVisibility(p)}
                          title={p.isHidden ? "Show in shop" : "Hide from shop"}
                          aria-label={p.isHidden ? `Show ${p.name}` : `Hide ${p.name}`}
                        >
                          {p.isHidden ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                        <button
                          className="btn btn-sm"
                          onClick={() => openEditModal(p)}
                          title="Edit product"
                          aria-label={`Edit ${p.name}`}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className="btn btn-sm btn-danger-outline"
                          onClick={() => handleDelete(p.id)}
                          title="Delete product"
                          aria-label={`Delete ${p.name}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>{editingId ? "Edit Product" : "Add New Product"}</h2>
              <button className="btn btn-sm" onClick={closeModal}>
                Close
              </button>
            </div>
            <form onSubmit={submit} className="form">
              <div className="form-grid">
                <label>
                  Name
                  <input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Fresh Alphonso Mango"
                    required
                  />
                </label>
                <label>
                  Price (₹)
                  <input
                    type="number"
                    min={1}
                    value={form.price}
                    onChange={(e) =>
                      setForm({ ...form, price: Number(e.target.value) })
                    }
                    required
                  />
                </label>
                <label>
                  Category
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as Category })
                    }
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Stock Qty
                  <input
                    type="number"
                    min={0}
                    value={form.stock}
                    onChange={(e) =>
                      setForm({ ...form, stock: Number(e.target.value) })
                    }
                  />
                </label>
              </div>
              <label>
                Image URL
                <input
                  value={form.imageUrl}
                  onChange={(e) =>
                    setForm({ ...form, imageUrl: e.target.value })
                  }
                  placeholder="https://... (optional)"
                />
                {form.imageUrl && (
                  <img
                    className="img-preview"
                    src={form.imageUrl}
                    alt="Preview"
                    onError={(e) => (e.currentTarget.style.display = "none")}
                  />
                )}
              </label>
              <label>
                Description
                <textarea
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Short product description..."
                />
              </label>
              <div className="modal-actions">
                <button type="button" className="btn" onClick={closeModal}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting}
                >
                  {submitting
                    ? "Saving..."
                    : editingId
                      ? "Save Changes"
                      : "Add to Catalog"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
