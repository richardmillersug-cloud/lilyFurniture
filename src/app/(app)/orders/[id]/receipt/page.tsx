"use client";

import { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { RequirePermission } from "@/components/auth/require-auth";
import {
  ReceiptPrintActions,
  ReceiptPrintFrame,
} from "@/components/brand/receipt-print-controls";
import { OrderReceipt } from "@/components/orders/order-receipt";
import { PageHeader, btnSecondaryClass } from "@/components/ui/primitives";
import { useDocument } from "@/hooks/use-document";
import { COLLECTIONS } from "@/lib/firebase/collections";
import {
  applyReceiptPrintSizeClass,
  printReceipt,
  type ReceiptPrintSize,
} from "@/lib/print/receipt-print-size";
import type { SalesOrderDoc } from "@/types/firestore";

function OrderReceiptBody({ id }: { id: string }) {
  const searchParams = useSearchParams();
  const autoPrint = searchParams.get("print") === "1";
  const sizeParam = searchParams.get("size");
  const initialSize: ReceiptPrintSize =
    sizeParam === "thermal" ? "thermal" : "a4";
  const [printSize, setPrintSize] = useState<ReceiptPrintSize>(initialSize);

  const { data, loading, error } = useDocument<SalesOrderDoc>(
    COLLECTIONS.sales_orders,
    id,
  );

  useEffect(() => {
    applyReceiptPrintSizeClass(printSize);
  }, [printSize]);

  useEffect(() => {
    if (!autoPrint || loading || !data) return;
    const timer = window.setTimeout(() => printReceipt(printSize), 500);
    return () => window.clearTimeout(timer);
    // Only auto-print once when order loads
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPrint, loading, data]);

  const docLabel =
    data?.settlementType === "credit" || data?.status === "on_credit"
      ? "Credit invoice"
      : data?.settlementType || data?.status === "invoiced"
        ? "Invoice / receipt"
        : "Order receipt";

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={`View & print ${docLabel.toLowerCase()}`}
          description={
            data?.number
              ? `${docLabel} for order ${data.number}`
              : "Official Lilly Furniture World sale document"
          }
          backHref={`/orders/${id}`}
          backLabel="Back to Order"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/orders/${id}`} className={btnSecondaryClass}>
                Order details
              </Link>
              {data?.receiptId ? (
                <Link
                  href={`/receipts/${data.receiptId}`}
                  className={btnSecondaryClass}
                >
                  Payment receipt
                </Link>
              ) : null}
              <ReceiptPrintActions
                size={printSize}
                onSizeChange={setPrintSize}
                disabled={!data}
                label="Print"
              />
            </div>
          }
        />
      </div>

      {loading ? (
        <p className="text-[var(--lf-muted)] print:hidden">Loading receipt…</p>
      ) : null}
      {error ? (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 print:hidden">
          {error}
        </p>
      ) : null}
      {!loading && !data ? (
        <p className="text-[var(--lf-muted)] print:hidden">Order not found.</p>
      ) : null}

      {data ? (
        <ReceiptPrintFrame size={printSize}>
          <OrderReceipt order={data} printSize={printSize} />
        </ReceiptPrintFrame>
      ) : null}
    </>
  );
}

export default function OrderReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  return (
    <RequirePermission permission="sales_orders:read">
      <Suspense
        fallback={<p className="text-[var(--lf-muted)]">Loading receipt…</p>}
      >
        <OrderReceiptBody id={id} />
      </Suspense>
    </RequirePermission>
  );
}
