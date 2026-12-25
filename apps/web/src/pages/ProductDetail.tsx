import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { fetchProduct } from '@mono/api-client';
import type { Product } from '@mono/types';
import { useCart } from '../context/CartContext';

export default function ProductDetail() {
  const { id } = useParams();
  const { addToCart } = useCart();
  const [product, setProduct] = useState<Product | null>(null);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setQty(1);
    fetchProduct(id)
      .then(setProduct)
      .catch(err => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <p className="loading">Loading...</p>;
  if (error || !product) {
    return (
      <div className="empty">
        <h2>{error || 'Product not found'}</h2>
        <Link to="/" className="btn btn-primary">Go home</Link>
      </div>
    );
  }

  const handleAdd = () => {
    addToCart(product, qty);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  return (
    <div className="detail">
      {product.imageUrl ? (
        <img src={product.imageUrl} alt={product.name} />
      ) : (
        <div className="card-img-placeholder" style={{ borderRadius: 'var(--radius)', aspectRatio: 1 }}>
          No Image
        </div>
      )}
      <div>
        <h1>{product.name}</h1>
        <span className="cat">{product.category}</span>
        <p className="price-big">₹{product.price}</p>
        <p>{product.description || 'Fresh quality product.'}</p>
        <p style={{ marginTop: 8, color: 'var(--text-muted)', fontSize: 14 }}>
          {product.stock > 0 ? `In stock: ${product.stock}` : 'Currently out of stock'}
        </p>
        <div className="qty-row">
          <button className="btn" onClick={() => setQty(q => Math.max(1, q - 1))}>−</button>
          <span>{qty}</span>
          <button
            className="btn"
            onClick={() => setQty(q => Math.min(product.stock || 1, q + 1))}
            disabled={qty >= product.stock}
          >
            +
          </button>
        </div>
        <button
          className="btn btn-primary btn-lg"
          onClick={handleAdd}
          disabled={product.stock <= 0}
        >
          {product.stock <= 0 ? 'Out of Stock' : added ? '✓ Added to Cart!' : 'Add to Cart'}
        </button>
        <p style={{ marginTop: 14 }}>
          <Link to="/cart" className="btn-link">Go to Cart →</Link>
        </p>
      </div>
    </div>
  );
}
