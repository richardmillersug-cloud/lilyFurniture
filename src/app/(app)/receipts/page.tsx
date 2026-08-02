"use client";

import Link from "next/link";
import { ModuleListPage } from "@/components/modules/module-list-page";
import {
  EyeIcon,
  listActionBtnClass,
} from "@/components/ui/list-row-actions";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type { ReceiptDoc } from "@/types/firestore";

function PrintIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M6.72 13.829c-.24.03-.48.062-.72.096m.72-.096a24.95 24.95 0 0115.56 0m-15.56 0a24.95 24.95 0 00-1.341-.956 3.75 3.75 0 01-.43-5.99A4.49 4.49 0 0112 3.75c1.414 0 2.7.65 3.531 1.683a3.75 3.75 0 01-.43 5.99 24.95 24.95 0 00-1.341.956m-15.56 0a24.9 24.9 0 00.72.096m15.56-.096c.24-.03.48-.062.72-.096m-.72.096A24.9 24.9 0 0112 14.25c-1.414 0-2.76.195-4.04.546"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M6 18.75h12A2.25 2.25 0 0020.25 16.5v-2.25H3.75V16.5A2.25 2.25 0 006 18.75z"
      />
    </svg>
  );
}

export default function ReceiptsPage() {
  return (
    <ModuleListPage<ReceiptDoc>
      title="Receipts"
      description="Issued payment receipts — view and print the official Lilly Furniture World receipt with full sale details."
      collectionName={COLLECTIONS.receipts}
      permission="receipts:read"
      detailHref={(id) => `/receipts/${id}`}
      searchPlaceholder="Search receipt #, payment, order, customer…"
      getSearchText={(r) =>
        [r.number, r.paymentId, r.salesOrderId, r.customerId]
          .filter(Boolean)
          .join(" ")
      }
      dateFilter
      dashboardCards={[
        { key: "total", label: "Total Receipts" },
        {
          key: "with_order",
          label: "Linked to Order",
          match: (r) => Boolean(r.salesOrderId),
        },
        {
          key: "with_payment",
          label: "Linked to Payment",
          match: (r) => Boolean(r.paymentId),
        },
        {
          key: "with_customer",
          label: "With Customer",
          match: (r) => Boolean(r.customerId),
        },
        {
          key: "high_value",
          label: "UGX 500k+",
          match: (r) => (r.amount ?? 0) >= 500_000,
        },
      ]}
      columns={[
        { key: "number", header: "Number", cell: (r) => r.number },
        {
          key: "payment",
          header: "Payment",
          cell: (r) => r.paymentId || "—",
        },
        {
          key: "order",
          header: "Sales order",
          cell: (r) => r.salesOrderId || "—",
        },
        {
          key: "amount",
          header: "Amount",
          cell: (r) => `UGX ${(r.amount ?? 0).toLocaleString()}`,
        },
        {
          key: "actions",
          header: "Actions",
          className: "min-w-[140px]",
          cell: (r) => (
            <div className="flex items-center gap-1.5">
              <Link
                href={`/receipts/${r.id}`}
                className={listActionBtnClass}
                title="View receipt"
                aria-label={`View receipt ${r.number}`}
              >
                <EyeIcon />
                <span className="ml-1 hidden sm:inline">View</span>
              </Link>
              <Link
                href={`/receipts/${r.id}?print=1`}
                className={listActionBtnClass}
                title="Print receipt"
                aria-label={`Print receipt ${r.number}`}
              >
                <PrintIcon />
                <span className="ml-1 hidden sm:inline">Print</span>
              </Link>
            </div>
          ),
          exportValue: () => "",
        },
      ]}
    />
  );
}
