"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { RequirePermission } from "@/components/auth/require-auth";
import {
  ReceiptPrintActions,
  ReceiptPrintFrame,
} from "@/components/brand/receipt-print-controls";
import { PaymentReceipt } from "@/components/orders/payment-receipt";
import { PageHeader, btnSecondaryClass } from "@/components/ui/primitives";
import { useDocument } from "@/hooks/use-document";
import { COLLECTIONS } from "@/lib/firebase/collections";
import {
  applyReceiptPrintSizeClass,
  printReceipt,
  type ReceiptPrintSize,
} from "@/lib/print/receipt-print-size";
import type {
  PaymentDoc,
  ReceiptDoc,
  SalesOrderDoc,
} from "@/types/firestore";

function ReceiptPrintBody({ id }: { id: string }) {
  const searchParams = useSearchParams();
  const autoPrint = searchParams.get("print") === "1";
  const sizeParam = searchParams.get("size");
  const initialSize: ReceiptPrintSize =
    sizeParam === "thermal" ? "thermal" : "a4";
  const [printSize, setPrintSize] = useState<ReceiptPrintSize>(initialSize);

  const { data: receipt, loading, error } = useDocument<ReceiptDoc>(
    COLLECTIONS.receipts,
    id,
  );
  const orderId = receipt?.salesOrderId || "";
  const paymentId = receipt?.paymentId || "";
  const { data: order } = useDocument<SalesOrderDoc>(
    COLLECTIONS.sales_orders,
    orderId,
  );
  const { data: payment } = useDocument<PaymentDoc>(
    COLLECTIONS.payments,
    paymentId,
  );

  useEffect(() => {
    applyReceiptPrintSizeClass(printSize);
  }, [printSize]);

  useEffect(() => {
    if (!autoPrint || loading || !receipt) return;
    const timer = window.setTimeout(() => printReceipt(printSize), 500);
    return () => window.clearTimeout(timer);
    // Only auto-print once when receipt loads
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPrint, loading, receipt]);

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title="View & print receipt"
          description={
            receipt?.number
              ? `Official receipt ${receipt.number}`
              : "Official Lilly Furniture World payment receipt"
          }
          backHref="/receipts"
          backLabel="Back to Receipts"
          action={
            <div className="flex flex-wrap items-center gap-2">
              {receipt?.salesOrderId ? (
                <Link
                  href={`/orders/${receipt.salesOrderId}`}
                  className={btnSecondaryClass}
                >
                  View order
                </Link>
              ) : null}
              <ReceiptPrintActions
                size={printSize}
                onSizeChange={setPrintSize}
                disabled={!receipt}
                label="Print receipt"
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
      {!loading && !receipt ? (
        <p className="text-[var(--lf-muted)] print:hidden">Receipt not found.</p>
      ) : null}

      {receipt ? (
        <ReceiptPrintFrame size={printSize}>
          <PaymentReceipt
            receipt={receipt}
            order={order}
            payment={payment}
            printSize={printSize}
          />
        </ReceiptPrintFrame>
      ) : null}
    </>
  );
}

export default function ReceiptDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  return (
    <RequirePermission permission="receipts:read">
      <Suspense
        fallback={<p className="text-[var(--lf-muted)]">Loading receipt…</p>}
      >
        <ReceiptPrintBody id={id} />
      </Suspense>
    </RequirePermission>
  );
}
