import {
  normalizeRoles,
  type Permission,
  type RoleKey,
} from "@/lib/auth/permissions";

export type NavItem = {
  href: string;
  label: string;
  /** Override the label for specific roles, keyed by role key. */
  labelByRole?: Record<string, string>;
  permission?: Permission;
  /** Show if user has any of these */
  anyOf?: Permission[];
  rolesHint?: string;
};

export type NavSection = {
  title: string;
  items: NavItem[];
};

/**
 * Role priority when a user has multiple roles (matches dashboard resolver).
 */
const ROLE_PRIORITY: RoleKey[] = [
  "super_admin",
  "admin",
  "store_manager",
  "cashier",
];

export function resolvePrimaryNavRole(
  roles: readonly string[] | undefined,
): RoleKey | undefined {
  const normalized = normalizeRoles(roles);
  if (!normalized.length) return undefined;
  for (const key of ROLE_PRIORITY) {
    if (normalized.includes(key)) return key;
  }
  return normalized[0];
}

/**
 * Sidebar menus per role — only the pages that role should work from daily.
 * Permission fields are a safety net if a role's stored permissions are stale.
 */
export const ROLE_NAV: Record<RoleKey, NavSection[]> = {
  super_admin: [
    {
      title: "Main",
      items: [
        { href: "/dashboard", label: "Dashboard" },
        { href: "/users", label: "Users", permission: "users:read" },
        { href: "/roles", label: "Roles", permission: "roles:read" },
        {
          href: "/permissions",
          label: "Permissions",
          permission: "permissions:read",
        },
        { href: "/branches", label: "Branches", permission: "branches:read" },
        {
          href: "/sales",
          label: "Sales",
          permission: "sales_orders:create",
        },
        { href: "/settings", label: "Settings", permission: "settings:read" },
        {
          href: "/audit-logs",
          label: "Audit logs",
          permission: "audit_logs:read",
        },
        { href: "/reports", label: "Reports", permission: "reports:read" },
        { href: "/profile", label: "My profile" },
      ],
    },
  ],
  admin: [
    {
      title: "Main",
      items: [
        { href: "/dashboard", label: "Dashboard" },
        { href: "/users", label: "Users", permission: "users:read" },
        { href: "/branches", label: "Branches", permission: "branches:read" },
        {
          href: "/customers",
          label: "Customers",
          permission: "customers:read",
        },
        {
          href: "/suppliers",
          label: "Suppliers",
          permission: "suppliers:read",
        },
        {
          href: "/purchases",
          label: "Purchases",
          permission: "purchases:read",
        },
        { href: "/workshop", label: "Workshop", permission: "inventory:read" },
        {
          href: "/inventory/finished-goods",
          label: "Stock",
          permission: "inventory:read",
        },
        {
          href: "/sales",
          label: "Sales",
          permission: "sales_orders:create",
        },
        {
          href: "/orders",
          label: "Orders",
          permission: "sales_orders:read",
        },
        {
          href: "/tracking",
          label: "Order progress",
          permission: "sales_orders:read",
        },
        {
          href: "/stock-transactions",
          label: "Stock movements",
          permission: "stock_transactions:read",
        },
        {
          href: "/payments",
          label: "Payments",
          permission: "payments:read",
        },
        {
          href: "/close-cash",
          label: "Close cash",
          permission: "cash_closes:read",
        },
        {
          href: "/installment-plans",
          label: "Installments",
          permission: "installment_plans:read",
        },
        { href: "/reports", label: "Reports", permission: "reports:read" },
        { href: "/settings", label: "Settings", permission: "settings:read" },
        { href: "/profile", label: "My profile" },
      ],
    },
  ],
  store_manager: [
    {
      title: "Main",
      items: [
        { href: "/dashboard", label: "Dashboard" },
        { href: "/workshop", label: "Workshop", permission: "inventory:read" },
        {
          href: "/inventory/finished-goods",
          label: "Stock",
          permission: "inventory:read",
        },
        {
          href: "/sales",
          label: "Sales",
          permission: "sales_orders:create",
        },
        {
          href: "/orders",
          label: "Orders",
          permission: "sales_orders:read",
        },
        {
          href: "/tracking",
          label: "Order progress",
          permission: "sales_orders:read",
        },
        {
          href: "/products",
          label: "Finished goods",
          permission: "products:read",
        },
        {
          href: "/categories",
          label: "Categories",
          permission: "categories:read",
        },
        {
          href: "/stock-transactions",
          label: "Stock movements",
          permission: "stock_transactions:read",
        },
        {
          href: "/suppliers",
          label: "Suppliers",
          permission: "suppliers:read",
        },
        {
          href: "/purchases",
          label: "Purchases",
          permission: "purchases:read",
        },
        {
          href: "/close-cash",
          label: "Close cash",
          permission: "cash_closes:read",
        },
        { href: "/reports", label: "Reports", permission: "reports:read" },
        { href: "/profile", label: "My profile" },
      ],
    },
  ],
  cashier: [
    {
      title: "Main",
      items: [
        { href: "/dashboard", label: "Dashboard" },
        {
          href: "/customers",
          label: "Customers",
          permission: "customers:read",
        },
        {
          href: "/quotations",
          label: "Quotations & Proformas",
          anyOf: ["quotations:read", "proforma_invoices:read"],
        },
        {
          href: "/orders",
          label: "Orders",
          permission: "sales_orders:create",
        },
        {
          href: "/sales",
          label: "Sales",
          permission: "sales_orders:create",
        },
        {
          href: "/payments",
          label: "Payments",
          permission: "payments:read",
        },
        {
          href: "/close-cash",
          label: "Close cash",
          permission: "cash_closes:read",
        },
        {
          href: "/installment-plans",
          label: "Installments",
          permission: "installment_plans:read",
        },
        {
          href: "/receipts",
          label: "Receipts",
          permission: "receipts:read",
        },
        { href: "/profile", label: "My profile" },
      ],
    },
  ],
};

