import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { X, ShoppingCart, Trash2, Plus, Minus } from "lucide-react";
import { useCartStore }  from "../../stores/cartStore";
import { toast }         from "../../stores/toastStore";
import { Button }        from "../ui/Button";
import { Spinner }       from "../ui/Spinner";
import { EmptyState }    from "../ui/EmptyState";
import clsx from "clsx";

function CartItem({ item }) {
  const { updateItem, removeItem } = useCartStore();

  const handleQty = async (delta) => {
    const next = item.quantity + delta;
    if (next < 1) {
      await removeItem(item.id);
    } else {
      await updateItem(item.id, next);
    }
  };

  return (
    <div className="flex gap-3 py-3 border-b border-stone-100 dark:border-gray-800 last:border-0">
      {/* Thumbnail */}
      <div className="w-16 h-16 rounded-xl overflow-hidden bg-stone-100 dark:bg-gray-800 shrink-0">
        {item.item_image ? (
          <img src={item.item_image} alt={item.item_name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-stone-300 dark:text-gray-600 text-2xl">
            ☕
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{item.item_name}</p>
        {item.size_name && (
          <p className="text-xs text-gray-400 dark:text-gray-500">{item.size_name}</p>
        )}
        {item.note && (
          <p className="text-xs text-gray-400 dark:text-gray-500 italic truncate">
            یادداشت: {item.note}
          </p>
        )}
        <p className="text-sm font-semibold text-primary-600 dark:text-primary-400 mt-1">
          {(item.subtotal || 0).toLocaleString("fa-IR")} تومان
        </p>
      </div>

      {/* Quantity controls */}
      <div className="flex flex-col items-center gap-1">
        <button
          onClick={() => handleQty(1)}
          className="w-7 h-7 rounded-lg bg-stone-100 dark:bg-gray-800 flex items-center justify-center hover:bg-primary-100 dark:hover:bg-primary-900/30 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <span className="text-sm font-medium w-7 text-center">
          {item.quantity}
        </span>
        <button
          onClick={() => handleQty(-1)}
          className={clsx(
            "w-7 h-7 rounded-lg flex items-center justify-center transition-colors",
            item.quantity === 1
              ? "bg-red-50 dark:bg-red-900/20 text-red-500 hover:bg-red-100 dark:hover:bg-red-900/40"
              : "bg-stone-100 dark:bg-gray-800 hover:bg-stone-200 dark:hover:bg-gray-700"
          )}
        >
          {item.quantity === 1 ? <Trash2 className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );
}

export function CartDrawer() {
  const navigate = useNavigate();
  const { cart, isLoading, isDrawerOpen, closeDrawer } = useCartStore();

  // Close on Escape
  useEffect(() => {
    const h = (e) => { if (e.key === "Escape") closeDrawer(); };
    if (isDrawerOpen) document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [isDrawerOpen, closeDrawer]);

  // Lock scroll
  useEffect(() => {
    document.body.style.overflow = isDrawerOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [isDrawerOpen]);

  const items = cart?.items ?? [];
  const total = cart?.total_amount ?? 0;

  const goCheckout = () => {
    closeDrawer();
    navigate("/checkout");
  };

  return (
    <>
      {/* Backdrop */}
      {isDrawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm animate-fade-in"
          onClick={closeDrawer}
        />
      )}

      {/* Panel — slides in from right */}
      <div
        className={clsx(
          "fixed top-0 right-0 z-50 h-full w-full sm:w-96",
          "bg-white dark:bg-gray-900 shadow-2xl",
          "flex flex-col transition-transform duration-300 ease-out",
          isDrawerOpen ? "translate-x-0" : "translate-x-full"
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-primary-500" />
            <h2 className="font-semibold text-gray-900 dark:text-white">سبد خرید</h2>
            {items.length > 0 && (
              <span className="text-xs text-gray-400 dark:text-gray-500">
                ({items.length} آیتم)
              </span>
            )}
          </div>
          <button
            onClick={closeDrawer}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-stone-100 dark:hover:bg-gray-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-5 py-2">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Spinner className="text-primary-500" />
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon="cart"
              title="سبد خرید خالی است"
              description="آیتم‌های مورد نظر را از منو انتخاب کنید"
            />
          ) : (
            items.map((item) => <CartItem key={item.id} item={item} />)
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="px-5 py-4 border-t border-stone-200 dark:border-gray-800 space-y-3 bg-stone-50/50 dark:bg-gray-900">
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-500 dark:text-gray-400">جمع کل</span>
              <span className="font-bold text-gray-900 dark:text-white text-base">
                {total.toLocaleString("fa-IR")} تومان
              </span>
            </div>
            <Button className="w-full" size="lg" onClick={goCheckout}>
              ادامه و پرداخت
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
