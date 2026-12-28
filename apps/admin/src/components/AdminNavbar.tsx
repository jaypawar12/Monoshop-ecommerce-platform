import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  ReceiptText,
  ExternalLink,
  LogOut,
  X,
  Tags,
  Users,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import logo from "../assets/images/logo.png";

interface AdminNavbarProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AdminNavbar({ isOpen, onClose }: AdminNavbarProps) {
  const { email, role, logout } = useAuth();
  const nav = useNavigate();
  const isSuperAdmin = role === "SUPER_ADMIN";

  const handleLogout = () => {
    logout();
    onClose();
    nav("/login");
  };

  return (
    <>
      {isOpen && <div className="sidebar-backdrop" onClick={onClose} />}

      <aside className={`sidebar ${isOpen ? "open" : ""}`}>
        <div className="sidebar-top">
          <div className="sidebar-brand">
            <Link
              to="/dashboard"
              className="sidebar-brand-link"
              onClick={onClose}
            >
              <span className="brand-icon">
                <img src={logo} alt="MonoShop" width={40} height={40} />
              </span>
              <div>
                <div className="brand-name">MonoShop</div>
                <span className="brand-role">
                  {isSuperAdmin ? "Super Admin" : "Admin Dashboard"}
                </span>
              </div>
            </Link>
            <button
              className="sidebar-close-btn"
              onClick={onClose}
              aria-label="Close menu"
            >
              <X size={20} />
            </button>
          </div>

          <nav className="sidebar-nav">
            <NavLink to="/dashboard" onClick={onClose}>
              <LayoutDashboard size={18} /> Dashboard
            </NavLink>
            <NavLink to="/products" onClick={onClose}>
              <Package size={18} /> Catalog
            </NavLink>
            <NavLink to="/orders" onClick={onClose}>
              <ReceiptText size={18} /> Orders
            </NavLink>
            <NavLink to="/categories" onClick={onClose}>
              <Tags size={18} /> Categories
            </NavLink>
            <NavLink to="/users" onClick={onClose}>
              <Users size={18} /> Users
            </NavLink>
            {isSuperAdmin && (
              <NavLink to="/admins" onClick={onClose}>
                <ShieldCheck size={18} /> Admins
              </NavLink>
            )}
            <a
              href="http://localhost:5173"
              target="_blank"
              rel="noreferrer"
              onClick={onClose}
            >
              <ExternalLink size={18} /> View Shop
            </a>
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="admin-profile">
            <div className="admin-avatar">
              {(email ?? "A").charAt(0).toUpperCase()}
            </div>
            <div className="admin-email" title={email ?? ""}>
              {email}
            </div>
          </div>
          <button
            className="btn btn-sm btn-danger-outline"
            style={{ width: "100%" }}
            onClick={handleLogout}
          >
            <LogOut size={15} /> Logout
          </button>
        </div>
      </aside>
    </>
  );
}
