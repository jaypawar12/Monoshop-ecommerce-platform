import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ShoppingBag,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Truck,
  ShieldCheck,
  Clock,
  CheckCircle2,
  User,
} from 'lucide-react';
import { useUserAuth } from '../context/UserAuthContext';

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


export default function Signup() {
  const { signup } = useUserAuth();
  const location = useLocation();
  const state = location.state as LocationState;
  const fromPath = resolveFromPath(state?.from);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pendingMessage, setPendingMessage] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setPendingMessage('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await signup({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
      });

      const notice =
        typeof res === 'object' && res !== null && 'message' in res && typeof res.message === 'string'
          ? res.message
          : 'Your account request has been sent to the admin. You can sign in once approved.';

      setPendingMessage(notice);
      setName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign up failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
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
              <span className="auth-eyebrow">Join MonoShop</span>
              <h2>Create your account in seconds.</h2>
              <p>
                Save your delivery address once, access your order history any
                time, and follow live 6-step tracking right from checkout.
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
              <h1>Create Account</h1>
              <p>Start shopping fresh groceries with MonoShop.</p>
            </div>

            {error && <div className="auth-error">{error}</div>}

            {pendingMessage ? (
              <div className="auth-pending-box">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                  <CheckCircle2 size={18} />
                  <span>Approval Pending</span>
                </div>
                <p style={{ margin: '8px 0 14px', fontSize: 14 }}>{pendingMessage}</p>
                <Link
                  to="/login"
                  state={{ from: fromPath, pendingNotice: pendingMessage }}
                  className="btn-primary auth-submit"
                  style={{ display: 'inline-flex', textDecoration: 'none' }}
                >
                  Go to Sign In
                </Link>
              </div>
            ) : (
              <form className="auth-form" onSubmit={handleSubmit}>
                <label className="auth-field">
                  <span>Full Name</span>
                  <div className="auth-input-wrap">
                    <User size={17} className="auth-input-icon" />
                    <input
                      type="text"
                      placeholder="Your full name"
                      value={name}
                      onChange={e => setName(e.target.value)}
                      required
                    />
                  </div>
                </label>

                <div className="auth-row-2">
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
                    <span>Phone Number</span>
                    <div className="auth-input-wrap">
                      <Phone size={17} className="auth-input-icon" />
                      <input
                        type="tel"
                        placeholder="9876543210"
                        value={phone}
                        onChange={e => setPhone(e.target.value)}
                        required
                      />
                    </div>
                  </label>
                </div>

                <div className="auth-row-2">
                  <label className="auth-field">
                    <span>Password</span>
                    <div className="auth-input-wrap">
                      <Lock size={17} className="auth-input-icon" />
                      <input
                        type={showPass ? 'text' : 'password'}
                        placeholder="Min 6 chars"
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

                  <label className="auth-field">
                    <span>Confirm Password</span>
                    <div className="auth-input-wrap">
                      <Lock size={17} className="auth-input-icon" />
                      <input
                        type={showPass ? 'text' : 'password'}
                        placeholder="Re-enter"
                        value={confirmPassword}
                        onChange={e => setConfirmPassword(e.target.value)}
                        required
                      />
                    </div>
                  </label>
                </div>

                <button type="submit" className="btn-primary auth-submit" disabled={loading}>
                  {loading ? 'Creating account...' : 'Create Account'}
                  {!loading && <ArrowRight size={16} />}
                </button>
              </form>
            )}

            <p className="auth-switch">
              Already have an account?{' '}
              <Link to="/login" state={{ from: fromPath }}>
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
