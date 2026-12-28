import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { Plus, RefreshCw, ShieldCheck, X } from "lucide-react";
import type { User, UserRole } from "@mono/types";
import {
  createAdminAccount,
  fetchAdminUsers,
  updateUserRole,
} from "@mono/api-client";
import UsersTable from "../../../../packages/ui/src/components/UsersTable";
import { useAuth } from "../context/AuthContext";

type RoleFilter = "ALL" | "ADMIN" | "SUPER_ADMIN";

function getRoleLabel(role: UserRole): string {
  if (role === "COMMUNITY_HANDLER") return "HANDLER";
  if (role === "SUPER_ADMIN") return "SUPER ADMIN";
  return role;
}

export default function AdminsTab() {
  const { email: currentEmail, role: storedRole } = useAuth();
  const isSuperAdmin = storedRole === "SUPER_ADMIN";

  const [admins, setAdmins] = useState<User[]>([]);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Add Admin modal state
  const [showModal, setShowModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [newRole, setNewRole] = useState<"ADMIN" | "SUPER_ADMIN">("ADMIN");

  async function loadAdmins() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminUsers();
      setAdmins(
        data.filter((u) => u.role === "ADMIN" || u.role === "SUPER_ADMIN"),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admins");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!isSuperAdmin) return;
    void loadAdmins();
  }, [isSuperAdmin]);

  useEffect(() => {
    if (!showModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !creating) setShowModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showModal, creating]);

  if (!isSuperAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  function openModal() {
    setModalError(null);
    setSuccess(null);
    setName("");
    setEmail("");
    setPhone("");
    setPassword("");
    setNewRole("ADMIN");
    setShowModal(true);
  }

  function closeModal() {
    if (creating) return;
    setShowModal(false);
    setModalError(null);
  }

  async function handleCreateAdmin(e: FormEvent) {
    e.preventDefault();
    setModalError(null);
    setSuccess(null);
    setCreating(true);
    try {
      const res = await createAdminAccount({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        role: newRole,
        actorRole: storedRole,
      });
      setSuccess(
        `${getRoleLabel(res.user.role ?? newRole)} account created for ${res.user.email}`,
      );
      setShowModal(false);
      await loadAdmins();
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : "Failed to create admin account",
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleRoleChange(userId: string, nextRole: UserRole) {
    setBusyId(userId);
    setError(null);
    setSuccess(null);
    try {
      await updateUserRole(userId, nextRole, storedRole);
      setSuccess(`Role updated to ${getRoleLabel(nextRole)}.`);
      await loadAdmins();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update role");
    } finally {
      setBusyId(null);
    }
  }

  const counts = useMemo(() => {
    const total = admins.length;
    const superAdmins = admins.filter((a) => a.role === "SUPER_ADMIN").length;
    const regularAdmins = admins.filter((a) => a.role === "ADMIN").length;
    const online = admins.filter((a) => a.isOnline).length;
    return { total, superAdmins, regularAdmins, online };
  }, [admins]);

  const filteredAdmins = useMemo(() => {
    const q = search.trim().toLowerCase();
    return admins.filter((a) => {
      if (roleFilter !== "ALL" && a.role !== roleFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.phone.toLowerCase().includes(q)
      );
    });
  }, [admins, roleFilter, search]);

  return (
    <section className="page">
      <div className="admin-header">
        <div>
          <span className="cat-badge">Super Admin Only</span>
          <h1>Admins Management</h1>
          <p className="admin-subtitle">
            Create new Admin or Super Admin accounts with full-store access.
          </p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={openModal}
          >
            <Plus size={15} /> Add Admin
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => void loadAdmins()}
            disabled={loading}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>

      {success && <div className="admin-success-banner">{success}</div>}
      {error && <div className="error">{error}</div>}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Staff</div>
          <div className="stat-value">{counts.total}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Super Admins</div>
          <div className="stat-value">{counts.superAdmins}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Admins</div>
          <div className="stat-value">{counts.regularAdmins}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active Now</div>
          <div className="stat-value success">{counts.online}</div>
        </div>
      </div>

      <div className="catalog-toolbar">
        <input
          type="search"
          className="search-input"
          placeholder="Search admin name, email, or phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="filter-chips">
          {(["ALL", "ADMIN", "SUPER_ADMIN"] as RoleFilter[]).map((tab) => (
            <button
              key={tab}
              type="button"
              className={`chip ${roleFilter === tab ? "active" : ""}`}
              onClick={() => setRoleFilter(tab)}
            >
              {tab === "SUPER_ADMIN" ? "SUPER ADMIN" : tab}
            </button>
          ))}
        </div>
      </div>

      <UsersTable
        users={filteredAdmins}
        loading={loading}
        busyId={busyId}
        mode="admins"
        currentEmail={currentEmail}
        loadingText="Loading admins..."
        emptyText="No database Admin accounts found yet. Click Add Admin to create one."
        onRoleChange={(id, nextRole) => void handleRoleChange(id, nextRole)}
      />

      {/* ============================================================
          Add Admin Modal — SAME classes as Products modal
          (.modal-backdrop / .modal-box / .modal-head / .form /
           .form-grid / .modal-actions)
          ============================================================ */}
      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-admin-title"
          className="modal-backdrop"
          onClick={closeModal}
        >
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div
                style={{ display: "flex", alignItems: "center", gap: 10 }}
              >
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 34,
                    height: 34,
                    borderRadius: "999px",
                    background: "var(--primary-50)",
                    color: "var(--primary-dark)",
                    border: "1px solid var(--primary-light)",
                    flexShrink: 0,
                  }}
                >
                  <ShieldCheck size={18} />
                </span>
                <div>
                  <h2 id="add-admin-title" style={{ margin: 0 }}>
                    Add New Admin
                  </h2>
                  <p
                    style={{
                      margin: "2px 0 0",
                      fontSize: 12,
                      color: "var(--text-muted)",
                    }}
                  >
                    Full-store access across all areas
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={closeModal}
                aria-label="Close modal"
                disabled={creating}
              >
                <X size={14} />
              </button>
            </div>

            {modalError && (
              <p className="error" style={{ margin: "0 0 10px" }}>
                {modalError}
              </p>
            )}

            <form onSubmit={handleCreateAdmin} className="form">
              <div className="form-grid">
                <label>
                  Full Name
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter full name"
                    required
                    autoFocus
                  />
                </label>
                <label>
                  Email Address
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin2@shop.com"
                    required
                  />
                </label>
                <label>
                  Phone Number
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                    required
                  />
                </label>
                <label>
                  Password
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    minLength={6}
                    required
                  />
                </label>
                <label>
                  Role
                  <select
                    value={newRole}
                    onChange={(e) =>
                      setNewRole(e.target.value as "ADMIN" | "SUPER_ADMIN")
                    }
                  >
                    <option value="ADMIN">ADMIN</option>
                    <option value="SUPER_ADMIN">SUPER ADMIN</option>
                  </select>
                </label>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={closeModal}
                  disabled={creating}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={creating}
                >
                  {creating
                    ? "Creating..."
                    : `Create ${getRoleLabel(newRole)}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}