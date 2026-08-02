/** Friendly "Back to …" labels for common app routes. */
const BACK_LABELS: Record<string, string> = {
  "/dashboard": "Back to Dashboard",
  "/workshop": "Back to Workshop",
  "/inventory/finished-goods": "Back to Stock",
  "/products": "Back to Products",
  "/products?kind=raw_material": "Back to Workshop",
  "/products?kind=finished_product": "Back to Stock",
  "/categories": "Back to Categories",
  "/suppliers": "Back to Suppliers",
  "/customers": "Back to Customers",
  "/branches": "Back to Branches",
  "/purchases": "Back to Purchases",
  "/orders": "Back to Orders",
  "/stock-transactions": "Back to Stock movements",
  "/payments": "Back to Payments",
  "/receipts": "Back to Receipts",
  "/quotations": "Back to Quotations & Proformas",
  "/proforma-invoices": "Back to Quotations & Proformas",
  "/installment-plans": "Back to Installment plans",
  "/users": "Back to Users",
  "/roles": "Back to Roles",
  "/reports": "Back to Reports",
  "/settings": "Back to Settings",
  "/profile": "Back to Profile",
  "/progress": "Back to Orders",
  "/tracking": "Back to Order progress",
  "/production": "Back to Order progress",
};

/**
 * Resolves a header back-link label from an explicit label or destination href.
 */
export function resolveBackLabel(
  href: string,
  explicit?: string,
): string {
  if (explicit) return explicit;
  if (BACK_LABELS[href]) return BACK_LABELS[href];

  // Detail paths like /purchases/abc → Back to Purchases
  const parts = href.split("?")[0]?.split("/").filter(Boolean) ?? [];
  if (parts.length >= 1) {
    const section = parts[0];
    const sectionHref = `/${section}`;
    if (BACK_LABELS[sectionHref]) return BACK_LABELS[sectionHref];
    const label = section.replace(/-/g, " ");
    return `Back to ${label.charAt(0).toUpperCase()}${label.slice(1)}`;
  }

  return "Back";
}
