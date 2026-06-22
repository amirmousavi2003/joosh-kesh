import { useState, useEffect } from "react";
import { ChevronDown, ChevronUp, RefreshCw } from "lucide-react";
import { ordersApi }       from "../api/client";
import { toast }           from "../stores/toastStore";
import { StatusBadge }     from "../components/ui/Badge";
import { OrderCardSkeleton } from "../components/ui/Skeleton";
import { EmptyState }      from "../components/ui/EmptyState";
import { Button }          from "../components/ui/Button";
import clsx from "clsx";

function OrderCard({ order }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-2xl border border-stone-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-hidden">
      {/* Header */}
      <button
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-stone-50 dark:hover:bg-gray-800 transition-colors"
        onClick={() => setExpanded((v) => !v)}
      >
        <div className="flex items-center gap-3">
          <span className="font-bold text-gray-900 dark:text-white">#{order.order_number}</span>
          <StatusBadge status={order.status} />
          {order.table_number && (
            <span className="text-xs text-gray-400 dark:text-gray-500">میز {order.table_number}</span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-primary-600 dark:text-primary-400">
            {order.total_amount.toLocaleString("fa-IR")} ت
          </span>
          {expanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
        </div>
      </button>

      {/* Items */}
      {expanded && (
        <div className="px-5 pb-4 border-t border-stone-100 dark:border-gray-800 pt-3 space-y-2 animate-fade-in">
          {order.items?.map((item, i) => (
            <div key={i} className="flex justify-between text-sm">
              <span className="text-gray-600 dark:text-gray-400">
                {item.item_name}
                {item.size_name && ` (${item.size_name})`}
                {item.note && <span className="text-gray-400 italic"> — {item.note}</span>}
                <span className="text-gray-400"> ×{item.quantity}</span>
              </span>
              <span className="text-gray-900 dark:text-white font-medium">
                {(item.subtotal ?? 0).toLocaleString("fa-IR")}
              </span>
            </div>
          ))}
          {order.note && (
            <p className="text-xs text-gray-400 dark:text-gray-500 pt-1 border-t border-stone-100 dark:border-gray-800">
              یادداشت: {order.note}
            </p>
          )}
          <p className="text-xs text-gray-400 dark:text-gray-500 pt-1">
            {new Date(order.created_at).toLocaleString("fa-IR")}
          </p>
        </div>
      )}
    </div>
  );
}

export default function OrderHistoryPage() {
  const [orders,  setOrders]  = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    ordersApi.list()
      .then(setOrders)
      .catch(() => toast.error("خطا در بارگذاری سفارشات"))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">سفارشات من</h1>
        <Button variant="ghost" size="sm" onClick={load}>
          <RefreshCw className="w-4 h-4" />
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => <OrderCardSkeleton key={i} />)}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon="orders"
          title="هنوز سفارشی ندارید"
          description="سفارشات شما اینجا نمایش داده می‌شوند"
        />
      ) : (
        <div className="space-y-3">
          {orders.map((o) => <OrderCard key={o.id} order={o} />)}
        </div>
      )}
    </div>
  );
}
