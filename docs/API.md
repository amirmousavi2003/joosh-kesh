# Coffee Shop API — Complete Reference

**Base URL:** `http://localhost:8000/api/v1`
**Content-Type:** `application/json` (unless noted)
**Authentication:** httpOnly cookie (`access_token`). Set by `POST /auth/login/`. Sent automatically by the browser on every request to the same origin.

---

## Table of Contents

1. [Authentication](#1-authentication)
2. [Menu — Categories](#2-menu--categories)
3. [Menu — Items](#3-menu--items)
4. [Menu — Sizes](#4-menu--sizes)
5. [Cart](#5-cart)
6. [Checkout](#6-checkout)
7. [Orders](#7-orders)
8. [Error Reference](#8-error-reference)
9. [Data Models](#9-data-models)

---

## 1. Authentication

All auth endpoints live under `/api/v1/auth/`.

---

### GET `/auth/csrf/`

Sets the `csrftoken` cookie required by Django's CSRF middleware. Call this once on application boot before any `POST` / `PATCH` / `DELETE` request.

**Auth required:** No

**Response `200`**
```json
{ "detail": "ok" }
```

---

### POST `/auth/register/`

Customer self-registration. Does **not** log in automatically — forces an explicit login step after registration. Staff and admin accounts are created via Django admin or management commands only.

**Auth required:** No

**Request body**
```json
{
  "phone_number":    "09121234567",
  "full_name":       "علی رضایی",
  "password":        "mypassword123",
  "password_confirm": "mypassword123"
}
```

| Field | Type | Rules |
|---|---|---|
| `phone_number` | string | Must start with `09`, exactly 11 digits |
| `full_name` | string | Max 150 chars |
| `password` | string | Min 8 chars |
| `password_confirm` | string | Must match `password` |

**Response `201`**
```json
{
  "id":           "6a274381-7166-45a9-bbb2-fc8816eea178",
  "phone_number": "09121234567",
  "full_name":    "علی رضایی",
  "role":         "customer"
}
```

> `role` is always `customer` for self-registered users regardless of what is sent in the request body.

**Response `400` — validation error**
```json
{
  "phone_number": ["Enter a valid Iranian mobile number (e.g. 09121234567)."],
  "password_confirm": ["Passwords do not match."]
}
```

---

### POST `/auth/login/`

Authenticates a user and sets two httpOnly cookies:
- `access_token` — JWT access token (15-minute lifetime)
- `refresh_token` — JWT refresh token (7-day lifetime)

**Auth required:** No

**Request body**
```json
{
  "phone_number": "09121234567",
  "password":     "mypassword123"
}
```

**Response `200`** — cookies are set; the user profile is returned in the body
```json
{
  "id":           "6a274381-7166-45a9-bbb2-fc8816eea178",
  "phone_number": "09121234567",
  "full_name":    "علی رضایی",
  "role":         "customer"
}
```

> Possible `role` values: `customer` | `staff` | `admin`

**Response headers (truncated)**
```
Set-Cookie: access_token=eyJ...; HttpOnly; Path=/; SameSite=Lax
Set-Cookie: refresh_token=eyJ...; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800
```

**Response `401`**
```json
{ "detail": "Invalid phone number or password." }
```

**Response `403`** — account inactive
```json
{ "detail": "This account is inactive." }
```

---

### POST `/auth/refresh/`

Issues a new `access_token` cookie using the `refresh_token` cookie. No request body needed.

**Auth required:** No (reads `refresh_token` cookie)

**Response `200`** — new `access_token` cookie is set
```json
{ "detail": "refreshed" }
```

**Response `401`** — missing or expired refresh token
```json
{ "detail": "Refresh token cookie missing." }
```

---

### POST `/auth/logout/`

Clears both JWT cookies client-side.

> **Note:** The refresh token remains cryptographically valid server-side until its natural expiry (7 days). Token blacklisting is not enabled in the current configuration. To revoke tokens immediately, enable `rest_framework_simplejwt.token_blacklist` in `INSTALLED_APPS`.

**Auth required:** Yes

**Response `200`**
```json
{ "detail": "Logged out." }
```

---

### GET `/auth/me/`

Returns the currently authenticated user's public profile. Used by the frontend to rehydrate session state on page load — since tokens are stored in httpOnly cookies, JavaScript cannot decode them directly.

**Auth required:** Yes

**Response `200`**
```json
{
  "id":           "6a274381-7166-45a9-bbb2-fc8816eea178",
  "phone_number": "09121234567",
  "full_name":    "علی رضایی",
  "role":         "customer"
}
```

**Response `401`** — no valid access token cookie present
```json
{ "detail": "اطلاعات برای اعتبارسنجی ارسال نشده است." }
```

---

## 2. Menu — Categories

All category endpoints live under `/api/v1/menu/categories/`.

---

### GET `/menu/categories/`

Returns all visible categories ordered by `display_order` ascending.

**Auth required:** No
**Admin view:** Admins receive all categories including hidden ones (`is_visible=false`).

**Response `200`**
```json
[
  {
    "id":            "2f8a1af8-9a3c-48bd-9f0c-e3d8159db3d3",
    "name":          "نوشیدنی گرم",
    "slug":          "nwshydny-grm",
    "icon":          null,
    "image":         null,
    "display_order": 1,
    "is_visible":    true
  },
  {
    "id":            "8b398443-6c3b-4598-9455-408ea38f6e85",
    "name":          "خوراکی",
    "slug":          "khwrkhy",
    "icon":          null,
    "image":         null,
    "display_order": 2,
    "is_visible":    true
  }
]
```

---

### POST `/menu/categories/`

Creates a new category. Slug is auto-generated from `name` and cannot be overridden.

**Auth required:** Admin only

**Request body**
```json
{
  "name":          "دسر",
  "display_order": 3,
  "is_visible":    true
}
```

**Response `201`**
```json
{
  "id":            "d054880e-1f40-46d4-b7e1-ffa4ff97b088",
  "name":          "دسر",
  "icon":          null,
  "image":         null,
  "display_order": 3,
  "is_visible":    true
}
```

---

### GET `/menu/categories/{slug}/`

**Auth required:** No

**Response `200`** — same shape as list item above

**Response `404`** — category not found or not visible to public

---

### PATCH `/menu/categories/{slug}/`

Partial update. Only include fields you want to change. Slug is read-only and cannot be changed.

**Auth required:** Admin only

**Request body (example — toggle visibility)**
```json
{ "is_visible": false }
```

**Response `200`** — updated category object

**Response `400`** — validation error

---

### DELETE `/menu/categories/{slug}/`

**Auth required:** Admin only

**Response `204`** — no content

**Response `400`** — category has menu items (`PROTECT` FK constraint). Move or delete all items in this category first.

---

## 3. Menu — Items

All item endpoints live under `/api/v1/menu/items/`.

---

### GET `/menu/items/`

Returns all visible menu items with their sizes nested inline. Hidden items (`is_visible=false`) are excluded from the public response. Unavailable items (`is_available=false`) are included — the frontend renders them as greyed-out cards.

**Auth required:** No
**Admin view:** Admins receive all items including hidden ones.

**Query parameters**

| Parameter | Type | Example | Description |
|---|---|---|---|
| `category` | string (slug) | `nwshydny-grm` | Filter by category slug |
| `search` | string | `لاته` | Searches `name` and `description` |
| `is_available` | boolean | `true` | Filter by availability |
| `min_price` | integer | `50000` | Minimum base price (Toman) |
| `max_price` | integer | `150000` | Maximum base price (Toman) |
| `ordering` | string | `base_price` or `-base_price` | Sort by `base_price`, `name`, or `created_at`. Prefix `-` for descending |

**Response `200`**
```json
[
  {
    "id":           "a1b2c3d4-...",
    "name":         "لاته",
    "slug":         "lth",
    "description":  "قهوه لاته کلاسیک",
    "base_price":   75000,
    "image":        "http://localhost:8000/media/menu/items/latte.jpg",
    "is_available": true,
    "is_visible":   true,
    "category": {
      "id":            "2f8a1af8-...",
      "name":          "نوشیدنی گرم",
      "slug":          "nwshydny-grm",
      "icon":          null,
      "image":         null,
      "display_order": 1,
      "is_visible":    true
    },
    "sizes": [
      { "id": "uuid-small", "name": "کوچک", "price": 75000, "is_available": true,  "display_order": 0 },
      { "id": "uuid-med",   "name": "متوسط", "price": 85000, "is_available": true, "display_order": 1 },
      { "id": "uuid-large", "name": "بزرگ",  "price": 95000, "is_available": false,"display_order": 2 }
    ],
    "created_at": "2024-01-15T10:30:00Z",
    "updated_at": "2024-01-15T10:30:00Z"
  }
]
```

> `sizes` is always included in list responses — no second request needed to render a full menu card.

---

### POST `/menu/items/`

Creates a menu item. Accepts `multipart/form-data` to support image upload.

**Auth required:** Admin only
**Content-Type:** `multipart/form-data`

**Form fields**

| Field | Type | Required | Description |
|---|---|---|---|
| `name` | string | Yes | Item name |
| `category` | UUID | Yes | Category ID |
| `base_price` | integer | Yes | Price in Toman |
| `description` | string | No | Short description |
| `image` | file | No | JPEG/PNG image |
| `is_available` | boolean | No | Default: `true` |
| `is_visible` | boolean | No | Default: `true` |

**Response `201`** — same shape as a list item (without `sizes` until sizes are added via the sizes endpoint)

---

### GET `/menu/items/{slug}/`

**Auth required:** No

**Response `200`** — same shape as list item with all sizes

**Response `404`** — item not found or not visible to public

---

### PATCH `/menu/items/{slug}/`

Partial update. Accepts `multipart/form-data` so images can be updated.

**Auth required:** Admin only

**Response `200`** — updated item object

---

### DELETE `/menu/items/{slug}/`

Deletes the item and cascades to all its `ItemSize` records.

**Auth required:** Admin only

**Response `204`** — no content

---

## 4. Menu — Sizes

Size endpoints are nested under their parent item: `/api/v1/menu/items/{item_slug}/sizes/`.

---

### GET `/menu/items/{item_slug}/sizes/`

**Auth required:** No

**Response `200`**
```json
[
  { "id": "uuid", "name": "کوچک", "price": 75000, "is_available": true, "display_order": 0 },
  { "id": "uuid", "name": "متوسط", "price": 85000, "is_available": true, "display_order": 1 },
  { "id": "uuid", "name": "بزرگ",  "price": 95000, "is_available": false,"display_order": 2 }
]
```

---

### POST `/menu/items/{item_slug}/sizes/`

Adds a size variant to an existing item.

**Auth required:** Admin only

**Request body**
```json
{
  "name":          "اکسترا لارج",
  "price":         110000,
  "is_available":  true,
  "display_order": 3
}
```

**Response `201`**
```json
{
  "id":            "bd95e29c-...",
  "name":          "اکسترا لارج",
  "price":         110000,
  "is_available":  true,
  "display_order": 3
}
```

**Response `400`** — duplicate size name for this item (`unique_together: (item, name)`)

---

### GET `/menu/items/{item_slug}/sizes/{id}/`

**Auth required:** No

**Response `200`** — single size object

---

### PATCH `/menu/items/{item_slug}/sizes/{id}/`

**Auth required:** Admin only

**Request body (example)**
```json
{ "is_available": false }
```

**Response `200`** — updated size object

---

### DELETE `/menu/items/{item_slug}/sizes/{id}/`

**Auth required:** Admin only

**Response `204`** — no content

---

## 5. Cart

Cart endpoints live under `/api/v1/orders/cart/`. No authentication is required — guest users are identified by a `cart_session_id` httpOnly cookie set on first access.

---

### GET `/orders/cart/`

Returns the current cart. Creates a new cart if none exists. For new guest users, sets the `cart_session_id` httpOnly cookie in the response.

**Auth required:** No

**Response `200`**
```json
{
  "id":          "f9c5f34c-2bdf-47f5-8b09-513bf6c141ca",
  "items": [
    {
      "id":               "cart-item-uuid",
      "item_name":        "لاته",
      "item_slug":        "lth",
      "item_image":       "http://localhost:8000/media/menu/items/latte.jpg",
      "item_is_available": true,
      "size_name":        "کوچک",
      "size_price":       75000,
      "unit_price":       75000,
      "quantity":         2,
      "note":             "بدون شکر",
      "subtotal":         150000
    }
  ],
  "total_amount": 150000,
  "item_count":   2
}
```

> `total_amount` is recalculated from live item prices on every GET — it reflects any menu price changes that occurred since the item was added to cart.

---

### DELETE `/orders/cart/`

Clears all items from the cart. The cart record itself is retained.

**Auth required:** No

**Response `204`** — no content

---

### POST `/orders/cart/items/`

Adds an item to the cart. If the same `menu_item_slug` + `size_id` combination already exists in the cart, the quantity is **incremented** rather than creating a duplicate row.

**Auth required:** No

**Request body**
```json
{
  "menu_item_slug": "lth",
  "size_id":        "b23113f6-f3e3-4588-affb-f6563989cb1e",
  "quantity":       1,
  "note":           "بدون شکر"
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `menu_item_slug` | string | Yes | The item's `slug` from the menu API |
| `size_id` | UUID | Conditional | Required if the item has sizes |
| `quantity` | integer ≥ 1 | No | Default: 1 |
| `note` | string | No | Per-item customer note (e.g. "بدون شکر") |

**Response `200`** — the full updated cart (same shape as GET `/orders/cart/`)

**Response `400`** — item not found or not available
```json
{ "menu_item_slug": "آیتم مورد نظر یافت نشد یا در منو موجود نیست." }
```

**Response `400`** — item has sizes but no `size_id` provided
```json
{ "size_id": "این آیتم دارای سایز است. لطفاً یک سایز انتخاب کنید." }
```

**Response `400`** — invalid or unavailable size
```json
{ "size_id": "سایز انتخابی معتبر نیست یا موجود نمی‌باشد." }
```

---

### PATCH `/orders/cart/items/{id}/`

Updates the quantity of an existing cart item. Quantity must be ≥ 1; to remove an item, use `DELETE`.

**Auth required:** No

**Request body**
```json
{ "quantity": 3 }
```

**Response `200`** — the full updated cart

**Response `400`** — quantity must be ≥ 1
```json
{ "quantity": ["Ensure this value is greater than or equal to 1."] }
```

**Response `404`** — cart item not found or belongs to a different cart

---

### DELETE `/orders/cart/items/{id}/`

Removes a single item from the cart.

**Auth required:** No

**Response `200`** — the full updated cart (without the deleted item)

---

## 6. Checkout

### POST `/orders/checkout/`

Converts the current cart into an `Order` inside a single atomic database transaction. The cart is cleared on success.

**Auth required:** No

**How it works internally:**
1. Cart items are locked at the DB row level (`SELECT FOR UPDATE`)
2. Each item's availability is validated
3. Prices are snapshotted from live menu data
4. `total_amount` is computed
5. `order_number` is generated (`MAX + 1`)
6. `Order` and `OrderItem` records are created
7. Cart items are deleted

**Request body**

```json
{
  "guest_name":   "رضا کریمی",
  "guest_phone":  "09151234567",
  "table_number": 5,
  "note":         "لطفاً زود بیارید"
}
```

| Field | Type | Required for | Description |
|---|---|---|---|
| `guest_name` | string | Unauthenticated users | Customer name |
| `guest_phone` | string | Unauthenticated users | 11-digit mobile number |
| `table_number` | integer ≥ 1 | No | Dine-in table number |
| `note` | string | No | Order-level note for staff |

> Authenticated users do not need to send `guest_name` or `guest_phone` — they are taken from the user account.

**Response `201`**
```json
{
  "id":             "order-uuid",
  "order_number":   1001,
  "status":         "pending",
  "status_display": "در انتظار پرداخت",
  "customer_name":  "رضا کریمی",
  "customer_phone": "09151234567",
  "table_number":   5,
  "note":           "لطفاً زود بیارید",
  "total_amount":   205000,
  "items": [
    {
      "id":         "item-uuid",
      "item_name":  "لاته",
      "size_name":  "کوچک",
      "unit_price": 75000,
      "quantity":   2,
      "note":       "بدون شکر",
      "subtotal":   150000
    },
    {
      "id":         "item-uuid-2",
      "item_name":  "کیک شکلاتی",
      "size_name":  "",
      "unit_price": 55000,
      "quantity":   1,
      "note":       "",
      "subtotal":   55000
    }
  ],
  "created_at": "2024-01-15T14:22:00Z",
  "updated_at": "2024-01-15T14:22:00Z"
}
```

**Response `400`** — empty cart
```json
{ "detail": "سبد خرید شما خالی است." }
```

**Response `400`** — items became unavailable during checkout
```json
{
  "detail": "بعضی آیتم‌ها موجود نیستند.",
  "items":  ["«لاته» دیگر در منو موجود نیست."]
}
```

**Response `400`** — guest fields missing
```json
{ "guest_name": "نام مشتری برای سفارش مهمان الزامی است." }
```

---

## 7. Orders

Order endpoints live under `/api/v1/orders/`. Authentication is required for all order endpoints.

---

### GET `/orders/`

Returns a list of orders. Customers see only their own orders. Staff and admin see all orders.

**Auth required:** Yes

**Query parameters (Staff/Admin only)**

| Parameter | Values | Description |
|---|---|---|
| `status` | `pending` `preparing` `ready` `completed` `cancelled` | Filter by order status |

**Response `200`** — array of order objects (same shape as the checkout response, without `items` detail in list view)

---

### GET `/orders/{order_number}/`

Returns full order detail including all order items.

**Auth required:** Yes

**Access control:**
- Customers can only retrieve their own orders (returns `404` for orders belonging to other users)
- Staff and admin can retrieve any order

**URL parameter:** `order_number` is the friendly integer reference (e.g. `1001`), not the UUID.

**Response `200`** — same shape as checkout response `201`

**Response `404`** — order not found or access denied

---

### PATCH `/orders/{order_number}/status/`

Updates the status of an order. Only transitions permitted by the state machine are accepted.

**Auth required:** Staff or Admin

**Request body**
```json
{ "status": "preparing" }
```

**Valid transitions**

| From | To (allowed) |
|---|---|
| `pending` | `preparing`, `cancelled` |
| `preparing` | `ready`, `cancelled` |
| `ready` | `completed` |
| `completed` | *(terminal — no transitions)* |
| `cancelled` | *(terminal — no transitions)* |

**Response `200`** — the fully updated order object

**Response `400`** — invalid transition
```json
{
  "status": ["انتقال از «در حال آماده‌سازی» به «در انتظار پرداخت» مجاز نیست."]
}
```

**Response `401`** — not authenticated

**Response `403`** — authenticated but not staff or admin

---

## 8. Error Reference

All errors follow Django REST Framework's default error format.

### HTTP status codes

| Code | Meaning |
|---|---|
| `200` | Success |
| `201` | Resource created |
| `204` | Success, no content (DELETE) |
| `400` | Validation error or bad request |
| `401` | Not authenticated (missing or expired access token) |
| `403` | Authenticated but insufficient role/permission |
| `404` | Resource not found (or hidden from current user) |
| `405` | Method not allowed |
| `500` | Server error |

### Error response shapes

**Single error**
```json
{ "detail": "Invalid phone number or password." }
```

**Field-level validation errors**
```json
{
  "phone_number":    ["Enter a valid Iranian mobile number."],
  "password_confirm": ["Passwords do not match."]
}
```

**Non-field error**
```json
{ "non_field_errors": ["Cart is empty."] }
```

### Authentication errors

| Scenario | Status | Response |
|---|---|---|
| No token cookie | `401` | `{"detail": "اطلاعات برای اعتبارسنجی ارسال نشده است."}` |
| Expired access token | `401` | `{"detail": "توکن منقضی شده است."}` |
| Invalid token | `401` | `{"detail": "توکن نامعتبر است."}` |
| Insufficient role | `403` | `{"detail": "فقط مدیران سیستم به این بخش دسترسی دارند."}` |

---

## 9. Data Models

### User

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | Primary key |
| `phone_number` | string(11) | Unique, `USERNAME_FIELD` |
| `full_name` | string(150) | |
| `role` | enum | `customer` / `staff` / `admin` |
| `is_active` | boolean | |
| `is_staff` | boolean | Django `/admin/` access only — separate from `role` |
| `date_joined` | datetime | Auto-set |

---

### Category

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | Primary key |
| `name` | string(100) | |
| `slug` | slug(120) | Auto-generated from `name`, unique |
| `icon` | image | Nullable, `upload_to=categories/icons/` |
| `image` | image | Nullable, `upload_to=categories/images/` |
| `display_order` | integer ≥ 0 | Ascending sort order |
| `is_visible` | boolean | False = hidden from public API |

---

### MenuItem

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | Primary key |
| `category` | FK → Category | `on_delete=PROTECT` |
| `name` | string(200) | |
| `slug` | slug(220) | Auto-generated, unique |
| `description` | text | Optional |
| `base_price` | integer | Toman; must equal cheapest size price when sizes exist |
| `image` | image | Nullable, `upload_to=menu/items/` |
| `is_available` | boolean | False = shows on menu as sold out |
| `is_visible` | boolean | False = hidden from public API entirely |
| `created_at` | datetime | Auto |
| `updated_at` | datetime | Auto |

---

### ItemSize

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | Primary key |
| `item` | FK → MenuItem | `on_delete=CASCADE` |
| `name` | string(50) | e.g. `کوچک`, `متوسط`, `بزرگ` |
| `price` | integer | Toman |
| `is_available` | boolean | |
| `display_order` | integer | Ascending sort |

Constraint: `unique_together (item, name)` — no duplicate size names per item.

---

### Cart

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | Primary key |
| `user` | FK → User | OneToOne, nullable (guest carts have no user) |
| `session_key` | string(100) | Nullable UUID string for guests; unique |
| `created_at` | datetime | |
| `updated_at` | datetime | |

DB constraint: `CHECK (user IS NOT NULL OR session_key IS NOT NULL)`.

---

### CartItem

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | Primary key |
| `cart` | FK → Cart | `on_delete=CASCADE` |
| `menu_item` | FK → MenuItem | `on_delete=PROTECT` |
| `size` | FK → ItemSize | Nullable, `on_delete=PROTECT` |
| `quantity` | integer ≥ 1 | |
| `note` | text | Per-item customer note |

Two partial unique constraints handle the nullable size correctly:
- `UNIQUE (cart, menu_item)` WHERE `size IS NULL`
- `UNIQUE (cart, menu_item, size)` WHERE `size IS NOT NULL`

---

### Order

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | Primary key |
| `order_number` | integer | Unique, friendly reference. Starts at 1001. |
| `user` | FK → User | Nullable, `on_delete=SET_NULL` |
| `guest_name` | string(150) | For non-authenticated orders |
| `guest_phone` | string(11) | For non-authenticated orders |
| `table_number` | integer | Nullable |
| `note` | text | Order-level note |
| `status` | enum | See state machine below |
| `total_amount` | integer | Toman, snapshotted at checkout |
| `created_at` | datetime | |
| `updated_at` | datetime | |

**Order status state machine**

```
pending ──► preparing ──► ready ──► completed
   │              │
   └──────────────┴──► cancelled
```

---

### OrderItem

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | Primary key |
| `order` | FK → Order | `on_delete=CASCADE` |
| `menu_item` | FK → MenuItem | Nullable, `on_delete=SET_NULL` (preserves history if item is later deleted) |
| `size` | FK → ItemSize | Nullable, `on_delete=SET_NULL` |
| `item_name` | string(200) | **Snapshot** — immutable after creation |
| `size_name` | string(50) | **Snapshot** — blank for items without sizes |
| `unit_price` | integer | **Snapshot** — Toman price at time of order |
| `quantity` | integer ≥ 1 | |
| `note` | text | Per-item note carried from CartItem |

> **Snapshots are immutable.** `item_name` and `unit_price` are written once at checkout and never updated. This ensures order history remains accurate even if menu items are renamed, repriced, or deleted.

---

## Testing with curl

### Quick smoke test sequence

```bash
BASE=http://localhost:8000/api/v1

# 1. Init CSRF cookie
curl -c cookies.txt "$BASE/auth/csrf/"

# 2. Register
curl -s -X POST "$BASE/auth/register/" \
  -H "Content-Type: application/json" \
  -b cookies.txt -c cookies.txt \
  -d '{"phone_number":"09121234567","full_name":"Ali","password":"test1234","password_confirm":"test1234"}'

# 3. Login
curl -s -X POST "$BASE/auth/login/" \
  -H "Content-Type: application/json" \
  -b cookies.txt -c cookies.txt \
  -d '{"phone_number":"09121234567","password":"test1234"}'

# 4. Confirm identity
curl -s "$BASE/auth/me/" -b cookies.txt

# 5. Browse menu
curl -s "$BASE/menu/items/" -b cookies.txt

# 6. Browse with filters
curl -s "$BASE/menu/items/?category=nwshydny-grm&search=لاته" -b cookies.txt

# 7. View cart
curl -s "$BASE/orders/cart/" -b cookies.txt -c cookies.txt

# 8. Add item (use a real size UUID from step 5)
curl -s -X POST "$BASE/orders/cart/items/" \
  -H "Content-Type: application/json" \
  -b cookies.txt -c cookies.txt \
  -d '{"menu_item_slug":"lth","size_id":"REPLACE_WITH_REAL_UUID","quantity":1,"note":"بدون شکر"}'

# 9. Checkout
curl -s -X POST "$BASE/orders/checkout/" \
  -H "Content-Type: application/json" \
  -b cookies.txt -c cookies.txt \
  -d '{"table_number":3}'

# 10. View orders
curl -s "$BASE/orders/" -b cookies.txt

# 11. Logout
curl -s -X POST "$BASE/auth/logout/" -b cookies.txt -c cookies.txt
```
