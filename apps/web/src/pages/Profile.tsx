import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User as UserIcon,
  Mail,
  Phone,
  MapPin,
  Package,
  Truck,
  LogOut,
  Save,
  CheckCircle2,
} from 'lucide-react';
import { fetchOrdersByPhone } from '@mono/api-client';
import { useUserAuth } from '../context/UserAuthContext';

export default function Profile() {
  const { user, updateProfile, logout } = useUserAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [address, setAddress] = useState(user?.address ?? '');
  const [orderCount, setOrderCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) {
      navigate('/login', { state: { from: '/profile' }, replace: true });
      return;
    }
    setName(user.name);
    setPhone(user.phone);
    setAddress(user.address ?? '');

    if (user.phone) {
      fetchOrdersByPhone(user.phone)
        .then(list => setOrderCount(list.length))
        .catch(() => {});
    }
  }, [user, navigate]);

  if (!user) return null;

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    setError('');
    try {
      await updateProfile({
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
      });
      setSavedMsg('Profile updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const initial = user.name.trim().charAt(0).toUpperCase() || 'U';

  return (
    <div className="container profile-page">
      <div className="profile-header-card">
        <div className="profile-avatar-lg">{initial}</div>
        <div className="profile-header-info">
          <h1>{user.name}</h1>
          <p>{user.email}</p>
          <span className="profile-member-since">
            Member since {new Date(user.createdAt).toLocaleDateString()}
          </span>
        </div>
        <button type="button" className="btn-danger-outline" onClick={handleLogout}>
          <LogOut size={15} /> Logout
        </button>
      </div>

      <div className="profile-grid">
        <div className="profile-card">
          <h2>Edit Profile</h2>

          {error && <div className="profile-alert error">{error}</div>}
          {savedMsg && (
            <div className="profile-alert success">
              <CheckCircle2 size={16} /> {savedMsg}
            </div>
          )}

          <form className="profile-form" onSubmit={handleSave}>
            <label>
              <span>Full Name</span>
              <div className="profile-input-wrap">
                <UserIcon size={16} className="profile-input-icon" />
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  required
                />
              </div>
            </label>

            <label>
              <span>Email Address (read-only)</span>
              <div className="profile-input-wrap">
                <Mail size={16} className="profile-input-icon" />
                <input type="email" value={user.email} disabled />
              </div>
            </label>

            <label>
              <span>Phone Number</span>
              <div className="profile-input-wrap">
                <Phone size={16} className="profile-input-icon" />
                <input
                  type="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  required
                />
              </div>
            </label>

            <label>
              <span>Default Delivery Address</span>
              <div className="profile-input-wrap textarea-wrap">
                <MapPin size={16} className="profile-input-icon top" />
                <textarea
                  rows={3}
                  placeholder="House no., street, landmark, city..."
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                />
              </div>
            </label>

            <button type="submit" className="btn-primary" disabled={saving}>
              <Save size={16} /> {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>

        <div className="profile-side">
          <div className="profile-card profile-stat-box">
            <span className="profile-stat-label">Total Orders</span>
            <div className="profile-stat-value">{orderCount}</div>
            <p className="profile-stat-sub">Linked to {user.phone}</p>
          </div>

          <div className="profile-card profile-links">
            <h2>Quick Actions</h2>
            <Link to="/orders" className="profile-quick-link">
              <Package size={18} />
              <span>My Orders</span>
            </Link>
            <Link to="/track" className="profile-quick-link">
              <Truck size={18} />
              <span>Track Order Live</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
