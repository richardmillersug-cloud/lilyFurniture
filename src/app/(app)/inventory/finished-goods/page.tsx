"use client";

import { InventoryKindListPage } from "@/components/inventory/inventory-kind-list-page";

/**
 * Stock = finished goods produced and forwarded to stock for sale/delivery.
 */
export default function StockPage() {
  return (
    <InventoryKindListPage
      kind="finished_product"
      title="Stock"
      description="Finished furniture produced and forwarded to Stock — beds, sofas, and other completed items ready for sale or delivery, by branch."
    />
  );
}
