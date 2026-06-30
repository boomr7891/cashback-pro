# CashBack Pro - Product Requirements Doc

## Original problem statement
Finish backend `routes_app.py` (dashboard, sales/cashback charts, reports w/ CSV+PDF export, notifications, audit log, profile, cashback settings) and build the full React dashboard (Login, Register, Forgot/Reset Password, Dashboard, Transactions, Customers, Cashback Settings, Payouts, Reports, Notifications, Profile) with sidebar, charts, tables, search/filter/pagination, loading/error states, toasts, protected routes, end-to-end API integration, working webhook and demo credentials.

## Tech stack
- **Backend**: FastAPI + Motor (async MongoDB) + Pydantic v2 + bcrypt + PyJWT + reportlab (PDF)
- **Frontend**: React 19 + react-router-dom 7 + axios + recharts + Tailwind + shadcn/ui + sonner (toasts) + lucide-react

## Architecture
- `backend/server.py` — app entry, CORS, startup seed + indexes
- `backend/auth.py` — bcrypt hashing, JWT (HS256, 7-day access token), `get_current_user` dep
- `backend/routes_auth.py` — register/login/me/forgot/reset/logout
- `backend/routes_app.py` — dashboard, transactions, customers, cashback, payouts, reports (CSV/PDF), notifications, audit logs, profile, webhook
- `backend/models.py` — Pydantic schemas
- `backend/seed.py` — idempotent demo merchant + 393 transactions + 8 customers
- `frontend/src/context/AuthContext.jsx` — token lives in `localStorage.cbp_token`
- `frontend/src/lib/api.js` — axios instance, Bearer interceptor, 401 auto-redirect
- `frontend/src/components/AppLayout.jsx` — protected layout w/ sticky sidebar + topbar
- `frontend/src/pages/*` — Login, Register, Forgot, Reset, Dashboard, Transactions, Customers, CashbackSettings, Payouts, Reports, Notifications, AuditLogs, Profile

## User persona
B2B merchant owner running a retail/F&B store who wants to launch a cashback loyalty program and track sales + customers in one dashboard.

## Core requirements (static)
- JWT auth (register/login/forgot/reset)
- Dashboard KPIs (today's sales, cashback, total tx, total customers) + 7/30/90 day sales + cashback charts
- Transactions CRUD with search/filter/pagination, manual-add modal
- Customer loyalty insights (visits, lifetime spend, cashback earned)
- Configurable cashback rules (% + min + max)
- Payouts (request, list, balance gate)
- Reports with summary + CSV + PDF export
- Notifications + Audit log
- Public webhook for POS/gateway integration

## What's been implemented (2026-01-30)
- ✅ All backend endpoints (33/33 backend tests passing)
- ✅ All 13 frontend pages with full data wiring (6/6 smoke flows passing)
- ✅ JWT auth (Bearer) with `cbp_token` in localStorage + 401 auto-redirect
- ✅ Idempotent demo seed (demo@merchant.com / Demo@123, ~393 tx, 8 customers, ₹25k cashback)
- ✅ Sales + cashback charts (recharts), 7/30/90 day toggles
- ✅ Transactions: list, search, payment-method filter, pagination, manual create
- ✅ Cashback math: `min(amount * pct/100, max)` if `amount >= min`
- ✅ Customer aggregation on every transaction
- ✅ CSV export + ReportLab PDF (themed emerald/navy)
- ✅ Webhook `/api/webhooks/transaction` (PUBLIC) — credits cashback, creates customer, sends notification, audit-logs
- ✅ Notifications + read/read-all
- ✅ Audit log
- ✅ Profile + cashback settings editing
- ✅ Toast notifications (sonner)
- ✅ Responsive sidebar with mobile drawer
- ✅ Dialog a11y (DialogDescription)

## Prioritized backlog
- P1 — Email delivery for forgot-password (currently returns token in demo response)
- P1 — Brute-force lockout / rate limit on login
- P2 — Per-resource backend modules (split `routes_app.py`)
- P2 — QR-code payment page for customers to scan
- P3 — Multi-currency, multi-location
- P3 — Customer-side mobile app
- P3 — Real-time updates via websockets

## Next tasks
- See backlog. Otherwise feature complete for MVP.
