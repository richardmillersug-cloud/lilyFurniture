"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { RequirePermission } from "@/components/auth/require-auth";
import { useAuth } from "@/components/providers/auth-provider";
import { useCollection } from "@/hooks/use-collection";
import {
  Alert,
  PageHeader,
  btnPrimaryClass,
  btnSecondaryClass,
  fieldInputClass,
} from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { createDocument, updateDocument } from "@/lib/firebase/writes";
import { categoryAppliesToKind } from "@/lib/categories/category-kind";
import { resolveInventoryKind } from "@/lib/validation/inventory";
import { resolveProductKind } from "@/lib/validation/product";
import type {
  CategoryDoc,
  InventoryDoc,
  InventoryKind,
  ProductDoc,
  SupplierDoc,
} from "@/types/firestore";

type Operation = "add" | "subtract" | "set";

type StockLine = {
  key: string;
  productId: string;
  name: string;
  sku: string;
  unit: string;
  quantity: number;
  buyPrice: number;
};

/** Single stock bucket while multi-branch is not required. */
const STOCK_LOCATION_ID = "main";
const STOCK_LOCATION_LABEL = "Main";

const OPERATIONS: { value: Operation; label: string }[] = [
  { value: "add", label: "Adjust — Add" },
  { value: "subtract", label: "Adjust — Subtract" },
  { value: "set", label: "Set quantity" },
];

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function nowLocalInputValue() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/**
 * POS-style Stock Management for Workshop raw materials or Stock finished goods.
 */
