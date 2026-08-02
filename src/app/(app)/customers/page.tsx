"use client";

import { ModuleListPage } from "@/components/modules/module-list-page";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type { CustomerDoc } from "@/types/firestore";

export default function CustomersPage() {
  return (
    <ModuleListPage<CustomerDoc>
      title="Customers"
      description="Customer directory for quotes, orders, and payments."
      collectionName={COLLECTIONS.customers}
      permission="customers:read"
      writePermission="customers:write"
      createHref="/customers/new"
      createLabel="Add customer"
      detailHref={(id) => `/customers/${id}`}
      orderByField="name"
      searchPlaceholder="Search name, phone, email, address…"
      getSearchText={(r) =>
        [r.name, r.phone, r.email, r.address, r.notes].filter(Boolean).join(" ")
      }
      dateFilter
      dashboardCards={[
        { key: "total", label: "Total Customers" },
        {
          key: "walk_in",
          label: "Walk-in",
          match: (r) => Boolean(r.isWalkIn),
        },
        {
          key: "registered",
          label: "Registered",
          match: (r) => !r.isWalkIn,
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
          key: "with_address",
          label: "With Address",
          match: (r) => Boolean(r.address?.trim()),
        },
      ]}
      selectFilters={[
        {
          key: "type",
          label: "Customer type",
          options: [
            { value: "registered", label: "Registered" },
            { value: "walk_in", label: "Walk-in" },
          ],
          getValue: (r) => (r.isWalkIn ? "walk_in" : "registered"),
        },
      ]}
      columns={[
        { key: "name", header: "Customer", cell: (r) => r.name },
        { key: "phone", header: "Phone", cell: (r) => r.phone || "—" },
        { key: "email", header: "Email", cell: (r) => r.email || "—" },
        { key: "address", header: "Address", cell: (r) => r.address || "—" },
        {
          key: "type",
          header: "Type",
          cell: (r) => (r.isWalkIn ? "Walk-in" : "Registered"),
        },
      ]}
    />
  );
}
