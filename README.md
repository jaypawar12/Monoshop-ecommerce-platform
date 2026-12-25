# MonoShop

MonoShop is a full-stack grocery e-commerce monorepo built with **pnpm**, **Turborepo**, **React + Vite + TypeScript**, and **Express**. It includes a customer storefront, a full-featured admin dashboard, a REST API with a JSON file database, live 6-step order tracking, user approval workflows, and role management.

---

## Features

### Customer Storefront (`apps/web`)

* **Product Catalog & Categories** — Browse products by category (`Fruits`, `Vegetable`, `Dairy Product`, plus dynamic admin-managed categories).
* **Cart & Inline Quantity Stepper** — Add/update item quantities directly from product cards and manage the cart.
* **Checkout (COD)** — Auto-fills saved customer profile details (name, phone, address) and checks live approval status before placing an order.
* **Approval Workflow Modal** — Pending users see a clear waiting notice; rejected users can submit a new reason/description to reapply for approval.
* **My Orders & Live 6-Step Tracking** — Search orders by phone number, view order history, cancel eligible orders (`PENDING` / `ACCEPTED`) with automatic stock restoration, and track live status updates (`statusHistory` timestamps, auto-polls every 5s):
  * `PENDING` → `ACCEPTED` → `PACKAGING` → `DISPATCHING` → `IN_TRANSIT` → `DELIVERED` (plus `CANCELLED`)
* **Active Order Bar** — Slim banner displayed directly below the Navbar whenever an active (non-delivered, non-cancelled) order exists.
* **User Profile & Auth** — Split-screen Login and Signup pages, password hashing using Node `node:crypto` (`scryptSync` + salt + `timingSafeEqual`), and editable profile (`Name`, `Phone`, `Address`).

### Admin Dashboard (`apps/admin`)

* **KPI Dashboard** — Overview cards for revenue, orders, products, and category breakdowns.
* **Catalog & Categories Management** — Create, edit, delete, hide/show (`isHidden`) products with table/grid view toggle; add/remove categories with in-use protection.
* **Orders Management** — View all orders, inspect details, and update order status across all 6 steps (automatic stock restore on cancel).
* **User Management, Approvals & Roles** —
  * Filter tabs: `ALL`, `ONLINE`, `PENDING`, `APPROVED`, `REJECTED`
  * Heartbeat-based **Active Now** status (2-minute online window)
  * **Approve / Reject** users with expandable **Approval Note** (2-line clamp, `View more`, scrollable expanded box)
  * **Role Management** dropdown (`USER` / `ADMIN`) with custom pill UI
  * Promoted `ADMIN` users can sign in to the Admin Panel with their own email and password

---

## Tech Stack

* **Monorepo:** pnpm Workspaces + Turborepo
* **Frontend:** React, Vite, TypeScript, React Router, `lucide-react`
* **Styling:** Pure CSS with shared design tokens (`packages/ui/src/theme.css`) and modular per-page/per-component CSS files
* **Backend:** Express.js, TypeScript, `cors`, `node:crypto`
* **Database:** Local JSON file store (`apps/api/db.json`)

---

## Project Structure

```text
Mono-sample project/
├── apps/
│   ├── web/            # Customer storefront (http://localhost:5173)
│   ├── admin/          # Admin dashboard (http://localhost:5174)
│   └── api/            # Express REST API & db.json (http://localhost:3001)
├── packages/
│   ├── types/          # Shared TypeScript interfaces & enums (@mono/types)
│   ├── api-client/     # Shared fetch API client (@mono/api-client)
│   └── ui/             # Shared theme CSS tokens (packages/ui/src/theme.css)
└── package.json
```

---

## Getting Started

### Prerequisites

* **Node.js** (v18+)
* **pnpm**

### Installation & Development

1. Clone the repository:

   ```bash
   git clone <your-repo-url>
   cd <your-repo-folder>
   ```

2. Install dependencies:

   ```bash
   pnpm install
   ```

3. Start all apps in development mode:

   ```bash
   pnpm dev
   ```

### Local URLs

| App | URL |
| --- | --- |
| Customer Storefront (`apps/web`) | `http://localhost:5173` |
| Admin Dashboard (`apps/admin`) | `http://localhost:5174` |
| Backend API (`apps/api`) | `http://localhost:3001` |

### Default Admin Access

* **Email:** `admin@shop.com`
* **Password:** Set in `apps/api/src/index.ts` (update before deploying to production)

> Users whose role is changed to `ADMIN` from **Admin → User Management** can also sign in to the Admin Panel with their own credentials.

---

## API Overview

Base URL: `http://localhost:3001`

### Auth

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/auth/signup` | Register a new user (`role: USER`, `approvalStatus: PENDING`) |
| `POST` | `/auth/user-login` | Authenticate a storefront user |
| `POST` | `/auth/login` | Authenticate an admin user |

### Admin Users

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/admin/users` | List all users (supports `?status=` filter, computes `isOnline`) |
| `PATCH` | `/admin/users/:id/approval` | Update user approval status (`PENDING`, `APPROVED`, `REJECTED`) |
| `PATCH` | `/admin/users/:id/role` | Update user role (`USER`, `ADMIN`) |

### Users

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/users/:id` | Fetch user details and live approval status |
| `PUT` | `/users/:id` | Update profile (`name`, `phone`, `address`) |
| `POST` | `/users/:id/reapply` | Submit a new approval note and set status back to `PENDING` |
| `POST` | `/users/:id/heartbeat` | Update `lastSeenAt` timestamp |

### Products, Categories & Orders

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/products` | List all products |
| `GET` | `/products/:id` | Get a single product |
| `POST` | `/products` | Create a product |
| `PUT` | `/products/:id` | Update a product |
| `DELETE` | `/products/:id` | Delete a product |
| `GET` | `/categories` | List all categories |
| `POST` | `/categories` | Create a category |
| `DELETE` | `/categories/:name` | Delete an unused category |
| `GET` | `/orders` | List orders (supports `?phone=` filter) |
| `GET` | `/orders/:id` | Get order details |
| `POST` | `/orders` | Place a new order and decrement stock |
| `PATCH` | `/orders/:id/status` | Update order status (auto-restores stock on `CANCELLED`) |
| `POST` | `/orders/:id/cancel` | Cancel order before packaging starts and restore stock |

---

## Design Tokens

All apps share a unified **Red + Brown** theme via `packages/ui/src/theme.css`:

* Primary: `#b91c1c` / Dark: `#991b1b` / Darker: `#5c1a1b`
* Background: `#fbf7f4` / Surface: `#ffffff` / Border: `#e6d7ce`
* Text: `#2e1d18` / Muted: `#6f564e`

---

## Planned Features (Roadmap)

* **Area-wise Community Handler role** (e.g., `Athwalines`, `Vesu`, `Adajan`) to auto-assign new signups by area and allow handlers to approve/reject users in their area.
* Database migration from JSON file (`db.json`) to a production database.
* JWT / session-based authentication and role-based route protection middleware.
