"use client";

import { ModuleDetailPage } from "@/components/modules/module-detail-page";
import { COLLECTIONS } from "@/lib/firebase/collections";

export default function PaymentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <ModuleDetailPage
      params={params}
      collectionName={COLLECTIONS.payments}
      permission="payments:read"
      titleField="number"
      backHref="/payments"
      backLabel="Back to payments"
      fields={[
        { key: "number", label: "Payment number" },
        {
          key: "partyType",
          label: "Party type",
          format: (v) => (v === "supplier" ? "Supplier" : "Customer"),
        },
        {
          key: "direction",
          label: "Direction",
          format: (v) =>
            v === "out" ? "Paid out to supplier" : "Received from customer",
        },
        { key: "customerName", label: "Customer" },
        { key: "customerId", label: "Customer ID" },
        { key: "orderNumber", label: "Order number" },
        { key: "salesOrderId", label: "Sales order ID" },
        { key: "invoiceNumber", label: "Invoice number" },
        { key: "supplierName", label: "Supplier" },
        { key: "supplierId", label: "Supplier ID" },
        { key: "purchaseReference", label: "Purchase reference" },
        { key: "branchId", label: "Branch" },
        { key: "amount", label: "Amount" },
        {
          key: "method",
          label: "Method",
          format: (v) => String(v).replace(/_/g, " "),
        },
        { key: "reference", label: "Reference" },
        { key: "installmentPlanId", label: "Installment plan" },
        { key: "notes", label: "Notes" },
      ]}
    />
  );
}
