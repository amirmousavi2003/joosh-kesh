import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Coffee } from "lucide-react";
import { useAuthStore } from "../stores/authStore";
import { useCartStore } from "../stores/cartStore";
import { toast }        from "../stores/toastStore";
import { Button }       from "../components/ui/Button";
import { Input }        from "../components/ui/Input";

export default function LoginPage() {
  const navigate  = useNavigate();
  const location  = useLocation();
  const { login, isLoading } = useAuthStore();
  const { fetchCart }        = useCartStore();

  const [form,   setForm]   = useState({ phone_number: "", password: "" });
  const [errors, setErrors] = useState({});

  const from = location.state?.from || "/";

  const validate = () => {
    const e = {};
    if (!/^09\d{9}$/.test(form.phone_number))
      e.phone_number = "شماره موبایل معتبر وارد کنید (مثلاً ۰۹۱۲۱۲۳۴۵۶۷)";
    if (form.password.length < 8)
      e.password = "رمز عبور باید حداقل ۸ کاراکتر باشد";
    return e;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    try {
      const user = await login(form.phone_number, form.password);
      await fetchCart();
      toast.success(`خوش آمدید، ${user.full_name}!`);
      navigate(from, { replace: true });
    } catch (err) {
      if (err.status === 401) {
        setErrors({ general: "شماره موبایل یا رمز عبور اشتباه است" });
      } else {
        toast.error(err.message);
      }
    }
  };

  return (
    <div className="min-h-[calc(100vh-56px)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-primary-500 flex items-center justify-center shadow-lg mb-4">
            <Coffee className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">ورود به حساب</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">با شماره موبایل وارد شوید</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errors.general && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-sm text-red-600 dark:text-red-400 text-center">
              {errors.general}
            </div>
          )}
          <Input
            label="شماره موبایل"
            type="tel"
            placeholder="۰۹۱۲۱۲۳۴۵۶۷"
            value={form.phone_number}
            onChange={(e) => setForm((f) => ({ ...f, phone_number: e.target.value }))}
            error={errors.phone_number}
            autoComplete="tel"
            inputMode="numeric"
          />
          <Input
            label="رمز عبور"
            type="password"
            placeholder="رمز عبور"
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            error={errors.password}
            autoComplete="current-password"
          />
          <Button type="submit" className="w-full" size="lg" isLoading={isLoading}>
            ورود
          </Button>
        </form>

        <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-6">
          حساب کاربری ندارید؟{" "}
          <Link to="/register" className="text-primary-600 dark:text-primary-400 font-medium hover:underline">
            ثبت‌نام کنید
          </Link>
        </p>
      </div>
    </div>
  );
}
