"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { RequirePermission } from "@/components/auth/require-auth";
import { useAuth } from "@/components/providers/auth-provider";
import {
  ListDashboardCards,
  ListFilterPanel,
} from "@/components/ui/list-page-layout";
import { ListExportButtons } from "@/components/ui/list-export-buttons";
import {
  DataTable,
  EmptyState,
  Field,
  PageHeader,
  StatusBadge,
  filterDateInputClass,
  filterInputClass,
} from "@/components/ui/primitives";
import { useCollection } from "@/hooks/use-collection";
import type { ExportColumn } from "@/lib/export/list-export";
import { COLLECTIONS } from "@/lib/firebase/collections";
import {
  buildPaymentSequenceMap,
  resolveReceiptNumber,
} from "@/lib/payments/payment-sequence";
import type {
  CustomerDoc,
  PaymentDoc,
  ReceiptDoc,
  SalesOrderDoc,
  SupplierDoc,
} from "@/types/firestore";

type DashKey = "total" | "in" | "out" | "cash" | "sales" | "multi";

function toDateIso(value: unknown): string {
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof (value as { toDate: () => Date }).toDate === "function"
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString().slice(0, 10);
  }
  return "";
}

export default function PaymentsPage() {
  const { can } = useAuth();
  const { docs: payments, loading, error } = useCollection<PaymentDoc>(
    COLLECTIONS.payments,
    { orderByField: "createdAt" },
  );
  const { docs: customers } = useCollection<CustomerDoc>(COLLECTIONS.customers, {
    enabled: can("customers:read"),
    limit: 500,
  });
  const { docs: suppliers } = useCollection<SupplierDoc>(COLLECTIONS.suppliers, {
    enabled: can("suppliers:read"),
    limit: 500,
  });
  const { docs: orders } = useCollection<SalesOrderDoc>(
    COLLECTIONS.sales_orders,
    {
      enabled: can("sales_orders:read"),
      limit: 500,
    },
  );
  const { docs: receipts } = useCollection<ReceiptDoc>(COLLECTIONS.receipts, {
    enabled: can("receipts:read"),
    limit: 500,
  });

  const [search, setSearch] = useState("");
  const [directionFilter, setDirectionFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [methodFilter, setMethodFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [dashFilter, setDashFilter] = useState<DashKey | null>(null);

  const customerMap = useMemo(
    () => new Map(customers.map((c) => [c.id, c])),
    [customers],
  );
  const supplierMap = useMemo(
    () => new Map(suppliers.map((s) => [s.id, s])),
    [suppliers],
  );
  const orderMap = useMemo(
    () => new Map(orders.map((o) => [o.id, o])),
    [orders],
  );
  const receiptByPaymentId = useMemo(() => {
    const map = new Map<string, ReceiptDoc & { id: string }>();
    for (const r of receipts) {
      if (r.paymentId) map.set(r.paymentId, r);
    }
    return map;
  }, [receipts]);

  const sequenceMap = useMemo(
    () => buildPaymentSequenceMap(payments),
    [payments],
  );

  function partyName(r: PaymentDoc & { id: string }) {
    if (r.partyType === "supplier") {
      return (
        r.supplierName ||
        supplierMap.get(r.supplierId || "")?.name ||
        r.supplierId ||
        "—"
      );
    }
    if (r.customerName) return r.customerName;
    const order = r.salesOrderId ? orderMap.get(r.salesOrderId) : undefined;
    return (
      customerMap.get(r.customerId || "")?.name ||
      order?.customerSnapshot?.name ||
      (order?.isWalkIn ? "Walk-in" : null) ||
      r.customerId ||
      "—"
    );
  }

  function orderNumber(r: PaymentDoc & { id: string }) {
    if (r.orderNumber) return r.orderNumber;
    if (!r.salesOrderId) return "—";
    return orderMap.get(r.salesOrderId)?.number || r.salesOrderId;
  }

  function receiptNumber(r: PaymentDoc & { id: string }) {
    return (
      resolveReceiptNumber(r, receipts, receiptByPaymentId) || "—"
    );
  }

  function paymentLabel(r: PaymentDoc & { id: string }) {
    const seq = sequenceMap.get(r.id);
    if (!seq) return "Payment 1";
    return seq.label;
  }

  const counts = useMemo(() => {
    const base: Record<DashKey, number> = {
      total: 0,
      in: 0,
      out: 0,
      cash: 0,
      sales: 0,
      multi: 0,
    };
    for (const r of payments) {
      base.total += 1;
      if (r.direction === "in") base.in += 1;
      if (r.direction === "out") base.out += 1;
      if (r.method === "cash") base.cash += 1;
      if (r.partyType === "customer" && r.salesOrderId) base.sales += 1;
      const seq = sequenceMap.get(r.id);
      if (seq && seq.total > 1) base.multi += 1;
    }
    return base;
  }, [payments, sequenceMap]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((row) => {
      if (dashFilter === "in" && row.direction !== "in") return false;
      if (dashFilter === "out" && row.direction !== "out") return false;
      if (dashFilter === "cash" && row.method !== "cash") return false;
      if (
        dashFilter === "sales" &&
        !(row.partyType === "customer" && row.salesOrderId)
      ) {
        return false;
      }
      if (dashFilter === "multi") {
        const seq = sequenceMap.get(row.id);
        if (!seq || seq.total <= 1) return false;
      }
      if (directionFilter && row.direction !== directionFilter) return false;
      if (partyFilter && row.partyType !== partyFilter) return false;
      if (methodFilter && row.method !== methodFilter) return false;
      if (dateFrom || dateTo) {
        const iso = toDateIso(row.createdAt);
        if (iso) {
          if (dateFrom && iso < dateFrom) return false;
          if (dateTo && iso > dateTo) return false;
        }
      }
      if (q) {
        const hay = [
          row.number,
          partyName(row),
          orderNumber(row),
          receiptNumber(row),
          paymentLabel(row),
          row.partyType,
          row.direction,
          row.method,
          row.reference,
          row.notes,
          row.customerId,
          row.salesOrderId,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    payments,
    search,
    dashFilter,
    directionFilter,
    partyFilter,
    methodFilter,
    dateFrom,
    dateTo,
    sequenceMap,
    customerMap,
    orderMap,
    receipts,
    receiptByPaymentId,
  ]);

  const exportColumns: ExportColumn<PaymentDoc & { id: string }>[] = [
    { header: "Payment #", value: (r) => r.number },
    { header: "Payment sequence", value: (r) => paymentLabel(r) },
    { header: "Receipt number", value: (r) => {
      const n = receiptNumber(r);
      return n === "—" ? "" : n;
    }},
    { header: "Customer / Party", value: (r) => partyName(r) },
    { header: "Order number", value: (r) => {
      const n = orderNumber(r);
      return n === "—" ? "" : n;
    }},
    { header: "Direction", value: (r) => r.direction || "" },
    { header: "Amount", value: (r) => r.amount ?? 0 },
    { header: "Method", value: (r) => r.method || "" },
  ];

  const cards: { key: DashKey; label: string }[] = [
    { key: "total", label: "Total Payments" },
    { key: "sales", label: "Sales payments" },
    { key: "multi", label: "Multi-pay receipts" },
    { key: "in", label: "Received (In)" },
  ];

  return (
    <RequirePermission permission="payments:read">
      <PageHeader
        title="Payments"
        description="Sales payments against each receipt — Payment 1, Payment 2, etc. when a sale is paid in more than one installment."
        backHref="/dashboard"
        backLabel="Back to Dashboard"
        action={
          <ListExportButtons
            title="Payments"
            filenameBase="payments"
            columns={exportColumns}
            rows={filtered}
            disabled={loading}
          />
        }
      />

      {error ? (
        <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <ListDashboardCards
        cards={cards}
        counts={counts}
        active={dashFilter}
        onSelect={setDashFilter}
      />

      <ListFilterPanel>
        <Field label="Search" className="sm:col-span-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={filterInputClass}
            placeholder="Receipt #, payment, customer, order…"
          />
        </Field>
        <Field label="Direction">
          <select
            value={directionFilter}
            onChange={(e) => setDirectionFilter(e.target.value)}
            className={filterInputClass}
          >
            <option value="">All</option>
            <option value="in">Received (In)</option>
            <option value="out">Paid Out</option>
          </select>
        </Field>
        <Field label="Party">
          <select
            value={partyFilter}
            onChange={(e) => setPartyFilter(e.target.value)}
            className={filterInputClass}
          >
            <option value="">All</option>
            <option value="customer">Customer</option>
            <option value="supplier">Supplier</option>
          </select>
        </Field>
        <Field label="Method">
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className={filterInputClass}
          >
            <option value="">All</option>
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="bank_transfer">Bank transfer</option>
            <option value="mobile_money">Mobile money</option>
            <option value="cheque">Cheque</option>
            <option value="other">Other</option>
          </select>
        </Field>
        <Field label="From date" className="w-auto">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className={filterDateInputClass}
          />
        </Field>
        <Field label="To date" className="w-auto">
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className={filterDateInputClass}
          />
        </Field>
      </ListFilterPanel>

      {loading ? (
        <p className="text-[var(--lf-muted)]">Loading…</p>
      ) : (
        <DataTable
          columns={[
            {
              key: "receipt",
              header: "Receipt number",
              className: "min-w-[120px]",
            },
            {
              key: "sequence",
              header: "Payment",
              className: "min-w-[130px]",
            },
            { key: "number", header: "Payment #" },
            { key: "customer", header: "Customer / Party" },
            { key: "order", header: "Order number" },
            { key: "direction", header: "Direction" },
            { key: "amount", header: "Amount" },
            { key: "method", header: "Method" },
          ]}
          rows={filtered.map((row) => {
            const seq = sequenceMap.get(row.id);
            const receipt = receiptNumber(row);
            return {
              id: row.id,
              cells: {
                receipt: (
                  <span className="font-medium text-[var(--lf-ink)]">
                    {receipt}
                  </span>
                ),
                sequence: (
                  <div>
                    <p className="font-semibold text-[var(--lf-accent-dark)]">
                      {seq?.shortLabel || "Payment 1"}
                    </p>
                    {seq && seq.total > 1 ? (
                      <p className="text-xs text-[var(--lf-muted)]">
                        of {seq.total} on this receipt
                      </p>
                    ) : (
                      <p className="text-xs text-[var(--lf-muted)]">
                        Single payment
                      </p>
                    )}
                  </div>
                ),
                number: (
                  <Link
                    href={`/payments/${row.id}`}
                    className="font-medium text-[var(--lf-accent)] hover:underline"
                  >
                    {row.number}
                  </Link>
                ),
                customer: partyName(row),
                order:
                  row.salesOrderId ? (
                    <Link
                      href={`/orders/${row.salesOrderId}`}
                      className="text-[var(--lf-accent)] hover:underline"
                    >
                      {orderNumber(row)}
                    </Link>
                  ) : (
                    orderNumber(row)
                  ),
                direction: (
                  <StatusBadge
                    status={row.direction === "in" ? "active" : "draft"}
                  />
                ),
                amount: `UGX ${(row.amount ?? 0).toLocaleString()}`,
                method: (row.method || "").replace(/_/g, " "),
              },
            };
          })}
          empty={
            <EmptyState
              title="No payments yet"
              description="Payments from Sales and deposits appear here. Multiple payments on the same sale share one receipt number as Payment 1, 2, …"
            />
          }
        />
      )}
    </RequirePermission>
  );
}
