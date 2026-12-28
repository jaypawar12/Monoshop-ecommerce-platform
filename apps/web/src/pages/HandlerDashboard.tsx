import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import {
  CalendarClock,
  MapPin,
  Package,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  type AreaCycleSummary,
  type AreaScheduleStatus,
  type ScheduleOverride,
  type User,
  type UserApprovalStatus,
  type WeekDay,
} from "@mono/types";
import {
  fetchAdminUsers,
  fetchAreaCycles,
  fetchAreaScheduleStatus,
  saveAreaSchedule,
  updateUserApproval,
} from "@mono/api-client";
import UsersTable from "../../../../packages/ui/src/components/UsersTable";
import { useUserAuth } from "../context/UserAuthContext";
import "../styles/Handler.css";
import type { ScheduleFormState } from "../lib/handler/ScheduleCard";
import ScheduleCard from "../lib/handler/ScheduleCard";
import CyclePurchaseRecords from "../lib/handler/CyclePurchaseRecords";

type FilterTab = "ALL" | "ONLINE" | UserApprovalStatus;
type PanelTab = "schedule" | "users" | "cycles";

const FILTER_TABS: { value: FilterTab; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "ONLINE", label: "Online" },
  { value: "PENDING_HANDLER", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED_HANDLER", label: "Rejected" },
];

const PANEL_TABS: {
  value: PanelTab;
  label: string;
  icon: typeof CalendarClock;
}[] = [
  { value: "schedule", label: "Weekly Shopping Window", icon: CalendarClock },
  { value: "users", label: "User Approvals", icon: Users },
  { value: "cycles", label: "Cycle Purchase Records", icon: Package },
];

const DEFAULT_SCHEDULE_FORM: ScheduleFormState = {
  enabled: false,
  startDay: 1 as WeekDay,
  startTime: "09:00",
  endDay: 5 as WeekDay,
  endTime: "18:00",
  override: "AUTO" as ScheduleOverride,
};

