import clsx from "clsx";

export function Skeleton({ className }) {
  return (
    <div
      className={clsx(
        "animate-pulse rounded-lg bg-stone-200 dark:bg-gray-800",
        className
      )}
    />
  );
}

export function MenuItemSkeleton() {
  return (
    <div className="rounded-2xl overflow-hidden border border-stone-200 dark:border-gray-800 bg-white dark:bg-gray-900">
      <Skeleton className="aspect-video w-full rounded-none" />
      <div className="p-4 space-y-3">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-9 w-full mt-2" />
      </div>
    </div>
  );
}

export function OrderCardSkeleton() {
  return (
    <div className="rounded-2xl border border-stone-200 dark:border-gray-800 p-4 space-y-3 bg-white dark:bg-gray-900">
      <div className="flex justify-between">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-5 w-20" />
      </div>
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-3/4" />
    </div>
  );
}
