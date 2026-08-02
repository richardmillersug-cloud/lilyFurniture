import { FieldValue } from "firebase-admin/firestore";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import {
  COLLECTIONS,
  SETTINGS_DOCS,
} from "@/lib/firebase/collections";
import {
  PERMISSIONS,
  ROLE_DEFINITIONS,
  permissionsForRoles,
  type RoleKey,
} from "@/lib/auth/permissions";

export async function isSetupComplete(): Promise<boolean> {
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.settings)
    .doc(SETTINGS_DOCS.company)
    .get();

  if (!snap.exists) return false;
  return snap.data()?.setupComplete === true;
}

export interface BootstrapSuperAdminInput {
  email: string;
  password: string;
  displayName: string;
  companyName: string;
  phone?: string;
}

/**
 * Creates the first Super Admin and seeds roles, permissions, and company settings.
 * Safe to call only when setup is not yet complete.
 */
export async function bootstrapSuperAdmin(
  input: BootstrapSuperAdminInput,
): Promise<{ uid: string }> {
  const db = getAdminDb();
  const auth = getAdminAuth();

  if (await isSetupComplete()) {
    throw new Error("Setup is already complete. Super Admin already exists.");
  }

  const existingUsers = await auth.listUsers(1);
  if (existingUsers.users.length > 0) {
    throw new Error(
      "Auth users already exist. Use an existing Super Admin account instead of bootstrap.",
    );
  }

  const userRecord = await auth.createUser({
    email: input.email,
    password: input.password,
    displayName: input.displayName,
    emailVerified: true,
  });

  const uid = userRecord.uid;
  const roles: RoleKey[] = ["super_admin"];
  const permissions = permissionsForRoles(roles);
  const now = FieldValue.serverTimestamp();

  const batch = db.batch();

  // Seed permission catalog
  for (const key of PERMISSIONS) {
    const [module] = key.split(":");
    const ref = db.collection(COLLECTIONS.permissions).doc(key.replace(":", "_"));
    batch.set(ref, {
      key,
      name: key,
      description: `Permission: ${key}`,
      module: module ?? "general",
      createdAt: now,
      updatedAt: now,
      createdBy: uid,
      updatedBy: uid,
    });
  }

  // Seed system roles
  for (const [key, def] of Object.entries(ROLE_DEFINITIONS)) {
    const ref = db.collection(COLLECTIONS.roles).doc(key);
    batch.set(ref, {
      key,
      name: def.name,
      description: def.description,
      permissions: def.permissions,
      isSystem: true,
      createdAt: now,
      updatedAt: now,
      createdBy: uid,
      updatedBy: uid,
    });
  }

  // Super Admin user profile
  batch.set(db.collection(COLLECTIONS.users).doc(uid), {
    email: input.email,
    displayName: input.displayName,
    phone: input.phone ?? "",
    roles,
    permissions,
    branchIds: [],
    status: "active",
    createdAt: now,
    updatedAt: now,
    createdBy: uid,
    updatedBy: uid,
  });

  // Company settings — locks further bootstrap
  batch.set(db.collection(COLLECTIONS.settings).doc(SETTINGS_DOCS.company), {
    companyName: input.companyName,
    currency: "USD",
    timezone: "Africa/Kampala",
    setupComplete: true,
    createdAt: now,
    updatedAt: now,
    createdBy: uid,
    updatedBy: uid,
  });

  // Audit log entry
  const auditRef = db.collection(COLLECTIONS.audit_logs).doc();
  batch.set(auditRef, {
    action: "system.bootstrap_super_admin",
    entityType: "users",
    entityId: uid,
    before: null,
    after: { email: input.email, roles },
    metadata: { companyName: input.companyName },
    createdAt: now,
    updatedAt: now,
    createdBy: uid,
    updatedBy: uid,
  });

  await batch.commit();

  await auth.setCustomUserClaims(uid, {
    roles,
    permissions,
  });

  return { uid };
}
