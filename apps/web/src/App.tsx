import type { ReactNode } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { CartProvider } from "./context/CartContext";
import { useUserAuth } from "./context/UserAuthContext";
import Navbar from "./components/Navbar";
import Home from "./pages/Home";
import CategoryPage from "./pages/CategoryPage";
import ProductDetail from "./pages/ProductDetail";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import OrderSuccess from "./pages/OrderSuccess";
import TrackOrder from "./pages/TrackOrder";
import MyOrders from "./pages/MyOrders";
import Shop from "./pages/Shop";
import Footer from "./components/Footer";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Profile from "./pages/Profile";
import HandlerDashboard from "./pages/HandlerDashboard";
import ActiveOrderBar from "./components/ActiveOrderBar";

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user } = useUserAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <>{children}</>;
}

function HandlerRoute({ children }: { children: ReactNode }) {
  const { user } = useUserAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (user.role !== "COMMUNITY_HANDLER") {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { user } = useUserAuth();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || "/";

  if (user) {
    return <Navigate to={from} replace />;
  }

  return <>{children}</>;
}

function UserLayout({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <Navbar />
      <ActiveOrderBar />
      <main className="container" style={{ flex: 1, width: "100%" }}>
        {children}
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <CartProvider>
      <BrowserRouter>
        <Routes>
          {/* Public browsing routes */}
          <Route
            path="/"
            element={
              <UserLayout>
                <Home />
              </UserLayout>
            }
          />
          <Route
            path="/shop"
            element={
              <UserLayout>
                <Shop />
              </UserLayout>
            }
          />
          <Route
            path="/category/:cat"
            element={
              <UserLayout>
                <CategoryPage />
              </UserLayout>
            }
          />
          <Route
            path="/product/:id"
            element={
              <UserLayout>
                <ProductDetail />
              </UserLayout>
            }
          />
          <Route
            path="/cart"
            element={
              <UserLayout>
                <Cart />
              </UserLayout>
            }
          />
          <Route
            path="/track"
            element={
              <UserLayout>
                <TrackOrder />
              </UserLayout>
            }
          />
          <Route
            path="/track/:id"
            element={
              <UserLayout>
                <TrackOrder />
              </UserLayout>
            }
          />

          {/* Login required for ordering & account actions */}
          <Route
            path="/checkout"
            element={
              <ProtectedRoute>
                <UserLayout>
                  <Checkout />
                </UserLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/order-success/:id"
            element={
              <ProtectedRoute>
                <UserLayout>
                  <OrderSuccess />
                </UserLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute>
                <UserLayout>
                  <MyOrders />
                </UserLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />

          {/* Community Handler portal (user storefront side) */}
          <Route
            path="/handler"
            element={
              <HandlerRoute>
                <UserLayout>
                  <HandlerDashboard />
                </UserLayout>
              </HandlerRoute>
            }
          />

          {/* Auth pages */}
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <Login />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/signup"
            element={
              <PublicOnlyRoute>
                <Signup />
              </PublicOnlyRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </CartProvider>
  );
}
