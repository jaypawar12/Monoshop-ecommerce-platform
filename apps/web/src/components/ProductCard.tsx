import { Link } from 'react-router-dom';
import { Minus, Plus } from 'lucide-react';
import type { Product } from '@mono/types';
import { useCart } from '../context/CartContext';

export default function ProductCard({ product }: { product: Product }) {
  const { cart, addToCart, updateQty } = useCart();
  const cartItem = cart.find(i => i.productId === product.id);
  const qty = cartItem?.qty ?? 0;

  return (
    <div className="card">
      <Link to={`/product/${product.id}`} className="card-img-wrap">
        {product.imageUrl ? (
          <img src={product.imageUrl} alt={product.name} />
        ) : (
          <div className="card-img-placeholder">No Image</div>
        )}
        {product.stock <= 0 ? (
          <span className="stock-tag out">Out of Stock</span>
        ) : product.stock <= 5 ? (
          <span className="stock-tag low">Only {product.stock} left</span>
        ) : null}
      </Link>

      <div className="card-body">
        <Link to={`/product/${product.id}`} className="card-title">
          {product.name}
        </Link>
        <div className="card-meta">
          <span className="price">₹{product.price}</span>
          <span className="cat">{product.category}</span>
        </div>

        {product.stock <= 0 ? (
          <button className="btn btn-primary" disabled>
            Out of Stock
          </button>
        ) : qty > 0 ? (
          <div className="qty-stepper">
            <button
              className="stepper-btn"
              onClick={() => updateQty(product.id, qty - 1)}
              aria-label={`Decrease quantity of ${product.name}`}
            >
              <Minus size={16} strokeWidth={2.5} />
            </button>
            <span className="stepper-count">{qty}</span>
            <button
              className="stepper-btn"
              onClick={() => updateQty(product.id, Math.min(product.stock, qty + 1))}
              disabled={qty >= product.stock}
              aria-label={`Increase quantity of ${product.name}`}
            >
              <Plus size={16} strokeWidth={2.5} />
            </button>
          </div>
        ) : (
          <button className="btn btn-primary" onClick={() => addToCart(product)}>
            Add to Cart
          </button>
        )}
      </div>
    </div>
  );
}
