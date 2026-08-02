# Lilly Furniture ERP — Sales Orders, Cashier & Workshop Workflow Master Prompt

> Source of truth for polishing system logic and page copy.
> Production Progress ≠ Payment Progress — never combine them.

## Core principle

| System | Owner | Purpose |
|--------|--------|---------|
| Workshop Progress | Store Manager / Workshop | Furniture production stages |
| Payment Progress | Cashier | Customer financial settlement |

## Lifecycle

Cashier creates order → Workshop produces → Completed → `invoiceStatus = ready_for_invoice` → Cashier invoices (Cash / Credit / Installment) → Delivery → Closed

## Cashier routes

- `/orders` — create/manage orders; Invoice only when production complete / ready_for_invoice
- `/orders/new` — Ground/Online, walk-in or customer, items, images for online
- `/orders/[id]/invoice` — Cash / Installment / Credit
- `/orders/[id]/receipt` — view/print (immutable)
- `/progress` — **payment only** (Total, Paid, Balance, Settlement, Progress %)
- `/payments`, `/receipts`, `/installment-plans`

## Sales Orders (workshop)

- `/sales-orders` — production dashboard, stages, assign staff
- `/sales-orders/[id]` — timeline, photos, notes; payment **read-only**

## Workshop stages (%)

order_received 5 → assigned 10 → materials_allocated 20 → cutting 35 → assembly 50 → foaming 65 → upholstery 75 → finishing 85 → quality_inspection 95 → completed 100 → ready_for_invoice → ready_for_delivery → delivered → closed

## Delivery statuses

pending | ready | out_for_delivery | delivered | closed  
(legacy: `ready_for_delivery` maps to ready)

## Rules

1. Workshop ≠ payment
2. Cashier cannot invoice incomplete production
3. Workshop cannot edit payment/settlement
4. Delivered/closed = workshop read-only
5. Audit on workflow changes
6. UGX everywhere
7. `createDocument` / `updateDocument` only
