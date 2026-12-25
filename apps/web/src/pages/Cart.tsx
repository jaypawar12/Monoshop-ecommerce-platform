import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';

export default function Cart() {
  const { cart, updateQty, removeFromCart, clearCart, total } = useCart();

  if (cart.length === 0) {
    return (
      <div className="empty">
        <h2>Your cart is empty</h2>
        <Link to="/" className="btn btn-primary">Continue Shopping</Link>
      </div>
    );
  }

  return (
    <section className="section">
      <h2>Your Cart ({cart.length})</h2>

      <div className="cart-list">
        {cart.map(item => (
          <div key={item.productId} className="cart-item">
            {item.imageUrl ? (
              <img src={item.imageUrl} alt={item.name} />
            ) : (
              <div className="card-img-placeholder" style={{ width: 90, height: 90, borderRadius: 'var(--radius-sm)' }}>
                No Image
              </div>
            )}

            <div>
              <h3>{item.name}</h3>
              <p>₹{item.price} each</p>
            </div>

            <div className="qty-row" style={{ margin: 0 }}>
              <button className="btn" onClick={() => updateQty(item.productId, item.qty - 1)}>
                −
              </button>
              <span>{item.qty}</span>
              <button className="btn" onClick={() => updateQty(item.productId, item.qty + 1)}>
                +
              </button>
            </div>

            <strong>₹{item.price * item.qty}</strong>

            <button
              className="btn-link danger"
              onClick={() => removeFromCart(item.productId)}
            >
              Remove
            </button>
          </div>
        ))}
      </div>

      <div className="cart-footer">
        <button className="btn" onClick={clearCart}>Clear Cart</button>
        <div className="cart-summary">
          <span>Total: <strong>₹{total}</strong></span>
          <Link to="/checkout" className="btn btn-primary btn-lg">
            Proceed to Checkout →
          </Link>
        </div>
      </div>
    </section>
  );
}
