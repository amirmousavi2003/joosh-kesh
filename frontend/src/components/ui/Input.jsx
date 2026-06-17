import clsx from "clsx";

export function Input({
  label,
  error,
  hint,
  className,
  containerClassName,
  ...props
}) {
  return (
    <div className={clsx("flex flex-col gap-1.5", containerClassName)}>
      {label && (
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {label}
        </label>
      )}
      <input
        className={clsx(
          "w-full rounded-xl border px-4 py-2.5 text-sm",
          "bg-white dark:bg-gray-900",
          "text-gray-900 dark:text-gray-50",
          "placeholder:text-gray-400 dark:placeholder:text-gray-500",
          "transition-colors duration-150",
          "focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500",
          error
            ? "border-red-400 dark:border-red-500"
            : "border-stone-200 dark:border-gray-700 hover:border-stone-300 dark:hover:border-gray-600",
          className
        )}
        {...props}
      />
      {error && (
        <p className="text-xs text-red-500 dark:text-red-400">{error}</p>
      )}
      {hint && !error && (
        <p className="text-xs text-gray-400 dark:text-gray-500">{hint}</p>
      )}
    </div>
  );
}
