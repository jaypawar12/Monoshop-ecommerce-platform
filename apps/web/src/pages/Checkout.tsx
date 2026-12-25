import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  ShieldAlert,
  Send,
  X,
  CheckCircle2,
  RefreshCw,
  Clock,
} from "lucide-react";
import { createOrder, fetchUser, reapplyUserApproval } from "@mono/api-client";
import type { UserApprovalStatus } from "@mono/types";
import { useCart } from "../context/CartContext";
import { useUserAuth } from "../context/UserAuthContext";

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
    useState<UserApprovalStatus>("PENDING");
  const [note, setNote] = useState("");
  const [reapplying, setReapplying] = useState(false);
  const [reapplyMsg, setReapplyMsg] = useState("");
  const [reapplyError, setReapplyError] = useState("");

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
      // Check live approval status before placing order
      if (user) {
        const res = await fetchUser(user.id);
        const latestStatus: UserApprovalStatus =
          res.user.approvalStatus ?? "APPROVED";
        if (latestStatus !== "APPROVED") {
          setApprovalStatus(latestStatus);
          setReapplyMsg("");
          setReapplyError("");
          setNote("");
          setShowApprovalModal(true);
          setSubmitting(false);
          return;
        }
      }

      const cleanPhone = form.phone.trim();
      const order = await createOrder({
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
      setReapplyError("Please write a short description for the admin.");
      return;
    }

    setReapplying(true);
    setReapplyError("");
    setReapplyMsg("");
    try {
      const res = await reapplyUserApproval(user.id, note.trim());
      setNote("");
      setApprovalStatus("PENDING");
      setReapplyMsg(res.message ?? "Your request has been sent to the admin.");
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

      {/* Admin Approval Required Popup */}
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

            {approvalStatus === "PENDING" ? (
              <>
                <div className="approval-modal-icon pending">
                  <Clock size={28} />
                </div>
                <h2>Account Approval Pending</h2>
                <p className="approval-modal-text">
                  Your account is currently under review by the admin. Please
                  wait until your account is approved before placing an order.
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
                <h2>Account Not Approved</h2>
                <p className="approval-modal-text">
                  Your approval request was rejected by the admin. Add a short
                  note or reason below and submit again for review.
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
