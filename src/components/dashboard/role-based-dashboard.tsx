"use client";

import { CashierDashboard } from "@/components/dashboard/views/cashier-dashboard";
import { StockManagerDashboard } from "@/components/dashboard/views/stock-manager-dashboard";
import { SuperAdminDashboard } from "@/components/dashboard/views/super-admin-dashboard";
import { normalizeRoles, type RoleKey } from "@/lib/auth/permissions";

function resolveDashboardRole(roles: RoleKey[]): RoleKey | "fallback" {
  const normalized = normalizeRoles(roles);
  if (normalized.includes("super_admin") || normalized.includes("admin")) {
    return normalized.includes("super_admin") ? "super_admin" : "admin";
  }
  if (normalized.includes("store_manager")) return "store_manager";
  if (normalized.includes("cashier")) return "cashier";
  return normalized[0] ?? "fallback";
}

/**
 * Switches the dashboard experience by staff role.
 * Priority: Super Admin / Admin → Store Manager → Cashier.
 */
export function RoleBasedDashboard({
  roles,
  displayName,
}: {
  roles: RoleKey[];
  displayName?: string;
}) {
  const role = resolveDashboardRole(roles);

  switch (role) {
    case "cashier":
      return <CashierDashboard displayName={displayName} />;
    case "store_manager":
      return <StockManagerDashboard displayName={displayName} />;
    case "super_admin":
    case "admin":
      return <SuperAdminDashboard displayName={displayName} />;
    default:
      return <StockManagerDashboard displayName={displayName} />;
  }
}
