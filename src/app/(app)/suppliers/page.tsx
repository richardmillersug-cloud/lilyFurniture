"use client";

import { ModuleListPage } from "@/components/modules/module-list-page";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type { SupplierDoc } from "@/types/firestore";

export default function SuppliersPage() {
  return (
    <ModuleListPage<SupplierDoc>
      title="Suppliers"
      description="Vendor directory for purchasing, payables, and installment plans."
      collectionName={COLLECTIONS.suppliers}
      permission="suppliers:read"
      writePermission="suppliers:write"
      createHref="/suppliers/new"
      createLabel="Add supplier"
      detailHref={(id) => `/suppliers/${id}`}
      orderByField="name"
      searchPlaceholder="Search name, phone, email, contact…"
      getSearchText={(r) =>
        [r.name, r.contactPerson, r.phone, r.email, r.paymentTerms]
          .filter(Boolean)
          .join(" ")
      }
      dateFilter
      dashboardCards={[
        { key: "total", label: "Total Suppliers" },
        {
          key: "active",
          label: "Active",
          match: (r) => r.isActive !== false,
        },
        {
          key: "inactive",
          label: "Inactive",
          match: (r) => r.isActive === false,
        },
        {
          key: "with_phone",
          label: "With Phone",
          match: (r) => Boolean(r.phone?.trim()),
        },
        {
          key: "with_email",
          label: "With Email",
          match: (r) => Boolean(r.email?.trim()),
        },
        {
          key: "with_terms",
          label: "Has Payment Terms",
          match: (r) => Boolean(r.paymentTerms?.trim()),
        },
      ]}
      selectFilters={[
        {
          key: "active",
          label: "Status",
          options: [
            { value: "active", label: "Active" },
            { value: "inactive", label: "Inactive" },
          ],
          getValue: (r) => (r.isActive === false ? "inactive" : "active"),
        },
      ]}
      columns={[
        { key: "name", header: "Supplier", cell: (r) => r.name },
        {
          key: "contactPerson",
          header: "Contact",
          cell: (r) => r.contactPerson || "—",
        },
        { key: "phone", header: "Phone", cell: (r) => r.phone || "—" },
        { key: "email", header: "Email", cell: (r) => r.email || "—" },
        {
          key: "paymentTerms",
          header: "Terms",
          cell: (r) => r.paymentTerms || "—",
        },
      ]}
    />
  );
}
