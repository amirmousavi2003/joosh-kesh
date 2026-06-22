import { useEffect, useState } from "react";
import { useParams, useLocation, Link } from "react-router-dom";
import { CheckCircle2, ClipboardList, Home } from "lucide-react";
import { ordersApi }   from "../api/client";
import { useAuthStore } from "../stores/authStore";
import { StatusBadge }  from "../components/ui/Badge";
import { Spinner }      from "../components/ui/Spinner";
import { Button }       from "../components/ui/Button";

export default function OrderConfirmationPage() {
  const { orderNumber }   = useParams();
  const { state }         = useLocation(); // may have order from checkout navigate
  const { user }          = useAuthStore();
  const [order, setOrder] = useState(state?.order ?? null);
  const [loading, setLoading] = useState(!state?.order);

  useEffect(() => {
    if (!state?.order && user) {
      ordersApi.get(orderNumber)
        .then(setOrder)
        .catch(() => {})
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [orderNumber]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Spinner size="lg" className="text-primary-500" />
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-12 text-center">
      {/* Success icon */}
      <div className="flex justify-center mb-6">
        <div className="w-20 h-20 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
          <CheckCircle2 className="w-10 h-10 text-green-500" />
        </div>
      </div>

      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">سفارش ثبت شد!</h1>
      <p className="text-gray-500 dark:text-gray-400 mb-6">
        سفارش شما با شماره{" "}
        <span className="font-bold text-gray-900 dark:text-white text-lg">
          #{orderNumber}
        </span>{" "}
        دریافت شد
      </p>

      {order && (
        <div className="rounded-2xl border border-stone-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-start mb-6 overflow-hidden">
          <div className="px-5 py-3 bg-stone-50 dark:bg-gray-800 border-b border-stone-200 dark:border-gray-700 flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">جزئیات سفارش</span>
            <StatusBadge status={order.status} />
          </div>
          <div className="p-5 space-y-3">
            {order.items?.map((item, i) => (
              <div key={i} className="flex justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-400">
                  {item.item_name}
                  {item.size_name && ` (${item.size_name})`}
                  <span className="text-gray-400"> ×{item.quantity}</span>
                </span>
                <span className="font-medium text-gray-900 dark:text-white">
                  {(item.subtotal ?? 0).toLocaleString("fa-IR")} ت
                </span>
              </div>
            ))}
            <div className="pt-3 border-t border-stone-200 dark:border-gray-700 flex justify-between font-semibold">
              <span className="text-gray-900 dark:text-white">جمع کل</span>
              <span className="text-primary-600 dark:text-primary-400">
                {(order.total_amount ?? 0).toLocaleString("fa-IR")} تومان
              </span>
            </div>
            {order.table_number && (
              <p className="text-sm text-gray-500 dark:text-gray-400 pt-1">
                میز شماره {order.table_number}
              </p>
            )}
          </div>
        </div>
      )}

      <div className="flex gap-3 justify-center">
        <Button as={Link} variant="secondary" onClick={() => {}}>
          <Link to="/" className="flex items-center gap-2">
            <Home className="w-4 h-4" /> بازگشت به منو
          </Link>
        </Button>
        {user && (
          <Button variant="outline">
            <Link to="/orders" className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4" /> سفارشات من
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}
