"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RequirePermission } from "@/components/auth/require-auth";
import { useAuth } from "@/components/providers/auth-provider";
import {
  PaymentWizard,
  type PaymentWizardValues,
} from "@/components/sales/payment-wizard";
import { useCollection } from "@/hooks/use-collection";
import { Alert, fieldInputClass } from "@/components/ui/primitives";
import { primaryBranchId } from "@/lib/auth/user-branch";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { createDocument } from "@/lib/firebase/writes";
import { generateSalesOrderNumber } from "@/lib/orders/order-number";
import {
  settleRedirectHref,
  settleSalesOrder,
} from "@/lib/orders/settle-order";
import {
  formatSellingPriceRange,
  resolveProductKind,
} from "@/lib/validation/product";
import type {
  CustomerDoc,
  ProductDoc,
  SalesOrderDoc,
} from "@/types/firestore";

const TAX_RATE = 0.18;

type SaleLine = {
  key: string;
  productId: string;
  name: string;
  sku: string;
  unit: string;
  quantity: number;
  unitPrice: number;
};

type FocusField = "qty" | "price";

function defaultSellPrice(product: ProductDoc): number {
  return product.sellingPriceMin ?? product.unitPrice ?? 0;
}

function money(n: number) {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function orderCustomerLabel(order: SalesOrderDoc) {
  return (
    order.customerSnapshot?.name ||
    (order.isWalkIn ? "Walk-in" : order.customerId) ||
    "—"
  );
}

function isPayableOrder(order: SalesOrderDoc) {
  if (order.status === "cancelled") return false;
  if (order.settlementType === "cash" || order.settlementType === "cashless") {
    return (order.amountPaid ?? 0) < (order.grandTotal ?? 0);
  }
  if (order.settlementType === "credit" || order.settlementType === "installment") {
    return (order.amountPaid ?? 0) < (order.grandTotal ?? 0);
  }
  return true;
}

function Icon({
  children,
  className = "h-5 w-5",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {children}
    </svg>
  );
}

/**
 * Full-screen POS register for selling finished goods and collecting payment.
 */
export function SalesPosPage() {
  const router = useRouter();
  const { can, profile, user } = useAuth();
  const canCreate = can("sales_orders:create");
  const canPay = can("payments:write");
  const branchId = primaryBranchId(profile);
  const scanRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const { docs: products } = useCollection<ProductDoc>(COLLECTIONS.products, {
    enabled: can("products:read"),
    limit: 800,
  });
  const { docs: customers } = useCollection<CustomerDoc>(COLLECTIONS.customers, {
    enabled: can("customers:read"),
    limit: 500,
  });
  const { docs: orders } = useCollection<SalesOrderDoc>(
    COLLECTIONS.sales_orders,
    {
      enabled: can("sales_orders:read"),
      orderByField: "createdAt",
      limit: 200,
    },
  );

  const catalog = useMemo(
    () =>
      products.filter(
        (p) =>
          resolveProductKind(p) === "finished_product" && p.isActive !== false,
      ),
    [products],
  );

  const customerList = useMemo(
    () =>
      [...customers]
        .filter((c) => !c.isWalkIn)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [customers],
  );

  const payableOrders = useMemo(
    () =>
      orders
        .filter(isPayableOrder)
        .slice()
        .sort((a, b) => (b.number || "").localeCompare(a.number || ""))
        .slice(0, 80),
    [orders],
  );

  const [lines, setLines] = useState<SaleLine[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [keypad, setKeypad] = useState("");
  const [focusField, setFocusField] = useState<FocusField>("qty");
  const [scanValue, setScanValue] = useState("");
  const [taxEnabled, setTaxEnabled] = useState(true);
  /** Empty string = walk-in (default). */
  const [customerId, setCustomerId] = useState("");
  const [walkInName, setWalkInName] = useState("Walk-in customer");
  const [walkInPhone, setWalkInPhone] = useState("");
  const [loadedOrderId, setLoadedOrderId] = useState<string | null>(null);
  const [loadedOrderNumber, setLoadedOrderNumber] = useState<string | null>(
    null,
  );
  const [showOrdersPanel, setShowOrdersPanel] = useState(false);
  const [orderSearch, setOrderSearch] = useState("");
  const [showSearchPanel, setShowSearchPanel] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [wizardOpen, setWizardOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wizardError, setWizardError] = useState<string | null>(null);
  const [clock, setClock] = useState(() => new Date());

  const isWalkIn = !customerId;

  useEffect(() => {
    const t = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const selectedLine = lines.find((l) => l.key === selectedKey) ?? null;
  const selectedCustomer = customers.find((c) => c.id === customerId);

  const subtotal = useMemo(
    () => lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0),
    [lines],
  );
  const taxTotal = taxEnabled && !loadedOrderId ? subtotal * TAX_RATE : 0;
  const grandTotal = loadedOrderId
    ? orders.find((o) => o.id === loadedOrderId)?.grandTotal ?? subtotal
    : subtotal + taxTotal;

  const searchHits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return catalog.slice(0, 40);
    return catalog
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q),
      )
      .slice(0, 40);
  }, [catalog, searchQuery]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    if (!q) return payableOrders;
    return payableOrders.filter((o) => {
      const customer = orderCustomerLabel(o).toLowerCase();
      return (
        (o.number || "").toLowerCase().includes(q) ||
        customer.includes(q) ||
        o.id.toLowerCase().includes(q)
      );
    });
  }, [payableOrders, orderSearch]);

  const customerLabel = isWalkIn
    ? walkInName.trim() || "Walk-in customer"
    : selectedCustomer?.name || "Customer";

  const addProduct = useCallback(
    (product: ProductDoc & { id: string }) => {
      if (loadedOrderId) {
        setError(
          "This ticket is an existing order. Clear it first to start a new sale.",
        );
        return;
      }
      setLines((prev) => {
        const existing = prev.find((l) => l.productId === product.id);
        if (existing) {
          const nextQty = existing.quantity + 1;
          setSelectedKey(existing.key);
          setKeypad(String(nextQty));
          setFocusField("qty");
          return prev.map((l) =>
            l.key === existing.key ? { ...l, quantity: nextQty } : l,
          );
        }
        const key = `${product.id}-${Date.now()}`;
        setSelectedKey(key);
        setKeypad("1");
        setFocusField("qty");
        return [
          ...prev,
          {
            key,
            productId: product.id,
            name: product.name,
            sku: product.sku,
            unit: product.unit || "PCS",
            quantity: 1,
            unitPrice: defaultSellPrice(product),
          },
        ];
      });
      setError(null);
    },
    [loadedOrderId],
  );

  function applyKeypadValue(raw: string) {
    if (!selectedKey || loadedOrderId) return;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) return;
    setLines((prev) =>
      prev.map((l) => {
        if (l.key !== selectedKey) return l;
        if (focusField === "price") return { ...l, unitPrice: n };
        return { ...l, quantity: Math.max(0, Math.floor(n) || 0) };
      }),
    );
  }

  function onKeypadDigit(digit: string) {
    if (loadedOrderId) return;
    const next =
      keypad === "0" && digit !== "." ? digit : `${keypad}${digit}`.slice(0, 12);
    if (digit === "." && keypad.includes(".")) return;
    setKeypad(next);
    applyKeypadValue(next);
  }

  function onKeypadClear() {
    setKeypad("");
    if (!selectedKey || loadedOrderId) return;
    setLines((prev) =>
      prev.map((l) =>
        l.key === selectedKey
          ? focusField === "price"
            ? { ...l, unitPrice: 0 }
            : { ...l, quantity: 0 }
          : l,
      ),
    );
  }

  function onKeypadOp(op: "+" | "-" | "*") {
    if (!selectedKey || !selectedLine || loadedOrderId) return;
    const current =
      focusField === "price" ? selectedLine.unitPrice : selectedLine.quantity;
    const n = Number(keypad) || 0;
    let next = current;
    if (op === "+") next = current + (n || 1);
    if (op === "-") next = Math.max(0, current - (n || 1));
    if (op === "*") next = current * (n || 1);
    if (focusField === "qty") next = Math.floor(next);
    setKeypad(String(next));
    applyKeypadValue(String(next));
  }

  function removeSelected() {
    if (!selectedKey || loadedOrderId) return;
    setLines((prev) => prev.filter((l) => l.key !== selectedKey));
    setSelectedKey(null);
    setKeypad("");
  }

  function clearSale() {
    setLines([]);
    setSelectedKey(null);
    setKeypad("");
    setScanValue("");
    setLoadedOrderId(null);
    setLoadedOrderNumber(null);
    setCustomerId("");
    setWalkInName("Walk-in customer");
    setWalkInPhone("");
    setError(null);
    setWizardError(null);
  }

  function loadOrder(order: SalesOrderDoc & { id: string }) {
    const nextLines: SaleLine[] = (order.items ?? []).map((item, index) => ({
      key: `${order.id}-${item.productId || index}`,
      productId: item.productId || "custom",
      name: item.description || "Item",
      sku: item.productId || "—",
      unit: "PCS",
      quantity: item.quantity ?? 1,
      unitPrice: item.unitPrice ?? 0,
    }));
    setLines(nextLines);
    setSelectedKey(nextLines[0]?.key ?? null);
    setKeypad(nextLines[0] ? String(nextLines[0].quantity) : "");
    setLoadedOrderId(order.id);
    setLoadedOrderNumber(order.number || order.id);
    if (order.isWalkIn || !order.customerId) {
      setCustomerId("");
      setWalkInName(order.customerSnapshot?.name || "Walk-in customer");
      setWalkInPhone(order.customerSnapshot?.phone || "");
    } else {
      setCustomerId(order.customerId);
    }
    setTaxEnabled((order.taxTotal ?? 0) > 0);
    setShowOrdersPanel(false);
    setError(null);
  }

  function findBySkuOrName(query: string) {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return (
      catalog.find((p) => p.sku.toLowerCase() === q) ||
      catalog.find((p) => p.sku.toLowerCase().startsWith(q)) ||
      catalog.find((p) => p.name.toLowerCase() === q) ||
      catalog.find((p) => p.name.toLowerCase().includes(q)) ||
      null
    );
  }

  function submitScan() {
    const hit = findBySkuOrName(scanValue);
    if (!hit) {
      setError(`No item found for “${scanValue.trim() || "empty"}”.`);
      return;
    }
    addProduct(hit);
    setScanValue("");
    scanRef.current?.focus();
  }

  function openPayWizard() {
    setError(null);
    setWizardError(null);

    if (!branchId && !loadedOrderId) {
      setError(
        "Your account has no branch assigned. Ask an admin to assign a branch, then try again.",
      );
      return;
    }
    if (isWalkIn && walkInName.trim().length < 2) {
      setError("Enter the walk-in customer name.");
      return;
    }
    if (!isWalkIn && !customerId) {
      setError("Select a customer before paying.");
      return;
    }
    if (!lines.length) {
      setError("Add items or pull an order before paying.");
      return;
    }
    if (!loadedOrderId && lines.some((l) => l.quantity <= 0)) {
      setError("Every line needs a quantity greater than 0.");
      return;
    }
    if (!canPay) {
      setError("You do not have permission to take payment.");
      return;
    }
    setWizardOpen(true);
  }

  async function confirmPayment(values: PaymentWizardValues) {
    if (!canPay) return;
    setWizardError(null);
    setSaving(true);
    try {
      let orderId = loadedOrderId;
      let orderNumber = loadedOrderNumber || "";
      let orderCustomerId = customerId;
      let orderBranchId = branchId;
      let orderGrandTotal = grandTotal;
      let orderAmountPaid = 0;

      if (!orderId) {
        if (!canCreate) {
          throw new Error("You cannot create sales orders.");
        }
        if (!branchId) {
          throw new Error("Your account has no branch assigned.");
        }

        let resolvedCustomerId = customerId;
        const snapshot = isWalkIn
          ? {
              name: walkInName.trim(),
              ...(walkInPhone.trim() ? { phone: walkInPhone.trim() } : {}),
            }
          : undefined;

        if (isWalkIn) {
          resolvedCustomerId = await createDocument(COLLECTIONS.customers, {
            name: snapshot!.name,
            phone: snapshot?.phone ?? "",
            email: "",
            address: "",
            notes: "Walk-in customer (created from Sales POS)",
            isWalkIn: true,
            branchId,
          });
        }

        const items = lines.map((line) => {
          const lineNet = line.quantity * line.unitPrice;
          return {
            productId: line.productId,
            description: line.name,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            lineTotal: lineNet,
          };
        });
        const net = items.reduce((s, i) => s + i.lineTotal, 0);
        const tax = taxEnabled ? net * TAX_RATE : 0;
        orderNumber = generateSalesOrderNumber();

        orderId = await createDocument(COLLECTIONS.sales_orders, {
          number: orderNumber,
          customerId: resolvedCustomerId,
          branchId,
          status: "pending",
          invoiceStatus: "ready_for_invoice",
          deliveryStatus: "pending",
          priority: "normal",
          items,
          subtotal: net,
          taxTotal: tax,
          discountTotal: 0,
          grandTotal: net + tax,
          amountPaid: 0,
          notes: taxEnabled ? `Tax Standard (${TAX_RATE * 100}%)` : "Tax off",
          orderChannel: "ground",
          isWalkIn,
          ...(snapshot ? { customerSnapshot: snapshot } : {}),
        });
        orderCustomerId = resolvedCustomerId;
        orderBranchId = branchId;
        orderGrandTotal = net + tax;
      } else {
        const existing = orders.find((o) => o.id === orderId);
        if (!existing) throw new Error("Loaded order was not found.");
        if (!isPayableOrder(existing)) {
          throw new Error("This order is already fully settled.");
        }
        orderNumber = existing.number || orderId;
        orderCustomerId = existing.customerId;
        orderBranchId = existing.branchId || branchId;
        orderGrandTotal = existing.grandTotal ?? 0;
        orderAmountPaid = existing.amountPaid ?? 0;
      }

      const result = await settleSalesOrder({
        orderId,
        order: {
          number: orderNumber,
          customerId: orderCustomerId,
          branchId: orderBranchId,
          grandTotal: orderGrandTotal,
          amountPaid: orderAmountPaid,
        },
        settlement: values.settlement,
        downPayment: values.downPayment,
        installments: values.installments,
        frequency: values.frequency,
        startDate: values.startDate,
        ...(values.cashless ? { cashless: values.cashless } : {}),
      });

      setWizardOpen(false);
      clearSale();
      router.replace(settleRedirectHref(orderId, result));
    } catch (err) {
      setWizardError(
        err instanceof Error ? err.message : "Failed to complete payment",
      );
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const typing =
        tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if (e.key === "F5") {
        e.preventDefault();
        setShowSearchPanel(true);
        setTimeout(() => searchRef.current?.focus(), 0);
        return;
      }
      if (e.key === "F6") {
        e.preventDefault();
        setShowOrdersPanel((v) => !v);
        return;
      }
      if (e.key === "F8") {
        e.preventDefault();
        removeSelected();
        return;
      }
      if (e.key === "F9") {
        e.preventDefault();
        setFocusField("price");
        if (selectedLine) setKeypad(String(selectedLine.unitPrice));
        return;
      }
      if (e.key === "F10") {
        e.preventDefault();
        setFocusField("qty");
        if (selectedLine) setKeypad(String(selectedLine.quantity));
        return;
      }
      if (e.key === "F12") {
        e.preventDefault();
        openPayWizard();
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        if (wizardOpen) setWizardOpen(false);
        else {
          setShowSearchPanel(false);
          setShowOrdersPanel(false);
        }
        return;
      }
      if (!typing && e.key === "Delete") {
        e.preventDefault();
        removeSelected();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  });

  const actorLabel =
    profile?.displayName || profile?.email || user?.email || "Cashier";

  const toolBtn =
    "flex h-11 w-11 flex-col items-center justify-center rounded-lg border border-[var(--lf-border)] bg-[var(--lf-panel)] text-[var(--lf-ink)] shadow-[var(--shadow-soft)] transition hover:bg-[var(--lf-surface-hover)] disabled:opacity-40";
  const topBtn =
    "flex min-w-[4.5rem] flex-col items-center justify-center gap-0.5 rounded-lg border border-[var(--lf-border)] bg-[var(--lf-panel)] px-2 py-2 text-[var(--lf-ink)] shadow-[var(--shadow-soft)] transition hover:bg-[var(--lf-surface-hover)] disabled:opacity-40";
  const keyBtn =
    "rounded-lg border border-[var(--lf-border)] bg-[var(--lf-panel)] py-3 text-base font-semibold text-[var(--lf-ink)] shadow-[var(--shadow-soft)] transition hover:bg-[var(--lf-surface-hover)] active:scale-[0.98]";

  return (
    <RequirePermission permission="sales_orders:create">
      <div className="-mx-1 flex min-h-[calc(100vh-5.5rem)] flex-col gap-2 sm:-mx-0">
        {error ? <Alert variant="error">{error}</Alert> : null}

        {/* Customer strip — walk-in default + listed customers */}
        <div className="rounded-xl border border-[var(--lf-border)] bg-[var(--lf-panel)] p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wide text-[var(--lf-muted)]">
              Customer
            </span>
            {loadedOrderNumber ? (
              <span className="rounded-md bg-[var(--lf-info-bg)] px-2 py-0.5 text-xs font-medium text-[var(--lf-info-fg)]">
                Paying order {loadedOrderNumber}
              </span>
            ) : null}
          </div>
          <div className="flex flex-col gap-2 lg:flex-row lg:items-start">
            <div className="min-w-0 flex-1">
              <select
                value={customerId}
                disabled={Boolean(loadedOrderId)}
                onChange={(e) => setCustomerId(e.target.value)}
                className={fieldInputClass()}
              >
                <option value="">Walk-in customer (default)</option>
                {customerList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.phone ? ` · ${c.phone}` : ""}
                  </option>
                ))}
              </select>
            </div>
            {isWalkIn && !loadedOrderId ? (
              <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                <input
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  placeholder="Walk-in name"
                  className={fieldInputClass()}
                />
                <input
                  value={walkInPhone}
                  onChange={(e) => setWalkInPhone(e.target.value)}
                  placeholder="Phone (optional)"
                  className={fieldInputClass()}
                />
              </div>
            ) : null}
          </div>
        </div>

        {/* Top action bar */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--lf-border)] bg-[var(--lf-cream-dark)]/50 px-2 py-2">
          <button
            type="button"
            className={topBtn}
            title="Search items (F5)"
            onClick={() => {
              setShowSearchPanel(true);
              setTimeout(() => searchRef.current?.focus(), 0);
            }}
          >
            <Icon>
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </Icon>
            <span className="text-[10px] text-[var(--lf-muted)]">F5</span>
          </button>
          <button
            type="button"
            className={topBtn}
            title="Pull order to pay (F6)"
            onClick={() => setShowOrdersPanel((v) => !v)}
          >
            <Icon>
              <path d="M6 8h12l1 12a1 1 0 01-1 1H6a1 1 0 01-1-1L6 8z" />
              <path d="M9 8V6a3 3 0 016 0v2" />
            </Icon>
            <span className="text-[10px] text-[var(--lf-muted)]">F6</span>
          </button>
          <button
            type="button"
            className={topBtn}
            title="Edit quantity (F10)"
            onClick={() => {
              setFocusField("qty");
              if (selectedLine) setKeypad(String(selectedLine.quantity));
            }}
            disabled={!selectedLine || Boolean(loadedOrderId)}
          >
            <Icon>
              <path d="M4 19h16M8 15V9M12 15V5M16 15v-4" />
            </Icon>
            <span className="text-[10px] text-[var(--lf-muted)]">F10</span>
          </button>
          <button
            type="button"
            className={topBtn}
            title="Edit price (F9)"
            onClick={() => {
              setFocusField("price");
              if (selectedLine) setKeypad(String(selectedLine.unitPrice));
            }}
            disabled={!selectedLine || Boolean(loadedOrderId)}
          >
            <Icon>
              <path d="M12 3v18M8 8c0-1.7 1.8-3 4-3s4 1.3 4 3-1.8 3-4 3-4 1.3-4 3 1.8 3 4 3 4-1.3 4-3" />
            </Icon>
            <span className="text-[10px] text-[var(--lf-muted)]">F9</span>
          </button>
          <button
            type="button"
            className={topBtn}
            title="Remove line (F8)"
            onClick={removeSelected}
            disabled={!selectedLine || Boolean(loadedOrderId)}
          >
            <Icon>
              <path d="M4 7h16M9 7V5h6v2M10 11v6M14 11v6M6 7l1 12h10l1-12" />
            </Icon>
            <span className="text-[10px] text-[var(--lf-muted)]">F8</span>
          </button>
          <button
            type="button"
            className={topBtn}
            title="Clear sale"
            onClick={clearSale}
            disabled={!lines.length && !loadedOrderId}
          >
            <Icon>
              <path d="M4 7h16M7 7l1 13h8l1-13M10 4h4" />
            </Icon>
            <span className="text-[10px] text-[var(--lf-muted)]">Clr</span>
          </button>
          <Link
            href="/inventory/finished-goods"
            className={topBtn}
            title="Stock"
          >
            <Icon>
              <path d="M12 3.5l7.5 4.3v8.4L12 20.5l-7.5-4.3V7.8L12 3.5z" />
              <path d="M12 12v8.5" />
            </Icon>
            <span className="text-[10px] text-[var(--lf-muted)]">Stock</span>
          </Link>
          <div className="ml-auto hidden min-w-0 flex-col items-end sm:flex">
            <span className="truncate text-xs font-medium text-[var(--lf-ink)]">
              {customerLabel}
            </span>
            <span className="text-[10px] text-[var(--lf-muted)]">
              {loadedOrderId
                ? "Paying existing order"
                : `Editing: ${focusField === "price" ? "Price" : "Units"}`}
            </span>
          </div>
        </div>

        {showOrdersPanel ? (
          <div className="rounded-xl border border-[var(--lf-border)] bg-[var(--lf-panel)] p-3 shadow-[var(--shadow-soft)]">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-[var(--lf-ink)]">
                Pull order to pay
              </span>
              <button
                type="button"
                className="text-xs text-[var(--lf-muted)] hover:underline"
                onClick={() => setShowOrdersPanel(false)}
              >
                Close
              </button>
            </div>
            <input
              value={orderSearch}
              onChange={(e) => setOrderSearch(e.target.value)}
              placeholder="Search order number or customer…"
              className={`${fieldInputClass()} mb-2`}
            />
            <div className="max-h-56 overflow-y-auto rounded-lg border border-[var(--lf-border)]">
              {filteredOrders.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-[var(--lf-muted)]">
                  No unpaid / open orders found.
                </p>
              ) : (
                <table className="min-w-full text-sm">
                  <thead className="sticky top-0 bg-[var(--lf-cream-dark)] text-left text-xs uppercase text-[var(--lf-muted)]">
                    <tr>
                      <th className="px-3 py-2">Order</th>
                      <th className="px-3 py-2">Customer</th>
                      <th className="px-3 py-2 text-right">Due</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((o) => {
                      const due =
                        (o.grandTotal ?? 0) - (o.amountPaid ?? 0);
                      return (
                        <tr
                          key={o.id}
                          className="border-t border-[var(--lf-border)]"
                        >
                          <td className="px-3 py-2 font-medium">
                            {o.number || o.id}
                          </td>
                          <td className="px-3 py-2 text-[var(--lf-muted)]">
                            {orderCustomerLabel(o)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {money(due > 0 ? due : o.grandTotal ?? 0)}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              className="text-xs font-medium text-[var(--lf-accent)] hover:underline"
                              onClick={() => loadOrder(o)}
                            >
                              Load
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        ) : null}

        {showSearchPanel ? (
          <div className="rounded-xl border border-[var(--lf-border)] bg-[var(--lf-panel)] p-3 shadow-[var(--shadow-soft)]">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-[var(--lf-ink)]">
                Find item
              </span>
              <button
                type="button"
                className="text-xs text-[var(--lf-muted)] hover:underline"
                onClick={() => setShowSearchPanel(false)}
              >
                Close (Esc)
              </button>
            </div>
            <input
              ref={searchRef}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name or SKU…"
              className={`${fieldInputClass()} mb-2`}
            />
            <div className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {searchHits.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    addProduct(p);
                    setShowSearchPanel(false);
                    setSearchQuery("");
                    scanRef.current?.focus();
                  }}
                  className="rounded-lg border border-[var(--lf-border)] bg-[var(--lf-cream-dark)]/40 px-2 py-2 text-left hover:border-[var(--lf-border-strong)]"
                >
                  <div className="line-clamp-2 text-xs font-medium text-[var(--lf-ink)]">
                    {p.name}
                  </div>
                  <div className="mt-0.5 text-[10px] text-[var(--lf-muted)]">
                    {p.sku} · {formatSellingPriceRange(p)}
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="grid min-h-0 flex-1 gap-2 lg:grid-cols-[3rem_minmax(0,1fr)_16rem]">
          <aside className="hidden flex-col gap-2 lg:flex">
            <button
              type="button"
              className={toolBtn}
              title="Search (F5)"
              onClick={() => {
                setShowSearchPanel(true);
                setTimeout(() => searchRef.current?.focus(), 0);
              }}
            >
              <Icon className="h-4 w-4">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </Icon>
              <span className="text-[9px] text-[var(--lf-muted)]">F5</span>
            </button>
            <button
              type="button"
              className={toolBtn}
              title="Orders (F6)"
              onClick={() => setShowOrdersPanel((v) => !v)}
            >
              <Icon className="h-4 w-4">
                <path d="M6 8h12l1 12H5L6 8z" />
                <path d="M9 8V6a3 3 0 016 0v2" />
              </Icon>
              <span className="text-[9px] text-[var(--lf-muted)]">F6</span>
            </button>
            <Link
              href="/inventory/finished-goods"
              className={toolBtn}
              title="Stock"
            >
              <Icon className="h-4 w-4">
                <path d="M4 7h16v3H4zM6 10v8M10 10v8M14 10v8M18 10v8M5 18h14" />
              </Icon>
              <span className="text-[9px] text-[var(--lf-muted)]">Stk</span>
            </Link>
            <button
              type="button"
              className={toolBtn}
              title="Focus scanner"
              onClick={() => scanRef.current?.focus()}
            >
              <Icon className="h-4 w-4">
                <path d="M4 7V5h3M17 5h3v2M20 17v2h-3M7 19H4v-2" />
                <path d="M8 12h8" />
              </Icon>
              <span className="text-[9px] text-[var(--lf-muted)]">Scan</span>
            </button>
          </aside>

          <div className="flex min-h-[22rem] flex-col overflow-hidden rounded-xl border border-[var(--lf-border)] bg-[var(--lf-panel)]">
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="min-w-full border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-[var(--lf-table-header)] text-left text-xs font-medium uppercase tracking-wide text-[var(--lf-table-header-text)]">
                    <th className="px-3 py-2.5">Item</th>
                    <th className="px-3 py-2.5 text-right">Price</th>
                    <th className="px-3 py-2.5 text-right">Units</th>
                    <th className="px-3 py-2.5 text-right">Taxes</th>
                    <th className="px-3 py-2.5 text-right">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3 py-16 text-center text-sm text-[var(--lf-muted)]"
                      >
                        Scan a SKU, press F5 to add items, or F6 to pull an
                        order for payment.
                      </td>
                    </tr>
                  ) : (
                    lines.map((line) => {
                      const net = line.quantity * line.unitPrice;
                      const tax =
                        taxEnabled && !loadedOrderId ? net * TAX_RATE : 0;
                      const active = line.key === selectedKey;
                      return (
                        <tr
                          key={line.key}
                          onClick={() => {
                            setSelectedKey(line.key);
                            setFocusField("qty");
                            setKeypad(String(line.quantity));
                          }}
                          className={`cursor-pointer border-b border-[var(--lf-border)] text-sm transition-colors ${
                            active
                              ? "bg-[var(--lf-accent-soft)]"
                              : "hover:bg-[var(--lf-table-row-hover)]"
                          }`}
                        >
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-[var(--lf-ink)]">
                              {line.name}
                            </div>
                            <div className="text-[11px] text-[var(--lf-muted)]">
                              {line.sku}
                              {line.unit ? ` · ${line.unit}` : ""}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">
                            {money(line.unitPrice)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">
                            {line.quantity}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-[var(--lf-muted)]">
                            {money(tax)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums font-medium">
                            {money(net)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3 border-t border-[var(--lf-border)] bg-[var(--lf-cream-dark)]/40 px-3 py-3">
              <div className="text-xs text-[var(--lf-muted)]">
                <div className="font-medium text-[var(--lf-ink)]">
                  {actorLabel}
                </div>
                <div>
                  {clock.toLocaleDateString()}{" "}
                  {clock.toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_7rem]">
                <span className="text-[var(--lf-muted)]">Subtotal</span>
                <span className="text-right tabular-nums font-medium">
                  {money(subtotal)}
                </span>
                <span className="text-[var(--lf-muted)]">Tax</span>
                <span className="text-right tabular-nums font-medium">
                  {money(taxTotal)}
                </span>
                <span className="font-semibold text-[var(--lf-ink)]">Total</span>
                <span className="text-right tabular-nums text-base font-semibold text-[var(--lf-ink)]">
                  {money(grandTotal)}
                </span>
                <span className="text-[var(--lf-muted)]">Currency</span>
                <span className="text-right font-medium">UGX</span>
              </div>
            </div>
          </div>

          <aside className="flex flex-col gap-2 rounded-xl border border-[var(--lf-border)] bg-[var(--lf-cream-dark)]/30 p-2">
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <div className="grid grid-cols-3 gap-1.5">
                {["7", "8", "9", "4", "5", "6", "1", "2", "3"].map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={keyBtn}
                    onClick={() => onKeypadDigit(d)}
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  className={keyBtn}
                  onClick={() => onKeypadDigit("0")}
                >
                  0
                </button>
                <button
                  type="button"
                  className={keyBtn}
                  onClick={() => onKeypadDigit(".")}
                >
                  .
                </button>
                <button
                  type="button"
                  className={`${keyBtn} opacity-40`}
                  disabled
                >
                  {" "}
                </button>
              </div>
              <div className="flex w-12 flex-col gap-1.5">
                <button
                  type="button"
                  className={keyBtn}
                  onClick={() => onKeypadOp("-")}
                >
                  −
                </button>
                <button
                  type="button"
                  className={keyBtn}
                  onClick={() => onKeypadOp("+")}
                >
                  +
                </button>
                <button
                  type="button"
                  className={keyBtn}
                  onClick={() => onKeypadOp("*")}
                >
                  ×
                </button>
              </div>
            </div>

            <div className="grid grid-cols-[1fr_4.5rem] gap-1.5">
              <button
                type="button"
                disabled={saving || !canPay}
                onClick={openPayWizard}
                className="rounded-lg bg-[var(--lf-success)] py-4 text-lg font-bold tracking-wide text-white shadow-[var(--shadow-medium)] transition hover:opacity-90 disabled:opacity-50"
                title="Pay (F12)"
              >
                PAY
              </button>
              <button
                type="button"
                onClick={onKeypadClear}
                className="rounded-lg border border-[var(--lf-warning-border)] bg-[var(--lf-warning)] py-4 text-lg font-bold text-white shadow-[var(--shadow-soft)] transition hover:opacity-90"
                title="Clear entry"
              >
                CL
              </button>
            </div>

            <div className="relative">
              <input
                ref={scanRef}
                value={scanValue}
                onChange={(e) => setScanValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    submitScan();
                  }
                }}
                placeholder="SKU / barcode"
                className={`${fieldInputClass()} pr-10 text-sm`}
                disabled={Boolean(loadedOrderId)}
                autoFocus
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--lf-muted)]">
                <Icon className="h-4 w-4">
                  <path d="M4 7V5h3M17 5h3v2M20 17v2h-3M7 19H4v-2" />
                  <path d="M8 12h8" />
                </Icon>
              </span>
            </div>

            <label className="flex items-center justify-between gap-2 rounded-lg border border-[var(--lf-border)] bg-[var(--lf-panel)] px-3 py-2 text-xs text-[var(--lf-ink)]">
              <span className="flex items-center gap-2">
                <span
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${
                    taxEnabled
                      ? "bg-[var(--lf-success)]"
                      : "bg-[var(--lf-border-strong)]"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    checked={taxEnabled}
                    disabled={Boolean(loadedOrderId)}
                    onChange={(e) => setTaxEnabled(e.target.checked)}
                  />
                  <span
                    className={`absolute left-0.5 h-4 w-4 rounded-full bg-white transition ${
                      taxEnabled ? "translate-x-4" : ""
                    }`}
                  />
                </span>
                Tax Standard ({TAX_RATE * 100}%)
              </span>
            </label>

            <input
              readOnly
              value={keypad}
              placeholder="0"
              className={`${fieldInputClass()} text-right text-xl font-semibold tracking-wide`}
            />
          </aside>
        </div>
      </div>

      <PaymentWizard
        open={wizardOpen}
        title="Payment options"
        subtitle={
          loadedOrderNumber
            ? `Settle order ${loadedOrderNumber}`
            : "Choose how this sale will be paid"
        }
        total={grandTotal}
        customerLabel={customerLabel}
        submitting={saving}
        error={wizardError}
        onClose={() => {
          if (!saving) {
            setWizardOpen(false);
            setWizardError(null);
          }
        }}
        onConfirm={confirmPayment}
      />
    </RequirePermission>
  );
}
