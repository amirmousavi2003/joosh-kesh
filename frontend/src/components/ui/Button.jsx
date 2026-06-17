import clsx from "clsx";
import { Spinner } from "./Spinner";

const base =
  "inline-flex items-center justify-center gap-2 font-medium rounded-xl " +
  "transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500";

const variants = {
  primary:
    "bg-primary-500 text-white hover:bg-primary-600 active:scale-[0.98] shadow-sm",
  secondary:
    "bg-stone-100 dark:bg-gray-800 text-gray-800 dark:text-gray-100 " +
    "hover:bg-stone-200 dark:hover:bg-gray-700",
  ghost:
    "text-gray-600 dark:text-gray-400 hover:bg-stone-100 dark:hover:bg-gray-800",
  danger:
    "bg-red-500 text-white hover:bg-red-600 active:scale-[0.98]",
  outline:
    "border border-stone-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 " +
    "hover:bg-stone-50 dark:hover:bg-gray-800",
};

const sizes = {
  sm: "px-3 py-1.5 text-sm",
  md: "px-4 py-2 text-sm",
  lg: "px-6 py-3 text-base",
};

export function Button({
  variant = "primary",
  size = "md",
  isLoading = false,
  className,
  children,
  ...props
}) {
  return (
    <button
      className={clsx(base, variants[variant], sizes[size], className)}
      disabled={isLoading || props.disabled}
      {...props}
    >
      {isLoading && <Spinner size="sm" />}
      {children}
    </button>
  );
}
