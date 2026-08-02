/**
 * Permission catalog for Lilly Furniture.
 * Synced into user documents and enforced in Firestore rules + app checks.
 */
export const PERMISSIONS = [
  "users:read",
  "users:write",
  "users:delete",
  "roles:read",
  "roles:write",
  "permissions:read",
  "permissions:write",
  "branches:read",
  "branches:write",
  "customers:read",
  "customers:write",
  "suppliers:read",
  "suppliers:write",
  "purchases:read",
  "purchases:write",
  "products:read",
  "products:write",
  "categories:read",
  "categories:write",
  "inventory:read",
  "inventory:write",
  "stock_transactions:read",
  "stock_transactions:write",
  "quotations:read",
  "quotations:write",
  "quotations:create",
  "proforma_invoices:read",
  "proforma_invoices:write",
  "sales_orders:read",
  "sales_orders:write",
  "sales_orders:create",
  "payments:read",
  "payments:write",
  "receipts:read",
  "receipts:write",
  "installment_plans:read",
  "installment_plans:write",
  "cash_closes:read",
  "cash_closes:write",
  "audit_logs:read",
  "settings:read",
  "settings:write",
  "reports:read",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

/** Active roles — Sales was merged into Cashier. */
export const ROLE_KEYS = [
  "super_admin",
  "admin",
  "store_manager",
  "cashier",
] as const;

export type RoleKey = (typeof ROLE_KEYS)[number];

/** Legacy role key still present on older user docs. */
export const LEGACY_ROLE_MAP: Record<string, RoleKey> = {
  sales: "cashier",
};

/** Map stored role strings (including legacy `sales`) to current RoleKey. */
export function normalizeRoleKey(role: string): RoleKey | null {
  if (role in LEGACY_ROLE_MAP) return LEGACY_ROLE_MAP[role]!;
  if ((ROLE_KEYS as readonly string[]).includes(role)) return role as RoleKey;
  return null;
}

/** Dedupe + map legacy roles (e.g. sales → cashier). */
export function normalizeRoles(roles: readonly string[] | undefined): RoleKey[] {
  const out: RoleKey[] = [];
  for (const raw of roles ?? []) {
    const key = normalizeRoleKey(raw);
    if (key && !out.includes(key)) out.push(key);
  }
  return out;
}

export const ROLE_DEFINITIONS: Record<
  RoleKey,
  { name: string; description: string; permissions: Permission[] }
> = {
  super_admin: {
    name: "Super Admin",
    description:
      "Full system access including user, role, and permission management.",
    permissions: [...PERMISSIONS],
  },
  admin: {
    name: "Admin",
    description: "Full operational access excluding Super Admin controls.",
    permissions: PERMISSIONS.filter(
      (p) =>
        !p.startsWith("roles:") &&
        !p.startsWith("permissions:") &&
        p !== "users:delete",
    ),
  },
  store_manager: {
    name: "Store Manager",
    description:
      "Process workshop orders, manage inventory, stock, products, and suppliers.",
    permissions: [
      "products:read",
      "products:write",
      "categories:read",
      "categories:write",
      "inventory:read",
      "inventory:write",
      "stock_transactions:read",
      "stock_transactions:write",
      "branches:read",
      "customers:read",
      "suppliers:read",
      "suppliers:write",
      "purchases:read",
      "purchases:write",
      "payments:read",
      "payments:write",
      "sales_orders:read",
      "sales_orders:write",
      "sales_orders:create",
      "cash_closes:read",
      "cash_closes:write",
      "reports:read",
    ],
  },
  cashier: {
    name: "Cashier",
    description:
      "POS sales, quotations, orders, payments, installments, and receipts (Sales + Cashier merged).",
    permissions: [
      "customers:read",
      "customers:write",
      "products:read",
      "categories:read",
      "quotations:read",
      "quotations:write",
      "quotations:create",
      "proforma_invoices:read",
      "proforma_invoices:write",
      "sales_orders:read",
      "sales_orders:create",
      "sales_orders:write",
      "payments:read",
      "payments:write",
      "receipts:read",
      "receipts:write",
      "installment_plans:read",
      "installment_plans:write",
      "cash_closes:read",
      "cash_closes:write",
      "branches:read",
    ],
  },
};

export function permissionsForRoles(roles: readonly string[]): Permission[] {
  const set = new Set<Permission>();
  for (const role of normalizeRoles(roles)) {
    const def = ROLE_DEFINITIONS[role];
    if (def) {
      for (const p of def.permissions) set.add(p);
    }
  }
  return [...set];
}

export function hasPermission(
  userPermissions: readonly string[] | undefined,
  permission: Permission,
  roles?: readonly string[],
): boolean {
  const normalized = normalizeRoles(roles);
  if (normalized.includes("super_admin")) return true;
  if (userPermissions?.includes(permission)) return true;
  // Keep role catalog in sync even when stored user.permissions is stale.
  if (normalized.length) {
    return permissionsForRoles(normalized).includes(permission);
  }
  return false;
}

export function hasAnyPermission(
  userPermissions: readonly string[] | undefined,
  required: Permission[],
  roles?: readonly string[],
): boolean {
  if (normalizeRoles(roles).includes("super_admin")) return true;
  return required.some((p) => hasPermission(userPermissions, p, roles));
}

export function hasAllPermissions(
  userPermissions: readonly string[] | undefined,
  required: Permission[],
  roles?: readonly string[],
): boolean {
  if (normalizeRoles(roles).includes("super_admin")) return true;
  return required.every((p) => hasPermission(userPermissions, p, roles));
}
