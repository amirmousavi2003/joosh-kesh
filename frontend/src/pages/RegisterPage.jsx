import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Coffee } from "lucide-react";
import { useAuthStore } from "../stores/authStore";
import { toast }        from "../stores/toastStore";
import { Button }       from "../components/ui/Button";
import { Input }        from "../components/ui/Input";

export default function RegisterPage() {
  const navigate  = useNavigate();
  const { register, isLoading } = useAuthStore();

  const [form,   setForm]   = useState({ phone_number: "", full_name: "", password: "", password_confirm: "" });
  const [errors, setErrors] = useState({});

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const validate = () => {
    const e = {};
    if (!form.full_name.trim()) e.full_name = "نام و نام خانوادگی الزامی است";
    if (!/^09\d{9}$/.test(form.phone_number)) e.phone_number = "شماره موبایل معتبر وارد کنید";
    if (form.password.length < 8) e.password = "رمز عبور باید حداقل ۸ کاراکتر باشد";
    if (form.password !== form.password_confirm) e.password_confirm = "تکرار رمز عبور مطابقت ندارد";
    return e;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    try {
      await register(form);
      toast.success("ثبت‌نام با موفقیت انجام شد. اکنون وارد شوید.");
      navigate("/login");
    } catch (err) {
      // Map field errors from Django validation
      if (err.data && typeof err.data === "object") {
        const mapped = {};
        for (const [key, val] of Object.entries(err.data)) {
          mapped[key] = Array.isArray(val) ? val[0] : val;
        }
        setErrors(mapped);
      } else {
        toast.error(err.message);
      }
    }
  };

  return (
    <div className="min-h-[calc(100vh-56px)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-primary-500 flex items-center justify-center shadow-lg mb-4">
            <Coffee className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">ایجاد حساب</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">رایگان و سریع</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="نام و نام خانوادگی" placeholder="علی رضایی"
            value={form.full_name} onChange={set("full_name")} error={errors.full_name} autoComplete="name" />
          <Input label="شماره موبایل" type="tel" placeholder="۰۹۱۲۱۲۳۴۵۶۷" inputMode="numeric"
            value={form.phone_number} onChange={set("phone_number")} error={errors.phone_number} autoComplete="tel" />
          <Input label="رمز عبور" type="password" placeholder="حداقل ۸ کاراکتر"
            value={form.password} onChange={set("password")} error={errors.password} autoComplete="new-password" />
          <Input label="تکرار رمز عبور" type="password" placeholder="تکرار رمز عبور"
            value={form.password_confirm} onChange={set("password_confirm")} error={errors.password_confirm} autoComplete="new-password" />

          <Button type="submit" className="w-full" size="lg" isLoading={isLoading}>
            ثبت‌نام
          </Button>
        </form>

        <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-6">
          قبلاً ثبت‌نام کرده‌اید؟{" "}
          <Link to="/login" className="text-primary-600 dark:text-primary-400 font-medium hover:underline">
            وارد شوید
          </Link>
        </p>
      </div>
    </div>
  );
}
