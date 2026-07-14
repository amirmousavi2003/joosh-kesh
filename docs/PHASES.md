# Coffee Shop Management System — Phase Roadmap

> **Stack:** Django 4.2 · DRF · PostgreSQL · Django Channels · Redis · React 18 · Vite · Tailwind CSS · Zustand · Docker

---

## Completed Phases

---

### ✅ Phase 1 — Project Setup, Docker & JWT Authentication

**Goal:** Establish the full project skeleton and a production-grade, cookie-based authentication system.

#### What was built

- **Docker Compose topology** — `db` (Postgres 16), `redis` (Redis 7), `backend` (Daphne/ASGI), `frontend` (Vite), `pgadmin` (local only). Separate `docker-compose.yml` (local) and `docker-compose.prod.yml` (production) from day one.
- **Split Django settings** — `config/settings/{base,local,production}.py` with `django-environ`. Environment-specific values (DEBUG, SECURE_* flags, CORS origins) never bleed between environments.
- **Custom User model** — `phone_number` as `USERNAME_FIELD`, UUID primary key, `role` field (`customer / staff / admin`) as a simple enum. `is_staff` is kept strictly for Django admin site access and is never conflated with the application-level `role` field.
- **httpOnly cookie JWT flow** — Custom `CookieJWTAuthentication` class that reads the access token from an `httpOnly` cookie instead of an `Authorization` header. Eliminates token exposure to JavaScript entirely. Header-based fallback is preserved so Postman / mobile clients still work.
- **CSRF strategy** — `GET /api/v1/auth/csrf/` endpoint sets the `csrftoken` cookie on app boot; all subsequent unsafe DRF requests include `X-CSRFToken`.

#### Key design decisions

| Decision | Rationale |
|---|---|
| UUID PKs on `User` | Prevents enumeration of user counts via sequential IDs in API responses |
| httpOnly cookies for JWT | Eliminates XSS token theft; trade-off: requires `/auth/me/` for frontend auth state |
| `role` field (not Django Groups) | Simple three-tier check suits the domain; Groups can be layered on later without schema changes |
| Non-rotating refresh tokens | Reduced complexity in Phase 1; blacklisting seam documented in `LogoutView` |

#### Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/v1/auth/csrf/` | Set CSRF cookie (called on app boot) |
| `POST` | `/api/v1/auth/register/` | Customer self-registration |
| `POST` | `/api/v1/auth/login/` | Phone + password login; sets httpOnly cookies |
| `POST` | `/api/v1/auth/refresh/` | Silently renew access token from refresh cookie |
| `POST` | `/api/v1/auth/logout/` | Clear both JWT cookies |
| `GET` | `/api/v1/auth/me/` | Bootstrap auth state on app load |

---

### ✅ Phase 2 — Menu App (Categories, Items, Sizes)

**Goal:** Build the public-facing menu API with filtering, server-side search, and an admin CRUD layer.

#### What was built

- **Flat category model** with `display_order`, `is_visible`, nullable `icon` and `image` fields (future-proof schema — no migration needed when images are uploaded later).
- **MenuItem model** with two distinct visibility flags: `is_visible` (owner hides item entirely) and `is_available` (item shows but appears sold out). Public API filters out `is_visible=False` entirely; `is_available=False` items are returned so the frontend can render a greyed-out "ناموجود" card.
- **ItemSize model** — size variants (`کوچک / متوسط / بزرگ`) each with their own price (Toman integer). Sizes are nested inline in item responses — no second API call needed to render a full menu card.
- **Auto-slug generation** via `python-slugify` with uniqueness collision handling. Slugs are URL-safe ASCII transliterations of Persian names.
- **`django-filter` + DRF SearchFilter/OrderingFilter** — `?category=`, `?search=`, `?is_available=`, `?min_price=`, `?max_price=`, `?ordering=` all work server-side.
- **`apps/core/permissions.py`** — shared `IsAdminRole`, `IsStaffOrAdmin`, `IsAdminOrReadOnly` permission classes used across all apps.
- **Django admin** — `CategoryAdmin` with thumbnail preview; `MenuItemAdmin` with inline `ItemSizeInline`, list-editable toggles, and formatted price column.

#### Key design decisions

