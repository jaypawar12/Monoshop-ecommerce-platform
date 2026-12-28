import { useEffect, useMemo, useState } from "react";
import {
  Area,
  ORDER_STATUS_LABELS,
  type AreaCycleSummary,
  type Order,
  type OrderStatus,
  type User,
} from "@mono/types";
import {
  fetchAdminUsers,
  fetchAreaCycles,
  fetchOrders,
  updateOrderStatus,
} from "@mono/api-client";
import {
  Clock,
  MapPin,
  Package,
  Phone,
  User as UserIcon,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";

const STATUS_OPTIONS: OrderStatus[] = [
  "PENDING",
  "ACCEPTED",
  "PACKAGING",
  "DISPATCHING",
  "IN_TRANSIT",
  "DELIVERED",
  "CANCELLED",
];

type HandlerOrder = Omit<Order, "area"> & {
  area?: string;
  handlerName?: string;
  cycleId?: string;
  cycleLabel?: string;
};

interface OrderMeta {
  area: string;
  handlerName: string;
  cycleId: string;
  cycleLabel: string;
}

/* ── Defensive extractors — API response me field name badal sakta hai ── */
function extractArea(o: any): string | undefined {
  return o?.area ?? o?.areaName ?? o?.handlerArea ?? o?.communityArea;
}
function extractHandler(o: any): string | undefined {
  return (
    o?.handlerName ??
    o?.handler ??
    o?.communityHandlerName ??
    o?.communityHandler ??
    o?.handlerEmail
  );
}
function extractCycleId(o: any): string | undefined {
  return o?.cycleId ?? o?.cycle_id;
}
function extractCycleLabel(o: any): string | undefined {
  return o?.cycleLabel ?? o?.cycle_label ?? o?.cycle;
}

function getHandlerKey(o: HandlerOrder): string {
  return o.area || "Unassigned";
}
function getHandlerLabel(o: HandlerOrder): string {
  if (o.area && o.handlerName && o.handlerName !== o.area) {
    return `${o.handlerName} · ${o.area}`;
  }
  return o.area || o.handlerName || "Unassigned";
}

async function fetchAllUsersRobust(): Promise<User[]> {
  // Try multiple patterns depending on admin API flexibility
  try {
    const handlers = await fetchAdminUsers({
      role: "COMMUNITY_HANDLER",
    } as any);
    if (Array.isArray(handlers) && handlers.length > 0) return handlers;
  } catch {
    /* ignore */
  }
  try {
    const all = await fetchAdminUsers({} as any);
    if (Array.isArray(all)) return all;
  } catch {
    /* ignore */
  }
  try {
    const all = await fetchAdminUsers({ area: undefined } as any);
    if (Array.isArray(all)) return all;
  } catch {
    /* ignore */
  }
  return [];
}

export default function Orders() {
  const [orders, setOrders] = useState<HandlerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [handlerFilter, setHandlerFilter] = useState<string>("ALL");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      // 1) Orders + all users (handlers, shoppers) in parallel
      const [ordersRaw, allUsers] = await Promise.all([
        fetchOrders(),
        fetchAllUsersRobust(),
      ]);

      // 2) Build lookup maps
      const areaToHandler = new Map<string, string>();
      const userByPhone = new Map<string, User>();
      const userByName = new Map<string, User>();
      const areas = new Set<string>();

      for (const u of allUsers) {
        if (u.phone) userByPhone.set(u.phone, u);
        if (u.name) userByName.set(u.name, u);
        if (u.area) {
          areas.add(u.area);
          if (u.role === "COMMUNITY_HANDLER") {
            areaToHandler.set(u.area, u.name || u.email);
          }
        }
      }

      // 3) Fetch cycles per area → orderId → meta map
      const orderMeta = new Map<string, OrderMeta>();
      await Promise.all(
        Array.from(areas).map(async (area) => {
          try {
            const cycles: AreaCycleSummary[] = await fetchAreaCycles(area as Area);
            const handlerName = areaToHandler.get(area) || area;
            for (const c of cycles) {
              for (const ord of c.orders) {
                orderMeta.set(ord.id, {
                  area,
                  handlerName,
                  cycleId: c.cycleId,
                  cycleLabel: c.cycleLabel,
                });
              }
            }
          } catch {
            /* ignore per-area failure */
          }
        }),
      );

      // 4) Enrich orders with multiple fallbacks
      const enriched: HandlerOrder[] = (ordersRaw as any[]).map((o) => {
        const meta = orderMeta.get(o.id);

        // Try direct from order → meta → user lookup
        let area = extractArea(o) ?? meta?.area;
        if (!area) {
          const u = userByPhone.get(o.phone) ?? userByName.get(o.customerName);
          area = u?.area;
        }

        const handlerName =
          extractHandler(o) ??
          meta?.handlerName ??
          (area ? areaToHandler.get(area) : undefined);

        return {
          ...(o as Order),
          area,
          handlerName,
          cycleId: extractCycleId(o) ?? meta?.cycleId,
          cycleLabel: extractCycleLabel(o) ?? meta?.cycleLabel,
        };
      });

      setOrders(enriched);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleStatusChange = async (id: string, status: OrderStatus) => {
    try {
      const updated = await updateOrderStatus(id, status);
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== id) return o;
          // Preserve enrichment
          return {
            ...(updated as HandlerOrder),
            area: o.area,
            handlerName: o.handlerName,
            cycleId: o.cycleId,
            cycleLabel: o.cycleLabel,
          };
        }),
      );
    } catch (err) {
      alert((err as Error).message);
    }
  };

  // Handler list
  const handlers = useMemo(() => {
    const set = new Set<string>();
    for (const o of orders) set.add(getHandlerKey(o));
    return Array.from(set).sort((a, b) => {
      if (a === "Unassigned") return 1;
      if (b === "Unassigned") return -1;
      return a.localeCompare(b);
    });
  }, [orders]);

  // Filter (handler + search)
  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      const hk = getHandlerKey(o);
      if (handlerFilter !== "ALL" && hk !== handlerFilter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q)
      );
    });
  }, [orders, search, handlerFilter]);

  // Grouped: handler → cycle → orders
  const grouped = useMemo(() => {
    const byHandler = new Map<
      string,
      {
        handlerKey: string;
        handlerLabel: string;
        cycles: Map<
          string,
          { cycleId: string; cycleLabel: string; orders: HandlerOrder[] }
        >;
      }
    >();

    for (const o of filteredOrders) {
      const hk = getHandlerKey(o);
      if (!byHandler.has(hk)) {
        byHandler.set(hk, {
          handlerKey: hk,
          handlerLabel: getHandlerLabel(o),
          cycles: new Map(),
        });
      }
      const ck = o.cycleId || "—";
      const cLabel = o.cycleLabel || "Uncategorized";
      const g = byHandler.get(hk)!;
      if (!g.cycles.has(ck)) {
        g.cycles.set(ck, { cycleId: ck, cycleLabel: cLabel, orders: [] });
      }
      g.cycles.get(ck)!.orders.push(o);
    }

    return Array.from(byHandler.values()).map((g) => ({
      handlerKey: g.handlerKey,
      handlerLabel: g.handlerLabel,
      cycles: Array.from(g.cycles.values()).sort((a, b) => {
        const aMax = Math.max(
          ...a.orders.map((o) => new Date(o.createdAt).getTime()),
        );
        const bMax = Math.max(
          ...b.orders.map((o) => new Date(o.createdAt).getTime()),
        );
        return bMax - aMax;
      }),
    }));
  }, [filteredOrders]);

  // Stats (current filter + search)
  const stats = useMemo(() => {
    const totalOrders = filteredOrders.length;
    const totalRevenue = filteredOrders
      .filter((o) => o.status !== "CANCELLED")
      .reduce((s, o) => s + o.total, 0);
    const totalItems = filteredOrders.reduce(
      (s, o) => s + o.items.reduce((sum, i) => sum + i.qty, 0),
      0,
    );
    return { totalOrders, totalRevenue, totalItems };
  }, [filteredOrders]);

  const allUnassigned =
    orders.length > 0 && orders.every((o) => !o.area && !o.handlerName);

  return (
    <div>
      <div className="admin-header">
        <div>
          <h1>Orders Management</h1>
          <p className="admin-subtitle">
            Track orders grouped by community handler and shopping cycle
          </p>
        </div>
        <button className="btn" onClick={() => void load()}>
          Refresh
        </button>
      </div>

      {/* Stats */}
      <div
        className="stats-grid"
        style={{ gridTemplateColumns: "repeat(3, 1fr)" }}
      >
        <div className="stat-card">
          <div className="stat-label">Total Orders</div>
          <div className="stat-value">{stats.totalOrders}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Revenue</div>
          <div className="stat-value success">₹{stats.totalRevenue}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Items Sold</div>
          <div className="stat-value">{stats.totalItems}</div>
        </div>
      </div>

      {/* Handler filter */}
      {handlers.length > 0 && (
        <div className="handler-filter-row">
          <button
            type="button"
            className={`handler-filter-chip ${
              handlerFilter === "ALL" ? "active" : ""
            }`}
            onClick={() => setHandlerFilter("ALL")}
          >
            All Handlers
          </button>
          {handlers.map((h) => (
            <button
              key={h}
              type="button"
              className={`handler-filter-chip ${
                handlerFilter === h ? "active" : ""
              }`}
              onClick={() => setHandlerFilter(h)}
            >
              {h}
            </button>
          ))}
        </div>
      )}

      {/* Search */}
      <div className="catalog-toolbar">
        <input
          className="search-input"
          placeholder="Search by Order ID, customer name, or phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {error && <p className="error">{error}</p>}

      {!loading && allUnassigned && (
        <div className="handler-warn-banner">
          ⚠️ Could not determine handler/area for orders. Make sure{" "}
          <code>fetchAdminUsers</code> returns handlers with{" "}
          <code>area</code> field, or order response includes area info.
        </div>
      )}

      {loading ? (
        <div className="empty">
          <p>Loading orders &amp; grouping by handler…</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="empty">
          <h2>{orders.length === 0 ? "No orders yet" : "No matching orders"}</h2>
          <p>
            {orders.length === 0
              ? "Customer orders placed from the shop will appear here."
              : "Try a different search query or handler filter."}
          </p>
        </div>
      ) : (
        grouped.map((handlerGroup) => {
          const handlerTotal = handlerGroup.cycles.reduce(
            (s, c) => s + c.orders.reduce((cs, o) => cs + o.total, 0),
            0,
          );
          const handlerCount = handlerGroup.cycles.reduce(
            (s, c) => s + c.orders.length,
            0,
          );

          return (
            <div key={handlerGroup.handlerKey} className="handler-group">
              <div className="handler-group-head">
                <span className="handler-group-name">
                  <Users size={16} /> {handlerGroup.handlerLabel}
                </span>
                <span className="handler-group-meta">
                  {handlerCount} {handlerCount === 1 ? "order" : "orders"} · ₹
                  {handlerTotal.toLocaleString("en-IN")}
                </span>
              </div>

              {handlerGroup.cycles.map((cycleGroup) => {
                const cycleTotal = cycleGroup.orders.reduce(
                  (s, o) => s + o.total,
                  0,
                );
                return (
                  <div key={cycleGroup.cycleId} className="cycle-group">
                    <div className="cycle-group-head">
                      <span className="cycle-group-label">
                        <Package size={14} /> {cycleGroup.cycleLabel}
                      </span>
                      <span className="cycle-group-meta">
                        {cycleGroup.orders.length}{" "}
                        {cycleGroup.orders.length === 1 ? "order" : "orders"} · ₹
                        {cycleTotal.toLocaleString("en-IN")}
                      </span>
                    </div>

                    {cycleGroup.orders.map((o) => (
                      <div key={o.id} className="order-card">
                        <div className="order-head">
                          <Link
                            to={`/orders/${o.id}`}
                            className="btn-link"
                            style={{ fontSize: 15 }}
                          >
                            {o.id} →
                          </Link>

                          <select
                            className="status-select"
                            value={o.status}
                            onChange={(e) =>
                              void handleStatusChange(
                                o.id,
                                e.target.value as OrderStatus,
                              )
                            }
                          >
                            {STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {ORDER_STATUS_LABELS[st]}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="order-meta">
                          <span className="meta-item">
                            <UserIcon size={14} /> {o.customerName}
                          </span>
                          <span className="meta-item">
                            <Phone size={14} /> {o.phone}
                          </span>
                          <span className="meta-item">
                            <MapPin size={14} /> {o.address}
                          </span>
                          <span className="meta-item">
                            <Clock size={14} />{" "}
                            {new Date(o.createdAt).toLocaleString()}
                          </span>
                        </div>

                        <div className="order-items">
                          {o.items.map((i) => (
                            <div key={i.productId} className="summary-row">
                              <span>
                                {i.name} × {i.qty}
                              </span>
                              <span>₹{i.price * i.qty}</span>
                            </div>
                          ))}
                        </div>
                        <div className="summary-row total">
                          <strong>Total</strong>
                          <strong>₹{o.total}</strong>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          );
        })
      )}
    </div>
  );
}