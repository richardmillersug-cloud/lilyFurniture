"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CreateFormPage, useFieldError } from "@/components/modules/create-form-page";
import { Field, FormFull, FormGrid, FormSection, fieldInputClass } from "@/components/ui/primitives";
import { useAuth } from "@/components/providers/auth-provider";
import { useCollection } from "@/hooks/use-collection";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { applyPaymentToOrder } from "@/lib/orders/deposit";
import { linkPaymentToSaleReceipt } from "@/lib/payments/link-sale-receipt";
import { paymentSchema } from "@/lib/validation/payment";
import type {
  BranchDoc,
  CustomerDoc,
  InstallmentPlanDoc,
  PartyType,
  ReceiptDoc,
  SalesOrderDoc,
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

function PartyToggle({
  partyType,
  onChange,
}: {
  partyType: PartyType;
  onChange: (party: PartyType) => void;
}) {
  const options: { key: PartyType; label: string; hint: string }[] = [
    { key: "customer", label: "Customer payment", hint: "Money received (in)" },
    { key: "supplier", label: "Supplier payment", hint: "Money paid out (out)" },
  ];

  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      <input type="hidden" name="partyType" value={partyType} />
      {options.map((opt) => {
        const active = partyType === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            onClick={() => onChange(opt.key)}
            aria-pressed={active}
            className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all duration-200 ${
              active
                ? "btn-gradient-warm border-transparent text-white shadow-[var(--shadow-medium)]"
                : "border-[var(--lf-border)] bg-[var(--lf-cream)] hover:border-[var(--lf-accent-dark)] hover:shadow-[var(--shadow-soft)]"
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
            <span className="min-w-0 flex-1">
              <span className={`block text-sm font-semibold ${active ? "text-white" : "text-[var(--lf-ink)]"}`}>
                {opt.label}
              </span>
              <span className={`block text-xs ${active ? "text-white/85" : "text-[var(--lf-muted)]"}`}>
                {opt.hint}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function PaymentFields({
  partyType,
  onPartyChange,
  defaultSalesOrderId,
  defaultCustomerId,
  defaultSupplierId,
  defaultPurchaseReference,
  defaultInvoiceNumber,
}: {
  partyType: PartyType;
  onPartyChange: (party: PartyType) => void;
  defaultSalesOrderId?: string;
  defaultCustomerId?: string;
  defaultSupplierId?: string;
  defaultPurchaseReference?: string;
  defaultInvoiceNumber?: string;
}) {
  const numberError = useFieldError("number");
  const customerIdError = useFieldError("customerId");
  const salesOrderIdError = useFieldError("salesOrderId");
  const invoiceNumberError = useFieldError("invoiceNumber");
  const supplierIdError = useFieldError("supplierId");
  const purchaseReferenceError = useFieldError("purchaseReference");
  const branchIdError = useFieldError("branchId");
  const amountError = useFieldError("amount");
  const methodError = useFieldError("method");
  const referenceError = useFieldError("reference");
  const installmentPlanIdError = useFieldError("installmentPlanId");
  const notesError = useFieldError("notes");

  const { can } = useAuth();

  const { docs: customers } = useCollection<CustomerDoc>(COLLECTIONS.customers, {
    orderByField: "name",
    enabled: partyType === "customer" && can("customers:read"),
  });
  const { docs: suppliers } = useCollection<SupplierDoc>(COLLECTIONS.suppliers, {
    orderByField: "name",
    enabled: partyType === "supplier" && can("suppliers:read"),
  });
  const { docs: salesOrders } = useCollection<SalesOrderDoc>(COLLECTIONS.sales_orders, {
    enabled: partyType === "customer" && can("sales_orders:read"),
  });
  const { docs: branches } = useCollection<BranchDoc>(COLLECTIONS.branches, {
    orderByField: "name",
    enabled: can("branches:read"),
  });
  const { docs: installmentPlans } = useCollection<InstallmentPlanDoc>(
    COLLECTIONS.installment_plans,
    { limit: 100, enabled: can("installment_plans:read") },
  );

  const relevantPlans = installmentPlans.filter((p) => p.partyType === partyType && p.status === "active");
  const [selectedOrderId, setSelectedOrderId] = useState(defaultSalesOrderId || "");
  const selectedOrder = salesOrders.find((o) => o.id === selectedOrderId);

  return (
    <>
      <FormSection title="Direction" description="Customer receivable or supplier payable.">
        <PartyToggle partyType={partyType} onChange={onPartyChange} />
      </FormSection>

      <FormSection title="Party & branch" description="Who this payment is for and where it was handled.">
        <FormGrid>
          <Field label="Payment number" hint="Leave blank to auto-generate" error={numberError}>
            <input name="number" className={fieldInputClass(numberError)} />
          </Field>
          <Field label="Branch" required error={branchIdError}>
            <select name="branchId" className={fieldInputClass(branchIdError)} defaultValue="">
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
            <>
              <Field label="Customer" required error={customerIdError}>
                <select
                  name="customerId"
                  className={fieldInputClass(customerIdError)}
                  defaultValue={defaultCustomerId || ""}
                >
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
              <Field label="Order number" hint="Optional — link to a sales order" error={salesOrderIdError}>
                <select
                  name="salesOrderId"
                  className={fieldInputClass(salesOrderIdError)}
                  value={selectedOrderId}
                  onChange={(e) => setSelectedOrderId(e.target.value)}
                >
                  <option value="">No order</option>
                  {salesOrders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.number || o.id} — {(o.grandTotal ?? 0).toLocaleString()}
                      {(o.amountPaid ?? 0) <= 0 ? " · pending deposit" : ""}
                    </option>
                  ))}
                </select>
              </Field>
              {selectedOrder ? (
                <Field label="Selected order">
                  <input
                    readOnly
                    value={selectedOrder.number || selectedOrder.id}
                    className={fieldInputClass()}
                  />
                </Field>
              ) : null}
              <Field
                label="Invoice / receipt number"
                hint="Shared across Payment 1, 2, … for the same sale"
                error={invoiceNumberError}
              >
                <input
                  name="invoiceNumber"
                  defaultValue={defaultInvoiceNumber || ""}
                  placeholder="Auto from sale receipt when linked"
                  className={fieldInputClass(invoiceNumberError)}
                />
              </Field>
            </>
          ) : (
            <>
              <Field label="Supplier" required error={supplierIdError}>
                <select
                  name="supplierId"
                  className={fieldInputClass(supplierIdError)}
                  defaultValue={defaultSupplierId || ""}
                >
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
              <Field
                label="Purchase / invoice reference"
                hint="Supplier invoice, delivery note, or PO number"
                error={purchaseReferenceError}
              >
                <input
                  name="purchaseReference"
                  defaultValue={defaultPurchaseReference || ""}
                  className={fieldInputClass(purchaseReferenceError)}
                />
              </Field>
            </>
          )}
        </FormGrid>
      </FormSection>

      <FormSection title="Amount & method">
        <FormGrid>
          <Field label="Amount" required error={amountError}>
            <input name="amount" type="number" min={0} step="0.01" required className={fieldInputClass(amountError)} />
          </Field>
          <Field label="Payment method" required error={methodError}>
            <select name="method" className={fieldInputClass(methodError)} defaultValue="cash">
              {Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <FormFull>
            <Field
              label="Installment plan"
              hint="Optional — record against an active schedule"
              error={installmentPlanIdError}
            >
              <select name="installmentPlanId" className={fieldInputClass(installmentPlanIdError)} defaultValue="">
                <option value="">No installment plan</option>
                {relevantPlans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.number} — balance {(p.totalAmount - p.amountPaid).toLocaleString()}
                  </option>
                ))}
              </select>
            </Field>
          </FormFull>
          <Field label="Reference" hint="Transaction ID, cheque number, etc." error={referenceError}>
            <input name="reference" className={fieldInputClass(referenceError)} />
          </Field>
          <Field label="Notes" error={notesError}>
            <textarea name="notes" rows={2} className={fieldInputClass(notesError)} />
          </Field>
        </FormGrid>
      </FormSection>
    </>
  );
}

