import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  MapPin,
  RefreshCw,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  X,
} from "lucide-react";
import {
  AREAS,
  type Area,
  type User,
  type UserApprovalStatus,
  type UserRole,
} from "@mono/types";
import {
  fetchAdminUsers,
  updateUserApproval,
  updateUserArea,
  updateUserRole,
} from "@mono/api-client";
import UsersTable from "../../../../packages/ui/src/components/UsersTable";
import FilterSidePanel, {
  FilterSection,
} from "../../../../packages/ui/src/components/FilterSidePanel";
import { useAuth } from "../context/AuthContext";

type FilterTab = "ALL" | "ONLINE" | UserApprovalStatus;
type RoleFilterTab = "ALL" | UserRole;

const FILTER_TABS: { value: FilterTab; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "ONLINE", label: "Online" },
  { value: "PENDING_ADMIN", label: "Pending Admin" },
  { value: "PENDING_HANDLER", label: "Pending Handler" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED_ADMIN", label: "Rejected (Admin)" },
  { value: "REJECTED_HANDLER", label: "Rejected (Handler)" },
];

const ROLE_TABS: { value: RoleFilterTab; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "USER", label: "Users" },
  { value: "COMMUNITY_HANDLER", label: "Handlers" },
  { value: "ADMIN", label: "Admins" },
  { value: "SUPER_ADMIN", label: "Super Admins" },
];

