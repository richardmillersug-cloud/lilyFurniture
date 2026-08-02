/**
 * Application-level permission guard helpers.
 * Pair with Firestore Security Rules — never rely on UI checks alone.
 */
import {
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  type Permission,
  type RoleKey,
} from "@/lib/auth/permissions";
import type { UserDoc } from "@/types/firestore";

export class PermissionError extends Error {
  constructor(permission: Permission | Permission[]) {
    const label = Array.isArray(permission)
      ? permission.join(", ")
      : permission;
    super(`Missing required permission: ${label}`);
    this.name = "PermissionError";
  }
}

export function assertPermission(
  profile: UserDoc | null | undefined,
  permission: Permission,
): void {
  if (!profile || profile.status !== "active") {
    throw new PermissionError(permission);
  }
  if (!hasPermission(profile.permissions, permission, profile.roles)) {
    throw new PermissionError(permission);
  }
}

export function assertAnyPermission(
  profile: UserDoc | null | undefined,
  permissions: Permission[],
): void {
  if (!profile || profile.status !== "active") {
    throw new PermissionError(permissions);
  }
  if (!hasAnyPermission(profile.permissions, permissions, profile.roles)) {
    throw new PermissionError(permissions);
  }
}

export function assertAllPermissions(
  profile: UserDoc | null | undefined,
  permissions: Permission[],
): void {
  if (!profile || profile.status !== "active") {
    throw new PermissionError(permissions);
  }
  if (!hasAllPermissions(profile.permissions, permissions, profile.roles)) {
    throw new PermissionError(permissions);
  }
}

export function assertRole(
  profile: UserDoc | null | undefined,
  role: RoleKey,
): void {
  if (!profile?.roles?.includes(role) && !profile?.roles?.includes("super_admin")) {
    throw new Error(`Missing required role: ${role}`);
  }
}