export function StockManagementPage({
  kind = "raw_material",
}: {
  kind?: InventoryKind;
}) {
  const router = useRouter();
  const { can, profile, user } = useAuth();
  const canWrite = can("inventory:write");
  const actorName =
    profile?.displayName || profile?.email || user?.email || "";
  const isRaw = kind === "raw_material";
  const backHref = isRaw ? "/workshop" : "/inventory/finished-goods";
  const backLabel = isRaw ? "Back to Workshop" : "Back to Stock";
  const newProductHref = isRaw
    ? "/products/new?kind=raw_material"
    : "/products/new?kind=finished_product";
  const newProductLabel = isRaw
    ? "Add raw material to Workshop"
    : "Add finished good to Stock";
  const emptyBrowserLabel = isRaw
    ? "No raw materials in this category yet."
    : "No finished goods in this category yet.";

  const { docs: categories } = useCollection<CategoryDoc>(COLLECTIONS.categories, {
    enabled: can("categories:read") || can("products:read"),
    limit: 500,
  });
  const { docs: products } = useCollection<ProductDoc>(COLLECTIONS.products, {
    enabled: can("products:read"),
    limit: 500,
  });
  const { docs: suppliers } = useCollection<SupplierDoc>(COLLECTIONS.suppliers, {
    enabled: can("suppliers:read"),
    limit: 200,
  });
  const { docs: inventory } = useCollection<InventoryDoc>(COLLECTIONS.inventory, {
    enabled: can("inventory:read") || canWrite,
    limit: 1000,
  });

  const rootCategories = useMemo(
    () =>
      categories
        .filter(
          (c) =>
            !c.parentId &&
            c.isActive !== false &&
            categoryAppliesToKind(c, kind),
        )
        .sort((a, b) => a.name.localeCompare(b.name)),
    [categories, kind],
  );

  const childrenByParent = useMemo(() => {
    const map = new Map<string, (CategoryDoc & { id: string })[]>();
    for (const c of categories) {
      if (!c.parentId || c.isActive === false) continue;
      if (!categoryAppliesToKind(c, kind)) continue;
      map.set(c.parentId, [...(map.get(c.parentId) ?? []), c]);
    }
    return map;
  }, [categories, kind]);

  const catalogProducts = useMemo(
    () =>
      products.filter(
        (p) => resolveProductKind(p) === kind && p.isActive !== false,
      ),
    [products, kind],
  );

  const [dateValue, setDateValue] = useState(nowLocalInputValue);
  const [operation, setOperation] = useState<Operation>("add");
  const [supplierId, setSupplierId] = useState("");
  const [documentRef, setDocumentRef] = useState("");
  const [subtractionNote, setSubtractionNote] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [lines, setLines] = useState<StockLine[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [keypad, setKeypad] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categoryFilterIds = useMemo(() => {
    if (!categoryId) return null;
    const ids = new Set<string>([categoryId]);
    for (const child of childrenByParent.get(categoryId) ?? []) {
      ids.add(child.id);
    }
    return ids;
  }, [categoryId, childrenByParent]);

  const browserProducts = useMemo(() => {
    if (!categoryFilterIds) return catalogProducts;
    return catalogProducts.filter(
      (p) => p.categoryId && categoryFilterIds.has(p.categoryId),
    );
  }, [catalogProducts, categoryFilterIds]);

  const selectedLine = lines.find((l) => l.key === selectedKey) ?? null;

  const stockAtLocation = useMemo(() => {
    if (!selectedLine) return null;
    return (
      inventory.find(
        (i) =>
          resolveInventoryKind(i) === kind &&
          i.productId === selectedLine.productId &&
          (i.branchId === STOCK_LOCATION_ID || !i.branchId),
      ) ??
      inventory.find(
        (i) =>
          resolveInventoryKind(i) === kind &&
          i.productId === selectedLine.productId,
      ) ??
      null
    );
  }, [inventory, selectedLine, kind]);

  const actualStock = useMemo(
    () => lines.reduce((sum, l) => sum + l.quantity, 0),
    [lines],
  );
  const actualValue = useMemo(
    () => lines.reduce((sum, l) => sum + l.quantity * l.buyPrice, 0),
    [lines],
  );

  function addOrFocusProduct(product: ProductDoc & { id: string }) {
    const existing = lines.find((l) => l.productId === product.id);
    if (existing) {
      setSelectedKey(existing.key);
      setKeypad(String(existing.quantity));
      return;
    }
    const key = `${product.id}-${Date.now()}`;
    const line: StockLine = {
      key,
      productId: product.id,
      name: product.name,
      sku: product.sku,
      unit: product.unit || "PCS",
      quantity: 1,
      buyPrice: product.costPrice ?? 0,
    };
    setLines((prev) => [...prev, line]);
    setSelectedKey(key);
    setKeypad("1");
  }

  function applyKeypadToSelected(nextQty: number) {
    if (!selectedKey) return;
    const qty = Math.max(0, nextQty);
    setLines((prev) =>
      prev.map((l) => (l.key === selectedKey ? { ...l, quantity: qty } : l)),
    );
  }

  function onKeypadDigit(digit: string) {
    const next = keypad === "0" ? digit : keypad + digit;
    setKeypad(next);
    applyKeypadToSelected(Number(next) || 0);
  }

  function onKeypadClear() {
    setKeypad("");
    applyKeypadToSelected(0);
  }

  function onKeypadOp(op: "+" | "-" | "*") {
    if (!selectedKey) return;
    const current = lines.find((l) => l.key === selectedKey)?.quantity ?? 0;
    const n = Number(keypad) || 0;
    let next = current;
    if (op === "+") next = current + (n || 1);
    if (op === "-") next = Math.max(0, current - (n || 1));
    if (op === "*") next = current * (n || 1);
    setKeypad(String(next));
    applyKeypadToSelected(next);
  }

  function removeSelected() {
    if (!selectedKey) return;
    setLines((prev) => prev.filter((l) => l.key !== selectedKey));
    setSelectedKey(null);
    setKeypad("");
  }

  async function onSave() {
    if (!canWrite) return;
    setError(null);
    if (!lines.length) {
      setError("Add at least one item from the browser below.");
      return;
    }
    if (lines.some((l) => l.quantity <= 0)) {
      setError("Every line needs a quantity greater than 0.");
      return;
    }
    if (operation === "subtract" && !subtractionNote.trim()) {
      setError("Add a note explaining why stock is being subtracted.");
      return;
    }

    setSaving(true);
    try {
      for (const line of lines) {
        const existing =
          inventory.find(
            (i) =>
              resolveInventoryKind(i) === kind &&
              i.productId === line.productId &&
              (i.branchId === STOCK_LOCATION_ID || !i.branchId),
          ) ??
          inventory.find(
            (i) =>
              resolveInventoryKind(i) === kind &&
              i.productId === line.productId,
          );
        const current = existing?.quantityOnHand ?? 0;
        let nextQty = current;
        if (operation === "add") nextQty = current + line.quantity;
        if (operation === "subtract")
          nextQty = Math.max(0, current - line.quantity);
        if (operation === "set") nextQty = line.quantity;

        if (existing) {
          await updateDocument(COLLECTIONS.inventory, existing.id, {
            quantityOnHand: nextQty,
            branchId: STOCK_LOCATION_ID,
          });
        } else {
          await createDocument(COLLECTIONS.inventory, {
            kind,
            productId: line.productId,
            branchId: STOCK_LOCATION_ID,
            quantityOnHand: nextQty,
            quantityReserved: 0,
            reorderLevel: 5,
          });
        }

        const delta =
          operation === "set"
            ? nextQty - current
            : operation === "add"
              ? line.quantity
              : -line.quantity;

        if (delta !== 0) {
          await createDocument(COLLECTIONS.stock_transactions, {
            productId: line.productId,
            productName: line.name,
            branchId: STOCK_LOCATION_ID,
            type:
              operation === "set"
                ? "adjustment"
                : operation === "add"
                  ? "in"
                  : "out",
            quantity: Math.abs(delta),
            referenceType: "stock_management",
            referenceId: documentRef || undefined,
            actorName: actorName || undefined,
            notes: [
              OPERATIONS.find((o) => o.value === operation)?.label,
              operation === "subtract" && subtractionNote.trim()
                ? `Note: ${subtractionNote.trim()}`
                : null,
              supplierId
                ? `Supplier: ${suppliers.find((s) => s.id === supplierId)?.name ?? supplierId}`
                : null,
              documentRef ? `Doc: ${documentRef}` : null,
              dateValue ? `When: ${dateValue}` : null,
            ]
              .filter(Boolean)
              .join(" · "),
          });
        }
      }
      router.replace(backHref);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save stock");
    } finally {
      setSaving(false);
    }
  }

  const inputClass = `${fieldInputClass()} !py-2`;
  const tableHead =
    "bg-[var(--lf-table-header)] text-[var(--lf-table-header-text)] text-left text-xs font-medium uppercase tracking-wide";
  const tableCell = "border-b border-[var(--lf-border)] px-3 py-2 text-sm";

  return (
    <RequirePermission permission="inventory:write">
      <PageHeader
        title="Stock Management"
        backHref={backHref}
        backLabel={backLabel}
        action={
          <Link href={backHref} className={btnSecondaryClass}>
            Close
          </Link>
        }
      />

      {error ? (
        <div className="mb-4">
          <Alert variant="error">{error}</Alert>
        </div>
      ) : null}

      {/* Meta bar */}
      <div className="mb-4 grid gap-3 rounded-xl border border-[var(--lf-border)] bg-[var(--lf-panel)] p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <label className="block text-xs font-medium text-[var(--lf-muted)]">
          Date
          <input
            type="datetime-local"
            value={dateValue}
            onChange={(e) => setDateValue(e.target.value)}
            className={`${inputClass} mt-1`}
          />
        </label>
        <label className="block text-xs font-medium text-[var(--lf-muted)]">
          Operation
          <select
            value={operation}
            onChange={(e) => setOperation(e.target.value as Operation)}
            className={`${inputClass} mt-1`}
          >
            {OPERATIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-medium text-[var(--lf-muted)]">
          Supplier
          <select
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            className={`${inputClass} mt-1`}
          >
            <option value="">Optional…</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-medium text-[var(--lf-muted)] sm:col-span-2">
          Document
          <input
            value={documentRef}
            onChange={(e) => setDocumentRef(e.target.value)}
            placeholder="e.g. INV2231"
            className={`${inputClass} mt-1`}
          />
        </label>
        {operation === "subtract" ? (
          <label className="block text-xs font-medium text-[var(--lf-muted)] sm:col-span-2 lg:col-span-3 xl:col-span-5">
            Subtraction note <span className="text-[var(--lf-error-fg)]">*</span>
            <textarea
              value={subtractionNote}
              onChange={(e) => setSubtractionNote(e.target.value)}
              required
              rows={2}
              placeholder="Why is stock being subtracted? e.g. damaged, used in production, returned…"
              className={`${inputClass} mt-1`}
            />
          </label>
        ) : null}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_220px]">
        {/* Tables */}
        <div className="space-y-4 min-w-0">
          <div className="overflow-hidden rounded-xl border border-[var(--lf-border)] bg-[var(--lf-panel)]">
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead>
                  <tr className={tableHead}>
                    <th className="px-3 py-2.5">Item</th>
                    <th className="px-3 py-2.5">Quantity</th>
                    <th className="px-3 py-2.5">Buy Price</th>
                    <th className="px-3 py-2.5">Buy Value</th>
                    <th className="px-3 py-2.5">Unit</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3 py-10 text-center text-sm text-[var(--lf-muted)]"
                      >
                        Pick items from the browser below to build this stock
                        document.
                      </td>
                    </tr>
                  ) : (
                    lines.map((line) => {
                      const active = line.key === selectedKey;
                      return (
                        <tr
                          key={line.key}
                          onClick={() => {
                            setSelectedKey(line.key);
                            setKeypad(String(line.quantity));
                          }}
                          className={`cursor-pointer transition-colors ${
                            active
                              ? "bg-[var(--lf-accent-soft)]"
                              : "hover:bg-[var(--lf-table-row-hover)]"
                          }`}
                        >
                          <td className={tableCell}>
                            <div className="font-medium text-[var(--lf-ink)]">
                              {line.name}
                            </div>
                            <div className="text-xs text-[var(--lf-muted)]">
                              {line.sku}
                            </div>
                          </td>
                          <td className={tableCell}>{line.quantity}</td>
                          <td className={tableCell}>
                            <input
                              type="number"
                              min={0}
                              value={line.buyPrice}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => {
                                const buyPrice = Number(e.target.value) || 0;
                                setLines((prev) =>
                                  prev.map((l) =>
                                    l.key === line.key ? { ...l, buyPrice } : l,
                                  ),
                                );
                              }}
                              className={`${fieldInputClass()} !py-1.5 max-w-[8rem]`}
                            />
                          </td>
                          <td className={tableCell}>
                            {(line.quantity * line.buyPrice).toLocaleString()}
                          </td>
                          <td className={tableCell}>{line.unit}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[var(--lf-border)] bg-[var(--lf-panel)]">
            <div className="flex items-center justify-between border-b border-[var(--lf-border)] px-3 py-2">
              <span className="text-xs font-medium uppercase tracking-wide text-[var(--lf-muted)]">
                Current stock
              </span>
              <span className="text-xs text-[var(--lf-muted)]">UGX</span>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead>
                  <tr className={tableHead}>
                    <th className="px-3 py-2">Location</th>
                    <th className="px-3 py-2">Current</th>
                    <th className="px-3 py-2">Reserved</th>
                    <th className="px-3 py-2">Reorder</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedLine ? (
                    <tr>
                      <td className={tableCell}>{STOCK_LOCATION_LABEL}</td>
                      <td className={tableCell}>
                        {stockAtLocation?.quantityOnHand ?? 0}
                      </td>
                      <td className={tableCell}>
                        {stockAtLocation?.quantityReserved ?? 0}
                      </td>
                      <td className={tableCell}>
                        {stockAtLocation?.reorderLevel ?? "—"}
                      </td>
                    </tr>
                  ) : (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-3 py-6 text-center text-sm text-[var(--lf-muted)]"
                      >
                        Select a line to see current stock.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-6 border-t border-[var(--lf-border)] px-3 py-3 text-sm">
              <div>
                <span className="text-[var(--lf-muted)]">Actual Stock: </span>
                <span className="font-medium text-[var(--lf-ink)]">
                  {actualStock.toLocaleString()}
                </span>
              </div>
              <div>
                <span className="text-[var(--lf-muted)]">
                  Actual Stock Value:{" "}
                </span>
                <span className="font-medium text-[var(--lf-ink)]">
                  UGX {actualValue.toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Keypad / actions */}
        <aside className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => router.push(backHref)}
              className={`${btnSecondaryClass} !px-3 !py-3 text-xs`}
              title="Close"
            >
              Close
            </button>
            <button
              type="button"
              onClick={removeSelected}
              disabled={!selectedKey}
              className={`${btnSecondaryClass} !border-[var(--lf-error-border)] !px-3 !py-3 text-xs !text-[var(--lf-error-fg)] disabled:opacity-40`}
              title="Remove line"
            >
              Delete
            </button>
          </div>

          <div className="rounded-xl border border-[var(--lf-border)] bg-[var(--lf-panel)] p-3">
            <input
              readOnly
              value={keypad}
              placeholder="0"
              className={`${fieldInputClass()} mb-3 text-right text-xl font-medium tracking-wide`}
            />
            <div className="grid grid-cols-4 gap-2">
              {["7", "8", "9", "-"].map((k) =>
                k === "-" ? (
                  <button
                    key={k}
                    type="button"
                    className={`${btnSecondaryClass} !px-0 !py-3`}
                    onClick={() => onKeypadOp("-")}
                  >
                    −
                  </button>
                ) : (
                  <button
                    key={k}
                    type="button"
                    className={`${btnSecondaryClass} !px-0 !py-3`}
                    onClick={() => onKeypadDigit(k)}
                  >
                    {k}
                  </button>
                ),
              )}
              {["4", "5", "6", "+"].map((k) =>
                k === "+" ? (
                  <button
                    key={k}
                    type="button"
                    className={`${btnSecondaryClass} !px-0 !py-3`}
                    onClick={() => onKeypadOp("+")}
                  >
                    +
                  </button>
                ) : (
                  <button
                    key={k}
                    type="button"
                    className={`${btnSecondaryClass} !px-0 !py-3`}
                    onClick={() => onKeypadDigit(k)}
                  >
                    {k}
                  </button>
                ),
              )}
              {["1", "2", "3", "*"].map((k) =>
                k === "*" ? (
                  <button
                    key={k}
                    type="button"
                    className={`${btnSecondaryClass} !px-0 !py-3`}
                    onClick={() => onKeypadOp("*")}
                  >
                    ×
                  </button>
                ) : (
                  <button
                    key={k}
                    type="button"
                    className={`${btnSecondaryClass} !px-0 !py-3`}
                    onClick={() => onKeypadDigit(k)}
                  >
                    {k}
                  </button>
                ),
              )}
              <button
                type="button"
                className={`${btnSecondaryClass} !px-0 !py-3`}
                onClick={() => onKeypadDigit("0")}
              >
                0
              </button>
              <button
                type="button"
                className={`${btnSecondaryClass} col-span-2 !border-[var(--lf-warning-border)] !bg-[var(--lf-warning-bg)] !px-0 !py-3 !text-[var(--lf-warning-fg)]`}
                onClick={onKeypadClear}
              >
                CL
              </button>
              <button
                type="button"
                disabled={saving || !canWrite}
                className={`${btnPrimaryClass} !px-0 !py-3 !bg-[var(--lf-success)] hover:!opacity-90`}
                onClick={() => void onSave()}
              >
                {saving ? "…" : "Save"}
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Category + item browser */}
      <div className="mt-4 grid gap-3 lg:grid-cols-[220px_1fr]">
        <div className="overflow-hidden rounded-xl border border-[var(--lf-border)] bg-[var(--lf-panel)]">
          <div className="bg-[var(--lf-info)] px-3 py-2.5 text-sm font-medium text-white">
            Category
          </div>
          <div className="max-h-64 overflow-y-auto p-1">
            <button
              type="button"
              onClick={() => setCategoryId("")}
              className={`w-full rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                !categoryId
                  ? "bg-[var(--lf-accent-soft)] font-medium text-[var(--lf-accent-dark)]"
                  : "text-[var(--lf-ink)] hover:bg-[var(--lf-surface-hover)]"
              }`}
            >
              All categories
            </button>
            {rootCategories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryId(c.id)}
                className={`w-full rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                  categoryId === c.id
                    ? "bg-[var(--lf-accent-soft)] font-medium text-[var(--lf-accent-dark)]"
                    : "text-[var(--lf-ink)] hover:bg-[var(--lf-surface-hover)]"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--lf-border)] bg-[var(--lf-cream-dark)]/40 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wide text-[var(--lf-muted)]">
              Items
            </span>
            <Link
              href={newProductHref}
              className="text-xs font-medium text-[var(--lf-accent)] hover:underline"
            >
              {newProductLabel}
            </Link>
          </div>
          {browserProducts.length === 0 ? (
            <p className="py-10 text-center text-sm text-[var(--lf-muted)]">
              {emptyBrowserLabel}
            </p>
          ) : (
            <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              {browserProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addOrFocusProduct(p)}
                  className="rounded-lg border border-[var(--lf-border)] bg-[var(--lf-panel)] px-3 py-4 text-left shadow-[var(--shadow-soft)] transition-all hover:-translate-y-0.5 hover:border-[var(--lf-border-strong)] hover:shadow-[var(--shadow-medium)]"
                >
                  <div className="line-clamp-2 text-sm font-medium text-[var(--lf-ink)]">
                    {p.name}
                  </div>
                  <div className="mt-1 text-[11px] text-[var(--lf-muted)]">
                    {p.sku}
                    {p.unit ? ` · ${p.unit}` : ""}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </RequirePermission>
  );
}
