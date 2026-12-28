import { ChevronDown, ChevronUp, Package } from "lucide-react";
import { ORDER_STATUS_LABELS, type AreaCycleSummary } from "@mono/types";

function formatDateTime12h(ts: number): string {
  return new Date(ts).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

interface CyclePurchaseRecordsProps {
  area: string;
  cycles: AreaCycleSummary[];
  loading: boolean;
  error: string | null;
  expandedCycleId: string | null;
  onToggleCycle: (cycleId: string) => void;
}

export default function CyclePurchaseRecords({
  area,
  cycles,
  loading,
  error,
  expandedCycleId,
  onToggleCycle,
}: CyclePurchaseRecordsProps) {
  return (
    <div className="schedule-card cycle-card">
      <div className="schedule-card-head">
        <div className="schedule-title-wrap">
          <Package size={18} />
          <div>
            <h2>Cycle Purchase Records</h2>
            <p>Orders grouped by weekly shopping cycle for {area}.</p>
          </div>
        </div>
        <span className="handler-badge cycle-badge">
          {cycles.length} {cycles.length === 1 ? "Cycle" : "Cycles"}
        </span>
      </div>

      {error && <div className="handler-error">{error}</div>}

      {loading ? (
        <p className="cycle-loading-text">
          Loading cycle purchase records...
        </p>
      ) : cycles.length === 0 ? (
        <div className="handler-empty cycle-empty">
          <Package size={20} />
          <p>No purchase records yet for {area}.</p>
        </div>
      ) : (
        <div className="cycle-list">
          {cycles.map((cycle) => {
            const isExpanded = expandedCycleId === cycle.cycleId;
            return (
              <div
                key={cycle.cycleId}
                className={`cycle-item ${isExpanded ? "expanded" : ""}`}
              >
                <button
                  type="button"
                  className="cycle-toggle"
                  onClick={() => onToggleCycle(cycle.cycleId)}
                >
                  <div className="cycle-toggle-main">
                    <div className="cycle-title">
                      {cycle.cycleLabel}
                    </div>
                    <div className="cycle-meta">
                      {cycle.orderCount}{" "}
                      {cycle.orderCount === 1 ? "order" : "orders"}
                      {cycle.cancelledCount > 0
                        ? ` (${cycle.cancelledCount} cancelled)`
                        : ""}{" "}
                      · {cycle.totalItems} items
                    </div>
                  </div>

                  <div className="cycle-toggle-right">
                    <strong className="cycle-revenue">
                      ₹{cycle.totalRevenue.toLocaleString("en-IN")}
                    </strong>
                    <span className="cycle-chevron">
                      {isExpanded ? (
                        <ChevronUp size={16} />
                      ) : (
                        <ChevronDown size={16} />
                      )}
                    </span>
                  </div>
                </button>

                {isExpanded && (
                  <div className="cycle-body">
                    <table className="handler-table cycle-table">
                      <thead>
                        <tr>
                          <th>Order ID</th>
                          <th>Shopper</th>
                          <th>Items</th>
                          <th>Placed At</th>
                          <th>Status</th>
                          <th className="cell-right">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cycle.orders.map((ord) => (
                          <tr key={ord.id}>
                            <td className="handler-nowrap">
                              #{ord.id}
                            </td>
                            <td>
                              <div className="cycle-shopper-name">
                                {ord.customerName}
                              </div>
                              <div className="handler-muted">{ord.phone}</div>
                            </td>
                            <td>
                              {(ord.items ?? [])
                                .map((it) => `${it.name} × ${it.qty}`)
                                .join(", ")}
                            </td>
                            <td className="handler-nowrap handler-muted">
                              {formatDateTime12h(ord.createdAt)}
                            </td>
                            <td className="handler-nowrap">
                              <span
                                className={`handler-pill ${
                                  ord.status === "DELIVERED"
                                    ? "approved"
                                    : ord.status === "CANCELLED"
                                      ? "rejected"
                                      : "pending"
                                }`}
                              >
                                {ORDER_STATUS_LABELS[ord.status] ?? ord.status}
                              </span>
                            </td>
                            <td className="handler-nowrap">
                              ₹{Number(ord.total ?? 0).toLocaleString("en-IN")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}