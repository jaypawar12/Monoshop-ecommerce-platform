import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Lock,
  MapPin,
  Search,
  Shield,
  ShieldCheck,
  User as UserIcon,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import {
  AREAS,
  type Area,
  type User,
  type UserApprovalStatus,
  type UserRole,
} from "../../../types/src/index";
import "./UsersTable.css";

export interface UsersTableProps {
  users: User[];
  loading?: boolean;
  busyId?: string | null;
  loadingText?: string;
  emptyText?: string;
  mode?: "admin" | "handler" | "admins";
  isSuperAdmin?: boolean;
  currentEmail?: string | null;
  onDecision?: (userId: string, status: UserApprovalStatus) => void;
  onAssignHandler?: (user: User) => void;
  onRoleChange?: (userId: string, role: UserRole) => void;
  onAreaChange?: (userId: string, area: Area) => void;
}

interface RoleOption {
  value: UserRole;
  label: string;
  tone?: "user" | "handler" | "admin";
}

const ADMINS_MODE_ROLE_OPTIONS: RoleOption[] = [
  { value: "ADMIN", label: "ADMIN", tone: "admin" },
  { value: "SUPER_ADMIN", label: "SUPER ADMIN", tone: "admin" },
  { value: "COMMUNITY_HANDLER", label: "Demote to HANDLER", tone: "handler" },
  { value: "USER", label: "Demote to USER", tone: "user" },
];

function getAdminModeRoleOptions(isSuperAdmin: boolean): RoleOption[] {
  const base: RoleOption[] = [
    { value: "USER", label: "USER", tone: "user" },
    { value: "COMMUNITY_HANDLER", label: "HANDLER", tone: "handler" },
  ];
  if (isSuperAdmin) {
    base.push(
      { value: "ADMIN", label: "ADMIN", tone: "admin" },
      { value: "SUPER_ADMIN", label: "SUPER ADMIN", tone: "admin" },
    );
  }
  return base;
}

function getRoleTone(role: UserRole): "user" | "handler" | "admin" {
  if (role === "ADMIN" || role === "SUPER_ADMIN") return "admin";
  if (role === "COMMUNITY_HANDLER") return "handler";
  return "user";
}

function getRoleIcon(role: UserRole) {
  if (role === "SUPER_ADMIN") return <ShieldCheck size={13} />;
  if (role === "ADMIN") return <Shield size={13} />;
  if (role === "COMMUNITY_HANDLER") return <Users size={13} />;
  return <UserIcon size={13} />;
}

function getStatusClass(status: UserApprovalStatus): string {
  if (status === "APPROVED") return "stock-pill in";
  if (status === "REJECTED_ADMIN" || status === "REJECTED_HANDLER") {
    return "stock-pill out";
  }
  return "stock-pill low";
}

function getStatusLabel(status: UserApprovalStatus): string {
  switch (status) {
    case "APPROVED":
      return "APPROVED";
    case "PENDING_HANDLER":
      return "PENDING HANDLER";
    case "REJECTED_ADMIN":
      return "REJECTED (ADMIN)";
    case "REJECTED_HANDLER":
      return "REJECTED (HANDLER)";
    case "PENDING_ADMIN":
    default:
      return "PENDING ADMIN";
  }
}

function getRoleLabel(role: UserRole): string {
  if (role === "COMMUNITY_HANDLER") return "HANDLER";
  if (role === "SUPER_ADMIN") return "SUPER ADMIN";
  return role;
}

