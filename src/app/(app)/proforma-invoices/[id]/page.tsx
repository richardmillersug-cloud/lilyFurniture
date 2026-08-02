"use client";

import Link from "next/link";
import { Suspense, use, useEffect, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { RequirePermission } from "@/components/auth/require-auth";
import { QuoteDocument } from "@/components/orders/quote-document";
import {
  PageHeader,
  btnPrimaryClass,
  btnSecondaryClass,
} from "@/components/ui/primitives";
import { useCollection } from "@/hooks/use-collection";
import { useDocument } from "@/hooks/use-document";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type {
  CustomerDoc,
  ProformaInvoiceDoc,
  QuotationDoc,
} from "@/types/firestore";

function ProformaPrintBody({ id }: { id: string }) {
  const searchParams = useSearchParams();
  const autoPrint = searchParams.get("print") === "1";
  const { data, loading, error } = useDocument<ProformaInvoiceDoc>(
    COLLECTIONS.proforma_invoices,
    id,
  );
  const { docs: customers } = useCollection<CustomerDoc>(COLLECTIONS.customers, {
    enabled: Boolean(data?.customerId),
    limit: 500,
  });
  const quotationId = data?.quotationId || "";
  const { data: quotation } = useDocument<QuotationDoc>(
    COLLECTIONS.quotations,
    quotationId,
  );

  const customer = useMemo(
    () => customers.find((c) => c.id === data?.customerId),
    [customers, data?.customerId],
  );

  useEffect(() => {
    if (!autoPrint || loading || !data) return;
    const timer = window.setTimeout(() => window.print(), 500);
    return () => window.clearTimeout(timer);
  }, [autoPrint, loading, data]);

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title="View & print proforma"
          description={
            data?.number ? `Proforma ${data.number}` : "Proforma invoice"
          }
          backHref="/quotations?tab=proformas"
          backLabel="Back to Quotations & Proformas"
          action={
            <div className="flex flex-wrap gap-2">
              <Link
                href="/quotations?tab=proformas"
                className={btnSecondaryClass}
              >
                Back to list
              </Link>
              <button
                type="button"
                onClick={() => window.print()}
                className={btnPrimaryClass}
                disabled={!data}
              >
                Print proforma
              </button>
            </div>
          }
        />
      </div>

      {loading ? (
        <p className="text-[var(--lf-muted)] print:hidden">Loading…</p>
      ) : null}
      {error ? (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 print:hidden">
          {error}
        </p>
      ) : null}
      {!loading && !data ? (
        <p className="text-[var(--lf-muted)] print:hidden">Proforma not found.</p>
      ) : null}

      {data ? (
        <div className="mx-auto max-w-[760px] rounded-2xl border border-[var(--lf-border)] bg-white p-6 shadow-[var(--shadow-soft)] print:border-0 print:p-0 print:shadow-none">
          <QuoteDocument
            docType="proforma"
            data={{
              number: data.number,
              customerName: customer?.name || data.customerId || "—",
              customerPhone: customer?.phone,
              customerEmail: customer?.email,
              customerAddress: customer?.address,
              status: data.status,
              items: data.items,
              subtotal: data.subtotal,
              taxTotal: data.taxTotal,
              discountTotal: data.discountTotal,
              grandTotal: data.grandTotal,
              notes: data.notes,
              createdAt: data.createdAt,
              quotationNumber: quotation?.number,
            }}
          />
        </div>
      ) : null}
    </>
  );
}

export default function ProformaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  return (
    <RequirePermission permission="proforma_invoices:read">
      <Suspense fallback={<p className="text-[var(--lf-muted)]">Loading…</p>}>
        <ProformaPrintBody id={id} />
      </Suspense>
    </RequirePermission>
  );
}
