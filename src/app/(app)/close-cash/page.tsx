"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { RequirePermission } from "@/components/auth/require-auth";
import { useAuth } from "@/components/providers/auth-provider";
import { toDate } from "@/components/dashboard/date-utils";
import {
  Alert,
  DataTable,
  Field,
  PageHeader,
  Panel,
  StatCard,
  btnPrimaryClass,
  btnSecondaryClass,
  filterDateInputClass,
  filterInputClass,
} from "@/components/ui/primitives";
import { useCollection } from "@/hooks/use-collection";
import {
  expectedDrawer,
  formatCashCloseNumber,
  PAYMENT_METHOD_LABELS,
  summarizeDailyCash,
  toBusinessDate,
} from "@/lib/cash-close/summarize-day";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { createDocument } from "@/lib/firebase/writes";
import type {
  CashCloseDoc,
  PaymentDoc,
  SalesOrderDoc,
} from "@/types/firestore";

function formatUgx(n: number) {
  return `UGX ${Math.round(n).toLocaleString()}`;
}

function CloseCashPageBody() {
  const { profile, user, can } = useAuth();
  const [businessDate, setBusinessDate] = useState(() => toBusinessDate());
  const [openingFloat, setOpeningFloat] = useState("0");
  const [actualCash, setActualCash] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);

  const { docs: orders, loading: ordersLoading } = useCollection<SalesOrderDoc>(
    COLLECTIONS.sales_orders,
    { enabled: can("sales_orders:read"), limit: 500 },
  );
  const { docs: payments, loading: paymentsLoading } = useCollection<PaymentDoc>(
    COLLECTIONS.payments,
    { enabled: can("payments:read"), limit: 500 },
  );
  const {
    docs: closes,
    loading: closesLoading,
  } = useCollection<CashCloseDoc>(COLLECTIONS.cash_closes, {
    enabled: can("cash_closes:read"),
    limit: 60,
  });

  const summary = useMemo(
    () => summarizeDailyCash(businessDate, orders, payments),
    [businessDate, orders, payments],
  );

  const existingClose = useMemo(
    () => closes.find((c) => c.businessDate === businessDate) ?? null,
    [closes, businessDate],
  );

  const opening = Number(openingFloat) || 0;
  const counted = actualCash === "" ? NaN : Number(actualCash);
  const expected = expectedDrawer(opening, summary.cashIn, summary.cashOut);
  const variance = Number.isFinite(counted) ? counted - expected : null;

  const loading = ordersLoading || paymentsLoading || closesLoading;
  const alreadyClosed = Boolean(existingClose);
  const canSubmit =
    can("cash_closes:write") &&
    !alreadyClosed &&
    !saving &&
    Number.isFinite(counted) &&
    counted >= 0;

  async function handleClose() {
    setError(null);
    setSuccessId(null);
    if (!Number.isFinite(counted) || counted < 0) {
      setError("Enter the actual cash counted in the drawer.");
      return;
    }
    if (alreadyClosed) {
      setError("This day is already closed.");
      return;
    }

    setSaving(true);
    try {
      const sameDayCount = closes.filter(
        (c) => c.businessDate === businessDate,
      ).length;
      const number = formatCashCloseNumber(businessDate, sameDayCount + 1);
      const branchId = profile?.branchIds?.[0];
      const payload: Omit<
        CashCloseDoc,
        "createdAt" | "updatedAt" | "createdBy" | "updatedBy"
      > = {
        number,
        businessDate,
        ...(branchId ? { branchId } : {}),
        cashierName: profile?.displayName || profile?.email || user?.email || "",
        openingFloat: opening,
        cashIn: summary.cashIn,
        cashOut: summary.cashOut,
        expectedDrawer: expected,
        actualCash: counted,
        variance: counted - expected,
        totalSales: summary.totalSales,
        orderCount: summary.orderCount,
        totalReceived: summary.totalReceived,
        methodBreakdown: summary.methodBreakdown,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        status: "closed",
      };

      const id = await createDocument(
        COLLECTIONS.cash_closes,
        payload as unknown as Record<string, unknown>,
      );
      setSuccessId(id);
      setActualCash("");
      setNotes("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not close cash.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Close cash"
        description="End-of-day till close for daily sales — reconcile cash drawer and lock the day’s totals."
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/payments" className={btnSecondaryClass}>
              Payments
            </Link>
            <Link href="/sales" className={btnSecondaryClass}>
              Sales
            </Link>
          </div>
        }
      />

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[var(--lf-border)] bg-[var(--lf-cream)] p-3">
        <Field label="Business date" className="w-auto gap-1 text-xs">
          <input
            type="date"
            value={businessDate}
            onChange={(e) => {
              setBusinessDate(e.target.value || toBusinessDate());
              setError(null);
              setSuccessId(null);
            }}
            className={filterDateInputClass}
          />
        </Field>
        {alreadyClosed ? (
          <p className="rounded-lg bg-[var(--lf-accent)]/10 px-3 py-1.5 text-sm font-medium text-[var(--lf-accent-dark)]">
            Closed · {existingClose?.number}
            {existingClose?.cashierName
              ? ` · ${existingClose.cashierName}`
              : ""}
          </p>
        ) : (
          <p className="text-sm text-[var(--lf-muted)]">Open — not closed yet</p>
        )}
      </div>

      {error ? <Alert variant="error">{error}</Alert> : null}
      {successId ? (
        <Alert variant="success">
          Cash closed successfully for {businessDate}.
        </Alert>
      ) : null}

      {loading ? (
        <p className="text-[var(--lf-muted)]">Loading daily sales…</p>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="Sales total"
              value={formatUgx(summary.totalSales)}
            />
            <StatCard label="Orders" value={String(summary.orderCount)} />
            <StatCard
              label="Received (all methods)"
              value={formatUgx(summary.totalReceived)}
            />
            <StatCard
              label="Cash in drawer (expected)"
              value={formatUgx(expected)}
            />
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel className="p-4 sm:p-5">
              <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-[var(--lf-accent-dark)]">
                Payment methods (received)
              </h2>
              {summary.methodBreakdown.length === 0 ? (
                <p className="mt-3 text-sm text-[var(--lf-muted)]">
                  No inbound payments on this date.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-[var(--lf-border)]">
                  {summary.methodBreakdown.map((row) => (
                    <li
                      key={row.method}
                      className="flex items-center justify-between gap-3 py-2 text-sm"
                    >
                      <span>
                        {PAYMENT_METHOD_LABELS[row.method] || row.method}
                        <span className="ml-2 text-xs text-[var(--lf-muted)]">
                          ×{row.count}
                        </span>
                      </span>
                      <span className="tabular-nums font-medium">
                        {formatUgx(row.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {(summary.cashOut > 0 || summary.cashIn > 0) && (
                <div className="mt-3 space-y-1 border-t border-[var(--lf-border)] pt-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[var(--lf-muted)]">Cash in</span>
                    <span className="tabular-nums">{formatUgx(summary.cashIn)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--lf-muted)]">Cash out</span>
                    <span className="tabular-nums">
                      −{formatUgx(summary.cashOut)}
                    </span>
                  </div>
                </div>
              )}
            </Panel>

            <Panel className="p-4 sm:p-5">
              <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-[var(--lf-accent-dark)]">
                Till reconciliation
              </h2>
              {alreadyClosed && existingClose ? (
                <div className="mt-3 space-y-2 text-sm">
                  <Row label="Opening float" value={formatUgx(existingClose.openingFloat)} />
                  <Row label="Cash in" value={formatUgx(existingClose.cashIn)} />
                  <Row label="Cash out" value={`−${formatUgx(existingClose.cashOut)}`} />
                  <Row
                    label="Expected drawer"
                    value={formatUgx(existingClose.expectedDrawer)}
                  />
                  <Row
                    label="Actual counted"
                    value={formatUgx(existingClose.actualCash)}
                  />
                  <Row
                    label="Variance"
                    value={formatUgx(existingClose.variance)}
                    emphasize={existingClose.variance !== 0}
                  />
                  {existingClose.notes ? (
                    <p className="mt-2 text-[var(--lf-muted)]">
                      Notes: {existingClose.notes}
                    </p>
                  ) : null}
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  <Field label="Opening float (UGX)">
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={openingFloat}
                      onChange={(e) => setOpeningFloat(e.target.value)}
                      className={filterInputClass}
                      placeholder="0"
                    />
                  </Field>
                  <div className="rounded-lg bg-white/60 px-3 py-2 text-sm">
                    <Row label="Cash in today" value={formatUgx(summary.cashIn)} />
                    <Row
                      label="Cash out today"
                      value={`−${formatUgx(summary.cashOut)}`}
                    />
                    <Row label="Expected in drawer" value={formatUgx(expected)} />
                  </div>
                  <Field label="Actual cash counted (UGX)" required>
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={actualCash}
                      onChange={(e) => setActualCash(e.target.value)}
                      className={filterInputClass}
                      placeholder="Count the drawer"
                    />
                  </Field>
                  {variance !== null ? (
                    <p
                      className={`text-sm font-semibold ${
                        Math.abs(variance) < 1
                          ? "text-emerald-700"
                          : variance > 0
                            ? "text-amber-700"
                            : "text-red-700"
                      }`}
                    >
                      {Math.abs(variance) < 1
                        ? "Balanced — expected matches actual."
                        : variance > 0
                          ? `Over by ${formatUgx(variance)}`
                          : `Short by ${formatUgx(Math.abs(variance))}`}
                    </p>
                  ) : null}
                  <Field label="Notes">
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className={filterInputClass}
                      placeholder="Optional — shortages, handovers, float notes…"
                    />
                  </Field>
                  <button
                    type="button"
                    className={btnPrimaryClass}
                    disabled={!canSubmit}
                    onClick={() => void handleClose()}
                  >
                    {saving ? "Closing…" : "Close cash for day"}
                  </button>
                </div>
              )}
            </Panel>
          </div>

          <Panel className="p-4 sm:p-5">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-[0.12em] text-[var(--lf-accent-dark)]">
              Recent closes
            </h2>
            <DataTable
              columns={[
                { key: "number", header: "Close #" },
                { key: "date", header: "Date" },
                { key: "sales", header: "Sales" },
                { key: "expected", header: "Expected" },
                { key: "actual", header: "Actual" },
                { key: "variance", header: "Variance" },
                { key: "by", header: "Closed by" },
              ]}
              rows={closes.slice(0, 15).map((c) => ({
                id: c.id,
                cells: {
                  number: c.number,
                  date: c.businessDate,
                  sales: formatUgx(c.totalSales),
                  expected: formatUgx(c.expectedDrawer),
                  actual: formatUgx(c.actualCash),
                  variance: formatUgx(c.variance),
                  by:
                    c.cashierName ||
                    (toDate(c.createdAt)
                      ? toDate(c.createdAt)!.toLocaleString()
                      : "—"),
                },
              }))}
              empty="No cash closes recorded yet."
            />
          </Panel>
        </>
      )}
    </div>
  );
}

function Row({
  label,
  value,
  emphasize,
}: {
  label: string;
  value: string;
  emphasize?: boolean;
}) {
  return (
    <div className="flex justify-between gap-3 py-0.5">
      <span className="text-[var(--lf-muted)]">{label}</span>
      <span
        className={`tabular-nums font-medium ${
          emphasize ? "text-[var(--lf-accent-dark)]" : ""
        }`}
      >
        {value}
      </span>
    </div>
  );
}

export default function CloseCashPage() {
  return (
    <RequirePermission permission="cash_closes:read">
      <CloseCashPageBody />
    </RequirePermission>
  );
}