function formatLastSeen(lastSeenAt?: number | null): string {
  if (!lastSeenAt) return "Never";
  const diffSec = Math.max(0, Math.floor((Date.now() - lastSeenAt) / 1000));
  if (diffSec < 120) return "Active now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function RoleDropdown({
  value,
  options,
  disabled = false,
  onChange,
}: {
  value: UserRole;
  options: RoleOption[];
  disabled?: boolean;
  onChange: (role: UserRole) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value) ?? {
    value,
    label: getRoleLabel(value),
  };
  const tone = getRoleTone(value);

  function updatePosition() {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const estimatedHeight = options.length * 38 + 16;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;

    setPos({
      top: openUp ? rect.top - estimatedHeight - 6 : rect.bottom + 6,
      left: Math.min(rect.left, window.innerWidth - 195),
    });
  }

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    const handleClose = () => setOpen(false);

    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    window.addEventListener("scroll", handleClose, true);
    window.addEventListener("resize", handleClose);

    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
      window.removeEventListener("scroll", handleClose, true);
      window.removeEventListener("resize", handleClose);
    };
  }, [open]);

  function handleToggle() {
    if (disabled) return;
    if (!open) updatePosition();
    setOpen((prev) => !prev);
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`role-dd-trigger ${tone} ${open ? "open" : ""}`}
        onClick={handleToggle}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="role-dd-trigger-left">
          {getRoleIcon(value)}
          <span>{selected.label}</span>
        </span>
        <ChevronDown size={13} className="role-dd-chevron" />
      </button>

      {open && (
        <div
          ref={menuRef}
          className="role-dd-menu"
          role="listbox"
          style={{ top: pos.top, left: pos.left }}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            const optTone = opt.tone ?? getRoleTone(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`role-dd-item ${optTone} ${isSelected ? "selected" : ""}`}
                onClick={() => {
                  setOpen(false);
                  if (opt.value !== value) onChange(opt.value);
                }}
              >
                <span className="role-dd-item-left">
                  {getRoleIcon(opt.value)}
                  <span>{opt.label}</span>
                </span>
                {isSelected && <Check size={14} />}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

function AreaDropdown({
  value,
  disabled = false,
  onChange,
}: {
  value?: Area;
  disabled?: boolean;
  onChange: (area: Area) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const filteredAreas = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return AREAS;
    return AREAS.filter((a) => a.toLowerCase().includes(q));
  }, [query]);

  function updatePosition() {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const estimatedHeight = 278;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;

    setPos({
      top: openUp ? rect.top - estimatedHeight - 6 : rect.bottom + 6,
      left: Math.min(rect.left, window.innerWidth - 232),
    });
  }

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
      setQuery("");
    };

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setQuery("");
      }
    };

    // Only close on page/table scroll, NOT when scrolling inside the area list itself
    const handleScroll = (e: Event) => {
      if (menuRef.current && menuRef.current.contains(e.target as Node)) {
        return;
      }
      setOpen(false);
      setQuery("");
    };

    const handleResize = () => {
      setOpen(false);
      setQuery("");
    };

    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleResize);

    const focusTimer = window.setTimeout(() => {
      searchRef.current?.focus();
    }, 30);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleResize);
    };
  }, [open]);

  function handleToggle() {
    if (disabled) return;
    if (!open) {
      updatePosition();
      setQuery("");
    }
    setOpen((prev) => !prev);
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`role-dd-trigger area ${open ? "open" : ""}`}
        onClick={handleToggle}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="role-dd-trigger-left">
          <MapPin size={13} />
          <span>{value || "Select"}</span>
        </span>
        <ChevronDown size={13} className="role-dd-chevron" />
      </button>

      {open && (
        <div
          ref={menuRef}
          className="role-dd-menu area-dd-menu"
          role="listbox"
          style={{ top: pos.top, left: pos.left }}
        >
          <div className="area-dd-search-wrap">
            <Search size={13} />
            <input
              ref={searchRef}
              type="text"
              className="area-dd-search"
              placeholder="Search area..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="area-dd-list">
            {filteredAreas.length === 0 ? (
              <div className="area-dd-empty">No areas found</div>
            ) : (
              filteredAreas.map((a) => {
                const isSelected = a === value;
                return (
                  <button
                    key={a}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`role-dd-item ${isSelected ? "selected" : ""}`}
                    onClick={() => {
                      setOpen(false);
                      setQuery("");
                      if (a !== value) onChange(a);
                    }}
                  >
                    <span className="role-dd-item-left">
                      <MapPin size={13} />
                      <span>{a}</span>
                    </span>
                    {isSelected && <Check size={14} />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </>
  );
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
    window.addEventListener("resize", checkOverflow);
    return () => window.removeEventListener("resize", checkOverflow);
  }, [text, expanded]);

  if (!text || !text.trim()) {
    return <span className="dash-muted">—</span>;
  }

  return (
    <div className="note-cell">
      <div
        ref={textRef}
        className={`note-text ${expanded ? "expanded" : "clamped"}`}
      >
        {text}
      </div>
      {(isOverflowing || expanded) && (
        <button
          type="button"
          className="note-toggle-btn"
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? "Show less" : "View more"}
        </button>
      )}
    </div>
  );
}

export default function UsersTable({
  users,
  loading = false,
  busyId = null,
  loadingText = "Loading users...",
  emptyText = "No users found for the selected filters.",
  mode = "admin",
  isSuperAdmin = false,
  currentEmail = null,
  onDecision,
  onAssignHandler,
  onRoleChange,
  onAreaChange,
}: UsersTableProps) {
  const isAdminMode = mode === "admin";
  const isAdminsMode = mode === "admins";
  const adminRoleOptions = getAdminModeRoleOptions(isSuperAdmin);

  if (loading && users.length === 0) {
    return (
      <div className="panel">
        <p className="dash-muted">{loadingText}</p>
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <div className="panel">
        <p className="dash-muted">{emptyText}</p>
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table className="table users-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Phone</th>
            {isAdminsMode ? (
              <>
                <th>Access</th>
                <th>Role</th>
                <th>Created</th>
              </>
            ) : (
              <>
                {isAdminMode && (
                  <>
                    <th>Area</th>
                    <th>Role</th>
                    <th>Handler</th>
                  </>
                )}
                <th>Approval Note</th>
                <th>Activity</th>
                <th>Status</th>
                <th>Actions</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {users.map((user) => {
            const status: UserApprovalStatus =
              user.approvalStatus ?? "PENDING_ADMIN";
            const role: UserRole = user.role ?? (isAdminsMode ? "ADMIN" : "USER");
            const isBusy = busyId === user.id;
            const isSelf =
              !!currentEmail &&
              user.email.toLowerCase() === currentEmail.toLowerCase();
            const isProtected =
              isAdminMode &&
              !isSuperAdmin &&
              (role === "ADMIN" || role === "SUPER_ADMIN");

            return (
              <tr key={user.id}>
                <td className="col-user">
                  <strong>{user.name}</strong>
                  {!isAdminsMode && user.address && (
                    <div className="user-sub-address">
                      <MapPin size={12} />
                      <span>{user.address}</span>
                    </div>
                  )}
                </td>
                <td>{user.email}</td>
                <td className="col-nowrap">{user.phone}</td>

                {isAdminsMode ? (
                  <>
                    <td className="col-nowrap">
                      <span className="stock-pill in">All Areas</span>
                    </td>

                    <td className="col-nowrap">
                      {isSelf || !onRoleChange ? (
                        <span
                          className="role-select-wrap admin role-pill-locked"
                          title="You cannot change your own role"
                        >
                          <ShieldCheck size={13} />
                          <span>{getRoleLabel(role)}</span>
                          <Lock size={11} />
                        </span>
                      ) : (
                        <RoleDropdown
                          value={role}
                          options={ADMINS_MODE_ROLE_OPTIONS}
                          disabled={isBusy}
                          onChange={(nextRole) => onRoleChange(user.id, nextRole)}
                        />
                      )}
                    </td>

                    <td className="col-nowrap dash-muted">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </td>
                  </>
                ) : (
                  <>
                    {isAdminMode && (
                      <>
                        <td className="col-nowrap">
                          {isProtected || !onAreaChange ? (
                            <span className="dash-muted">{user.area ?? "—"}</span>
                          ) : (
                            <AreaDropdown
                              value={user.area}
                              disabled={isBusy}
                              onChange={(nextArea) =>
                                onAreaChange(user.id, nextArea)
                              }
                            />
                          )}
                        </td>

                        <td className="col-nowrap">
                          {isProtected || isSelf || !onRoleChange ? (
                            <span
                              className={`role-select-wrap role-pill-locked ${getRoleTone(role)}`}
                              title={
                                isSelf
                                  ? "You cannot change your own role"
                                  : "Only Super Admin can manage Admin accounts"
                              }
                            >
                              {getRoleIcon(role)}
                              <span>{getRoleLabel(role)}</span>
                              {isProtected && <Lock size={11} />}
                            </span>
                          ) : (
                            <RoleDropdown
                              value={role}
                              options={adminRoleOptions}
                              disabled={isBusy}
                              onChange={(nextRole) =>
                                onRoleChange(user.id, nextRole)
                              }
                            />
                          )}
                        </td>

                        <td className="col-nowrap">
                          {role === "USER" ? (
                            user.assignedHandlerName ? (
                              <span>{user.assignedHandlerName}</span>
                            ) : (
                              <span className="dash-muted">Unassigned</span>
                            )
                          ) : (
                            <span className="dash-muted">—</span>
                          )}
                        </td>
                      </>
                    )}

                    <td className="note-col">
                      <ExpandableNote text={user.approvalNote} />
                    </td>
                    <td className="col-nowrap">
                      <span
                        className={user.isOnline ? "stock-pill in" : "dash-muted"}
                      >
                        {formatLastSeen(user.lastSeenAt)}
                      </span>
                    </td>
                    <td className="col-nowrap">
                      <span className={getStatusClass(status)}>
                        {getStatusLabel(status)}
                      </span>
                    </td>
                    <td className="col-nowrap">
                      {isProtected || isSelf ? (
                        <span className="dash-muted">
                          <Lock size={12} style={{ verticalAlign: "-1px" }} /> Locked
                        </span>
                      ) : isAdminMode ? (
                        role !== "USER" ? (
                          <span className="dash-muted">—</span>
                        ) : (
                          <div className="table-actions">
                            {onAssignHandler && (
                              <button
                                type="button"
                                className="btn btn-sm btn-primary"
                                disabled={isBusy}
                                onClick={() => onAssignHandler(user)}
                              >
                                <UserCheck size={14} />{" "}
                                {status === "PENDING_HANDLER" ||
                                status === "REJECTED_HANDLER"
                                  ? "Reassign"
                                  : "Assign Handler"}
                              </button>
                            )}
                            {onDecision && (
                              <button
                                type="button"
                                className="btn btn-sm btn-danger-outline"
                                disabled={
                                  isBusy || status === "REJECTED_ADMIN"
                                }
                                onClick={() =>
                                  onDecision(user.id, "REJECTED_ADMIN")
                                }
                              >
                                <X size={14} /> Reject
                              </button>
                            )}
                          </div>
                        )
                      ) : !onDecision ? (
                        <span className="dash-muted">—</span>
                      ) : (
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            disabled={isBusy || status === "APPROVED"}
                            onClick={() => onDecision(user.id, "APPROVED")}
                          >
                            <Check size={14} /> Approve
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger-outline"
                            disabled={isBusy || status === "REJECTED_HANDLER"}
                            onClick={() =>
                              onDecision(user.id, "REJECTED_HANDLER")
                            }
                          >
                            <X size={14} /> Reject
                          </button>
                        </div>
                      )}
                    </td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