export default function HandlerDashboard() {
  const { user } = useUserAuth();
  const [activeTab, setActiveTab] = useState<PanelTab>("schedule");

  const [users, setUsers] = useState<User[]>([]);
  const [filter, setFilter] = useState<FilterTab>("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Weekly shopping window state
  const [scheduleStatus, setScheduleStatus] =
    useState<AreaScheduleStatus | null>(null);
  const [scheduleForm, setScheduleForm] = useState<ScheduleFormState>(
    DEFAULT_SCHEDULE_FORM,
  );
  const [schedLoading, setSchedLoading] = useState(false);
  const [schedSaving, setSchedSaving] = useState(false);
  const [schedMsg, setSchedMsg] = useState<string | null>(null);
  const [schedError, setSchedError] = useState<string | null>(null);

  // Cycle purchase records state
  const [cycles, setCycles] = useState<AreaCycleSummary[]>([]);
  const [cyclesLoading, setCyclesLoading] = useState(false);
  const [cyclesError, setCyclesError] = useState<string | null>(null);
  const [expandedCycleId, setExpandedCycleId] = useState<string | null>(null);

  const isHandler = user?.role === "COMMUNITY_HANDLER";
  const area = user?.area ?? null;

  async function loadUsers() {
    if (!isHandler || !area) {
      setUsers([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminUsers({
        area,
        role: "USER",
        stage: "handler",
      });
      setUsers(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load area users",
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadSchedule() {
    if (!isHandler || !area) {
      setScheduleStatus(null);
      return;
    }
    setSchedLoading(true);
    setSchedError(null);
    try {
      const status = await fetchAreaScheduleStatus(area);
      setScheduleStatus(status);
      if (status.schedule) {
        setScheduleForm({
          enabled: status.schedule.enabled,
          startDay: status.schedule.startDay,
          startTime: status.schedule.startTime,
          endDay: status.schedule.endDay,
          endTime: status.schedule.endTime,
          override: status.schedule.override,
        });
      }
    } catch (err) {
      setSchedError(
        err instanceof Error ? err.message : "Failed to load weekly schedule",
      );
    } finally {
      setSchedLoading(false);
    }
  }

  async function loadCycles() {
    if (!isHandler || !area) {
      setCycles([]);
      return;
    }
    setCyclesLoading(true);
    setCyclesError(null);
    try {
      const data = await fetchAreaCycles(area);
      setCycles(data);
      if (data.length > 0 && !expandedCycleId) {
        setExpandedCycleId(data[0].cycleId);
      }
    } catch (err) {
      setCyclesError(
        err instanceof Error ? err.message : "Failed to load cycle records",
      );
    } finally {
      setCyclesLoading(false);
    }
  }

  useEffect(() => {
    if (!isHandler || !area) return;
    void loadUsers();
    void loadSchedule();
    void loadCycles();
    const timer = window.setInterval(() => {
      void loadUsers();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [isHandler, area]);

  if (!user) return <Navigate to="/login" replace />;
  if (!isHandler) return <Navigate to="/" replace />;

  const handleRefresh = () => {
    void loadUsers();
    void loadSchedule();
    void loadCycles();
  };

  const updateScheduleForm = (patch: Partial<ScheduleFormState>) => {
    setScheduleForm((prev: any) => ({ ...prev, ...patch }));
  };

  const handleSaveSchedule = async () => {
    if (!area || !user) return;
    setSchedSaving(true);
    setSchedError(null);
    setSchedMsg(null);
    try {
      const res = await saveAreaSchedule(area, {
        ...scheduleForm,
        actorRole: "COMMUNITY_HANDLER",
        actorArea: area,
        actorEmail: user.email,
      });
      setScheduleStatus(res.status);
      setSchedMsg("Weekly shopping schedule saved.");
      void loadCycles();
    } catch (err) {
      setSchedError(
        err instanceof Error ? err.message : "Failed to save weekly schedule",
      );
    } finally {
      setSchedSaving(false);
    }
  };

  const handleDecision = async (userId: string, status: UserApprovalStatus) => {
    if (!area || !user) return;
    setBusyId(userId);
    setError(null);
    try {
      await updateUserApproval(userId, status, {
        role: "COMMUNITY_HANDLER",
        area,
        email: user.email,
      });
      await loadUsers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update approval status",
      );
    } finally {
      setBusyId(null);
    }
  };

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let online = 0;
    for (const u of users) {
      const st: UserApprovalStatus = u.approvalStatus ?? "PENDING_HANDLER";
      if (st === "PENDING_HANDLER") pending += 1;
      else if (st === "APPROVED") approved += 1;
      if (u.isOnline) online += 1;
    }
    return { total: users.length, pending, approved, online };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const st: UserApprovalStatus = u.approvalStatus ?? "PENDING_HANDLER";
      if (filter === "ONLINE" && !u.isOnline) return false;
      if (filter !== "ALL" && filter !== "ONLINE" && st !== filter)
        return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q) ||
        (u.address ?? "").toLowerCase().includes(q) ||
        (u.approvalNote ?? "").toLowerCase().includes(q)
      );
    });
  }, [users, filter, search]);

  const isRefreshing = loading || schedLoading || cyclesLoading;

  // Badge counts per tab
  const tabBadge: Record<PanelTab, string | null> = {
    schedule: null,
    users: counts.pending > 0 ? String(counts.pending) : null,
    cycles: cycles.length > 0 ? String(cycles.length) : null,
  };

  return (
    <section className="handler-page">
      {/* ── Header (always visible) ── */}
      <div className="handler-header">
        <div>
          <span className="handler-badge">
            <Users size={13} /> Community Handler · {area ?? "No Area"}
          </span>
          <h1>Area User Approvals</h1>
          <p className="handler-subtitle">
            {area
              ? `Final Step 2 approval, weekly window, and cycle purchase records for ${area}.`
              : "No area is assigned to your handler account yet. Please contact Admin."}
          </p>
        </div>

        <button
          type="button"
          className="handler-refresh-btn"
          onClick={handleRefresh}
          disabled={isRefreshing || !area}
        >
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {/* ── Top-level 3 tabs ── */}
      {area && (
        <div
          className="panel-tabs"
          role="tablist"
          aria-label="Handler sections"
        >
          {PANEL_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.value;
            const badge = tabBadge[tab.value];
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                className={`panel-tab ${active ? "active" : ""}`}
                onClick={() => setActiveTab(tab.value)}
              >
                <Icon size={16} />
                <span className="panel-tab-label">{tab.label}</span>
                {badge && <span className="panel-tab-badge">{badge}</span>}
              </button>
            );
          })}
        </div>
      )}

      {/* ── Tab 1: Weekly Shopping Window ── */}
      {area && activeTab === "schedule" && (
        <ScheduleCard
          scheduleStatus={scheduleStatus}
          form={scheduleForm}
          loading={schedLoading}
          saving={schedSaving}
          message={schedMsg}
          error={schedError}
          onChange={updateScheduleForm}
          onSave={() => void handleSaveSchedule()}
        />
      )}

      {/* ── Tab 2: User Approvals (stats + toolbar + table) ── */}
      {area && activeTab === "users" && (
        <>
          <div className="handler-stats">
            <div className="handler-stat-card">
              <span>Assigned Users</span>
              <strong>{counts.total}</strong>
            </div>
            <div className="handler-stat-card">
              <span>Active Now</span>
              <strong className="ok">{counts.online}</strong>
            </div>
            <div className="handler-stat-card">
              <span>Pending Review</span>
              <strong className="warn">{counts.pending}</strong>
            </div>
            <div className="handler-stat-card">
              <span>Approved</span>
              <strong>{counts.approved}</strong>
            </div>
          </div>

          <div className="handler-toolbar">
            <input
              type="search"
              className="handler-search"
              placeholder="Search name, email, phone, address, note..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="handler-chips">
              {FILTER_TABS.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  className={`handler-chip ${filter === tab.value ? "active" : ""}`}
                  onClick={() => setFilter(tab.value)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {error && <div className="handler-error">{error}</div>}

          <UsersTable
            users={filteredUsers}
            loading={loading}
            busyId={busyId}
            mode="handler"
            loadingText="Loading assigned users..."
            emptyText={`No Admin-assigned users found in ${area} for this filter.`}
            onDecision={(id, status) => void handleDecision(id, status)}
          />
        </>
      )}

      {/* ── Tab 3: Cycle Purchase Records ── */}
      {area && activeTab === "cycles" && (
        <CyclePurchaseRecords
          area={area}
          cycles={cycles}
          loading={cyclesLoading}
          error={cyclesError}
          expandedCycleId={expandedCycleId}
          onToggleCycle={(id) =>
            setExpandedCycleId((prev) => (prev === id ? null : id))
          }
        />
      )}

      {/* ── No area fallback ── */}
      {!area && (
        <div className="handler-empty">
          <MapPin size={22} />
          <p>
            No area is assigned to your account yet. Ask an Admin to assign your
            area.
          </p>
        </div>
      )}

      {/* ── Footer ── */}
      <div className="handler-footer-note">
        <ShieldCheck size={16} />
        <span>
          Only shoppers assigned by Admin to{" "}
          <strong>{area ?? "your area"}</strong> appear here. Once you approve
          them, they can place orders.
        </span>
      </div>
    </section>
  );
}