/**
 * @deprecated Prefer ROLE_NAV + getNavSectionsForRole.
 * Kept as a flat fallback catalog for tools that still import NAV_SECTIONS.
 */
export const NAV_SECTIONS: NavSection[] = ROLE_NAV.admin;

/**
 * Build sidebar sections for the signed-in user.
 */
export function getNavSectionsForRole(
  roles: readonly string[] | undefined,
  can: (permission: Permission) => boolean,
): NavSection[] {
  const primary = resolvePrimaryNavRole(roles) ?? "store_manager";
  const sections = ROLE_NAV[primary] ?? ROLE_NAV.store_manager;

  return sections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        if (item.permission) return can(item.permission);
        if (item.anyOf) return item.anyOf.some((p) => can(p));
        return true;
      }),
    }))
    .filter((s) => s.items.length > 0);
}

/** Quick links shown on role dashboards */
export const ROLE_HOME_LINKS: Record<
  string,
  { href: string; label: string; description: string }[]
> = {
  super_admin: [
    {
      href: "/users",
      label: "Manage users",
      description: "Create accounts and assign roles",
    },
    {
      href: "/roles",
      label: "Roles & access",
      description: "Review system role definitions",
    },
    {
      href: "/settings",
      label: "Company settings",
      description: "Brand, currency, and timezone",
    },
    {
      href: "/audit-logs",
      label: "Audit trail",
      description: "Security and change history",
    },
    {
      href: "/reports",
      label: "All reports",
      description: "Sales, stock, and payments",
    },
  ],
  admin: [
    {
      href: "/users",
      label: "Users",
      description: "Invite and manage staff",
    },
    {
      href: "/branches",
      label: "Branches",
      description: "Locations and outlets",
    },
    {
      href: "/orders",
      label: "Orders",
      description: "Workshop production stages until ready for invoice",
    },
    {
      href: "/sales",
      label: "Sales",
      description: "POS register — sell finished goods",
    },
    {
      href: "/suppliers",
      label: "Suppliers",
      description: "Vendor directory and terms",
    },
    {
      href: "/installment-plans",
      label: "Installment plans",
      description: "Customer and supplier schedules",
    },
    {
      href: "/reports",
      label: "Reports",
      description: "Operational overview",
    },
  ],
  store_manager: [
    {
      href: "/workshop",
      label: "Workshop",
      description: "View stock of raw materials bought for production",
    },
    {
      href: "/orders",
      label: "Orders",
      description: "All orders worked on — assigned through closed",
    },
    {
      href: "/tracking",
      label: "Order progress",
      description: "Update order progress until ready for delivery",
    },
    {
      href: "/products",
      label: "Finished goods",
      description: "Catalog and pricing — e.g. GREEN 5×6 BED",
    },
    {
      href: "/categories",
      label: "Categories",
      description: "Organize the catalog",
    },
    {
      href: "/inventory/finished-goods",
      label: "Stock",
      description: "Finished goods produced and held in stock by branch",
    },
    {
      href: "/sales",
      label: "Sales",
      description: "POS register — sell finished goods and create the order",
    },
    {
      href: "/stock-transactions",
      label: "Stock movements",
      description: "Receive, adjust, transfer",
    },
    {
      href: "/suppliers",
      label: "Suppliers",
      description: "Vendors for restocking",
    },
    {
      href: "/purchases",
      label: "Purchases",
      description: "Record raw material buys and supplier payments",
    },
  ],
  cashier: [
    {
      href: "/customers",
      label: "Customers",
      description: "CRM and contacts",
    },
    {
      href: "/quotations",
      label: "Quotations & Proformas",
      description: "Sales quotes and proforma invoices",
    },
    {
      href: "/orders",
      label: "Orders",
      description:
        "Create orders, track payment progress, and issue invoice / receipt",
    },
    {
      href: "/sales",
      label: "Sales",
      description: "POS register — sell finished goods and take payment",
    },
    {
      href: "/payments",
      label: "Payments",
      description: "Sales payments — Payment 1, 2, … per receipt",
    },
    {
      href: "/close-cash",
      label: "Close cash",
      description: "End-of-day till close for daily sales",
    },
    {
      href: "/installment-plans",
      label: "Installment plans",
      description: "Track scheduled payments",
    },
    {
      href: "/receipts",
      label: "Receipts",
      description: "Issue and reprint receipts",
    },
  ],
};
