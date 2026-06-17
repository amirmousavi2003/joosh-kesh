import clsx from "clsx";

const variants = {
  default:   "bg-stone-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400",
  primary:   "bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-400",
  success:   "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400",
  warning:   "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400",
  danger:    "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400",
  info:      "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400",
};

// Map order statuses to badge variants
export const STATUS_VARIANT = {
  pending:   "warning",
  preparing: "info",
  ready:     "success",
  completed: "default",
  cancelled: "danger",
};

export const STATUS_LABEL = {
  pending:   "در انتظار پرداخت",
  preparing: "در حال آماده‌سازی",
  ready:     "آماده تحویل",
  completed: "تحویل داده شده",
  cancelled: "لغو شده",
};

export function Badge({ variant = "default", className, children }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium",
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }) {
  return (
    <Badge variant={STATUS_VARIANT[status] || "default"}>
      {STATUS_LABEL[status] || status}
    </Badge>
  );
}
