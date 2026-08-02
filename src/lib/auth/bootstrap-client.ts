"use client";

import {
  createUserWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { getClientAuth, getClientDb } from "@/lib/firebase/client";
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
import type { BootstrapSuperAdminForm } from "@/lib/auth/setup-schema";

export async function checkClientSetupComplete(): Promise<boolean> {
  const db = getClientDb();
  const snap = await getDoc(
    doc(db, COLLECTIONS.settings, SETTINGS_DOCS.company),
  );
  return snap.exists() && snap.data()?.setupComplete === true;
}

/**
 * Client-side first-run bootstrap (no Admin SDK required).
 * Relies on Firestore rules that allow seeding while setupComplete is false.
 */
export async function bootstrapSuperAdminClient(
  input: BootstrapSuperAdminForm,
): Promise<{ uid: string }> {
  if (await checkClientSetupComplete()) {
    throw new Error("Setup is already complete.");
  }

  const auth = getClientAuth();
  const db = getClientDb();

  const credential = await createUserWithEmailAndPassword(
    auth,
    input.email,
    input.password,
  );
  const uid = credential.user.uid;

  await updateProfile(credential.user, { displayName: input.displayName });

  const roles: RoleKey[] = ["super_admin"];
  const permissions = permissionsForRoles(roles);
  const batch = writeBatch(db);
  const now = serverTimestamp();

  for (const key of PERMISSIONS) {
    const [module] = key.split(":");
    const ref = doc(db, COLLECTIONS.permissions, key.replace(":", "_"));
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

  for (const [key, def] of Object.entries(ROLE_DEFINITIONS)) {
    batch.set(doc(db, COLLECTIONS.roles, key), {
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

  batch.set(doc(db, COLLECTIONS.users, uid), {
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

  batch.set(doc(db, COLLECTIONS.settings, SETTINGS_DOCS.company), {
    companyName: input.companyName,
    currency: "USD",
    timezone: "Africa/Kampala",
    setupComplete: true,
    createdAt: now,
    updatedAt: now,
    createdBy: uid,
    updatedBy: uid,
  });

  batch.set(doc(collection(db, COLLECTIONS.audit_logs)), {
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
  return { uid };
}
