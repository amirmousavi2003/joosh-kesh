import { useEffect } from "react";
import { CheckCircle2, XCircle, Info, AlertTriangle, X } from "lucide-react";
import { useToastStore } from "../../stores/toastStore";
import clsx from "clsx";

const CONFIG = {
  success: { Icon: CheckCircle2, cls: "text-green-500",  bg: "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800" },
  error:   { Icon: XCircle,      cls: "text-red-500",    bg: "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800"       },
  info:    { Icon: Info,         cls: "text-blue-500",   bg: "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800"   },
  warning: { Icon: AlertTriangle,cls: "text-amber-500",  bg: "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800"},
};

function ToastItem({ toast }) {
  const dismiss = useToastStore((s) => s.dismiss);
  const { Icon, cls, bg } = CONFIG[toast.type] || CONFIG.info;

  return (
    <div
      className={clsx(
        "flex items-start gap-3 p-4 rounded-2xl border shadow-lg",
        "animate-fade-in max-w-sm w-full",
        bg
      )}
    >
      <Icon className={clsx("w-5 h-5 mt-0.5 shrink-0", cls)} />
      <p className="flex-1 text-sm text-gray-800 dark:text-gray-100 leading-relaxed">
        {toast.message}
      </p>
      <button
        onClick={() => dismiss(toast.id)}
        className="shrink-0 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts);
  if (!toasts.length) return null;
  return (
    // Fixed bottom-start (bottom-right in RTL) stack
    <div className="fixed bottom-4 start-4 z-[9999] flex flex-col gap-2">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </div>
  );
}