export default function NewPaymentPage() {
  const searchParams = useSearchParams();
  const { user, profile, can } = useAuth();
  const defaultSalesOrderId = searchParams.get("orderId") || "";
  const defaultCustomerId = searchParams.get("customerId") || "";
  const defaultSupplierId = searchParams.get("supplierId") || "";
  const defaultPurchaseReference = searchParams.get("purchaseReference") || "";
  const partyParam = searchParams.get("party");
  const [partyType, setPartyType] = useState<PartyType>(
    partyParam === "supplier" || defaultSupplierId ? "supplier" : "customer",
  );

  const { docs: salesOrders } = useCollection<SalesOrderDoc>(
    COLLECTIONS.sales_orders,
    { enabled: can("sales_orders:read") },
  );
  const { docs: customers } = useCollection<CustomerDoc>(COLLECTIONS.customers, {
    enabled: can("customers:read"),
    orderByField: "name",
  });
  const { docs: suppliers } = useCollection<SupplierDoc>(COLLECTIONS.suppliers, {
    enabled: can("suppliers:read"),
    orderByField: "name",
  });
  const { docs: receipts } = useCollection<ReceiptDoc>(COLLECTIONS.receipts, {
    enabled: can("receipts:read"),
    limit: 500,
  });

  const linkedOrder = useMemo(
    () => salesOrders.find((o) => o.id === defaultSalesOrderId),
    [salesOrders, defaultSalesOrderId],
  );

  const receiptNumberByOrderId = useMemo(() => {
    const map = new Map<string, string>();
    const sorted = [...receipts].sort((a, b) => {
      const am =
        a.issuedAt &&
        typeof (a.issuedAt as { toMillis?: () => number }).toMillis === "function"
          ? (a.issuedAt as { toMillis: () => number }).toMillis()
          : 0;
      const bm =
        b.issuedAt &&
        typeof (b.issuedAt as { toMillis?: () => number }).toMillis === "function"
          ? (b.issuedAt as { toMillis: () => number }).toMillis()
          : 0;
      return am - bm;
    });
    for (const r of sorted) {
      if (r.salesOrderId && !map.has(r.salesOrderId)) {
        map.set(r.salesOrderId, r.number);
      }
    }
    return map;
  }, [receipts]);

  const prefillCustomerId =
    defaultCustomerId || linkedOrder?.customerId || "";
  const prefillInvoiceNumber =
    (defaultSalesOrderId &&
      receiptNumberByOrderId.get(defaultSalesOrderId)) ||
    "";

  return (
    <CreateFormPage
      title={defaultSalesOrderId ? "Record deposit" : "Record payment"}
      description={
        defaultSalesOrderId
          ? "Take a deposit on this order. Once deposited, the order is released to the workshop."
          : "Capture a payment received from a customer or paid out to a supplier. Financial records are immutable once saved."
      }
      permission="payments:write"
      collectionName={COLLECTIONS.payments}
      successHref={(id) =>
        defaultSalesOrderId
          ? `/orders/${defaultSalesOrderId}`
          : `/payments/${id}`
      }
      cancelHref={
        defaultSalesOrderId ? `/orders/${defaultSalesOrderId}` : "/payments"
      }
      schema={paymentSchema}
      submitLabel={defaultSalesOrderId ? "Record deposit" : "Record payment"}
      buildData={(form) => {
        const customerId =
          partyType === "customer" ? String(form.get("customerId") ?? "") : "";
        const salesOrderId =
          partyType === "customer" ? String(form.get("salesOrderId") ?? "") : "";
        const supplierId =
          partyType === "supplier" ? String(form.get("supplierId") ?? "") : "";
        const invoiceFromForm =
          partyType === "customer"
            ? String(form.get("invoiceNumber") ?? "").trim()
            : "";
        const order = salesOrderId
          ? salesOrders.find((o) => o.id === salesOrderId)
          : undefined;
        const customer = customerId
          ? customers.find((c) => c.id === customerId)
          : undefined;
        const supplier = supplierId
          ? suppliers.find((s) => s.id === supplierId)
          : undefined;
        const customerName =
          customer?.name ||
          order?.customerSnapshot?.name ||
          (order?.isWalkIn ? "Walk-in" : "") ||
          "";
        const orderNumber = order?.number || "";
        const invoiceNumber =
          invoiceFromForm ||
          (salesOrderId ? receiptNumberByOrderId.get(salesOrderId) || "" : "");

        return {
          number: String(form.get("number") ?? `PAY-${Date.now()}`),
          partyType,
          direction: partyType === "customer" ? "in" : "out",
          customerId,
          ...(customerName ? { customerName } : {}),
          salesOrderId,
          ...(orderNumber ? { orderNumber } : {}),
          ...(invoiceNumber ? { invoiceNumber } : {}),
          supplierId,
          ...(supplier?.name ? { supplierName: supplier.name } : {}),
          purchaseReference:
            partyType === "supplier"
              ? String(form.get("purchaseReference") ?? "")
              : "",
          branchId: String(form.get("branchId") ?? ""),
          amount: Number(form.get("amount") ?? 0),
          method: String(form.get("method") ?? "cash"),
          reference: String(form.get("reference") ?? ""),
          installmentPlanId: String(form.get("installmentPlanId") ?? ""),
          notes: String(form.get("notes") ?? ""),
        };
      }}
      afterCreate={async (paymentId, data) => {
        if (data.partyType !== "customer") return;
        const orderId = String(data.salesOrderId ?? "");
        const amount = Number(data.amount ?? 0);
        if (!orderId || amount <= 0) return;
        await applyPaymentToOrder({
          orderId,
          amount,
          paymentId,
          actorId: user?.uid,
          actorName: profile?.displayName || user?.email || "Cashier",
        });
        const order = salesOrders.find((o) => o.id === orderId);
        await linkPaymentToSaleReceipt({
          paymentId,
          orderId,
          customerId: String(data.customerId || order?.customerId || ""),
          branchId: String(data.branchId || order?.branchId || ""),
          amount,
          existingInvoiceNumber: String(data.invoiceNumber || ""),
          orderReceiptId: order?.receiptId,
        });
      }}
    >
      <PaymentFields
        partyType={partyType}
        onPartyChange={setPartyType}
        defaultSalesOrderId={defaultSalesOrderId}
        defaultCustomerId={prefillCustomerId}
        defaultSupplierId={defaultSupplierId}
        defaultPurchaseReference={defaultPurchaseReference}
        defaultInvoiceNumber={prefillInvoiceNumber}
      />
    </CreateFormPage>
  );
}
