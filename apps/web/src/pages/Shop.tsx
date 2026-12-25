import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, ArrowDownUp, X } from 'lucide-react';
import { type Product } from '@mono/types';
import { fetchProducts, fetchCategories } from '@mono/api-client';
import ProductCard from '../components/ProductCard';
import {
  filterProducts,
  sortProducts,
  SORT_OPTIONS,
  type SortKey,
} from '../lib/productFilters';

export default function Shop() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') ?? '';
  const sort = (searchParams.get('sort') as SortKey) ?? 'newest';
  const category = searchParams.get('category') ?? '';

  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([fetchProducts(), fetchCategories()])
      .then(([p, c]) => {
        setAllProducts(p);
        setCategories(c);
      })
      .catch(err => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, []);

  const products = useMemo(() => {
    let list = allProducts.filter(p => !p.isHidden);
    if (category) list = list.filter(p => p.category === category);
    list = filterProducts(list, query);
    return sortProducts(list, sort);
  }, [allProducts, category, query, sort]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  };

  const hasFilters = Boolean(query || category || sort !== 'newest');

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Shop All Products</h1>
          <p className="admin-subtitle">
            {products.length} {products.length === 1 ? 'product' : 'products'} found
          </p>
        </div>
        {hasFilters && (
          <button
            type="button"
            className="btn"
            onClick={() => setSearchParams({}, { replace: true })}
          >
            Clear all filters
          </button>
        )}
      </div>

      <div className="catalog-toolbar">
        <div className="search-box">
          <Search size={18} className="search-box-icon" />
          <input
            type="search"
            placeholder="Search products..."
            value={query}
            onChange={e => updateParam('q', e.target.value)}
            className="search-box-input"
          />
          {query && (
            <button
              type="button"
              className="search-box-clear"
              onClick={() => updateParam('q', '')}
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="sort-box">
          <ArrowDownUp size={16} className="sort-icon" />
          <select
            value={sort}
            onChange={e => updateParam('sort', e.target.value)}
            className="sort-select"
            aria-label="Sort products"
          >
            {SORT_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="filter-chips">
        <button
          type="button"
          className={`chip ${!category ? 'active' : ''}`}
          onClick={() => updateParam('category', '')}
        >
          All
        </button>
        {categories.map(c => (
          <button
            key={c}
            type="button"
            className={`chip ${category === c ? 'active' : ''}`}
            onClick={() => updateParam('category', c)}
          >
            {c}
          </button>
        ))}
      </div>

      {error && <p className="error">{error}</p>}

      {loading ? (
        <p className="loading">Loading...</p>
      ) : products.length === 0 ? (
        <div className="empty">
          <h2>No products found</h2>
          <p>Try different search or filters.</p>
          {hasFilters && (
            <button
              type="button"
              className="btn-primary"
              onClick={() => setSearchParams({}, { replace: true })}
            >
              Clear all filters
            </button>
          )}
        </div>
      ) : (
        <div className="product-grid">
          {products.map(p => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}