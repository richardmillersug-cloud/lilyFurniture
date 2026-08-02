"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { RequirePermission } from "@/components/auth/require-auth";
import { useAuth } from "@/components/providers/auth-provider";
import { useCollection } from "@/hooks/use-collection";
import { createDocument } from "@/lib/firebase/writes";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { buildInstallmentSchedule } from "@/lib/installments";
import {
  installmentPlanSchema,
} from "@/lib/validation/installment-plan";
import { zodIssuesToFieldErrors } from "@/lib/validation/helpers";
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
import type {
  BranchDoc,
  CustomerDoc,
  PartyType,
  SupplierDoc,
} from "@/types/firestore";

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

export default function NewInstallmentPlanPage() {
  const router = useRouter();
  const { can } = useAuth();
  const [partyType, setPartyType] = useState<PartyType>("customer");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const { docs: customers } = useCollection<CustomerDoc>(COLLECTIONS.customers, {
    orderByField: "name",
    enabled: partyType === "customer" && can("customers:read"),
  });
  const { docs: suppliers } = useCollection<SupplierDoc>(COLLECTIONS.suppliers, {
    orderByField: "name",
    enabled: partyType === "supplier" && can("suppliers:read"),
  });
  const { docs: branches } = useCollection<BranchDoc>(COLLECTIONS.branches, {
    orderByField: "name",
    enabled: can("branches:read"),
  });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});

    const form = new FormData(event.currentTarget);
    const raw = { ...Object.fromEntries(form.entries()), partyType };
    const result = installmentPlanSchema.safeParse(raw);

    if (!result.success) {
      setFieldErrors(zodIssuesToFieldErrors(result.error.issues));
      setError("Please fix the highlighted fields and try again.");
      return;
    }

    setSubmitting(true);
    try {
      const data = result.data;
      const installments = buildInstallmentSchedule({
        totalAmount: data.totalAmount,
        downPayment: data.downPayment,
        numberOfInstallments: data.numberOfInstallments,
        frequency: data.frequency,
        startDate: data.startDate,
      });

      const planId = await createDocument(COLLECTIONS.installment_plans, {
        number: data.number || `INST-${Date.now()}`,
        partyType: data.partyType,
        customerId: data.partyType === "customer" ? data.customerId : "",
        supplierId: data.partyType === "supplier" ? data.supplierId : "",
        branchId: data.branchId,
        referenceType: data.referenceType,
        referenceLabel: data.referenceLabel ?? "",
        totalAmount: data.totalAmount,
        downPayment: data.downPayment,
        numberOfInstallments: data.numberOfInstallments,
        frequency: data.frequency,
        startDate: data.startDate,
        installments,
        amountPaid: data.downPayment,
        status: "active",
        notes: data.notes ?? "",
      });

      if (data.downPayment > 0) {
        const downMethod = String(form.get("downPaymentMethod") ?? "cash");
        await createDocument(COLLECTIONS.payments, {
          number: `PAY-${Date.now()}`,
          partyType: data.partyType,
          direction: data.partyType === "customer" ? "in" : "out",
          customerId: data.partyType === "customer" ? data.customerId : "",
          supplierId: data.partyType === "supplier" ? data.supplierId : "",
          branchId: data.branchId,
          amount: data.downPayment,
          method: downMethod,
          installmentPlanId: planId,
          notes: `Down payment for installment plan ${data.number || planId}`,
        });
      }

      router.replace(`/installment-plans/${planId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RequirePermission permission="installment_plans:write">
      <PageHeader
        title="New installment plan"
        description="Split a customer receivable or supplier payable into a scheduled series of payments."
        backHref="/installment-plans"
        backLabel="Back to Installment plans"
      />
      <form onSubmit={onSubmit} className={bareFormShellClass}>
        <FormSection title="Plan for" description="Customer receivable or supplier payable.">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(["customer", "supplier"] as PartyType[]).map((opt) => {
              const active = partyType === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setPartyType(opt)}
                  aria-pressed={active}
                  className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all duration-200 ${
                    active
                      ? "btn-gradient-warm border-transparent text-white shadow-[var(--shadow-medium)]"
                      : "border-[var(--lf-border)] bg-white hover:border-[var(--lf-accent)]/40 hover:shadow-[var(--shadow-soft)]"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                      active ? "border-white bg-white/20" : "border-[var(--lf-border-strong)] bg-white"
                    }`}
                  >
                    {active ? (
                      <svg className="h-3 w-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                      </svg>
                    ) : null}
                  </span>
                  <span className={`text-sm font-semibold ${active ? "text-white" : "text-[var(--lf-ink)]"}`}>
                    {opt === "customer" ? "Customer (receivable)" : "Supplier (payable)"}
                  </span>
                </button>
              );
            })}
          </div>
        </FormSection>

        <FormSection title="Party & reference">
          <FormGrid>
            <Field label="Plan number" hint="Leave blank to auto-generate" error={fieldErrors.number}>
              <input name="number" className={fieldInputClass(fieldErrors.number)} />
            </Field>
            <Field label="Branch" required error={fieldErrors.branchId}>
              <select name="branchId" className={fieldInputClass(fieldErrors.branchId)} defaultValue="">
                <option value="" disabled>
                  Select a branch
                </option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
            {partyType === "customer" ? (
              <FormFull>
                <Field label="Customer" required error={fieldErrors.customerId}>
                  <select name="customerId" className={fieldInputClass(fieldErrors.customerId)} defaultValue="">
                    <option value="" disabled>
                      Select a customer
                    </option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </FormFull>
            ) : (
              <FormFull>
                <Field label="Supplier" required error={fieldErrors.supplierId}>
                  <select name="supplierId" className={fieldInputClass(fieldErrors.supplierId)} defaultValue="">
                    <option value="" disabled>
                      Select a supplier
                    </option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </FormFull>
            )}
            <Field label="Reference type" required error={fieldErrors.referenceType}>
              <select name="referenceType" className={fieldInputClass(fieldErrors.referenceType)} defaultValue="sales_order">
                <option value="sales_order">Sales order</option>
                <option value="purchase">Purchase / restock</option>
                <option value="other">Other</option>
              </select>
            </Field>
            <Field
              label="Reference label"
              hint="e.g. order number or invoice"
              error={fieldErrors.referenceLabel}
            >
              <input name="referenceLabel" className={fieldInputClass(fieldErrors.referenceLabel)} />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Schedule" description="Total, deposit, installment count, and frequency.">
          <FormGrid>
            <Field label="Total amount" required error={fieldErrors.totalAmount}>
              <input
                name="totalAmount"
                type="number"
                min={0}
                step="0.01"
                required
                className={fieldInputClass(fieldErrors.totalAmount)}
              />
            </Field>
            <Field
              label="Down payment"
              hint="Optional — recorded as an immediate payment"
              error={fieldErrors.downPayment}
            >
              <input
                name="downPayment"
                type="number"
                min={0}
                step="0.01"
                defaultValue={0}
                className={fieldInputClass(fieldErrors.downPayment)}
              />
            </Field>
            <Field label="Down payment method" hint="Used only if a down payment is entered">
              <select name="downPaymentMethod" className={fieldInputClass()} defaultValue="cash">
                {Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Number of installments" required error={fieldErrors.numberOfInstallments}>
              <input
                name="numberOfInstallments"
                type="number"
                min={1}
                step="1"
                defaultValue={3}
                required
                className={fieldInputClass(fieldErrors.numberOfInstallments)}
              />
            </Field>
            <Field label="Frequency" required error={fieldErrors.frequency}>
              <select name="frequency" className={fieldInputClass(fieldErrors.frequency)} defaultValue="monthly">
                <option value="weekly">Weekly</option>
                <option value="biweekly">Every 2 weeks</option>
                <option value="monthly">Monthly</option>
              </select>
            </Field>
            <Field label="Start date" required error={fieldErrors.startDate}>
              <input
                name="startDate"
                type="date"
                required
                defaultValue={new Date().toISOString().slice(0, 10)}
                className={fieldInputClass(fieldErrors.startDate)}
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection title="Notes">
          <Field label="Notes" error={fieldErrors.notes}>
            <textarea name="notes" rows={3} className={fieldInputClass(fieldErrors.notes)} />
          </Field>
        </FormSection>

        {error ? <Alert variant="error">{error}</Alert> : null}

        <FormActions
          submitting={submitting}
          submitLabel="Create plan"
          submittingLabel="Saving…"
          cancelHref="/installment-plans"
        />
      </form>
    </RequirePermission>
  );
}
