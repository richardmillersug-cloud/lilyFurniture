"use client";

import { useAuth } from "@/components/providers/auth-provider";
import { RoleBasedDashboard } from "@/components/dashboard/role-based-dashboard";
import type { RoleKey } from "@/lib/auth/permissions";

export default function DashboardPage() {
  const { profile } = useAuth();
  const roles = (profile?.roles ?? []) as RoleKey[];

  return (
    <RoleBasedDashboard
      roles={roles}
      displayName={profile?.displayName}
    />
  );
}
