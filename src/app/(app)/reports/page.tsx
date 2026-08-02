"use client";

import Link from "next/link";
import { RequirePermission } from "@/components/auth/require-auth";
import { useAuth } from "@/components/providers/auth-provider";
import { useCollection } from "@/hooks/use-collection";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type {
  InstallmentPlanDoc,
  InventoryDoc,
  PaymentDoc,
  QuotationDoc,
  SalesOrderDoc,
} from "@/types/firestore";
import { PageHeader, StatCard, Panel } from "@/components/ui/primitives";

export default function ReportsPage() {
  const { can } = useAuth();
  const { docs: orders } = useCollection<SalesOrderDoc>(COLLECTIONS.sales_orders, {
    enabled: can("sales_orders:read"),
  });
  const { docs: payments } = useCollection<PaymentDoc>(COLLECTIONS.payments, {
    enabled: can("payments:read"),
  });
  const { docs: quotations } = useCollection<QuotationDoc>(COLLECTIONS.quotations, {
    enabled: can("quotations:read"),
  });
  const { docs: inventory } = useCollection<InventoryDoc>(COLLECTIONS.inventory, {
    enabled: can("inventory:read"),
  });
  const { docs: installmentPlans } = useCollection<InstallmentPlanDoc>(
    COLLECTIONS.installment_plans,
    { enabled: can("installment_plans:read") },
  );

  const salesTotal = orders.reduce((s, o) => s + (o.grandTotal || 0), 0);
  const receivedTotal = payments
    .filter((p) => p.direction !== "out")
    .reduce((s, p) => s + (p.amount || 0), 0);
  const paidOutTotal = payments
    .filter((p) => p.direction === "out")
    .reduce((s, p) => s + (p.amount || 0), 0);
  const quoteTotal = quotations.reduce((s, q) => s + (q.grandTotal || 0), 0);
  const unitsOnHand = inventory.reduce((s, i) => s + (i.quantityOnHand || 0), 0);
  const installmentBalance = installmentPlans
    .filter((p) => p.status === "active")
    .reduce((s, p) => s + Math.max((p.totalAmount || 0) - (p.amountPaid || 0), 0), 0);

  return (
    <RequirePermission permission="reports:read">
      <PageHeader
        title="Reports"
        description="Operational snapshots across sales, payments, installments, and inventory."
        backHref="/dashboard"
        backLabel="Back to Dashboard"
      />

      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Sales order value" value={salesTotal.toLocaleString()} />
        <StatCard label="Received from customers" value={receivedTotal.toLocaleString()} />
        <StatCard label="Paid to suppliers" value={paidOutTotal.toLocaleString()} />
        <StatCard label="Quotation pipeline" value={quoteTotal.toLocaleString()} />
        <StatCard label="Units on hand" value={unitsOnHand.toLocaleString()} />
        <StatCard
          label="Installment balance outstanding"
          value={installmentBalance.toLocaleString()}
          hint={`${installmentPlans.filter((p) => p.status === "active").length} active plans`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel className="p-6">
          <h2 className="font-medium text-[var(--lf-ink)]">Sales report</h2>
          <p className="mt-2 text-sm text-[var(--lf-muted)]">
            {orders.length} orders · {quotations.length} quotations
          </p>
          <div className="mt-4 flex flex-wrap gap-3 text-sm">
            <Link href="/orders" className="text-[var(--lf-accent)] hover:underline">
              Open sales orders →
            </Link>
            <Link href="/quotations" className="text-[var(--lf-accent)] hover:underline">
              Open quotations →
            </Link>
          </div>
        </Panel>
        <Panel className="p-6">
          <h2 className="font-medium text-[var(--lf-ink)]">Cash, payables & stock</h2>
          <p className="mt-2 text-sm text-[var(--lf-muted)]">
            {payments.length} payments · {installmentPlans.length} installment plans · {inventory.length} inventory lines
          </p>
          <div className="mt-4 flex flex-wrap gap-3 text-sm">
            {can("payments:read") ? (
              <Link href="/payments" className="text-[var(--lf-accent)] hover:underline">
                Open payments →
              </Link>
            ) : null}
            {can("installment_plans:read") ? (
              <Link href="/installment-plans" className="text-[var(--lf-accent)] hover:underline">
                Open installment plans →
              </Link>
            ) : null}
            {can("suppliers:read") ? (
              <Link href="/suppliers" className="text-[var(--lf-accent)] hover:underline">
                Open suppliers →
              </Link>
            ) : null}
            {can("inventory:read") ? (
              <Link href="/inventory" className="text-[var(--lf-accent)] hover:underline">
                Open inventory →
              </Link>
            ) : null}
          </div>
        </Panel>
      </div>
    </RequirePermission>
  );
}
