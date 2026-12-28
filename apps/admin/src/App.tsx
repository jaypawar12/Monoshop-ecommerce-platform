import { useState, type ReactNode } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Menu, ShoppingBag } from "lucide-react";
import { AuthProvider } from "./context/AuthContext";
import AdminGuard from "./components/AdminGuard";
import AdminNavbar from "./components/AdminNavbar";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Products from "./pages/Products";
import Orders from "./pages/Orders";
import OrderDetail from "./pages/OrderDetail";
import Categories from "./pages/Categories";
import AdminUsersTab from "./pages/AdminUsersTab";
import AdminsTab from "./pages/AdminsTab";

function Layout({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="admin-shell">
      <div className="mobile-topbar">
        <button
          className="menu-toggle-btn"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open menu"
        >
          <Menu size={22} />
        </button>
        <div className="mobile-brand">
          <ShoppingBag size={18} />
          <span>MonoShop Admin</span>
        </div>
      </div>

      <AdminNavbar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <main className="admin-main">{children}</main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/dashboard"
            element={
              <AdminGuard>
                <Layout>
                  <Dashboard />
                </Layout>
              </AdminGuard>
            }
          />
          <Route
            path="/products"
            element={
              <AdminGuard>
                <Layout>
                  <Products />
                </Layout>
              </AdminGuard>
            }
          />
          <Route
            path="/orders"
            element={
              <AdminGuard>
                <Layout>
                  <Orders />
                </Layout>
              </AdminGuard>
            }
          />
          <Route
            path="/orders/:id"
            element={
              <AdminGuard>
                <Layout>
                  <OrderDetail />
                </Layout>
              </AdminGuard>
            }
          />
          <Route
            path="/categories"
            element={
              <AdminGuard>
                <Layout>
                  <Categories />
                </Layout>
              </AdminGuard>
            }
          />
          <Route
            path="/users"
            element={
              <AdminGuard>
                <Layout>
                  <AdminUsersTab />
                </Layout>
              </AdminGuard>
            }
          />
          <Route
            path="/admins"
            element={
              <AdminGuard>
                <Layout>
                  <AdminsTab />
                </Layout>
              </AdminGuard>
            }
          />

          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