export default function AdminUsersTab() {
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [filter, setFilter] = useState<FilterTab>("ALL");
  const [areaFilter, setAreaFilter] = useState<"ALL" | Area>("ALL");
  const [roleFilter, setRoleFilter] = useState<RoleFilterTab>("ALL");
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Accept & Assign Handler modal state
  const [assignTarget, setAssignTarget] = useState<User | null>(null);
  const [selectedHandlerId, setSelectedHandlerId] = useState("");
  const [assignError, setAssignError] = useState<string | null>(null);
  const [assigning, setAssigning] = useState(false);

  const { email: currentEmail, role: storedRole, area: storedArea } = useAuth();
  const isSuperAdmin = storedRole === "SUPER_ADMIN";

  async function loadUsers() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminUsers();
      setAllUsers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load users");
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

  useEffect(() => {
    if (!assignTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeAssignModal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [assignTarget]);

  const handlers = useMemo(
    () => allUsers.filter((u) => (u.role ?? "USER") === "COMMUNITY_HANDLER"),
    [allUsers],
  );

  const sortedHandlersForTarget = useMemo(() => {
    if (!assignTarget?.area) return handlers;
    return [...handlers].sort((a, b) => {
      const aMatch = a.area === assignTarget.area ? 0 : 1;
      const bMatch = b.area === assignTarget.area ? 0 : 1;
      return aMatch - bMatch;
    });
  }, [handlers, assignTarget]);

  function openAssignModal(targetUser: User) {
    setAssignTarget(targetUser);
    setAssignError(null);
    const preferred =
      targetUser.assignedHandlerId ||
      handlers.find((h) => h.area === targetUser.area)?.id ||
      handlers[0]?.id ||
      "";
    setSelectedHandlerId(preferred);
  }

  function closeAssignModal() {
    setAssignTarget(null);
    setSelectedHandlerId("");
    setAssignError(null);
  }

  async function handleConfirmAssign(e: FormEvent) {
    e.preventDefault();
    if (!assignTarget) return;
    if (!selectedHandlerId) {
      setAssignError("Please select a Community Handler to assign.");
      return;
    }

    const chosen = handlers.find((h) => h.id === selectedHandlerId);
    if (!chosen) {
      setAssignError("Selected handler not found.");
      return;
    }

    setAssigning(true);
    setAssignError(null);
    try {
      await updateUserApproval(assignTarget.id, "PENDING_HANDLER", {
        role: storedRole,
        area: storedArea,
        email: currentEmail,
        assignedHandlerId: chosen.id,
        assignedHandlerName: chosen.name,
      });
      closeAssignModal();
      await loadUsers();
    } catch (err) {
      setAssignError(
        err instanceof Error ? err.message : "Failed to assign handler",
      );
    } finally {
      setAssigning(false);
    }
  }

  async function handleDecision(userId: string, status: UserApprovalStatus) {
    setBusyId(userId);
    setError(null);
    try {
      await updateUserApproval(userId, status, {
        role: storedRole,
        area: storedArea,
        email: currentEmail,
      });
      await loadUsers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update approval status",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleRoleChange(userId: string, role: UserRole) {
    if (!isSuperAdmin && (role === "ADMIN" || role === "SUPER_ADMIN")) {
      setError("Only Super Admin can assign Admin or Super Admin roles.");
      return;
    }
    setBusyId(userId);
    setError(null);
    try {
      await updateUserRole(userId, role, storedRole);
      await loadUsers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update user role",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleAreaChange(userId: string, area: Area) {
    setBusyId(userId);
    setError(null);
    try {
      await updateUserArea(userId, area, storedRole);
      await loadUsers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update user area",
      );
    } finally {
      setBusyId(null);
    }
  }

  function resetFilters() {
    setFilter("ALL");
    setAreaFilter("ALL");
    setRoleFilter("ALL");
  }

  const activeFilterCount =
    (roleFilter !== "ALL" ? 1 : 0) +
    (filter !== "ALL" ? 1 : 0) +
    (areaFilter !== "ALL" ? 1 : 0);

  const counts = useMemo(() => {
    let pendingAdmin = 0;
    let pendingHandler = 0;
    let approved = 0;
    let rejectedAdmin = 0;
    let rejectedHandler = 0;
    let online = 0;
    const byRole: Record<RoleFilterTab, number> = {
      ALL: allUsers.length,
      USER: 0,
      COMMUNITY_HANDLER: 0,
      ADMIN: 0,
      SUPER_ADMIN: 0,
    };

    for (const u of allUsers) {
      const st: UserApprovalStatus = u.approvalStatus ?? "PENDING_ADMIN";
      const r: UserRole = u.role ?? "USER";
      byRole[r] += 1;
      if (st === "PENDING_ADMIN") pendingAdmin += 1;
      else if (st === "PENDING_HANDLER") pendingHandler += 1;
      else if (st === "APPROVED") approved += 1;
      else if (st === "REJECTED_ADMIN") rejectedAdmin += 1;
      else if (st === "REJECTED_HANDLER") rejectedHandler += 1;
      if (u.isOnline) online += 1;
    }

    return {
      total: allUsers.length,
      pendingAdmin,
      pendingHandler,
      approved,
      rejectedAdmin,
      rejectedHandler,
      online,
      byRole,
    };
  }, [allUsers]);

  const statusCountMap: Record<FilterTab, number> = {
    ALL: counts.total,
    ONLINE: counts.online,
    PENDING_ADMIN: counts.pendingAdmin,
    PENDING_HANDLER: counts.pendingHandler,
    APPROVED: counts.approved,
    REJECTED_ADMIN: counts.rejectedAdmin,
    REJECTED_HANDLER: counts.rejectedHandler,
  };

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allUsers.filter((u) => {
      const st: UserApprovalStatus = u.approvalStatus ?? "PENDING_ADMIN";
      const r: UserRole = u.role ?? "USER";
      if (filter === "ONLINE" && !u.isOnline) return false;
      if (filter !== "ALL" && filter !== "ONLINE" && st !== filter)
        return false;
      if (areaFilter !== "ALL" && u.area !== areaFilter) return false;
      if (roleFilter !== "ALL" && r !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q) ||
        (u.area ?? "").toLowerCase().includes(q) ||
        r.toLowerCase().includes(q) ||
        (u.assignedHandlerName ?? "").toLowerCase().includes(q) ||
        (u.approvalNote ?? "").toLowerCase().includes(q)
      );
    });
  }, [allUsers, filter, areaFilter, roleFilter, search]);

  const activeRoleLabel =
    ROLE_TABS.find((t) => t.value === roleFilter)?.label ?? roleFilter;
  const activeStatusLabel =
    FILTER_TABS.find((t) => t.value === filter)?.label ?? filter;

  return (
    <section className="page">
      <div className="admin-header">
        <div>
          <span className="cat-badge">
            {isSuperAdmin ? "Super Admin Control" : "Admin Access Control"}
          </span>
          <h1>User Management</h1>
        </div>

        <div className="header-actions">
          {isSuperAdmin && (
            <Link to="/admins" className="btn btn-sm btn-primary">
              <ShieldCheck size={15} /> Manage Admins
            </Link>
          )}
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
          <div className="stat-label">Total Accounts</div>
          <div className="stat-value">{counts.total}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Pending Admin</div>
          <div className="stat-value warn">{counts.pendingAdmin}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Waiting Handler</div>
          <div className="stat-value">{counts.pendingHandler}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Approved</div>
          <div className="stat-value success">{counts.approved}</div>
        </div>
      </div>

      <div className="catalog-toolbar">
        <input
          type="search"
          className="search-input"
          placeholder="Search name, email, phone, area, role, note..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <button
          type="button"
          className={`filter-trigger-btn ${activeFilterCount > 0 ? "has-active" : ""}`}
          onClick={() => setFiltersOpen(true)}
        >
          <SlidersHorizontal size={15} />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="filter-panel-badge">{activeFilterCount}</span>
          )}
        </button>
      </div>

      {activeFilterCount > 0 && (
        <div className="active-filters-bar">
          {roleFilter !== "ALL" && (
            <span className="active-filter-tag">
              Role: {activeRoleLabel}
              <button
                type="button"
                aria-label="Remove role filter"
                onClick={() => setRoleFilter("ALL")}
              >
                <X size={13} />
              </button>
            </span>
          )}
          {filter !== "ALL" && (
            <span className="active-filter-tag">
              Status: {activeStatusLabel}
              <button
                type="button"
                aria-label="Remove status filter"
                onClick={() => setFilter("ALL")}
              >
                <X size={13} />
              </button>
            </span>
          )}
          {areaFilter !== "ALL" && (
            <span className="active-filter-tag">
              Area: {areaFilter}
              <button
                type="button"
                aria-label="Remove area filter"
                onClick={() => setAreaFilter("ALL")}
              >
                <X size={13} />
              </button>
            </span>
          )}
          <button
            type="button"
            className="active-filters-clear"
            onClick={resetFilters}
          >
            Clear all
          </button>
        </div>
      )}

      {error && <div className="error">{error}</div>}

      <UsersTable
        users={filteredUsers}
        loading={loading}
        busyId={busyId}
        mode="admin"
        isSuperAdmin={isSuperAdmin}
        currentEmail={currentEmail}
        onDecision={(id, status) => void handleDecision(id, status)}
        onAssignHandler={openAssignModal}
        onRoleChange={(id, role) => void handleRoleChange(id, role)}
        onAreaChange={(id, area) => void handleAreaChange(id, area)}
      />

      {/* Accept & Assign Community Handler Modal */}
      {assignTarget && (
        <div className="admin-modal-backdrop" onClick={closeAssignModal}>
          <div
            className="admin-modal-card"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="assign-handler-title"
          >
            <div className="admin-modal-head">
              <div>
                <h2 id="assign-handler-title">Accept &amp; Assign Handler</h2>
                <p className="admin-subtitle">
                  Send <strong>{assignTarget.name}</strong> (
                  {assignTarget.area ?? "No Area"}) to a Community Handler for
                  Step 2 final approval.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={closeAssignModal}
                aria-label="Close modal"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleConfirmAssign} className="admin-modal-form">
              {handlers.length === 0 ? (
                <div className="error">
                  No Community Handlers found yet. Promote a user to HANDLER
                  first.
                </div>
              ) : (
                <label>
                  Select Community Handler
                  <select
                    value={selectedHandlerId}
                    onChange={(e) => setSelectedHandlerId(e.target.value)}
                    required
                  >
                    <option value="">-- Choose Handler --</option>
                    {sortedHandlersForTarget.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} — {h.area ?? "No Area"}
                        {h.area === assignTarget.area ? " (Matches Area)" : ""}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {assignError && <div className="error">{assignError}</div>}

              <div className="admin-modal-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={closeAssignModal}
                  disabled={assigning}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={assigning || handlers.length === 0}
                >
                  <UserCheck size={15} />{" "}
                  {assigning ? "Assigning..." : "Accept & Assign"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <FilterSidePanel
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filter Users"
        subtitle={`Showing ${filteredUsers.length} of ${counts.total} accounts`}
        activeCount={activeFilterCount}
        onReset={resetFilters}
        applyLabel={`Show ${filteredUsers.length} Results`}
      >
        <FilterSection label="Role" icon={<Shield size={13} />}>
          <div className="filter-panel-chips">
            {ROLE_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                className={`filter-panel-chip ${roleFilter === tab.value ? "active" : ""}`}
                onClick={() => setRoleFilter(tab.value)}
              >
                <span>{tab.label}</span>
                <span className="filter-panel-chip-count">
                  {counts.byRole[tab.value]}
                </span>
              </button>
            ))}
          </div>
        </FilterSection>

        <FilterSection label="Status" icon={<Activity size={13} />}>
          <div className="filter-panel-chips">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                className={`filter-panel-chip ${filter === tab.value ? "active" : ""}`}
                onClick={() => setFilter(tab.value)}
              >
                <span>{tab.label}</span>
                <span className="filter-panel-chip-count">
                  {statusCountMap[tab.value]}
                </span>
              </button>
            ))}
          </div>
        </FilterSection>

        <FilterSection label="Area" icon={<MapPin size={13} />}>
          <select
            className="filter-panel-select"
            value={areaFilter}
            aria-label="Filter by area"
            onChange={(e) => setAreaFilter(e.target.value as "ALL" | Area)}
          >
            <option value="ALL">ALL AREAS</option>
            {AREAS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </FilterSection>
      </FilterSidePanel>

      <div className="panel user-approval-note">
        <div className="meta-list">
          <p>
            <ShieldCheck size={18} />
            <span>
              <strong>2-Step Approval:</strong> Shoppers start as{" "}
              <strong>PENDING ADMIN</strong>. Once you click{" "}
              <strong>Assign Handler</strong>, they move to{" "}
              <strong>PENDING HANDLER</strong>. Only after the Handler approves
              them can they place orders.
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}
