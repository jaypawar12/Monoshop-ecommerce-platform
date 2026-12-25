import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  MapPin,
  RefreshCw,
  Shield,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { User, UserApprovalStatus, UserRole } from '@mono/types';
import {
  fetchAdminUsers,
  updateUserApproval,
  updateUserRole,
} from '@mono/api-client';

type FilterTab = 'ALL' | 'ONLINE' | UserApprovalStatus;

const FILTER_TABS: FilterTab[] = ['ALL', 'ONLINE', 'PENDING', 'APPROVED', 'REJECTED'];

function getStatusClass(status: UserApprovalStatus): string {
  if (status === 'APPROVED') return 'stock-pill in';
  if (status === 'REJECTED') return 'stock-pill out';
  return 'stock-pill low';
}

function formatLastSeen(lastSeenAt?: number | null): string {
  if (!lastSeenAt) return 'Never';
  const diffSec = Math.max(0, Math.floor((Date.now() - lastSeenAt) / 1000));
  if (diffSec < 120) return 'Active now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function ExpandableNote({ text }: { text?: string }) {
  const [expanded, setExpanded] = useState(false);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const textRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = textRef.current;
    if (!el || expanded) return;

    const checkOverflow = () => {
      setIsOverflowing(el.scrollHeight > el.clientHeight + 1);
    };

    checkOverflow();
    window.addEventListener('resize', checkOverflow);
    return () => window.removeEventListener('resize', checkOverflow);
  }, [text, expanded]);

  if (!text || !text.trim()) {
    return <span className="dash-muted">—</span>;
  }

  return (
    <div className="note-cell">
      <div
        ref={textRef}
        className={`note-text ${expanded ? 'expanded' : 'clamped'}`}
      >
        {text}
      </div>
      {(isOverflowing || expanded) && (
        <button
          type="button"
          className="note-toggle-btn"
          onClick={() => setExpanded(prev => !prev)}
        >
          {expanded ? 'Show less' : 'View more'}
        </button>
      )}
    </div>
  );
}

export default function AdminUsersTab() {
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [filter, setFilter] = useState<FilterTab>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadUsers() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminUsers();
      setAllUsers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadUsers();
    const timer = window.setInterval(() => {
      void loadUsers();
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  async function handleDecision(userId: string, status: UserApprovalStatus) {
    setBusyId(userId);
    setError(null);
    try {
      await updateUserApproval(userId, status);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update approval status');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRoleChange(userId: string, role: UserRole) {
    setBusyId(userId);
    setError(null);
    try {
      await updateUserRole(userId, role);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user role');
    } finally {
      setBusyId(null);
    }
  }

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    let online = 0;

    for (const u of allUsers) {
      const st = u.approvalStatus ?? 'PENDING';
      if (st === 'PENDING') pending += 1;
      else if (st === 'APPROVED') approved += 1;
      else if (st === 'REJECTED') rejected += 1;
      if (u.isOnline) online += 1;
    }

    return { total: allUsers.length, pending, approved, rejected, online };
  }, [allUsers]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allUsers.filter(u => {
      const st = u.approvalStatus ?? 'PENDING';
      if (filter === 'ONLINE' && !u.isOnline) return false;
      if (filter !== 'ALL' && filter !== 'ONLINE' && st !== filter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q) ||
        (u.role ?? 'USER').toLowerCase().includes(q) ||
        (u.approvalNote ?? '').toLowerCase().includes(q)
      );
    });
  }, [allUsers, filter, search]);

  return (
    <section className="page">
      <div className="admin-header">
        <div>
          <span className="cat-badge">Access Control</span>
          <h1>User Management</h1>
          <p className="admin-subtitle">
            All registered accounts stay visible here; approvals and roles update without removing users.
          </p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => void loadUsers()}
            disabled={loading}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Users</div>
          <div className="stat-value">{counts.total}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active Now</div>
          <div className="stat-value success">{counts.online}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Pending Approval</div>
          <div className="stat-value warn">{counts.pending}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Approved</div>
          <div className="stat-value">{counts.approved}</div>
        </div>
      </div>

      <div className="catalog-toolbar">
        <input
          type="search"
          className="search-input"
          placeholder="Search by name, email, phone, role, or note..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />

        <div className="filter-chips">
          {FILTER_TABS.map(tab => (
            <button
              key={tab}
              type="button"
              className={`chip ${filter === tab ? 'active' : ''}`}
              onClick={() => setFilter(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="error">{error}</div>}

      {loading && allUsers.length === 0 ? (
        <div className="panel">
          <p className="dash-muted">Loading users...</p>
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="panel">
          <p className="dash-muted">No users found for {filter}.</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table users-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Approval Note</th>
                <th>Activity</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map(user => {
                const status = user.approvalStatus ?? 'PENDING';
                const role: UserRole = user.role ?? 'USER';
                const isBusy = busyId === user.id;

                return (
                  <tr key={user.id}>
                    <td className="col-user">
                      <strong>{user.name}</strong>
                      {user.address && (
                        <div className="user-sub-address">
                          <MapPin size={12} />
                          <span>{user.address}</span>
                        </div>
                      )}
                    </td>
                    <td>{user.email}</td>
                    <td className="col-nowrap">{user.phone}</td>
                    <td className="col-nowrap">
                      <div className={`role-select-wrap ${role === 'ADMIN' ? 'admin' : 'user'}`}>
                        {role === 'ADMIN' ? (
                          <Shield size={13} className="role-icon" />
                        ) : (
                          <UserIcon size={13} className="role-icon" />
                        )}
                        <select
                          className="role-select"
                          value={role}
                          disabled={isBusy}
                          aria-label={`Change role for ${user.name}`}
                          onChange={e =>
                            void handleRoleChange(user.id, e.target.value as UserRole)
                          }
                        >
                          <option value="USER">USER</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                        <ChevronDown size={13} className="role-chevron" />
                      </div>
                    </td>
                    <td className="note-col">
                      <ExpandableNote text={user.approvalNote} />
                    </td>
                    <td className="col-nowrap">
                      <span className={user.isOnline ? 'stock-pill in' : 'dash-muted'}>
                        {formatLastSeen(user.lastSeenAt)}
                      </span>
                    </td>
                    <td className="col-nowrap">
                      <span className={getStatusClass(status)}>{status}</span>
                    </td>
                    <td className="col-nowrap">
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          disabled={isBusy || status === 'APPROVED'}
                          onClick={() => void handleDecision(user.id, 'APPROVED')}
                        >
                          <Check size={14} /> Approve
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger-outline"
                          disabled={isBusy || status === 'REJECTED'}
                          onClick={() => void handleDecision(user.id, 'REJECTED')}
                        >
                          <X size={14} /> Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="panel user-approval-note">
        <div className="meta-list">
          <p>
            <ShieldCheck size={18} />
            <span>
              <strong>Active Now</strong> counts users who sent a heartbeat in the last 2 minutes.
              Approving a user keeps them in the directory with status <strong>APPROVED</strong>.
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}
