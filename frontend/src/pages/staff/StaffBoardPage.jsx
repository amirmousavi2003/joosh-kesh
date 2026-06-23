import { useState, useEffect, useCallback } from "react";
import { RefreshCw, Clock } from "lucide-react";
import { ordersApi }        from "../../api/client";
import { toast }            from "../../stores/toastStore";
import { StatusBadge, STATUS_LABEL } from "../../components/ui/Badge";
import { OrderCardSkeleton } from "../../components/ui/Skeleton";
import { EmptyState }        from "../../components/ui/EmptyState";
import { Button }            from "../../components/ui/Button";
import clsx from "clsx";

const ACTIVE_STATUSES = ["pending", "preparing", "ready"];

const TRANSITIONS = {
  pending:   [{ label: "شروع آماده‌سازی", next: "preparing", style: "primary" },
              { label: "لغو سفارش",        next: "cancelled", style: "danger"  }],
  preparing: [{ label: "آماده تحویل",     next: "ready",     style: "primary" },
              { label: "لغو سفارش",        next: "cancelled", style: "danger"  }],
  ready:     [{ label: "تحویل داده شد",   next: "completed", style: "primary" }],
};

const STATUS_HEADER_COLOR = {
  pending:   "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800",
  preparing: "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800",
  ready:     "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800",
};

function timeSince(dateStr) {
  const diff = Math.floor((Date.now() - new Date(dateStr)) / 1000);
  if (diff < 60)  return `${diff} ثانیه پیش`;
  if (diff < 3600) return `${Math.floor(diff / 60)} دقیقه پیش`;
  return `${Math.floor(diff / 3600)} ساعت پیش`;
}

function OrderCard({ order, onStatusChange }) {
  const [updating, setUpdating] = useState(null);
  const actions = TRANSITIONS[order.status] || [];

  const handleAction = async (nextStatus) => {
    setUpdating(nextStatus);
    try {
      const updated = await ordersApi.updateStatus(order.order_number, nextStatus);
      onStatusChange(updated);
      toast.success(`سفارش #${order.order_number} — ${STATUS_LABEL[nextStatus]}`);
    } catch (err) {
      toast.error(err.message || "خطا در تغییر وضعیت");
    } finally {
      setUpdating(null);
    }
  };

  return (
    <div className={clsx(
      "rounded-2xl border overflow-hidden bg-white dark:bg-gray-900 shadow-sm",
      STATUS_HEADER_COLOR[order.status] || "border-stone-200 dark:border-gray-800"
    )}>
      {/* Card header */}
      <div className={clsx("px-4 py-3 border-b", STATUS_HEADER_COLOR[order.status])}>
        <div className="flex items-center justify-between">
          <span className="font-bold text-gray-900 dark:text-white">#{order.order_number}</span>
          <StatusBadge status={order.status} />
        </div>
        <div className="flex items-center gap-2 mt-1 text-xs text-gray-500 dark:text-gray-400">
          <Clock className="w-3 h-3" />
          {timeSince(order.created_at)}
          {order.table_number && <span>· میز {order.table_number}</span>}
        </div>
      </div>

      {/* Items */}
      <div className="px-4 py-3 space-y-1.5">
        <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">
          {order.customer_name} — {order.customer_phone}
        </p>
        {order.items?.map((item, i) => (
          <div key={i} className="flex justify-between text-sm">
            <span className="text-gray-700 dark:text-gray-300">
              {item.item_name}
              {item.size_name && ` (${item.size_name})`}
            </span>
            <span className="font-semibold text-gray-900 dark:text-white">×{item.quantity}</span>
          </div>
        ))}
        {order.note && (
          <p className="text-xs text-gray-400 dark:text-gray-500 pt-2 border-t border-stone-100 dark:border-gray-800 italic">
            {order.note}
          </p>
        )}
        <p className="text-xs font-semibold text-primary-600 dark:text-primary-400 pt-1">
          {order.total_amount.toLocaleString("fa-IR")} تومان
        </p>
      </div>

      {/* Actions */}
      {actions.length > 0 && (
        <div className="px-4 py-3 border-t border-stone-100 dark:border-gray-800 flex gap-2 flex-wrap">
          {actions.map(({ label, next, style }) => (
            <Button
              key={next}
              variant={style === "danger" ? "danger" : "primary"}
              size="sm"
              isLoading={updating === next}
              disabled={!!updating}
              onClick={() => handleAction(next)}
              className="flex-1"
            >
              {label}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function StaffBoardPage() {
  const [orders,    setOrders]    = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [filter,    setFilter]    = useState("all");
  const [countdown, setCountdown] = useState(30);

  const load = useCallback(() => {
    setLoading(true);
    ordersApi.list()
      .then((data) => {
        // Only show active orders on the staff board
        setOrders(data.filter((o) => ACTIVE_STATUSES.includes(o.status)));
        setCountdown(30);
      })
      .catch(() => toast.error("خطا در بارگذاری سفارشات"))
      .finally(() => setLoading(false));
  }, []);

  // Auto-refresh every 30 seconds (WebSocket replaces this in Phase 6)
  useEffect(() => {
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, [load]);

  useEffect(() => {
    const timer = setInterval(() => setCountdown((c) => (c > 0 ? c - 1 : 30)), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleStatusChange = (updatedOrder) => {
    setOrders((prev) =>
      ACTIVE_STATUSES.includes(updatedOrder.status)
        ? prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o))
        : prev.filter((o) => o.id !== updatedOrder.id)
    );
  };

  const STATUS_FILTERS = [
    { value: "all",      label: "همه" },
    { value: "pending",  label: STATUS_LABEL.pending  },
    { value: "preparing",label: STATUS_LABEL.preparing },
    { value: "ready",    label: STATUS_LABEL.ready    },
  ];

  const visible = filter === "all" ? orders : orders.filter((o) => o.status === filter);

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6 gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">داشبورد کارکنان</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {orders.length} سفارش فعال · بروزرسانی تا {countdown} ثانیه
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={load}>
          <RefreshCw className="w-4 h-4" /> بروزرسانی
        </Button>
      </div>

      {/* Status filter tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-6">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={clsx(
              "shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-all",
              filter === f.value
                ? "bg-primary-500 text-white"
                : "bg-stone-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-stone-200 dark:hover:bg-gray-700"
            )}
          >
            {f.label}
            {f.value !== "all" && (
              <span className="ms-1.5 text-xs opacity-75">
                ({orders.filter((o) => o.status === f.value).length})
              </span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(4)].map((_, i) => <OrderCardSkeleton key={i} />)}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon="orders"
          title="سفارش فعالی وجود ندارد"
          description="وقتی سفارش جدید ثبت شود اینجا نمایش داده می‌شود"
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visible.map((o) => (
            <OrderCard key={o.id} order={o} onStatusChange={handleStatusChange} />
          ))}
        </div>
      )}
    </div>
  );
}
