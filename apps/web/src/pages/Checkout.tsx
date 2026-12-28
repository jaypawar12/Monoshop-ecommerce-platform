import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  CalendarClock,
  ShieldAlert,
  Send,
  X,
  CheckCircle2,
  RefreshCw,
  Clock,
} from "lucide-react";
import {
  createOrder,
  fetchAreaScheduleStatus,
  fetchUser,
  reapplyUserApproval,
} from "@mono/api-client";
import {
  WEEK_DAYS,
  type AreaScheduleStatus,
  type UserApprovalStatus,
} from "@mono/types";
import { useCart } from "../context/CartContext";
import { useUserAuth } from "../context/UserAuthContext";

function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

function getDayLabel(day: number, short = false): string {
  const found = WEEK_DAYS.find((d) => d.value === day);
  if (!found) return "";
  return short ? found.short : found.label;
}

function getNextOpeningInfo(status: AreaScheduleStatus | null): {
  nextOpenText: string;
  weeklyText: string | null;
} {
  const schedule = status?.schedule;
  if (!schedule) {
    return { nextOpenText: "Check back later", weeklyText: null };
  }

  const weeklyText = schedule.enabled
    ? `${getDayLabel(schedule.startDay, true)}, ${formatTime12h(
        schedule.startTime,
      )} – ${getDayLabel(schedule.endDay, true)}, ${formatTime12h(
        schedule.endTime,
      )}`
    : null;

  if (schedule.override === "FORCE_CLOSED") {
    return {
      nextOpenText: "Temporarily paused by your handler",
      weeklyText,
    };
  }

  if (!schedule.enabled) {
    return { nextOpenText: "Open all week", weeklyText: null };
  }

  const [sH, sM] = schedule.startTime.split(":").map(Number);
  const startMins = (Number.isNaN(sH) ? 0 : sH) * 60 + (Number.isNaN(sM) ? 0 : sM);

  const now = new Date();
  const nowDay = now.getDay();
  const nowMins = now.getHours() * 60 + now.getMinutes();

  let daysAhead = (schedule.startDay - nowDay + 7) % 7;
  if (daysAhead === 0 && startMins <= nowMins) {
    daysAhead = 7;
  }

  const nextDate = new Date(now);
  nextDate.setDate(now.getDate() + daysAhead);
  const dateLabel = nextDate.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });

  const dayPrefix =
    daysAhead === 0
      ? `Today (${dateLabel})`
      : daysAhead === 1
        ? `Tomorrow (${dateLabel})`
        : `${getDayLabel(schedule.startDay)} (${dateLabel})`;

  return {
    nextOpenText: `${dayPrefix} at ${formatTime12h(schedule.startTime)}`,
    weeklyText,
  };
}

