import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Truck,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { useUserAuth } from '../context/UserAuthContext';
import authBgImg from '../assets/images/auth-bg-img.webp';

type FromSource = string | { pathname?: string } | undefined;

type LocationState = {
  from?: FromSource;
  pendingNotice?: string;
} | null;

function resolveFromPath(from: FromSource): string {
  if (typeof from === 'string' && from.startsWith('/')) return from;
  if (from && typeof from === 'object' && typeof from.pathname === 'string') {
    return from.pathname;
  }
  return '/';
}

export default function Login() {
  const { login } = useUserAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState;
  const fromPath = resolveFromPath(state?.from);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email.trim(), password);
      navigate(fromPath, { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed.';
      if (msg.toLowerCase().includes('pending')) {
        setError('Your account is pending admin approval. You can sign in once approved.');
      } else if (msg.toLowerCase().includes('rejected')) {
        setError('Your signup request was rejected by the admin.');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div
        className="auth-bg-layer"
        style={{ backgroundImage: `url(${authBgImg})` }}
      />

      <div className="auth-shell">
        <div className="auth-side-panel">
          <div className="auth-side-glow glow-1" />
          <div className="auth-side-glow glow-2" />

          <div className="auth-side-content">
            <Link to="/" className="auth-side-brand">
              <span className="auth-side-logo">
                <ShoppingBag size={22} />
              </span>
              <span>MonoShop</span>
            </Link>

            <div className="auth-side-hero">
              <span className="auth-eyebrow">Fresh Daily Groceries</span>
              <h2>Everything fresh, delivered to your doorstep.</h2>
              <p>
                Sign in to reorder favorites faster, manage saved addresses, and
                track every order live step by step.
              </p>
            </div>

            <div className="auth-features">
              <div className="auth-feature-item">
                <span className="auth-feature-icon">
                  <Truck size={18} />
                </span>
                <div>
                  <strong>Fast Delivery</strong>
                  <span>Straight from store to your home</span>
                </div>
              </div>

              <div className="auth-feature-item">
                <span className="auth-feature-icon">
                  <Clock size={18} />
                </span>
                <div>
                  <strong>Live Order Tracking</strong>
                  <span>Real-time updates from pack to delivery</span>
                </div>
              </div>

              <div className="auth-feature-item">
                <span className="auth-feature-icon">
                  <ShieldCheck size={18} />
                </span>
                <div>
                  <strong>Quality Assured</strong>
                  <span>Handpicked fruits, veggies &amp; dairy</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="auth-form-panel">
          <div className="auth-form-inner">
            <div className="auth-brand">
              <h1>Welcome Back</h1>
              <p>Sign in to continue shopping with MonoShop.</p>
            </div>

            {state?.pendingNotice && !error && (
              <div className="auth-hint" style={{ marginBottom: 16 }}>
                {state.pendingNotice}
              </div>
            )}

            {error && <div className="auth-error">{error}</div>}

            <form className="auth-form" onSubmit={handleSubmit}>
              <label className="auth-field">
                <span>Email Address</span>
                <div className="auth-input-wrap">
                  <Mail size={17} className="auth-input-icon" />
                  <input
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    required
                  />
                </div>
              </label>

              <label className="auth-field">
                <span>Password</span>
                <div className="auth-input-wrap">
                  <Lock size={17} className="auth-input-icon" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    placeholder="Enter your password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="auth-eye-btn"
                    onClick={() => setShowPass(prev => !prev)}
                    aria-label="Toggle password visibility"
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              <button type="submit" className="btn-primary auth-submit" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign In'}
                {!loading && <ArrowRight size={16} />}
              </button>
            </form>

            <p className="auth-switch">
              Don&apos;t have an account?{' '}
              <Link to="/signup" state={{ from: fromPath }}>
                Create one
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
