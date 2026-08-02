# Lilly Furniture

Next.js operations platform for Lilly Furniture, connected to Firebase project **lily-furniture**.

## Firebase project

| Field | Value |
| --- | --- |
| Project ID | `lily-furniture` |
| Project number | `767479882134` |
| Web app | Lilly Furniture Web |

Services: Authentication, Cloud Firestore, Storage (Hosting optional).

## Environment variables

Credentials are loaded from env files — never hardcoded in source.

1. Copy `.env.example` → `.env.local` for local development (already created with project values).
2. For staging/production, copy `.env.staging.example` / `.env.production.example` and point at the matching Firebase project.

```bash
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=lily-furniture
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

Optional Admin SDK (server bootstrap / privileged ops):

```bash
FIREBASE_ADMIN_CLIENT_EMAIL=
FIREBASE_ADMIN_PRIVATE_KEY=
FIREBASE_ADMIN_PROJECT_ID=
```

Switch environments by changing env values only — application code stays the same. Use `.firebaserc` aliases (`development`, `staging`, `production`) when you add separate Firebase projects.

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:3000/setup](http://localhost:3000/setup) to create the first Super Admin.

## Deploy security rules

Enable Email/Password auth and Firestore in the [Firebase console](https://console.firebase.google.com/project/lily-furniture), then:

```bash
npm run firebase:deploy:rules
```

## Collections

`users`, `roles`, `permissions`, `branches`, `customers`, `products`, `categories`, `inventory`, `stock_transactions`, `quotations`, `proforma_invoices`, `sales_orders`, `payments`, `receipts`, `audit_logs`, `settings`

Documents include `createdAt`, `updatedAt`, `createdBy`, `updatedBy` (Firebase server timestamps).

## Roles

| Role | Access |
| --- | --- |
| Super Admin | Users, roles, permissions, settings, reports, audit logs, full access |
| Admin | Full operations (no role/permission catalog edits) |
| Store Manager | Inventory, stock, products, categories |
| Sales | Quotations, sales orders, customers |
| Cashier | Payments, receipts |

Enforced in Firestore Security Rules and application permission checks (`useAuth().can(...)`).
