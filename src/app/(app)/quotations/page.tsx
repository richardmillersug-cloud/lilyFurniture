"use client";

import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RequirePermission } from "@/components/auth/require-auth";
import { useAuth } from "@/components/providers/auth-provider";
import {
  EyeIcon,
  listActionBtnClass,
} from "@/components/ui/list-row-actions";
import { ListFilterPanel } from "@/components/ui/list-page-layout";
import {
  DataTable,
  EmptyState,
  Field,
  PageHeader,
  StatusBadge,
  btnPrimaryClass,
  btnSecondaryClass,
  filterInputClass,
} from "@/components/ui/primitives";
import { useCollection } from "@/hooks/use-collection";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type {
  CustomerDoc,
  ProformaInvoiceDoc,
  QuotationDoc,
} from "@/types/firestore";

type TabKey = "quotations" | "proformas";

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

function QuotesPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { can } = useAuth();

  const canQuotations = can("quotations:read");
  const canProformas = can("proforma_invoices:read");
  const canCreateQuotation = can("quotations:create");
  const canCreateProforma = can("proforma_invoices:write");
  const canReadCustomers = can("customers:read");

  const tabParam = searchParams.get("tab");
  const activeTab: TabKey =
    tabParam === "proformas" && canProformas
      ? "proformas"
      : canQuotations
        ? "quotations"
        : "proformas";

  const [search, setSearch] = useState("");

  const { docs: customers } = useCollection<CustomerDoc>(COLLECTIONS.customers, {
    enabled: canReadCustomers,
    limit: 500,
  });
  const customerMap = useMemo(
    () => new Map(customers.map((c) => [c.id, c])),
    [customers],
  );

  function customerName(customerId?: string) {
    if (!customerId) return "—";
    return customerMap.get(customerId)?.name || customerId;
  }

  const { docs: quotations, loading: qLoading, error: qError } =
    useCollection<QuotationDoc>(COLLECTIONS.quotations, {
      orderByField: "createdAt",
      enabled: canQuotations && activeTab === "quotations",
    });
  const { docs: proformas, loading: pLoading, error: pError } =
    useCollection<ProformaInvoiceDoc>(COLLECTIONS.proforma_invoices, {
      orderByField: "createdAt",
      enabled: canProformas && activeTab === "proformas",
    });

  function setTab(tab: TabKey) {
    router.replace(
      tab === "proformas" ? "/quotations?tab=proformas" : "/quotations",
    );
  }

  const filteredQuotations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return quotations;
    return quotations.filter((row) =>
      [row.number, customerName(row.customerId), row.customerId, row.status, row.notes]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [quotations, search, customerMap]);

  const filteredProformas = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return proformas;
    return proformas.filter((row) =>
      [
        row.number,
        customerName(row.customerId),
        row.customerId,
        row.quotationId,
        row.status,
        row.notes,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [proformas, search, customerMap]);

  const loading = activeTab === "quotations" ? qLoading : pLoading;
  const error = activeTab === "quotations" ? qError : pError;

  const tabs: { key: TabKey; label: string; show: boolean }[] = [
    { key: "quotations", label: "Quotations", show: canQuotations },
    { key: "proformas", label: "Proformas", show: canProformas },
  ];

  return (
    <RequirePermission anyOf={["quotations:read", "proforma_invoices:read"]}>
      <PageHeader
        title="Quotations & Proformas"
        description="Sales quotes and proforma invoices — view and print with customer details."
        backHref="/dashboard"
        backLabel="Back to Dashboard"
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            {activeTab === "quotations" && canCreateQuotation ? (
              <Link href="/quotations/new" className={btnPrimaryClass}>
                New quotation
              </Link>
            ) : null}
            {activeTab === "proformas" && canCreateProforma ? (
              <Link href="/proforma-invoices/new" className={btnPrimaryClass}>
                New proforma
              </Link>
            ) : null}
          </div>
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {tabs
          .filter((t) => t.show)
          .map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setTab(tab.key)}
                className={isActive ? btnPrimaryClass : btnSecondaryClass}
                aria-pressed={isActive}
              >
                {tab.label}
              </button>
            );
          })}
      </div>

      <ListFilterPanel>
        <Field label="Search">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={filterInputClass}
            placeholder="Number, customer name…"
          />
        </Field>
      </ListFilterPanel>

      {error ? (
        <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="text-[var(--lf-muted)]">Loading…</p>
      ) : activeTab === "quotations" ? (
        <DataTable
          columns={[
            { key: "number", header: "Number" },
            { key: "customer", header: "Customer" },
            { key: "total", header: "Total" },
            { key: "status", header: "Status" },
            { key: "actions", header: "Actions", className: "min-w-[140px]" },
          ]}
          rows={filteredQuotations.map((row) => ({
            id: row.id,
            cells: {
              number: (
                <Link
                  href={`/quotations/${row.id}`}
                  className="font-medium text-[var(--lf-accent)] hover:underline"
                >
                  {row.number || row.id}
                </Link>
              ),
              customer: customerName(row.customerId),
              total: `UGX ${(row.grandTotal ?? 0).toLocaleString()}`,
              status: <StatusBadge status={row.status || "draft"} />,
              actions: (
                <div className="flex items-center gap-1.5">
                  <Link
                    href={`/quotations/${row.id}`}
                    className={listActionBtnClass}
                    title="View quotation"
                    aria-label={`View quotation ${row.number}`}
                  >
                    <EyeIcon />
                    <span className="ml-1 hidden sm:inline">View</span>
                  </Link>
                  <Link
                    href={`/quotations/${row.id}?print=1`}
                    className={listActionBtnClass}
                    title="Print quotation"
                    aria-label={`Print quotation ${row.number}`}
                  >
                    <PrintIcon />
                    <span className="ml-1 hidden sm:inline">Print</span>
                  </Link>
                </div>
              ),
            },
          }))}
          empty={
            <EmptyState
              title="No quotations yet"
              description="Create a quotation for a customer to get started."
              action={
                canCreateQuotation
                  ? { href: "/quotations/new", label: "New quotation" }
                  : undefined
              }
            />
          }
        />
      ) : (
        <DataTable
          columns={[
            { key: "number", header: "Number" },
            { key: "customer", header: "Customer" },
            { key: "total", header: "Total" },
            { key: "status", header: "Status" },
            { key: "actions", header: "Actions", className: "min-w-[140px]" },
          ]}
          rows={filteredProformas.map((row) => ({
            id: row.id,
            cells: {
              number: (
                <Link
                  href={`/proforma-invoices/${row.id}`}
                  className="font-medium text-[var(--lf-accent)] hover:underline"
                >
                  {row.number || row.id}
                </Link>
              ),
              customer: customerName(row.customerId),
              total: `UGX ${(row.grandTotal ?? 0).toLocaleString()}`,
              status: <StatusBadge status={row.status || "draft"} />,
              actions: (
                <div className="flex items-center gap-1.5">
                  <Link
                    href={`/proforma-invoices/${row.id}`}
                    className={listActionBtnClass}
                    title="View proforma"
                    aria-label={`View proforma ${row.number}`}
                  >
                    <EyeIcon />
                    <span className="ml-1 hidden sm:inline">View</span>
                  </Link>
                  <Link
                    href={`/proforma-invoices/${row.id}?print=1`}
                    className={listActionBtnClass}
                    title="Print proforma"
                    aria-label={`Print proforma ${row.number}`}
                  >
                    <PrintIcon />
                    <span className="ml-1 hidden sm:inline">Print</span>
                  </Link>
                </div>
              ),
            },
          }))}
          empty={
            <EmptyState
              title="No proformas yet"
              description="Create a proforma invoice linked to a customer or quotation."
              action={
                canCreateProforma
                  ? { href: "/proforma-invoices/new", label: "New proforma" }
                  : undefined
              }
            />
          }
        />
      )}
    </RequirePermission>
  );
}

export default function QuotationsAndProformasPage() {
  return (
    <Suspense
      fallback={<p className="text-sm text-[var(--lf-muted)]">Loading…</p>}
    >
      <QuotesPageInner />
    </Suspense>
  );
}
