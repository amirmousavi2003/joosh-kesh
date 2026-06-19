import { useState, useEffect, useCallback } from "react";
import { Search, Coffee } from "lucide-react";
import { menuApi }          from "../api/client";
import { useCartStore }     from "../stores/cartStore";
import { toast }            from "../stores/toastStore";
import { useDebounce }      from "../hooks/useDebounce";
import { Button }           from "../components/ui/Button";
import { Badge }            from "../components/ui/Badge";
import { Spinner }          from "../components/ui/Spinner";
import { MenuItemSkeleton } from "../components/ui/Skeleton";
import { EmptyState }       from "../components/ui/EmptyState";
import clsx from "clsx";

// ── Item Card ────────────────────────────────────────────────────────────────

function ItemCard({ item }) {
  const { addItem, openDrawer } = useCartStore();
  const [selectedSize, setSelectedSize] = useState(null);
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);

  const hasSizes = item.sizes?.length > 0;
  const canAdd   = item.is_available && (!hasSizes || selectedSize);

  const handleAdd = async () => {
    if (!canAdd || adding) return;
    setAdding(true);
    try {
      await addItem(item.slug, selectedSize?.id ?? null, 1, note);
      toast.success(`${item.name} به سبد اضافه شد`);
      openDrawer();
      setNote("");
      setShowNote(false);
    } catch (err) {
      toast.error(err.message || "خطا در افزودن به سبد خرید");
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="rounded-2xl overflow-hidden border border-stone-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex flex-col transition-shadow hover:shadow-md">
      {/* Image */}
      <div className="relative aspect-video bg-stone-100 dark:bg-gray-800">
        {item.image ? (
          <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Coffee className="w-10 h-10 text-stone-300 dark:text-gray-600" />
          </div>
        )}
        {!item.is_available && (
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
            <span className="bg-red-500 text-white text-sm font-medium px-3 py-1 rounded-full">
              ناموجود
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4 flex flex-col gap-2 flex-1">
        <h3 className="font-semibold text-gray-900 dark:text-white">{item.name}</h3>
        {item.description && (
          <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2 leading-relaxed">
            {item.description}
          </p>
        )}

        {/* Sizes or base price */}
        {hasSizes ? (
          <div className="flex flex-wrap gap-1.5 mt-1">
            {item.sizes.map((size) => (
              <button
                key={size.id}
                onClick={() => setSelectedSize(size)}
                disabled={!size.is_available}
                className={clsx(
                  "px-3 py-1 rounded-full text-xs font-medium border transition-all",
                  !size.is_available && "opacity-40 cursor-not-allowed",
                  selectedSize?.id === size.id
                    ? "bg-primary-500 border-primary-500 text-white"
                    : "border-stone-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-primary-400"
                )}
              >
                {size.name} — {size.price.toLocaleString("fa-IR")} ت
              </button>
            ))}
          </div>
        ) : (
          <p className="text-base font-bold text-primary-600 dark:text-primary-400">
            {item.base_price.toLocaleString("fa-IR")} تومان
          </p>
        )}

        {/* Note toggle */}
        {showNote ? (
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="یادداشت (مثلاً: بدون شکر)"
            rows={2}
            className="w-full text-xs rounded-lg border border-stone-200 dark:border-gray-700 bg-stone-50 dark:bg-gray-800 px-3 py-2 resize-none focus:outline-none focus:ring-1 focus:ring-primary-500 text-gray-700 dark:text-gray-300"
          />
        ) : (
          <button
            onClick={() => setShowNote(true)}
            className="text-xs text-gray-400 dark:text-gray-500 hover:text-primary-500 text-start transition-colors"
          >
            + افزودن یادداشت
          </button>
        )}

        {/* Add to cart */}
        <Button
          className="w-full mt-auto"
          onClick={handleAdd}
          disabled={!canAdd}
          isLoading={adding}
          size="sm"
        >
          {hasSizes && !selectedSize ? "سایز را انتخاب کنید" : "افزودن به سبد"}
        </Button>
      </div>
    </div>
  );
}

// ── Menu Page ────────────────────────────────────────────────────────────────

export default function MenuPage() {
  const [categories, setCategories]   = useState([]);
  const [items, setItems]             = useState([]);
  const [activeCategory, setCategory] = useState(null); // null = all
  const [search, setSearch]           = useState("");
  const [loading, setLoading]         = useState(true);
  const debouncedSearch               = useDebounce(search, 350);

  // Load categories once
  useEffect(() => {
    menuApi.getCategories().then(setCategories).catch(() => {});
  }, []);

  // Load items on filter/search change
  useEffect(() => {
    setLoading(true);
    menuApi
      .getItems({
        category: activeCategory || undefined,
        search:   debouncedSearch || undefined,
      })
      .then(setItems)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [activeCategory, debouncedSearch]);

  return (
    <main className="max-w-6xl mx-auto px-4 py-6">
      {/* Search */}
      <div className="relative mb-6">
        <Search className="absolute start-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="جستجوی آیتم..."
          className="w-full ps-10 pe-4 py-3 rounded-2xl border border-stone-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors"
        />
      </div>

      {/* Category tabs */}
      {categories.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-3 mb-6 -mx-1 px-1 scrollbar-thin">
          <button
            onClick={() => setCategory(null)}
            className={clsx(
              "shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-all",
              activeCategory === null
                ? "bg-primary-500 text-white shadow-sm"
                : "bg-stone-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-stone-200 dark:hover:bg-gray-700"
            )}
          >
            همه
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategory(cat.slug)}
              className={clsx(
                "shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-all",
                activeCategory === cat.slug
                  ? "bg-primary-500 text-white shadow-sm"
                  : "bg-stone-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-stone-200 dark:hover:bg-gray-700"
              )}
            >
              {cat.name}
            </button>
          ))}
        </div>
      )}

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <MenuItemSkeleton key={i} />)}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon="search"
          title="آیتمی یافت نشد"
          description={search ? `نتیجه‌ای برای «${search}» پیدا نشد` : "این دسته‌بندی فعلاً خالی است"}
          action={
            search && (
              <button
                onClick={() => setSearch("")}
                className="text-sm text-primary-500 hover:underline"
              >
                پاک کردن جستجو
              </button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => <ItemCard key={item.id} item={item} />)}
        </div>
      )}
    </main>
  );
}
