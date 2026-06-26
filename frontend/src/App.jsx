import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { authApi }         from "./api/client";
import { useAuthStore }    from "./stores/authStore";
import { useCartStore }    from "./stores/cartStore";
import { Navbar }          from "./components/layout/Navbar";
import { CartDrawer }      from "./components/layout/CartDrawer";
import { ProtectedRoute }  from "./components/layout/ProtectedRoute";
import { ToastContainer }  from "./components/ui/Toast";
import { PageSpinner }     from "./components/ui/Spinner";
import MenuPage            from "./pages/MenuPage";
import LoginPage           from "./pages/LoginPage";
import RegisterPage        from "./pages/RegisterPage";
import CheckoutPage        from "./pages/CheckoutPage";
import OrderConfirmationPage from "./pages/OrderConfirmationPage";
import OrderHistoryPage    from "./pages/OrderHistoryPage";
import StaffBoardPage      from "./pages/staff/StaffBoardPage";
import MenuManagementPage  from "./pages/admin/MenuManagementPage";

export default function App() {
  const { fetchMe, isInitialised } = useAuthStore();
  const { fetchCart }              = useCartStore();

  useEffect(() => {
    // Boot sequence on every app mount:
    // 1. GET /auth/csrf/  → sets csrftoken cookie so all subsequent
    //    POST/PATCH/DELETE requests can include X-CSRFToken header.
    // 2. GET /auth/me/    → rehydrates user session from JWT cookie.
    // 3. GET /orders/cart/ → loads (or creates) the cart.
    //
    // fetchMe() marks isInitialised=true even on 401 (guest user).
    // Until isInitialised is true, the app shows a full-page spinner
    // to prevent a flash of incorrect auth state.
    const boot = async () => {
      try { await authApi.csrfInit(); } catch { /* non-fatal */ }
      await fetchMe();
      fetchCart(); // non-blocking — cart loads in background
    };
    boot();
  }, []);

  // Block render until we know who the user is (or isn't)
  if (!isInitialised) return <PageSpinner />;

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-white dark:bg-gray-950 font-sans">
        <Navbar />
        <CartDrawer />
        <ToastContainer />

        <Routes>
          {/* Public */}
          <Route path="/"         element={<MenuPage />} />
          <Route path="/login"    element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/order-confirmation/:orderNumber" element={<OrderConfirmationPage />} />

          {/* Customer */}
          <Route path="/orders" element={
            <ProtectedRoute allowedRoles={["customer", "staff", "admin"]}>
              <OrderHistoryPage />
            </ProtectedRoute>
          } />

          {/* Staff + Admin */}
          <Route path="/staff" element={
            <ProtectedRoute allowedRoles={["staff", "admin"]}>
              <StaffBoardPage />
            </ProtectedRoute>
          } />

          {/* Admin only */}
          <Route path="/admin/menu" element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <MenuManagementPage />
            </ProtectedRoute>
          } />

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}