export default function Checkout() {
  const { cart, total, clearCart } = useCart();
  const { user } = useUserAuth();
  const nav = useNavigate();

  const [form, setForm] = useState({
    customerName: user?.name ?? "",
    phone: user?.phone ?? "",
    address: user?.address ?? "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Approval popup state
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [approvalStatus, setApprovalStatus] =
    useState<UserApprovalStatus>("PENDING_ADMIN");
  const [assignedHandlerName, setAssignedHandlerName] = useState<string | null>(
    null,
  );
  const [note, setNote] = useState("");
  const [reapplying, setReapplying] = useState(false);
  const [reapplyMsg, setReapplyMsg] = useState("");
  const [reapplyError, setReapplyError] = useState("");

  // Weekly shopping window closed popup state
  const [showClosedModal, setShowClosedModal] = useState(false);
  const [closedStatus, setClosedStatus] = useState<AreaScheduleStatus | null>(
    null,
  );

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        customerName: prev.customerName || user.name || "",
        phone: prev.phone || user.phone || "",
        address: prev.address || user.address || "",
      }));
    }
  }, [user]);

  if (cart.length === 0) {
    return (
      <div className="empty">
        <h2>Cart is empty</h2>
        <Link to="/" className="btn btn-primary">
          Browse Products
        </Link>
      </div>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      // 1. Check live 2-step approval status before placing order
      if (user) {
        const res = await fetchUser(user.id);
        const latestStatus: UserApprovalStatus =
          res.user.approvalStatus ?? "PENDING_ADMIN";
        if (latestStatus !== "APPROVED") {
          setApprovalStatus(latestStatus);
          setAssignedHandlerName(res.user.assignedHandlerName ?? null);
          setReapplyMsg("");
          setReapplyError("");
          setNote("");
          setShowApprovalModal(true);
          setSubmitting(false);
          return;
        }

        // 2. Check live weekly shopping window for shopper's area
        const userArea = res.user.area ?? user.area;
        if (userArea) {
          const schedule = await fetchAreaScheduleStatus(userArea);
          if (!schedule.isOpen) {
            setClosedStatus(schedule);
            setShowClosedModal(true);
            setSubmitting(false);
            return;
          }
        }
      }

      const cleanPhone = form.phone.trim();
      const order = await createOrder({
        userId: user?.id,
        items: cart,
        total,
        customerName: form.customerName.trim(),
        phone: cleanPhone,
        address: form.address.trim(),
      });

      localStorage.setItem("ms_last_phone", cleanPhone);
      clearCart();
      nav(`/order-success/${order.id}`, {
        state: { orderId: order.id, total: order.total },
      });
    } catch (err) {
      setError((err as Error).message || "Order failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReapplySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!note.trim()) {
      setReapplyError("Please write a short description before submitting.");
      return;
    }

    setReapplying(true);
    setReapplyError("");
    setReapplyMsg("");
    try {
      const res = await reapplyUserApproval(user.id, note.trim());
      setNote("");
      setApprovalStatus(res.user.approvalStatus);
      setReapplyMsg(
        res.message ?? "Your request has been resubmitted for review.",
      );
    } catch (err) {
      setReapplyError(
        err instanceof Error ? err.message : "Failed to submit request.",
      );
    } finally {
      setReapplying(false);
    }
  };

  const handleCloseModal = () => {
    setShowApprovalModal(false);
    setNote("");
    setReapplyMsg("");
    setReapplyError("");
  };

  const isPending =
    approvalStatus === "PENDING_ADMIN" || approvalStatus === "PENDING_HANDLER";
  const isRejectedByHandler = approvalStatus === "REJECTED_HANDLER";
  const nextOpening = getNextOpeningInfo(closedStatus);

  return (
    <div className="checkout">
      <h1>Checkout</h1>
      <form onSubmit={submit} className="form">
        {error && <p className="error">{error}</p>}
        <label>
          Full Name
          <input
            value={form.customerName}
            onChange={(e) => setForm({ ...form, customerName: e.target.value })}
            required
          />
        </label>
        <label>
          Phone
          <input
            type="tel"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            required
          />
        </label>
        <label>
          Address
          <textarea
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            required
          />
        </label>
        <div className="order-summary">
          {cart.map((i) => (
            <div key={i.productId} className="summary-row">
              <span>
                {i.name} × {i.qty}
              </span>
              <span>₹{i.price * i.qty}</span>
            </div>
          ))}
          <div className="summary-row total">
            <strong>Total</strong>
            <strong>₹{total}</strong>
          </div>
        </div>
        <button
          type="submit"
          className="btn btn-primary btn-lg"
          disabled={submitting}
        >
          {submitting ? "Placing order..." : "Place Order (COD)"}
        </button>
      </form>

      {/* Weekly Shopping Window Closed Popup */}
      {showClosedModal && (
        <div
          className="approval-modal-backdrop"
          onClick={() => setShowClosedModal(false)}
        >
          <div
            className="approval-modal-card"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <button
              type="button"
              className="approval-modal-close"
              onClick={() => setShowClosedModal(false)}
              aria-label="Close"
            >
              <X size={18} />
            </button>

            <div className="approval-modal-icon rejected">
              <CalendarClock size={28} />
            </div>
            <h2>Ordering Window Closed</h2>
            <p className="approval-modal-text">
              Ordering is currently closed for{" "}
              <strong>{closedStatus?.area ?? user?.area ?? "your area"}</strong>.
              Your cart is saved — come back when ordering reopens.
            </p>

            <div
              style={{
                background: "var(--bg, #fbf7f4)",
                border: "1px solid var(--border, #e6d7ce)",
                borderRadius: "var(--radius-sm, 8px)",
                padding: "12px 14px",
                marginBottom: 18,
                textAlign: "left",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Clock size={15} style={{ color: "var(--primary, #b91c1c)", flexShrink: 0 }} />
                <div style={{ fontSize: 13 }}>
                  <div style={{ color: "var(--text-muted, #6f564e)", fontWeight: 600, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.03em" }}>
                    Opens Next
                  </div>
                  <div style={{ color: "var(--text, #2e1d18)", fontWeight: 700 }}>
                    {nextOpening.nextOpenText}
                  </div>
                </div>
              </div>

              {nextOpening.weeklyText && (
                <div style={{ display: "flex", alignItems: "center", gap: 8, paddingTop: 8, borderTop: "1px solid var(--border, #e6d7ce)" }}>
                  <CalendarClock size={15} style={{ color: "var(--text-muted, #6f564e)", flexShrink: 0 }} />
                  <div style={{ fontSize: 13 }}>
                    <div style={{ color: "var(--text-muted, #6f564e)", fontWeight: 600, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.03em" }}>
                      Regular Weekly Hours
                    </div>
                    <div style={{ color: "var(--text, #2e1d18)", fontWeight: 600 }}>
                      {nextOpening.weeklyText}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="approval-modal-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowClosedModal(false)}
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2-Step Approval Required Popup */}
      {showApprovalModal && (
        <div className="approval-modal-backdrop" onClick={handleCloseModal}>
          <div
            className="approval-modal-card"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <button
              type="button"
              className="approval-modal-close"
              onClick={handleCloseModal}
              aria-label="Close"
            >
              <X size={18} />
            </button>

            {isPending ? (
              <>
                <div className="approval-modal-icon pending">
                  <Clock size={28} />
                </div>
                <h2>
                  {approvalStatus === "PENDING_HANDLER"
                    ? "Step 2 of 2: Handler Approval Pending"
                    : "Step 1 of 2: Admin Approval Pending"}
                </h2>
                <p className="approval-modal-text">
                  {approvalStatus === "PENDING_HANDLER"
                    ? `Admin has approved your account and assigned you to ${
                        assignedHandlerName ?? "your Community Handler"
                      }. Once they approve, you can place orders.`
                    : "Your account is currently under review by the Admin. After Admin assigns a Community Handler and they approve you, you can place orders."}
                </p>

                {reapplyMsg && (
                  <p
                    className="approval-modal-text"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                      color: "#15803d",
                      fontWeight: 600,
                    }}
                  >
                    <CheckCircle2 size={16} />
                    <span>{reapplyMsg}</span>
                  </p>
                )}

                <div className="approval-modal-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleCloseModal}
                  >
                    Got It, I&apos;ll Wait
                  </button>
                </div>
              </>
            ) : (
              <form onSubmit={handleReapplySubmit}>
                <div className="approval-modal-icon rejected">
                  <ShieldAlert size={28} />
                </div>
                <h2>
                  {isRejectedByHandler
                    ? "Rejected by Community Handler"
                    : "Rejected by Admin"}
                </h2>
                <p className="approval-modal-text">
                  {isRejectedByHandler
                    ? `Your approval request was rejected by ${
                        assignedHandlerName ?? "your Community Handler"
                      }. Add a short note below and submit again for review.`
                    : "Your approval request was rejected by the Admin. Add a short note or reason below and submit again for review."}
                </p>

                <label htmlFor="approval-reason" style={{ textAlign: "left" }}>
                  Description / Reason
                  <textarea
                    id="approval-reason"
                    rows={3}
                    placeholder="Explain why your account should be approved..."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </label>

                {reapplyError && <p className="error">{reapplyError}</p>}

                <div className="approval-modal-actions">
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={handleCloseModal}
                    disabled={reapplying}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={reapplying}
                  >
                    {reapplying ? (
                      <>
                        <RefreshCw size={15} /> Submitting...
                      </>
                    ) : (
                      <>
                        <Send size={15} /> Try Again &amp; Submit
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
