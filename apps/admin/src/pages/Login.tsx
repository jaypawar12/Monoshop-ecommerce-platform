import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  ShoppingBag,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  PackageCheck,
  Activity,
  ShieldCheck,
} from "lucide-react";
import { adminLogin } from "@mono/api-client";
import { useAuth } from "../context/AuthContext";
import authBgImg from "../assets/images/auth-bg-img.webp";

export default function Login() {
  const nav = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await adminLogin(email.trim(), password);
      if (res.role !== "ADMIN" && res.role !== "SUPER_ADMIN") {
        setError("Only Admin and Super Admin accounts can sign in here.");
        return;
      }
      login(res.email, res.role, res.area ?? null);
      nav("/dashboard");
    } catch (err) {
      setError((err as Error).message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page admin-auth-page">
      <div
        className="auth-bg-layer"
        style={{ backgroundImage: `url(${authBgImg})` }}
      />
      <div className="auth-shell admin-auth-shell">
        {/* Left Showcase Panel */}
        <div className="auth-side-panel admin-auth-panel">
          <div className="auth-side-glow glow-1" />
          <div className="auth-side-glow glow-2" />

          <div className="auth-side-content">
            <div className="auth-side-brand">
              <span className="auth-side-logo">
                <ShoppingBag size={22} />
              </span>
              <span>MonoShop Admin</span>
            </div>

            <div className="auth-side-hero">
              <span className="auth-eyebrow admin-auth-badge">
                Operations Console
              </span>
              <h2>Manage catalog, stock, and live fulfillment.</h2>
              <p>
                Sign in with an authorized Admin or Super Admin account to
                monitor users, approve requests, and oversee store health.
              </p>
            </div>

            <div className="auth-features">
              <div className="auth-feature-item">
                <span className="auth-feature-icon">
                  <PackageCheck size={18} />
                </span>
                <div>
                  <strong>Catalog &amp; Stock</strong>
                  <span>Sync SKUs, categories, and availability</span>
                </div>
              </div>

              <div className="auth-feature-item">
                <span className="auth-feature-icon">
                  <Activity size={18} />
                </span>
                <div>
                  <strong>Order Dispatch</strong>
                  <span>Advance 6-step fulfillment without lag</span>
                </div>
              </div>

              <div className="auth-feature-item">
                <span className="auth-feature-icon">
                  <ShieldCheck size={18} />
                </span>
                <div>
                  <strong>Restricted Access</strong>
                  <span>Protected staff session &amp; audit trail</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="auth-form-panel">
          <div className="auth-form-inner">
            <div className="auth-brand">
              <h1>MonoShop Admin</h1>
              <p>Sign in to manage catalog, users &amp; orders</p>
            </div>

            {error && <div className="auth-error">{error}</div>}

            <form className="auth-form" onSubmit={submit}>
              <label className="auth-field">
                <span>Email</span>
                <div className="auth-input-wrap">
                  <Mail size={17} className="auth-input-icon" />
                  <input
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    type="email"
                    placeholder="admin@shop.com"
                    required
                  />
                </div>
              </label>

              <label className="auth-field">
                <span>Password</span>
                <div className="auth-input-wrap">
                  <Lock size={17} className="auth-input-icon" />
                  <input
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    type={showPass ? "text" : "password"}
                    placeholder="Enter password"
                    required
                  />
                  <button
                    type="button"
                    className="auth-eye-btn"
                    onClick={() => setShowPass((prev) => !prev)}
                    aria-label="Toggle password visibility"
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              <button
                className="btn btn-primary btn-lg auth-submit"
                type="submit"
                disabled={loading}
              >
                {loading ? "Logging in..." : "Login"}
                {!loading && <ArrowRight size={16} />}
              </button>
            </form>

            <p className="hint">Demo: admin@shop.com / admin123</p>
          </div>
        </div>
      </div>
    </div>
  );
}
