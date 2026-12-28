import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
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
  MapPin,
  ChevronDown,
  Search,
  Check,
} from 'lucide-react';
import { AREAS, type Area } from '@mono/types';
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

function AreaDropdown({
  value,
  onChange,
}: {
  value: Area | '';
  onChange: (next: Area) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const filteredAreas = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return AREAS;
    return AREAS.filter(a => a.toLowerCase().includes(q));
  }, [query]);

  return (
    <div className="area-dropdown" ref={wrapRef}>
      <button
        type="button"
        className={`area-dropdown-trigger ${!value ? 'is-empty' : ''} ${
          open ? 'is-open' : ''
        }`}
        onClick={() => setOpen(prev => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <MapPin size={17} className="auth-input-icon" />
        <span className="area-dropdown-label">{value || 'Choose your area'}</span>
        <ChevronDown
          size={16}
          className={`area-dropdown-chevron ${open ? 'rotate' : ''}`}
        />
      </button>

      {open && (
        <div className="area-dropdown-menu" role="listbox">
          <div className="area-dropdown-search">
            <Search size={14} className="area-search-icon" />
            <input
              type="text"
              placeholder="Search area..."
              value={query}
              onChange={e => setQuery(e.target.value)}
              autoFocus
            />
          </div>

          <div className="area-dropdown-list">
            {filteredAreas.length === 0 ? (
              <div className="area-dropdown-empty">No area found</div>
            ) : (
              filteredAreas.map(item => {
                const selected = item === value;
                return (
                  <button
                    key={item}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className={`area-dropdown-option ${selected ? 'selected' : ''}`}
                    onClick={() => {
                      onChange(item);
                      setOpen(false);
                      setQuery('');
                    }}
                  >
                    <span>{item}</span>
                    {selected && <Check size={15} />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Signup() {
  const { signup } = useUserAuth();
  const location = useLocation();
  const state = location.state as LocationState;
  const fromPath = resolveFromPath(state?.from);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState<Area | ''>('');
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

    if (!area) {
      setError('Please select your area.');
      return;
    }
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
        area,
        password,
      });

      const notice =
        typeof res === 'object' && res !== null && 'message' in res && typeof res.message === 'string'
          ? res.message
          : `Your account request for ${area} has been submitted. You can sign in once approved.`;

      setPendingMessage(notice);
      setName('');
      setEmail('');
      setPhone('');
      setArea('');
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

                <div className="auth-field">
                  <span>Select Area</span>
                  <AreaDropdown value={area} onChange={setArea} />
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
