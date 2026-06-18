import { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Coffee, ShoppingCart, Moon, Sun, User, LogOut,
  ClipboardList, LayoutDashboard, Settings, Menu, X,
} from "lucide-react";
import { useAuthStore }  from "../../stores/authStore";
import { useCartStore }  from "../../stores/cartStore";
import { useThemeStore } from "../../stores/themeStore";
import { toast }         from "../../stores/toastStore";
import clsx from "clsx";

function CartButton() {
  const { cart, openDrawer } = useCartStore();
  const count = cart?.item_count ?? 0;
  return (
    <button
      onClick={openDrawer}
      className="relative p-2 rounded-xl text-gray-600 dark:text-gray-400 hover:bg-stone-100 dark:hover:bg-gray-800 transition-colors"
      aria-label="سبد خرید"
    >
      <ShoppingCart className="w-5 h-5" />
      {count > 0 && (
        <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-primary-500 text-white text-[10px] font-bold px-1">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </button>
  );
}

function ThemeToggle() {
  const { theme, toggleTheme } = useThemeStore();
  return (
    <button
      onClick={toggleTheme}
      className="p-2 rounded-xl text-gray-600 dark:text-gray-400 hover:bg-stone-100 dark:hover:bg-gray-800 transition-colors"
      aria-label={theme === "dark" ? "حالت روز" : "حالت شب"}
    >
      {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
    </button>
  );
}

function UserMenu({ user }) {
  const [open, setOpen] = useState(false);
  const ref  = useRef(null);
  const navigate = useNavigate();
  const { logout, isStaffOrAdmin, isAdmin } = useAuthStore();

  useEffect(() => {
    const handler = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate("/");
    setOpen(false);
  };

  const items = [
    { label: "سفارشات من",  icon: ClipboardList,   href: "/orders",      show: true },
    { label: "داشبورد کارکنان", icon: LayoutDashboard, href: "/staff",     show: isStaffOrAdmin },
    { label: "مدیریت منو",  icon: Settings,        href: "/admin/menu",   show: isAdmin },
  ];

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-stone-100 dark:hover:bg-gray-800 transition-colors"
      >
        <User className="w-4 h-4" />
        <span className="hidden sm:block max-w-[100px] truncate">{user.full_name}</span>
      </button>

      {open && (
        <div className="absolute end-0 top-full mt-2 w-52 rounded-2xl bg-white dark:bg-gray-900 border border-stone-200 dark:border-gray-800 shadow-xl z-50 py-1 animate-fade-in">
          <div className="px-4 py-2 border-b border-stone-100 dark:border-gray-800">
            <p className="text-xs text-gray-500 dark:text-gray-400">خوش آمدید</p>
            <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{user.full_name}</p>
          </div>
          {items.filter((i) => i.show).map((item) => (
            <Link
              key={item.href}
              to={item.href}
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-stone-50 dark:hover:bg-gray-800 transition-colors"
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </Link>
          ))}
          <div className="border-t border-stone-100 dark:border-gray-800 mt-1">
            <button
              onClick={handleLogout}
              className="flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors w-full"
            >
              <LogOut className="w-4 h-4" />
              خروج از حساب
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Navbar() {
  const { user } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white/80 dark:bg-gray-950/80 backdrop-blur-md border-b border-stone-200 dark:border-gray-800">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 shrink-0 group">
          <div className="w-8 h-8 rounded-xl bg-primary-500 flex items-center justify-center shadow-sm group-hover:bg-primary-600 transition-colors">
            <Coffee className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-gray-900 dark:text-white hidden sm:block">
            کافه من
          </span>
        </Link>

        {/* Actions */}
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <CartButton />
          {user ? (
            <UserMenu user={user} />
          ) : (
            <div className="flex items-center gap-1 ms-1">
              <Link
                to="/login"
                className="px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-stone-100 dark:hover:bg-gray-800 rounded-xl transition-colors"
              >
                ورود
              </Link>
              <Link
                to="/register"
                className="px-3 py-1.5 text-sm font-medium bg-primary-500 text-white hover:bg-primary-600 rounded-xl transition-colors"
              >
                ثبت‌نام
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
