# Restaurant-management-system
restaurant management system is a web based software application designed to simplify and automate the daily operations of restaurant

## The Grand Gourmet — Enterprise 3-Tier Restaurant Management System (RMS)

A production-ready, full-stack **Restaurant Management System** built on a **3-Tier Client-Server Architecture**:

1. **Tier 1 (Presentation Layer):** React 19 + Vite + Tailwind CSS v4 + Socket.io Client — responsive across desktop terminals, 10" waiter tablets, and wall-mounted Kitchen Display Screens (KDS).
2. **Tier 2 (Application & Business Logic Layer):** Node.js + Express.js + Socket.io + JWT & `bcryptjs` + strict RBAC middleware + in-memory concurrency mutexes.
3. **Tier 3 (Data & Persistence Layer):** PostgreSQL (via **Drizzle ORM** + `drizzle-kit` SQL migrations) enforcing 3NF, ACID transactions, `SELECT ... FOR UPDATE`, foreign keys, partial unique indexes, and `CHECK` constraints. Supports external PostgreSQL via `DATABASE_URL` and runs embedded PostgreSQL (`@electric-sql/pglite`) automatically out-of-the-box with zero external infrastructure friction.

---

### Roles & Demo Accounts (`password123`)

| Role | Username | Capabilities |
| :--- | :--- | :--- |
| `ADMIN` | `admin` | Full system control, staff/RBAC management, menu/table masters, audit logs, reports |
| `MANAGER` | `manager` | Floor oversight, menu CRUD, inventory restocking & alerts, sales/popular-item reports |
| `WAITER` | `waiter` | Real-time floor plan, reservations, POS order terminal, pre-ready modifications |
| `KITCHEN` | `kitchen` | Live KDS ticket queue (`QUEUED` -> `COOKING` -> `READY`), elapsed timers, stock alerts |
| `CASHIER` | `cashier` | GST billing (2.5% CGST + 2.5% SGST), discounts, idempotent UPI/Card/Cash checkout, 80mm thermal invoice |
| `CUSTOMER` | `customer` | Self-service menu, table reservation, self-ordering, live tracker, digital invoice, feedback |

---

### Quick Start

```bash
npm run install:all
npm run db:migrate
npm run db:seed
npm run dev
```

- **Frontend (Vite):** `http://localhost:5173`
- **Backend API & Socket.io:** `http://localhost:4000/api/health`

### Build & Production Start

```bash
npm run build
npm start
```

### Automated Integration & SRS Test Suite

```bash
npm test
```

Verifies Login/RBAC (`401`/`403`), concurrent table allocation (`409` conflict), atomic order rejection for unavailable items, historical `unit_price` snapshotting, idempotent payment & simulated gateway failure retry, and automated inventory deduction + low-stock alerts.
