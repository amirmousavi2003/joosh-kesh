# Coffee Shop Management System

API-first coffee shop management platform — Farsi/RTL public frontend,
Zarinpal payments, real-time Kitchen Display System, admin/inventory
tooling. Built phase-by-phase, backend-first.

## Status: Phase 1 complete

**Done:** Docker Compose topology (local + prod), Django project skeleton
with split settings (`base` / `local` / `production`), custom phone-number
based `User` model with `customer/staff/admin` roles, and a cookie-based
JWT authentication flow (register / login / refresh / logout / me).

**Verified:** `python manage.py check` passes, migrations apply cleanly,
and the full auth lifecycle (register → login → me → refresh → logout →
me-rejected) was exercised end-to-end via curl against a live dev server.

**Deferred on purpose:**
- CSRF cookie wiring (`X-CSRFToken` header) — will be added once we
  build the React side that actually needs to send unsafe requests.
- `menu`, `orders`, `payments`, `inventory`, `analytics` apps currently
  only have placeholder `apps.py` / empty `models.py` so `INSTALLED_APPS`
  doesn't break — real models/views land in their respective phases.
- Frontend is a bare Vite+React scaffold (RTL `<html dir="rtl" lang="fa">`
  already set) — no UI built yet, per the agreed backend-first sequencing.

## Local setup

```bash
cp .env.example .env        # fill in real values
docker compose up --build
```

In another terminal:

```bash
docker compose exec backend python manage.py migrate
docker compose exec backend python manage.py createsuperuser
```

- Backend: http://localhost:8000
- Frontend (placeholder): http://localhost:5173
- pgAdmin: http://localhost:5050

## Auth API (Phase 1)

Base path: `/api/v1/auth/`

| Method | Path | Auth required | Notes |
|---|---|---|---|
| POST | `register/` | No | `{phone_number, full_name, password, password_confirm}` → `201` |
| POST | `login/` | No | `{phone_number, password}` → sets httpOnly `access_token` + `refresh_token` cookies |
| POST | `refresh/` | No (reads refresh cookie) | Re-sets `access_token` cookie |
| POST | `logout/` | Yes | Clears both cookies (refresh token is NOT server-side blacklisted — see code comments) |
| GET | `me/` | Yes | Returns the logged-in user's public profile |

Tokens are **never** exposed in JSON response bodies — only as httpOnly
`Set-Cookie` headers. This means the frontend must call `GET /me/` on app
load to determine auth state, since JavaScript cannot read these cookies.

## Production

```bash
docker compose -f docker-compose.prod.yml up --build
```

Requires `DJANGO_SETTINGS_MODULE=config.settings.production`,
`ALLOWED_HOSTS`, and `CORS_ALLOWED_ORIGINS` set in `.env`. No `pgadmin` or
Vite dev server in this file — frontend deployment (static build +
Nginx/PaaS hosting) is deferred to the deployment phase.
