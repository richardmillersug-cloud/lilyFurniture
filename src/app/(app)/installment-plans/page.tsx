"use client";

import { ModuleListPage } from "@/components/modules/module-list-page";
import { StatusBadge } from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nextPayableInstallment } from "@/lib/installments";
import type { InstallmentPlanDoc } from "@/types/firestore";

export default function InstallmentPlansPage() {
  return (
    <ModuleListPage<InstallmentPlanDoc>
      title="Installment plans"
      description="Payment schedules for customers paying in installments and suppliers paid over time."
      collectionName={COLLECTIONS.installment_plans}
      permission="installment_plans:read"
      writePermission="installment_plans:write"
      createHref="/installment-plans/new"
      createLabel="New installment plan"
      detailHref={(id) => `/installment-plans/${id}`}
      searchPlaceholder="Search plan number, reference, party…"
      getSearchText={(r) =>
        [
          r.number,
          r.partyType,
          r.customerId,
          r.supplierId,
          r.salesOrderId,
          r.referenceLabel,
        ]
          .filter(Boolean)
          .join(" ")
      }
      dateFilter
      dashboardCards={[
        { key: "total", label: "Total Plans" },
        {
          key: "active",
          label: "Active",
          match: (r) => r.status === "active",
        },
        {
          key: "completed",
          label: "Completed",
          match: (r) => r.status === "completed",
        },
        {
          key: "cancelled",
          label: "Cancelled",
          match: (r) => r.status === "cancelled",
        },
        {
          key: "customer",
          label: "Customer Plans",
          match: (r) => r.partyType !== "supplier",
        },
        {
          key: "supplier",
          label: "Supplier Plans",
          match: (r) => r.partyType === "supplier",
        },
        {
          key: "with_balance",
          label: "With Balance",
          match: (r) =>
            Math.max((r.totalAmount ?? 0) - (r.amountPaid ?? 0), 0) > 0,
        },
      ]}
      selectFilters={[
        {
          key: "status",
          label: "Status",
          options: [
            { value: "active", label: "Active" },
            { value: "completed", label: "Completed" },
            { value: "cancelled", label: "Cancelled" },
          ],
          getValue: (r) => r.status || "",
        },
        {
          key: "party",
          label: "Party",
          options: [
            { value: "customer", label: "Customer" },
            { value: "supplier", label: "Supplier" },
          ],
          getValue: (r) =>
            r.partyType === "supplier" ? "supplier" : "customer",
        },
      ]}
      columns={[
        { key: "number", header: "Plan", cell: (r) => r.number },
        {
          key: "partyType",
          header: "Party",
          cell: (r) => (r.partyType === "supplier" ? "Supplier" : "Customer"),
        },
        {
          key: "total",
          header: "Total",
          cell: (r) => `UGX ${(r.totalAmount ?? 0).toLocaleString()}`,
        },
        {
          key: "paid",
          header: "Paid",
          cell: (r) => `UGX ${(r.amountPaid ?? 0).toLocaleString()}`,
        },
        {
          key: "balance",
          header: "Balance",
          cell: (r) =>
            `UGX ${Math.max((r.totalAmount ?? 0) - (r.amountPaid ?? 0), 0).toLocaleString()}`,
        },
        {
          key: "next",
          header: "Next due",
          cell: (r) =>
            nextPayableInstallment(r.installments ?? [])?.dueDate ?? "—",
        },
        {
          key: "status",
          header: "Status",
          cell: (r) => <StatusBadge status={r.status} />,
        },
      ]}
    />
  );
}
