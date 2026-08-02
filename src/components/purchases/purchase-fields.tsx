"use client";

import { useMemo, useState } from "react";
import { useFieldError } from "@/components/modules/create-form-page";
import { useAuth } from "@/components/providers/auth-provider";
import { useCollection } from "@/hooks/use-collection";
import { EntitySelect } from "@/components/ui/entity-select";
import {
  Field,
  FormFull,
  FormGrid,
  FormSection,
  fieldInputClass,
} from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { RAW_MATERIAL_UNITS } from "@/lib/categories/default-workshop-categories";
import {
  formatMoney,
  resolvePurchaseItems,
} from "@/lib/validation/purchase";
import { resolveProductKind } from "@/lib/validation/product";
import { paymentMethodValues } from "@/lib/validation/payment";
import type {
  ProductDoc,
  PurchaseDoc,
  PurchaseItemKind,
  PurchaseLineItem,
} from "@/types/firestore";

type DraftLine = {
  key: string;
  itemKind: PurchaseItemKind;
  productId: string;
  itemName: string;
  itemSku: string;
  unit: string;
  quantity: string;
  unitCost: string;
};

function newDraftLine(seed?: Partial<PurchaseLineItem>): DraftLine {
  return {
    key: crypto.randomUUID(),
    itemKind: seed?.itemKind ?? "raw_material",
    productId: seed?.productId ?? "",
    itemName: seed?.itemName ?? "",
    itemSku: seed?.itemSku ?? "",
    unit: seed?.unit ?? "PCS",
    quantity: seed?.quantity != null ? String(seed.quantity) : "",
    unitCost: seed?.unitCost != null ? String(seed.unitCost) : "",
  };
}

const METHOD_LABELS: Record<(typeof paymentMethodValues)[number], string> = {
  cash: "Cash",
  card: "Card",
  bank_transfer: "Bank transfer",
  mobile_money: "Mobile money",
  cheque: "Cheque",
  online_payment: "Online payment",
  credit_note: "Credit note",
  other: "Other",
};

export type PurchaseFormDefaults = Partial<PurchaseDoc>;