| Decision | Rationale |
|---|---|
| `PROTECT` on Category FK | Blocks silent data loss — admin must explicitly migrate items before deleting a category |
| `base_price` on MenuItem (even with sizes) | Provides a reference price for sorting/display without joining `ItemSize`; `clean()` enforces it equals the cheapest size |
| Integer prices (Toman) | Zarinpal expects integer Tomans; floats introduce rounding errors that cause payment amount mismatches |
| Size variants (not full modifier groups) | Covers 95 % of coffee shop use cases cleanly; modifier groups can be added as a separate app later without touching this schema |

#### Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/menu/categories/` | None | List visible categories |
| `POST` | `/api/v1/menu/categories/` | Admin | Create category |
| `GET` | `/api/v1/menu/categories/{slug}/` | None | Category detail |
| `PATCH` | `/api/v1/menu/categories/{slug}/` | Admin | Update category |
| `DELETE` | `/api/v1/menu/categories/{slug}/` | Admin | Delete (blocked if items exist) |
| `GET` | `/api/v1/menu/items/` | None | List items with filter/search support |
| `POST` | `/api/v1/menu/items/` | Admin | Create item |
| `GET` | `/api/v1/menu/items/{slug}/` | None | Item detail with nested sizes |
| `PATCH` | `/api/v1/menu/items/{slug}/` | Admin | Update item |
| `DELETE` | `/api/v1/menu/items/{slug}/` | Admin | Delete item (cascades to sizes) |
| `GET` | `/api/v1/menu/items/{slug}/sizes/` | None | List sizes for an item |
| `POST` | `/api/v1/menu/items/{slug}/sizes/` | Admin | Add size to item |
| `GET` | `/api/v1/menu/items/{slug}/sizes/{id}/` | None | Size detail |
| `PATCH` | `/api/v1/menu/items/{slug}/sizes/{id}/` | Admin | Update size |
| `DELETE` | `/api/v1/menu/items/{slug}/sizes/{id}/` | Admin | Delete size |

---

### ✅ Phase 3 — Orders App (Cart, Checkout, State Machine)

**Goal:** Server-side shopping cart for both authenticated and guest users, atomic checkout with race-condition prevention, and a validated order state machine.

#### What was built

- **Server-side cart** — `Cart` model identified by user FK (authenticated) or UUID session cookie (guest). `CartItem` uses two partial `UniqueConstraint`s to correctly handle the nullable `size` FK (PostgreSQL treats `NULL` as distinct in `unique_together`, so a naive constraint would allow duplicate rows for no-size items).
- **Guest cart session** — On first anonymous GET to `/cart/`, the backend creates a cart and returns a `cart_session_id` `httpOnly` cookie (30-day expiry, `SameSite=Lax`). Subsequent requests from the same browser reuse the same cart automatically.
- **`CartCookieMixin`** — Injects the session cookie into responses via `finalize_response()` so individual view methods never touch cookies directly.
- **Add-to-cart increment logic** — Adding the same item+size combination increments quantity rather than creating a duplicate row. Per-item customer notes (`note` field) carry through from `CartItem` to `OrderItem` at checkout.
- **Atomic checkout with `select_for_update()`** — All cart item rows are row-locked at the database level. Two concurrent checkouts from the same cart queue instead of racing; the second one sees an empty cart after the first commits.
- **Price snapshotting** — `OrderItem` stores `item_name`, `size_name`, and `unit_price` at the moment of checkout. Menu price changes never retroactively alter historical orders. `total_amount` is also snapshotted on `Order` itself for Zarinpal payment requests.
- **Sequential order numbers** — `order_number` starts at `1001` and increments (`MAX + 1` inside the transaction). UUID is still the primary key; the friendly number is for human/staff reference.
- **Order state machine** — Transitions enforced at the serializer level with descriptive Farsi error messages naming the invalid pair.
- **Django admin** — `OrderAdmin` with read-only inline `OrderItemInline`, formatted price column, and `has_add_permission = False` (orders are created only via the checkout API).

#### State machine

```
PENDING ──(payment callback)──► PREPARING ──(staff)──► READY ──(staff)──► COMPLETED
   │                                 │
   └──────────────(staff)────────────┴──► CANCELLED
```

#### Key design decisions

| Decision | Rationale |
|---|---|
| `select_for_update()` in checkout | PostgreSQL row-level locks prevent overselling without application-level mutexes |
| `SET_NULL` on `OrderItem.menu_item` | Menu item deletions don't cascade to order history; name/price snapshots remain intact |
| `PROTECT` on `CartItem.menu_item` | Blocks silent cart corruption if an admin deletes an item while customers have it in their carts |
| Guest checkout requires `guest_name` + `guest_phone` | Gives staff a contact point for order issues without forcing account creation |

#### Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/orders/cart/` | None | Get or create cart |
| `DELETE` | `/api/v1/orders/cart/` | None | Clear all cart items |
| `POST` | `/api/v1/orders/cart/items/` | None | Add item (increments if duplicate) |
| `PATCH` | `/api/v1/orders/cart/items/{id}/` | None | Update item quantity |
| `DELETE` | `/api/v1/orders/cart/items/{id}/` | None | Remove item |
| `POST` | `/api/v1/orders/checkout/` | None | Atomic checkout — creates order |
| `GET` | `/api/v1/orders/` | Authenticated | Customer: own orders. Staff/Admin: all orders |
| `GET` | `/api/v1/orders/{order_number}/` | Authenticated | Order detail |
| `PATCH` | `/api/v1/orders/{order_number}/status/` | Staff/Admin | Update order status |

---

### ✅ Phase 4 — React Frontend

**Goal:** Production-polished RTL Farsi public interface, staff dashboard, and admin panel consuming the Phase 1–3 APIs.

#### What was built

- **Vazirmatn font** — Purpose-built open-source Persian/Arabic web font loaded via Google Fonts; set as the base `font-family` in Tailwind config.
- **Dark/light mode** — Class-based (`dark` on `<html>`), system preference detection on first load, no flash of wrong theme. Persisted to `localStorage` via `themeStore`.
- **RTL layout** — `dir="rtl"` on `<html>`, Tailwind logical properties (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`) throughout for direction-aware spacing.
- **Vite proxy** — All `/api` requests proxied to the Django backend in dev, making the browser see a single origin — no CORS complexity, cookies work automatically.
- **Zustand stores** — `authStore` (user session, login/logout), `cartStore` (cart state + optimistic UI), `themeStore` (dark/light), `toastStore` (notification queue with imperative `toast.success()` / `toast.error()` API).
- **Auto token refresh** — API client intercepts 401 responses, attempts silent refresh via `/auth/refresh/`, then retries the original request. Only one concurrent refresh attempt regardless of how many parallel requests 401 simultaneously.
- **8 pages** — Menu (search, filter, item cards, size selector, add-to-cart), Login, Register, Checkout (guest/auth split), Order Confirmation, Order History, Staff Board, Admin Menu Manager.
- **Cart drawer** — Slide-in panel from the right, quantity controls, optimistic badge update, Escape-to-close, scroll-lock.
- **Admin CRUD** — Full create/edit/delete for categories and items. Size management inline within each item row. Image upload via `multipart/form-data`.
- **Staff board** — Active orders only (`pending / preparing / ready`), status action buttons, 30-second auto-refresh with countdown, filter by status.
- **Production polish** — Loading skeletons, empty states with contextual icons, per-field form validation errors mapped from Django's response shape, toast notifications for every action, responsive layout.

#### Frontend file structure

```
frontend/src/
├── api/client.js              API client (fetch wrapper, CSRF, auto-refresh, ApiError)
├── stores/
│   ├── authStore.js           User session — login, logout, fetchMe
│   ├── cartStore.js           Cart CRUD with optimistic add
│   ├── themeStore.js          dark/light toggle + localStorage persistence
│   └── toastStore.js          Notification queue + imperative toast.* API
├── hooks/useDebounce.js       350ms debounce for search input
├── components/
│   ├── layout/
│   │   ├── Navbar.jsx         Logo, cart badge, user dropdown, theme toggle
│   │   ├── CartDrawer.jsx     Slide-in cart panel
│   │   └── ProtectedRoute.jsx Role-based route guard
│   └── ui/
│       ├── Button.jsx         5 variants (primary/secondary/ghost/danger/outline) × 3 sizes
│       ├── Input.jsx          Label, error, hint states
│       ├── Badge.jsx + StatusBadge   Order status → colour mapping
│       ├── Spinner.jsx + PageSpinner
│       ├── Skeleton.jsx       MenuItemSkeleton, OrderCardSkeleton
│       ├── EmptyState.jsx     Contextual icons per content type
│       ├── Toast.jsx          Fixed bottom-start toast stack
│       └── Modal.jsx          Escape-to-close, scroll-lock, size variants
└── pages/
    ├── MenuPage.jsx           Category tabs, search, item grid, size picker
    ├── LoginPage.jsx          Phone + password, field validation
    ├── RegisterPage.jsx       Django field error mapping
    ├── CheckoutPage.jsx       Guest/auth split, order summary sidebar
    ├── OrderConfirmationPage.jsx
    ├── OrderHistoryPage.jsx   Collapsible order cards
    ├── staff/StaffBoardPage.jsx   Status transitions, 30s auto-refresh
    └── admin/MenuManagementPage.jsx  Full CRUD + inline size manager + image upload
```

---

## Upcoming Phases

---

### 🔲 Phase 5 — Zarinpal Payment Integration

**Goal:** Connect the `pending` order lifecycle to a real Iranian payment gateway. An order becomes `preparing` only after payment is cryptographically verified server-side.

#### Planned architecture

```
Customer clicks Pay
       │
       ▼
POST /api/v1/payments/request/
  → Zarinpal API: POST /pg/v4/payment/request.json
  ← authority token (e.g. "A00000000000000000000000000XXXXX")
       │
       ▼
Redirect browser to:
  https://www.zarinpal.com/pg/StartPay/{authority}
       │
       ▼ (customer completes payment on Zarinpal)
       │
       ▼
Zarinpal redirects back to:
  GET /payment/verify/?Authority={authority}&Status=OK
       │
       ├─ POST Zarinpal /pg/v4/payment/verify.json
       │   → returns ref_id if successful
       │
       ├─ Update Order.status → "preparing"
       ├─ Create Payment record (authority, ref_id, amount, status)
       └─ Redirect frontend to /order-confirmation/{order_number}
```

#### Planned models

```python
# apps/payments/models.py

class Payment(models.Model):
    class Status(TextChoices):
        PENDING   = "pending"     # authority issued, user not yet redirected back
        VERIFIED  = "verified"    # ref_id obtained, order marked preparing
        FAILED    = "failed"      # Status=NOK or verification API returned error
        CANCELLED = "cancelled"   # user clicked Cancel on Zarinpal

    id            = UUIDField(PK)
    order         = OneToOneField(Order, on_delete=PROTECT)
    authority     = CharField(max_length=50, unique=True, db_index=True)
    ref_id        = CharField(max_length=50, blank=True)   # Zarinpal transaction ID
    amount        = PositiveIntegerField()                  # Toman — must match Order.total_amount
    status        = CharField(choices=Status)
    gateway_response = JSONField(default=dict)             # raw Zarinpal response for audit
    created_at    = DateTimeField(auto_now_add=True)
    verified_at   = DateTimeField(null=True)
```

#### Planned endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/payments/request/` | None | Issue authority token for an order; returns Zarinpal redirect URL |
| `GET` | `/api/v1/payments/verify/` | None | Zarinpal callback; verifies payment and transitions order to `preparing` |
| `GET` | `/api/v1/payments/{order_number}/` | Authenticated | Payment status for a specific order |

#### Clarifying questions for this phase

- Should failed payments allow retry (new authority for the same order) or require the customer to place a new order?
- Toman or Rial for Zarinpal API calls? (Zarinpal v4 accepts both; we're storing in Toman — need explicit conversion confirmation.)
- Should the callback URL be a dedicated Django view or handled entirely frontend-side with a final verification POST?

---

### 🔲 Phase 6 — Real-time KDS via Django Channels WebSockets

**Goal:** Replace the staff board's 30-second polling with push-based real-time updates. Every connected kitchen screen sees order status changes the moment they happen.

#### Planned architecture

```
Staff changes order status
         │
         ▼
PATCH /api/v1/orders/{n}/status/
         │
         ▼  (after DB save)
  channel_layer.group_send("orders", {
      "type":   "order.status.updated",
      "order":  OrderSerializer(order).data
  })
         │
         ▼
All WebSocket clients in "orders" group
receive the message and update their UI
```

#### Planned connection URL

```
ws://localhost:8000/ws/orders/
```

JWT authentication over WebSocket: the access token cookie is sent with the handshake HTTP request. The Channels `WebsocketConsumer` reads and validates it in `connect()` and rejects unauthenticated connections.

#### Files to create

```
backend/
├── config/asgi.py              Updated to ProtocolTypeRouter (HTTP + WebSocket)
└── apps/orders/
    ├── consumers.py            OrderConsumer — connect, disconnect, receive
    └── routing.py              WebSocket URL routing
```

#### Frontend changes

```js
// src/hooks/useOrderSocket.js
// Establishes WS connection for staff/admin, handles reconnection,
// dispatches incoming order updates to the staff board state.
```

#### Clarifying questions for this phase

- Should customers be able to subscribe to their own order status in real time (public WebSocket with order number auth), or is real-time limited to staff/admin only?
- Should the WebSocket also broadcast **new order arrivals** to the kitchen, or only status changes?

---

### 🔲 Phase 7 — Inventory App (Stock Tracking & Low-Stock Alerts)

**Goal:** Connect menu items to stock levels so the system automatically marks items unavailable when stock hits zero, with low-stock threshold alerts for the admin.

#### Planned models

```python
# apps/inventory/models.py

class StockItem(models.Model):
    menu_item     = OneToOneField(MenuItem, on_delete=CASCADE, related_name="stock")
    quantity      = PositiveIntegerField(default=0)
    low_stock_threshold = PositiveIntegerField(default=10)
    unit          = CharField(max_length=30, default="عدد")   # e.g. "گرم", "لیتر", "عدد"
    updated_at    = DateTimeField(auto_now=True)

class StockLog(models.Model):
    class Reason(TextChoices):
        ORDER      = "order"      # decremented by a fulfilled order
        RESTOCK    = "restock"    # manual restock by admin
        ADJUSTMENT = "adjustment" # manual correction

    stock_item   = ForeignKey(StockItem, on_delete=CASCADE)
    delta        = IntegerField()    # negative = consumed, positive = restocked
    reason       = CharField(choices=Reason)
    note         = TextField(blank=True)
    created_by   = ForeignKey(User, on_delete=SET_NULL, null=True)
    created_at   = DateTimeField(auto_now_add=True)
```

#### Planned behaviour

- When an order transitions to `preparing`, the checkout flow decrements `StockItem.quantity` for each `OrderItem` using `select_for_update()` inside the same transaction that verifies payment.
- If `quantity` drops to zero, `MenuItem.is_available` is automatically set to `False`.
- If `quantity` drops below `low_stock_threshold`, a low-stock alert is created (database record; email/SMS notification is a future enhancement).

#### Planned endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/inventory/` | Staff/Admin | List all stock levels with low-stock flag |
| `GET` | `/api/v1/inventory/{menu_item_slug}/` | Staff/Admin | Stock detail + recent log |
| `PATCH` | `/api/v1/inventory/{menu_item_slug}/restock/` | Admin | Add stock quantity |
| `GET` | `/api/v1/inventory/alerts/` | Admin | Items below their low-stock threshold |

---

### 🔲 Phase 8 — Analytics Dashboard

**Goal:** Aggregated sales reporting for the admin — daily/weekly/monthly revenue, top-selling items, order volume trends.

#### Planned endpoints

All analytics queries hit pre-aggregated database views or Django ORM `.annotate()` + `.values()` chains. No external BI tool needed at this stage.

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/analytics/summary/` | Admin | Total orders, revenue, avg order value for a date range |
| `GET` | `/api/v1/analytics/revenue/` | Admin | Daily revenue time-series (`?from=&to=`) |
| `GET` | `/api/v1/analytics/top-items/` | Admin | Top N items by quantity sold or revenue (`?limit=10`) |
| `GET` | `/api/v1/analytics/orders-by-hour/` | Admin | Order volume distribution by hour of day |
| `GET` | `/api/v1/analytics/status-breakdown/` | Admin | Count of orders per status for a date range |

#### Frontend additions

- Analytics page (`/admin/analytics`) with line chart (daily revenue), bar chart (top items), and stat cards (total revenue, order count, average order value).
- Date range picker (Persian calendar — `react-persian-datepicker` or a custom Jalali implementation).

---

### 🔲 Phase 9 — Production Deployment (Liara / ArvanCloud)

**Goal:** Harden and deploy the complete application to a Persian-market PaaS provider.

#### Planned work

- **Multi-stage Dockerfile** — builder stage installs deps and compiles React; runtime stage is a minimal Python image with the compiled frontend served by Nginx alongside Daphne.
- **Nginx container** — serves React static files, proxies `/api` and `/ws` to Daphne. SSL termination handled by the PaaS load balancer.
- **Static & media files** — `whitenoise` for static files in production; `django-storages` + ArvanCloud Object Storage for user-uploaded menu images.
- **`docker-compose.prod.yml` finalisation** — health checks, restart policies, resource limits.
- **Environment hardening** — `SECURE_HSTS_*`, `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`, `ALLOWED_HOSTS`, `DEBUG=False` all enforced by `production.py`.
- **Liara-specific config** — `Procfile` or Liara manifest, managed Postgres add-on, managed Redis add-on.
- **CI/CD sketch** — GitHub Actions workflow that runs `manage.py check`, builds Docker image, and pushes on merge to `main`.
