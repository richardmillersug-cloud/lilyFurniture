"use client";

import { use, useState, type FormEvent } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { RequirePermission } from "@/components/auth/require-auth";
import { useAuth } from "@/components/providers/auth-provider";
import { useDocument } from "@/hooks/use-document";
import { getClientDb } from "@/lib/firebase/client";
import { createDocument } from "@/lib/firebase/writes";
import { withUpdateAudit } from "@/lib/firebase/timestamps";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { applyPaymentToInstallment, withOverdueFlags } from "@/lib/installments";
import type { CustomerDoc, InstallmentPlanDoc, InstallmentScheduleItem, SupplierDoc } from "@/types/firestore";
import {
  Alert,
  PageHeader,
  Panel,
  StatusBadge,
  btnPrimaryClass,
  btnSecondaryClass,
  fieldInputClass,
} from "@/components/ui/primitives";

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: "Cash",
  card: "Card",
  bank_transfer: "Bank transfer",
  mobile_money: "Mobile money",
  cheque: "Cheque",
  online_payment: "Online payment",
  credit_note: "Credit note",
  other: "Other",
};

function InstallmentRow({
  item,
  planId,
  plan,
  canPay,
}: {
  item: InstallmentScheduleItem;
  planId: string;
  plan: InstallmentPlanDoc;
  canPay: boolean;
}) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(() => Math.max(item.amount - item.paidAmount, 0).toFixed(2));
  const [method, setMethod] = useState("cash");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remaining = Math.max(Math.round((item.amount - item.paidAmount) * 100) / 100, 0);

  async function onRecordPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);

    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter a valid amount greater than 0");
      return;
    }

    setSaving(true);
    try {
      const updatedInstallments = withOverdueFlags(
        applyPaymentToInstallment(plan.installments, item.index, value),
      );
      const newAmountPaid =
        Math.round(
          (plan.downPayment + updatedInstallments.reduce((s, i) => s + i.paidAmount, 0)) * 100,
        ) / 100;
      const allPaid = updatedInstallments.every((i) => i.status === "paid");

      await updateDoc(
        doc(getClientDb(), COLLECTIONS.installment_plans, planId),
        withUpdateAudit(
          {
            installments: updatedInstallments,
            amountPaid: newAmountPaid,
            status: allPaid ? "completed" : "active",
          },
          user.uid,
        ),
      );

      const paymentId = await createDocument(COLLECTIONS.payments, {
        number: `PAY-${Date.now()}`,
        partyType: plan.partyType,
        direction: plan.partyType === "customer" ? "in" : "out",
        customerId: plan.partyType === "customer" ? plan.customerId : "",
        supplierId: plan.partyType === "supplier" ? plan.supplierId : "",
        branchId: plan.branchId,
        amount: value,
        method,
        installmentPlanId: planId,
        installmentIndex: item.index,
        ...(plan.salesOrderId
          ? {
              salesOrderId: plan.salesOrderId,
              orderNumber: plan.referenceLabel || "",
            }
          : {}),
        notes: `Installment #${item.index} payment for plan ${plan.number}`,
      });

      if (plan.partyType === "customer" && plan.salesOrderId && plan.customerId) {
        const { applyPaymentToOrder } = await import("@/lib/orders/deposit");
        const { linkPaymentToSaleReceipt } = await import(
          "@/lib/payments/link-sale-receipt"
        );
        await applyPaymentToOrder({
          orderId: plan.salesOrderId,
          amount: value,
          paymentId,
          actorId: user.uid,
        });
        await linkPaymentToSaleReceipt({
          paymentId,
          orderId: plan.salesOrderId,
          customerId: plan.customerId,
          branchId: plan.branchId,
          amount: value,
        });
      }

      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record payment");
    } finally {
      setSaving(false);
    }
  }

  return (
    <tr className="border-b border-[var(--lf-border)] last:border-0">
      <td className="px-4 py-3 text-sm text-[var(--lf-ink)]">#{item.index}</td>
      <td className="px-4 py-3 text-sm text-[var(--lf-ink)]">{item.dueDate}</td>
      <td className="px-4 py-3 text-sm text-[var(--lf-ink)]">{item.amount.toLocaleString()}</td>
      <td className="px-4 py-3 text-sm text-[var(--lf-ink)]">{item.paidAmount.toLocaleString()}</td>
      <td className="px-4 py-3">
        <StatusBadge status={item.status} />
      </td>
      <td className="px-4 py-3 text-right">
        {canPay && item.status !== "paid" ? (
          <div className="inline-flex flex-col items-end gap-2">
            {!open ? (
              <button type="button" onClick={() => setOpen(true)} className="text-sm font-medium text-[var(--lf-accent)] hover:underline">
                Record payment
              </button>
            ) : (
              <form onSubmit={onRecordPayment} className="flex flex-wrap items-start justify-end gap-2">
                <input
                  type="number"
                  min={0}
                  max={remaining}
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className={`${fieldInputClass()} w-28 py-1.5 text-sm`}
                />
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  className={`${fieldInputClass()} w-36 py-1.5 text-sm`}
                >
                  {Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <button type="submit" disabled={saving} className={`${btnPrimaryClass} px-3 py-1.5 text-xs`}>
                  {saving ? "Saving…" : "Confirm"}
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className={`${btnSecondaryClass} px-3 py-1.5 text-xs`}
                >
                  Cancel
                </button>
                {error ? <span className="w-full text-right text-xs text-[var(--lf-error)]">{error}</span> : null}
              </form>
            )}
          </div>
        ) : (
          <span className="text-sm text-[var(--lf-muted)]">—</span>
        )}
      </td>
    </tr>
  );
}