export function PurchaseFields({
  defaults,
  /** When true, hides finished-good option and focuses on Workshop materials. */
  rawMaterialsOnly = false,
  /** Show optional supplier payment section (create flow only). */
  showPayment = true,
}: {
  defaults?: PurchaseFormDefaults;
  rawMaterialsOnly?: boolean;
  showPayment?: boolean;
}) {
  const { can } = useAuth();
  const canRecordPayment = showPayment && can("payments:write");
  const supplierIdError = useFieldError("supplierId");
  const itemsError = useFieldError("itemsJson");
  const amountPaidError = useFieldError("amountPaid");

  const [currency, setCurrency] = useState(defaults?.currency ?? "UGX");
  const [recordPayment, setRecordPayment] = useState(true);
  const [amountPaid, setAmountPaid] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<(typeof paymentMethodValues)[number]>("cash");
  const [lines, setLines] = useState<DraftLine[]>(() => {
    const existing = resolvePurchaseItems(defaults);
    if (existing.length) return existing.map((item) => newDraftLine(item));
    return [newDraftLine({ itemKind: "raw_material" })];
  });

  const { docs: products } = useCollection<ProductDoc>(COLLECTIONS.products, {
    enabled: can("products:read"),
    orderByField: "name",
    limit: 500,
  });

  const workshopProducts = useMemo(
    () =>
      products.filter(
        (p) =>
          resolveProductKind(p) === "raw_material" && p.isActive !== false,
      ),
    [products],
  );
  const stockProducts = useMemo(
    () =>
      products.filter(
        (p) =>
          resolveProductKind(p) === "finished_product" && p.isActive !== false,
      ),
    [products],
  );

  const invoiceTotal = useMemo(() => {
    return lines.reduce((sum, line) => {
      const q = Number(line.quantity) || 0;
      const c = Number(line.unitCost) || 0;
      return sum + q * c;
    }, 0);
  }, [lines]);

  /** Valid lines ready to persist (hidden JSON for the form). */
  const itemsPayload = useMemo(() => {
    const items: PurchaseLineItem[] = [];
    for (const line of lines) {
      const quantity = Number(line.quantity) || 0;
      const unitCost = Number(line.unitCost) || 0;
      const isFinished = line.itemKind === "finished_product";
      const catalog = isFinished ? stockProducts : workshopProducts;
      const product = catalog.find((p) => p.id === line.productId);
      const itemName = product?.name ?? line.itemName.trim();
      if (!itemName || quantity <= 0) continue;
      items.push({
        itemKind: line.itemKind,
        ...(line.productId ? { productId: line.productId } : {}),
        itemName,
        itemSku: product?.sku ?? line.itemSku.trim(),
        unit: isFinished
          ? "pcs"
          : line.unit.trim() || product?.unit || "PCS",
        quantity,
        unitCost,
        lineTotal: quantity * unitCost,
      });
    }
    return items;
  }, [lines, workshopProducts, stockProducts]);

  function updateLine(key: string, patch: Partial<DraftLine>) {
    setLines((prev) =>
      prev.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    );
  }

  function addLine() {
    setLines((prev) => [...prev, newDraftLine()]);
  }

  function removeLine(key: string) {
    setLines((prev) =>
      prev.length <= 1 ? prev : prev.filter((l) => l.key !== key),
    );
  }

  function applyCatalogProduct(
    key: string,
    productId: string,
    kind: PurchaseItemKind,
  ) {
    const catalog =
      kind === "finished_product" ? stockProducts : workshopProducts;
    const product = catalog.find((p) => p.id === productId);
    updateLine(key, {
      productId,
      itemName: product?.name ?? "",
      itemSku: product?.sku ?? "",
      unit: product?.unit || (kind === "raw_material" ? "PCS" : "pcs"),
      unitCost:
        product?.costPrice != null && product.costPrice > 0
          ? String(product.costPrice)
          : "",
    });
  }

  return (
    <>
      <input
        type="hidden"
        name="itemsJson"
        value={JSON.stringify(itemsPayload)}
        readOnly
      />
      <input
        type="hidden"
        name="recordPayment"
        value={recordPayment && canRecordPayment ? "true" : "false"}
        readOnly
      />

      <FormSection
        title="Supplier & invoice"
        description="Who supplied the raw materials and the invoice / receipt reference."
      >
        <FormGrid>
          <Field label="Supplier" required error={supplierIdError}>
            <EntitySelect
              name="supplierId"
              collectionName={COLLECTIONS.suppliers}
              permission="suppliers:read"
              placeholder="Select a supplier"
              required
              error={supplierIdError}
              defaultValue={defaults?.supplierId ?? ""}
            />
          </Field>
          <Field label="Branch">
            <EntitySelect
              name="branchId"
              collectionName={COLLECTIONS.branches}
              permission="branches:read"
              placeholder="Branch (optional)"
              allowEmpty
              emptyLabel="No branch"
              defaultValue={defaults?.branchId ?? ""}
            />
          </Field>
          <Field label="Invoice / PO reference" hint="Supplier invoice number">
            <input
              name="reference"
              defaultValue={defaults?.reference ?? ""}
              placeholder="e.g. INV-2025-014"
              className={fieldInputClass()}
            />
          </Field>
          <Field label="Purchase date">
            <input
              name="purchaseDate"
              type="date"
              defaultValue={defaults?.purchaseDate ?? ""}
              className={fieldInputClass()}
            />
          </Field>
          <Field label="Currency">
            <input
              name="currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className={fieldInputClass()}
            />
          </Field>
          <Field label="Status">
            <select
              name="status"
              defaultValue={defaults?.status ?? "received"}
              className={fieldInputClass()}
            >
              <option value="ordered">Ordered</option>
              <option value="received">Received</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </Field>
        </FormGrid>
      </FormSection>

      <FormSection
        title="Items bought"
        description="Add Workshop raw materials from the catalog, or type a custom name."
      >
        {itemsError ? (
          <p className="mb-3 text-sm text-red-700">{itemsError}</p>
        ) : null}

        <div className="space-y-4">
          {lines.map((line, index) => {
            const isFinished = line.itemKind === "finished_product";
            const catalog = isFinished ? stockProducts : workshopProducts;
            const lineTotal =
              (Number(line.quantity) || 0) * (Number(line.unitCost) || 0);
            return (
              <div
                key={line.key}
                className="rounded-xl border border-[var(--lf-border)] bg-[var(--lf-cream)] p-4"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-[var(--lf-ink)]">
                    Item {index + 1}
                  </p>
                  {lines.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => removeLine(line.key)}
                      className="text-xs font-medium text-red-700 hover:underline"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>

                <FormGrid>
                  {!rawMaterialsOnly ? (
                    <Field label="Item type" required>
                      <select
                        value={line.itemKind}
                        onChange={(e) =>
                          updateLine(line.key, {
                            itemKind: e.target.value as PurchaseItemKind,
                            productId: "",
                            itemName: "",
                            itemSku: "",
                          })
                        }
                        className={fieldInputClass()}
                      >
                        <option value="raw_material">Raw material</option>
                        <option value="finished_product">Finished good</option>
                      </select>
                    </Field>
                  ) : (
                    <input
                      type="hidden"
                      value="raw_material"
                      readOnly
                      aria-hidden
                    />
                  )}

                  <Field
                    label={isFinished ? "Finished good" : "Workshop material"}
                    hint={
                      isFinished
                        ? undefined
                        : "Pick from Workshop catalog, or leave blank and type a name"
                    }
                  >
                    <select
                      value={line.productId}
                      onChange={(e) =>
                        applyCatalogProduct(
                          line.key,
                          e.target.value,
                          line.itemKind,
                        )
                      }
                      className={fieldInputClass()}
                    >
                      <option value="">
                        {isFinished
                          ? "Select a finished good…"
                          : "Select from Workshop… (or type below)"}
                      </option>
                      {catalog.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                          {p.sku ? ` — ${p.sku}` : ""}
                        </option>
                      ))}
                    </select>
                  </Field>

                  {!isFinished && !line.productId ? (
                    <Field label="Material name" required>
                      <input
                        value={line.itemName}
                        onChange={(e) =>
                          updateLine(line.key, { itemName: e.target.value })
                        }
                        placeholder="e.g. Oak timber, foam sheets"
                        className={fieldInputClass()}
                      />
                    </Field>
                  ) : null}

                  {!isFinished ? (
                    <>
                      {!line.productId ? (
                        <Field label="Code / SKU">
                          <input
                            value={line.itemSku}
                            onChange={(e) =>
                              updateLine(line.key, { itemSku: e.target.value })
                            }
                            placeholder="e.g. RM-OAK-01"
                            className={fieldInputClass()}
                          />
                        </Field>
                      ) : null}
                      <Field label="Unit">
                        <select
                          value={line.unit}
                          onChange={(e) =>
                            updateLine(line.key, { unit: e.target.value })
                          }
                          className={fieldInputClass()}
                        >
                          {RAW_MATERIAL_UNITS.map((u) => (
                            <option key={u.value} value={u.value}>
                              {u.label}
                            </option>
                          ))}
                          {line.unit &&
                          !RAW_MATERIAL_UNITS.some(
                            (u) => u.value === line.unit,
                          ) ? (
                            <option value={line.unit}>{line.unit}</option>
                          ) : null}
                        </select>
                      </Field>
                    </>
                  ) : null}

                  <Field label="Quantity" required>
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={line.quantity}
                      onChange={(e) =>
                        updateLine(line.key, { quantity: e.target.value })
                      }
                      placeholder="0"
                      className={fieldInputClass()}
                    />
                  </Field>
                  <Field label="Unit cost" required>
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={line.unitCost}
                      onChange={(e) =>
                        updateLine(line.key, { unitCost: e.target.value })
                      }
                      placeholder="0"
                      className={fieldInputClass()}
                    />
                  </Field>
                  <Field label="Line total">
                    <input
                      readOnly
                      value={formatMoney(lineTotal, currency)}
                      className={fieldInputClass()}
                    />
                  </Field>
                </FormGrid>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={addLine}
          className="mt-4 inline-flex items-center gap-2 rounded-lg border border-dashed border-[var(--lf-accent)]/50 bg-[var(--lf-accent)]/5 px-4 py-2.5 text-sm font-medium text-[var(--lf-accent)] transition hover:bg-[var(--lf-accent)]/10"
        >
          <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 6v12m6-6H6"
            />
          </svg>
          Add another item
        </button>

        <p className="mt-4 text-sm font-medium text-[var(--lf-ink)]">
          Invoice total:{" "}
          <span className="text-[var(--lf-accent)]">
            {formatMoney(invoiceTotal, currency)}
          </span>
          <span className="ml-2 font-normal text-[var(--lf-muted)]">
            ({itemsPayload.length} line
            {itemsPayload.length === 1 ? "" : "s"})
          </span>
        </p>
      </FormSection>

      {canRecordPayment ? (
        <FormSection
          title="Payment to supplier"
          description="Optionally record money paid for this purchase (creates a supplier payment)."
        >
          <label className="mb-4 flex items-center gap-2 text-sm text-[var(--lf-ink)]">
            <input
              type="checkbox"
              checked={recordPayment}
              onChange={(e) => {
                setRecordPayment(e.target.checked);
                if (
                  e.target.checked &&
                  !amountPaid &&
                  invoiceTotal > 0
                ) {
                  setAmountPaid(String(invoiceTotal));
                }
              }}
              className="h-4 w-4 rounded border-[var(--lf-border)]"
            />
            Record payment now
          </label>

          {recordPayment ? (
            <FormGrid>
              <Field
                label="Amount paid"
                required
                error={amountPaidError}
                hint={`Invoice total ${formatMoney(invoiceTotal, currency)}`}
              >
                <input
                  name="amountPaid"
                  type="number"
                  min={0}
                  step="1"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                  placeholder={String(invoiceTotal || 0)}
                  className={fieldInputClass(amountPaidError)}
                />
              </Field>
              <Field label="Payment method" required>
                <select
                  name="paymentMethod"
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(
                      e.target.value as (typeof paymentMethodValues)[number],
                    )
                  }
                  className={fieldInputClass()}
                >
                  {paymentMethodValues.map((m) => (
                    <option key={m} value={m}>
                      {METHOD_LABELS[m]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Payment reference" hint="Optional bank / MoMo ref">
                <input
                  name="paymentReference"
                  placeholder="e.g. TXN-8821"
                  className={fieldInputClass()}
                />
              </Field>
            </FormGrid>
          ) : null}
        </FormSection>
      ) : null}

      <FormSection title="Notes">
        <FormFull>
          <Field label="Notes">
            <textarea
              name="notes"
              rows={3}
              defaultValue={defaults?.notes ?? ""}
              className={fieldInputClass()}
            />
          </Field>
        </FormFull>
      </FormSection>
    </>
  );
}

/** Builds a multi-line purchase payload from the form. */
export function buildPurchaseFormData(form: FormData): Record<string, unknown> {
  let items: PurchaseLineItem[] = [];
  try {
    const raw = String(form.get("itemsJson") ?? "[]");
    const parsed = JSON.parse(raw) as PurchaseLineItem[];
    if (Array.isArray(parsed)) items = parsed;
  } catch {
    items = [];
  }

  if (!items.length) {
    throw new Error(
      "Add at least one valid line item from the supplier invoice.",
    );
  }

  const totalCost = items.reduce((sum, item) => sum + (item.lineTotal || 0), 0);
  const branchId = String(form.get("branchId") ?? "").trim();
  const first = items[0];

  return {
    supplierId: String(form.get("supplierId") ?? ""),
    items,
    totalCost,
    currency: String(form.get("currency") ?? "UGX"),
    status: String(form.get("status") ?? "received"),
    reference: String(form.get("reference") ?? "").trim(),
    purchaseDate: String(form.get("purchaseDate") ?? "").trim(),
    notes: String(form.get("notes") ?? "").trim(),
    ...(branchId ? { branchId } : {}),
    itemName: first?.itemName,
    itemSku: first?.itemSku,
    itemKind: first?.itemKind,
    quantity: items.reduce((s, i) => s + i.quantity, 0),
    unitCost: first?.unitCost,
  };
}

/** Optional supplier payment payload from the purchase form. */
export function buildPurchasePaymentData(
  form: FormData,
  purchaseId: string,
  purchase: Record<string, unknown>,
): Record<string, unknown> | null {
  if (String(form.get("recordPayment") ?? "") !== "true") return null;
  const amount = Number(form.get("amountPaid") ?? 0);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const supplierId = String(purchase.supplierId ?? "");
  if (!supplierId) return null;

  const reference = String(purchase.reference ?? "").trim();
  const method = String(form.get("paymentMethod") ?? "cash");
  const paymentReference = String(form.get("paymentReference") ?? "").trim();
  const branchId =
    String(purchase.branchId ?? "").trim() ||
    String(form.get("branchId") ?? "").trim() ||
    "main";

  return {
    number: `PAY-${Date.now()}`,
    partyType: "supplier",
    direction: "out",
    supplierId,
    purchaseId,
    purchaseReference: reference || undefined,
    branchId,
    amount,
    method,
    reference: paymentReference || undefined,
    notes: reference
      ? `Payment for purchase ${reference}`
      : `Payment for purchase ${purchaseId}`,
  };
}
