import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  ShoppingBag,
  ShoppingCart,
  Menu,
  X,
  User,
  LogOut,
  MoveRight,
  Users,
} from "lucide-react";
import { CATEGORIES } from "@mono/types";
import { fetchCategories } from "@mono/api-client";
import { useCart } from "../context/CartContext";
import { useUserAuth } from "../context/UserAuthContext";

export default function Navbar() {
  const { count, clearCart } = useCart();
  const { user, logout } = useUserAuth();
  const navigate = useNavigate();
  const [categories, setCategories] = useState<string[]>(CATEGORIES);
  const [menuOpen, setMenuOpen] = useState(false);

  const isHandler = user?.role === "COMMUNITY_HANDLER";

  useEffect(() => {
    fetchCategories()
      .then((cats) => {
        if (cats.length > 0) setCategories(cats);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  const handleLogout = () => {
    clearCart();
    logout();
    closeMenu();
    navigate("/");
  };

  return (
    <>
      <header className="navbar">
        <Link to="/" className="brand" onClick={closeMenu}>
          <ShoppingBag size={22} strokeWidth={2.3} />
          <span>MonoShop</span>
        </Link>

        <nav className="navbar-nav">
          {categories.map((c) => (
            <NavLink key={c} to={`/category/${encodeURIComponent(c)}`}>
              {c}
            </NavLink>
          ))}
        </nav>

        <div className="nav-right">
          <NavLink to="/shop" className="nav-link-text">
            Shop All
          </NavLink>

          {isHandler && (
            <NavLink to="/handler" className="nav-link-text">
              <Users size={14} style={{ marginRight: 4, verticalAlign: "-2px" }} />
              Handler Panel
            </NavLink>
          )}

          <Link to="/cart" className="cart-link" onClick={closeMenu}>
            <ShoppingCart size={16} />
            <span className="cart-text">Cart</span>
            {count > 0 && <span className="badge">{count}</span>}
          </Link>

          {user ? (
            <div className="nav-user-pill">
              <Link to="/profile" className="nav-user-name">
                <User size={14} />
                <span>{user.name.split(" ")[0]}</span>
              </Link>
              <button
                type="button"
                className="nav-logout-btn"
                onClick={handleLogout}
                title="Logout"
                aria-label="Logout"
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <Link to="/login" className="nav-login-btn">
              <span>Login</span>
              <MoveRight size={14} />
            </Link>
          )}

          <button
            className="menu-toggle"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={22} />
          </button>
        </div>
      </header>

      {menuOpen && (
        <>
          <div className="mobile-menu-backdrop" onClick={closeMenu} />
          <aside
            className="mobile-menu"
            role="dialog"
            aria-label="Navigation menu"
          >
            <div className="mobile-menu-head">
              <span className="mobile-menu-title">
                <ShoppingBag size={20} strokeWidth={2.3} />
                MonoShop
              </span>
              <button
                className="menu-close"
                onClick={closeMenu}
                aria-label="Close menu"
              >
                <X size={20} />
              </button>
            </div>

            <nav className="mobile-menu-nav">
              <div className="mobile-menu-section">Categories</div>
              {categories.map((c) => (
                <NavLink
                  key={c}
                  to={`/category/${encodeURIComponent(c)}`}
                  onClick={closeMenu}
                >
                  {c}
                </NavLink>
              ))}

              <div className="mobile-menu-section">Shop &amp; Orders</div>
              <NavLink to="/shop" onClick={closeMenu}>
                Shop All
              </NavLink>
              <NavLink to="/orders" onClick={closeMenu}>
                My Orders
              </NavLink>
              <NavLink to="/track" onClick={closeMenu}>
                Track Order
              </NavLink>

              {isHandler && (
                <>
                  <div className="mobile-menu-section">Community Handler</div>
                  <NavLink to="/handler" onClick={closeMenu}>
                    Handler Panel
                  </NavLink>
                </>
              )}

              <div className="mobile-menu-section">Account</div>
              {user ? (
                <>
                  <NavLink to="/profile" onClick={closeMenu}>
                    My Profile ({user.name.split(" ")[0]})
                  </NavLink>
                  <button
                    type="button"
                    className="mobile-logout-btn"
                    onClick={handleLogout}
                  >
                    <LogOut size={16} />
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <NavLink to="/login" onClick={closeMenu}>
                    Login
                  </NavLink>
                  <NavLink to="/signup" onClick={closeMenu}>
                    Create Account
                  </NavLink>
                </>
              )}
            </nav>
          </aside>
        </>
      )}
    </>
  );
}
