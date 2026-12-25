import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Apple, Carrot, Milk, Tag } from 'lucide-react';
import { CATEGORIES, type Product } from '@mono/types';
import { fetchCategories, fetchProducts } from '@mono/api-client';
import ProductCard from '../components/ProductCard';

function getCategoryIcon(cat: string) {
  if (cat === 'Fruits') return <Apple size={36} strokeWidth={1.9} />;
  if (cat === 'Vegetable') return <Carrot size={36} strokeWidth={1.9} />;
  if (cat === 'Dairy Product') return <Milk size={36} strokeWidth={1.9} />;
  return <Tag size={32} strokeWidth={1.9} />;
}

export default function Home() {
  const [categories, setCategories] = useState<string[]>(CATEGORIES);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([fetchProducts(), fetchCategories()])
      .then(([allProducts, allCats]) => {
        setProducts(allProducts.filter(p => !p.isHidden));
        if (allCats.length > 0) setCategories(allCats);
      })
      .catch(err => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, []);

  const featured = products.slice(0, 8);

  return (
    <div>
      <section className="hero">
        <h1>Fresh Groceries, Delivered</h1>
        <p>Fruits, Vegetables, Dairy & more straight to your door</p>
      </section>

      <section className="section">
        <h2>Shop by Category</h2>
        <div className="cat-grid">
          {categories.map(c => {
            const count = products.filter(p => p.category === c).length;
            return (
              <Link
                key={c}
                to={`/category/${encodeURIComponent(c)}`}
                className="cat-card"
              >
                <div
                  className="cat-emoji"
                  style={{
                    width: 68,
                    height: 68,
                    margin: '0 auto 14px',
                    borderRadius: 'var(--radius)',
                    background: 'var(--primary-50)',
                    color: 'var(--primary-dark)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {getCategoryIcon(c)}
                </div>
                <div className="cat-name">{c}</div>
                <div className="cat-count">
                  {count} {count === 1 ? 'item' : 'items'}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="section">
        <h2>Popular Products</h2>
        {error && <p className="error">{error}</p>}
        {loading ? (
          <p className="loading">Loading products...</p>
        ) : featured.length === 0 ? (
          <div className="empty"><h2>No products available yet</h2></div>
        ) : (
          <div className="product-grid">
            {featured.map(p => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </section>
    </div>
  );
}
