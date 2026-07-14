# ☕ JoshKesh

<div align="right">

**مدیریت هوشمند کافیشاپ | Smart Coffee Shop Management**

</div>

<p align="center">
  <img src="https://img.shields.io/badge/status-in%20progress-yellow?style=for-the-badge" alt="Status">
  <img src="https://img.shields.io/badge/version-1.0.0-blue?style=for-the-badge" alt="Version">
  <img src="https://img.shields.io/badge/django-4.2-green?style=for-the-badge&logo=django" alt="Django">
  <img src="https://img.shields.io/badge/react-18-61DAFB?style=for-the-badge&logo=react" alt="React">
</p>

---

## 🎯 What is JoshKesh?

A complete management system for coffee shops — online ordering, staff dashboard, and real-time kitchen display. Built for Persian market needs with full RTL support.

---

## ✨ Features

- 📱 **Online Menu** — Browse, search, and order with size customization
- 🛒 **Smart Cart** — Works for both guests and registered users
- 👨‍🍳 **Staff Board** — Real-time order management with status tracking
- 📊 **Admin Panel** — Full control over menu, prices, and availability
- 🌙 **Dark Mode** — Comfortable viewing any time of day
- 📱 **Mobile First** — Works great on phones and tablets

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Django 4.2 + DRF |
| Database | PostgreSQL 16 + Redis 7 |
| Frontend | React 18 + Vite + Tailwind CSS |
| State | Zustand |
| Real-time | Django Channels |
| Deployment | Docker + Nginx |

---

## 🚀 Quick Start

```bash
# Clone & start
git clone [your-repo-url] JoshKesh
cd JoshKesh
docker-compose up -d

# Setup database
docker-compose exec backend python manage.py migrate
docker-compose exec backend python manage.py createsuperuser

# Visit
# Frontend: http://localhost:5173
# API: http://localhost:8000/api/v1
# Admin: http://localhost:8000/admin/
```

## 📖 Documentation
API Reference — Complete endpoint documentation

Phase Roadmap — Development phases & architecture

AI Context — Project context for development tools

## 🗺️ Roadmap
✅ Completed
User authentication (JWT + httpOnly cookies)

Menu management (categories, items, sizes)

Shopping cart & atomic checkout

Order state machine

React frontend with RTL support

🚧 In Progress
Phase 5 — Payment Integration

Zarinpal gateway connection

Payment verification flow

Double-spending prevention

Payment retry handling

📋 Upcoming
Phase 6 — Real-time Updates


WebSocket staff board

Live order notifications

Kitchen display system

Sound alerts for new orders

Phase 7 — Inventory System


Stock level tracking

Auto mark items unavailable

Low-stock alerts

Stock consumption reports

Phase 8 — Analytics


Sales dashboards

Revenue reports

Popular items tracking

Peak hours analysis

Phase 9 — Production


Liara deployment

SSL & domain setup

CDN configuration

Monitoring & backups

🔐 Security
JWT tokens stored in httpOnly cookies (not localStorage)

CSRF protection on all mutations

Atomic transactions prevent race conditions

Row-level locking for checkout operations

Role-based access control (customer/staff/admin)

📦 Project Structure
text
```
JoshKesh/
├── backend/           # Django + DRF API
├── frontend/          # React SPA
├── docker-compose.yml
└── docs/              # Documentation
License
Readme
```
This project is proprietary and confidential. See LICENSE for details.

Unauthorized copying, distribution, or use of this software is strictly prohibited.

<p align="center"> <sub>© 2026 JoshKesh. All rights reserved.</sub> </p>