export default function InstallmentPlanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { can } = useAuth();
  const { data: plan, loading, error } = useDocument<InstallmentPlanDoc>(
    COLLECTIONS.installment_plans,
    id,
  );

  const { data: customer } = useDocument<CustomerDoc>(
    COLLECTIONS.customers,
    plan?.partyType === "customer" ? plan.customerId : undefined,
  );
  const { data: supplier } = useDocument<SupplierDoc>(
    COLLECTIONS.suppliers,
    plan?.partyType === "supplier" ? plan.supplierId : undefined,
  );

  const canPay = can("payments:write") && can("installment_plans:write");
  const partyName = plan?.partyType === "supplier" ? supplier?.name : customer?.name;
  const balance = plan ? Math.max(plan.totalAmount - plan.amountPaid, 0) : 0;

  return (
    <RequirePermission permission="installment_plans:read">
      <PageHeader
        title={plan?.number ?? "Installment plan"}
        description={`ID: ${id}`}
        backHref="/installment-plans"
        backLabel="Back to Installment plans"
      />

      {loading ? <p className="text-[var(--lf-muted)]">Loading…</p> : null}
      {error ? <Alert variant="error">{error}</Alert> : null}
      {!loading && !plan ? <p className="text-[var(--lf-muted)]">Plan not found.</p> : null}

      {plan ? (
        <div className="space-y-6">
          <Panel className="grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lf-muted)]">Party</p>
              <p className="mt-1 text-sm font-medium text-[var(--lf-ink)]">
                {plan.partyType === "supplier" ? "Supplier" : "Customer"} — {partyName || plan.customerId || plan.supplierId || "—"}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lf-muted)]">Total amount</p>
              <p className="mt-1 text-sm font-medium text-[var(--lf-ink)]">{plan.totalAmount.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lf-muted)]">Paid</p>
              <p className="mt-1 text-sm font-medium text-[var(--lf-ink)]">{plan.amountPaid.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lf-muted)]">Balance</p>
              <p className="mt-1 text-sm font-medium text-[var(--lf-ink)]">{balance.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lf-muted)]">Status</p>
              <p className="mt-1">
                <StatusBadge status={plan.status} />
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lf-muted)]">Frequency</p>
              <p className="mt-1 text-sm font-medium text-[var(--lf-ink)] capitalize">{plan.frequency}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lf-muted)]">Reference</p>
              <p className="mt-1 text-sm font-medium text-[var(--lf-ink)]">
                {plan.referenceType.replace(/_/g, " ")}
                {plan.referenceLabel ? ` — ${plan.referenceLabel}` : ""}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lf-muted)]">Down payment</p>
              <p className="mt-1 text-sm font-medium text-[var(--lf-ink)]">{plan.downPayment.toLocaleString()}</p>
            </div>
          </Panel>

          <Panel className="overflow-hidden p-0">
            <div className="border-b border-[var(--lf-border)] px-6 py-4">
              <h2 className="font-medium text-[var(--lf-ink)]">Schedule</h2>
              <p className="text-sm text-[var(--lf-muted)]">
                {plan.numberOfInstallments} installments starting {plan.startDate}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left">
                <thead className="bg-[var(--lf-accent)]">
                  <tr>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-white">#</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-white">Due date</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-white">Amount</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-white">Paid</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-white">Status</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-white text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="bg-white">
                  {plan.installments.map((item) => (
                    <InstallmentRow key={item.index} item={item} planId={id} plan={plan} canPay={canPay} />
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          {plan.notes ? (
            <Panel className="p-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lf-muted)]">Notes</p>
              <p className="mt-1 text-sm text-[var(--lf-ink)]">{plan.notes}</p>
            </Panel>
          ) : null}
        </div>
      ) : null}
    </RequirePermission>
  );
}
