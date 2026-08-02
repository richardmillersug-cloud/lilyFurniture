"use client";

import { use, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatISO } from "date-fns";
import { serverTimestamp } from "firebase/firestore";
import { RequirePermission } from "@/components/auth/require-auth";
import {
  Alert,
  Field,
  FormActions,
  FormFull,
  FormGrid,
  FormSection,
  PageHeader,
  fieldInputClass,
  bareFormShellClass,
} from "@/components/ui/primitives";
import { useDocument } from "@/hooks/use-document";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { createDocument, updateDocument } from "@/lib/firebase/writes";
import { buildInstallmentSchedule } from "@/lib/installments";
import type {
  InstallmentFrequency,
  OrderSettlementType,
  SalesOrderDoc,
} from "@/types/firestore";

const SETTLEMENT_OPTIONS: {
  key: OrderSettlementType;
  label: string;
  hint: string;
}[] = [
  {
    key: "cash",
    label: "Cash",
    hint: "Full payment now — create payment + receipt",
  },
  {
    key: "installment",
    label: "Installment plan",
    hint: "Schedule payments over time",
  },
  {
    key: "credit",
    label: "On credit",
    hint: "Customer owes the balance — invoice without collecting cash",
  },
];

export default function OrderInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { data: order, loading, error } = useDocument<SalesOrderDoc>(
    COLLECTIONS.sales_orders,
    id,
  );

  const [settlement, setSettlement] = useState<OrderSettlementType>("cash");
  const [downPayment, setDownPayment] = useState(0);
  const [installments, setInstallments] = useState(3);
  const [frequency, setFrequency] = useState<InstallmentFrequency>("monthly");
  const [startDate, setStartDate] = useState(
    formatISO(new Date(), { representation: "date" }),
  );
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const alreadySettled = useMemo(
    () =>
      order?.status === "invoiced" ||
      order?.status === "on_credit" ||
      Boolean(order?.settlementType),
    [order],
  );

  const productionReady = useMemo(() => {
    if (!order) return false;
    if (order.invoiceStatus === "ready_for_invoice") return true;
    const stage = order.workshopStage || order.workshopProgress?.stage || "";
    return (
      stage === "completed" ||
      stage === "ready_for_invoice"
    );
  }, [order]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!order) return;
    setFormError(null);

    if (alreadySettled) {
      setFormError("This order already has an invoice / settlement.");
      return;
    }

    if (!productionReady) {
      setFormError(
        "Workshop has not marked this order ready for invoice yet. Wait until production is completed.",
      );
      return;
    }

    const total = order.grandTotal ?? 0;
    if (total < 0) {
      setFormError("Order total is invalid.");
      return;
    }

    if (settlement === "installment") {
      if (downPayment < 0 || downPayment > total) {
        setFormError("Down payment must be between 0 and the order total.");
        return;
      }
      if (installments < 1) {
        setFormError("Enter at least 1 installment.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const customerId = order.customerId;
      let paymentId: string | undefined;
      let receiptId: string | undefined;
      let installmentPlanId: string | undefined;
      let amountPaid = order.amountPaid ?? 0;
      let nextStatus: SalesOrderDoc["status"] = "invoiced";

      if (settlement === "cash") {
        paymentId = await createDocument(COLLECTIONS.payments, {
          number: `PAY-${Date.now()}`,
          partyType: "customer",
          direction: "in",
          customerId,
          salesOrderId: id,
          branchId: order.branchId || "",
          amount: total,
          method: "cash",
          notes: `Cash settlement for order ${order.number}`,
        });
        receiptId = await createDocument(COLLECTIONS.receipts, {
          number: `RCP-${Date.now()}`,
          paymentId,
          salesOrderId: id,
          customerId,
          branchId: order.branchId || "",
          amount: total,
          issuedAt: serverTimestamp(),
        });
        amountPaid = total;
      }

      if (settlement === "credit") {
        paymentId = await createDocument(COLLECTIONS.payments, {
          number: `PAY-${Date.now()}`,
          partyType: "customer",
          direction: "in",
          customerId,
          salesOrderId: id,
          branchId: order.branchId || "",
          amount: 0,
          method: "other",
          notes: `On credit — order ${order.number}`,
        });
        receiptId = await createDocument(COLLECTIONS.receipts, {
          number: `RCP-${Date.now()}`,
          paymentId,
          salesOrderId: id,
          customerId,
          branchId: order.branchId || "",
          amount: total,
          issuedAt: serverTimestamp(),
        });
        amountPaid = 0;
        nextStatus = "on_credit";
      }

      if (settlement === "installment") {
        const schedule = buildInstallmentSchedule({
          totalAmount: total,
          downPayment,
          numberOfInstallments: installments,
          frequency,
          startDate,
        });

        installmentPlanId = await createDocument(COLLECTIONS.installment_plans, {
          number: `INST-${Date.now()}`,
          partyType: "customer",
          customerId,
          branchId: order.branchId || "",
          referenceType: "sales_order",
          referenceLabel: order.number,
          salesOrderId: id,
          totalAmount: total,
          downPayment,
          numberOfInstallments: installments,
          frequency,
          startDate,
          installments: schedule,
          amountPaid: downPayment,
          status: "active",
          notes: `Installments for order ${order.number}`,
        });

        if (downPayment > 0) {
          paymentId = await createDocument(COLLECTIONS.payments, {
            number: `PAY-${Date.now()}`,
            partyType: "customer",
            direction: "in",
            customerId,
            salesOrderId: id,
            branchId: order.branchId || "",
            amount: downPayment,
            method: "cash",
            installmentPlanId,
            installmentIndex: 0,
            notes: `Down payment for order ${order.number}`,
          });
          receiptId = await createDocument(COLLECTIONS.receipts, {
            number: `RCP-${Date.now()}`,
            paymentId,
            salesOrderId: id,
            customerId,
            branchId: order.branchId || "",
            amount: downPayment,
            issuedAt: serverTimestamp(),
          });
        }

        amountPaid = downPayment;
      }

      await updateDocument(COLLECTIONS.sales_orders, id, {
        status: nextStatus,
        settlementType: settlement,
        amountPaid,
        invoiceStatus: settlement === "credit" ? "on_credit" : "invoiced",
        ...(paymentId ? { paymentId } : {}),
        ...(receiptId ? { receiptId } : {}),
        ...(installmentPlanId ? { installmentPlanId } : {}),
      });

      router.replace(
        receiptId
          ? `/orders/${id}/receipt`
          : installmentPlanId
            ? `/installment-plans/${installmentPlanId}`
            : `/orders/${id}`,
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not create invoice");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RequirePermission permission="payments:write">
      <PageHeader
        title="Create invoice / receipt"
        description={
          order?.number
            ? `Settle order ${order.number} — cash, installment plan, or on credit.`
            : "Choose how this order will be settled."
        }
        backHref="/orders"
        backLabel="Back to Orders"
      />

      {loading ? (
        <p className="text-[var(--lf-muted)]">Loading order…</p>
      ) : null}
      {error ? <Alert variant="error">{error}</Alert> : null}
      {!loading && !order ? (
        <Alert variant="error">Order not found.</Alert>
      ) : null}

      {order ? (
        <form onSubmit={onSubmit} className={bareFormShellClass}>
          <FormSection title="Order summary">
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <p>
                <span className="text-[var(--lf-muted)]">Customer · </span>
                {order.customerSnapshot?.name ||
                  (order.isWalkIn ? "Walk-in" : order.customerId)}
              </p>
              <p>
                <span className="text-[var(--lf-muted)]">Status · </span>
                <span className="capitalize">
                  {(order.status || "").replace(/_/g, " ")}
                </span>
              </p>
              <p>
                <span className="text-[var(--lf-muted)]">Items · </span>
                {order.items?.length ?? 0}
              </p>
              <p className="font-semibold text-[var(--lf-accent)]">
                Total · UGX {(order.grandTotal ?? 0).toLocaleString()}
              </p>
            </div>
          </FormSection>

          {alreadySettled ? (
            <Alert variant="info">
              This order is already settled
              {order.settlementType ? ` (${order.settlementType})` : ""}.{" "}
              <Link href={`/orders/${id}/receipt`} className="underline">
                View receipt
              </Link>
            </Alert>
          ) : !productionReady ? (
            <Alert variant="warning">
              Production is not complete yet. The workshop must mark this order{" "}
              <strong>Ready for Invoice</strong> before you can create an
              invoice.{" "}
              <Link href={`/orders/${id}`} className="underline">
                Back to order
              </Link>
            </Alert>
          ) : (
            <>
              <FormSection
                title="Settlement"
                description="Choose how the customer will pay for this order."
              >
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {SETTLEMENT_OPTIONS.map((opt) => {
                    const active = settlement === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setSettlement(opt.key)}
                        aria-pressed={active}
                        className={`flex flex-col gap-1 rounded-xl border p-3.5 text-left transition-all ${
                          active
                            ? "btn-gradient-warm border-transparent text-white shadow-[var(--shadow-medium)]"
                            : "border-[var(--lf-border)] bg-white hover:border-[var(--lf-accent)]/40"
                        }`}
                      >
                        <span
                          className={`text-sm font-semibold ${
                            active ? "text-white" : "text-[var(--lf-ink)]"
                          }`}
                        >
                          {opt.label}
                        </span>
                        <span
                          className={`text-xs ${
                            active ? "text-white/85" : "text-[var(--lf-muted)]"
                          }`}
                        >
                          {opt.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </FormSection>

              {settlement === "installment" ? (
                <FormSection
                  title="Installment plan"
                  description="Set the down payment and schedule."
                >
                  <FormGrid>
                    <Field label="Down payment">
                      <input
                        type="number"
                        min={0}
                        max={order.grandTotal ?? 0}
                        step="0.01"
                        value={downPayment}
                        onChange={(e) =>
                          setDownPayment(Number(e.target.value) || 0)
                        }
                        className={fieldInputClass()}
                      />
                    </Field>
                    <Field label="Number of installments" required>
                      <input
                        type="number"
                        min={1}
                        value={installments}
                        onChange={(e) =>
                          setInstallments(Math.max(1, Number(e.target.value) || 1))
                        }
                        required
                        className={fieldInputClass()}
                      />
                    </Field>
                    <Field label="Frequency" required>
                      <select
                        value={frequency}
                        onChange={(e) =>
                          setFrequency(e.target.value as InstallmentFrequency)
                        }
                        className={fieldInputClass()}
                      >
                        <option value="weekly">Weekly</option>
                        <option value="biweekly">Biweekly</option>
                        <option value="monthly">Monthly</option>
                      </select>
                    </Field>
                    <Field label="Start date" required>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        required
                        className={fieldInputClass()}
                      />
                    </Field>
                    <FormFull>
                      <p className="text-sm text-[var(--lf-muted)]">
                        Financed amount:{" "}
                        <span className="font-medium text-[var(--lf-ink)]">
                          UGX{" "}
                          {Math.max(
                            (order.grandTotal ?? 0) - downPayment,
                            0,
                          ).toLocaleString()}
                        </span>
                      </p>
                    </FormFull>
                  </FormGrid>
                </FormSection>
              ) : null}

              {formError ? <Alert variant="error">{formError}</Alert> : null}

              <FormActions
                submitting={submitting}
                submitLabel={
                  settlement === "cash"
                    ? "Create cash receipt"
                    : settlement === "credit"
                      ? "Create credit invoice"
                      : "Create installment plan"
                }
                submittingLabel="Creating…"
                cancelHref="/orders"
              />
            </>
          )}
        </form>
      ) : null}
    </RequirePermission>
  );
}
