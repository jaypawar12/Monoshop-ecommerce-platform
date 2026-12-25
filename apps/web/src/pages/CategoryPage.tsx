import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { Search, ArrowDownUp, X } from 'lucide-react';
import { type Product } from '@mono/types';
import { fetchProducts } from '@mono/api-client';
import ProductCard from '../components/ProductCard';
import {
  filterProducts,
  sortProducts,
  SORT_OPTIONS,
  type SortKey,
} from '../lib/productFilters';

export default function CategoryPage() {
  const { cat } = useParams();
  const valid = cat ? decodeURIComponent(cat) : '';
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') ?? '';
  const sort = (searchParams.get('sort') as SortKey) ?? 'newest';

  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    fetchProducts()
      .then(setAllProducts)
      .catch(err => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, []);

  const products = useMemo(() => {
    const inCat = allProducts.filter(p => p.category === valid && !p.isHidden);
    const searched = filterProducts(inCat, query);
    return sortProducts(searched, sort);
  }, [allProducts, valid, query, sort]);

  const totalInCat = useMemo(
    () => allProducts.filter(p => p.category === valid && !p.isHidden).length,
    [allProducts, valid]
  );

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <Link to="/" className="back-link">← Home</Link>
          <h1>{valid}</h1>
          <p className="admin-subtitle">
            {totalInCat} {totalInCat === 1 ? 'product' : 'products'} in this category
          </p>
        </div>
      </div>

      <div className="catalog-toolbar">
        <div className="search-box">
          <Search size={18} className="search-box-icon" />
          <input
            type="search"
            placeholder={`Search in ${valid}...`}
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

      {error && <p className="error">{error}</p>}

      {loading ? (
        <p className="loading">Loading...</p>
      ) : products.length === 0 ? (
        <div className="empty">
          <h2>No products found</h2>
          <p>
            {query
              ? `No results for "${query}" in ${valid}.`
              : `No products in ${valid} yet.`}
          </p>
          {query && (
            <button
              type="button"
              className="btn-primary"
              onClick={() => updateParam('q', '')}
            >
              Clear search
            </button>
          )}
        </div>
      ) : (
        <>
          {query && (
            <p className="results-count">
              Showing <strong>{products.length}</strong>{' '}
              result{products.length === 1 ? '' : 's'} for <strong>"{query}"</strong>
            </p>
          )}
          <div className="product-grid">
            {products.map(p => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}