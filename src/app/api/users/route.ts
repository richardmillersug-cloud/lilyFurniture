import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import {
  ROLE_KEYS,
  permissionsForRoles,
  type RoleKey,
} from "@/lib/auth/permissions";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  displayName: z.string().min(2),
  phone: z.string().optional(),
  roles: z.array(z.enum(ROLE_KEYS)).min(1),
});

function adminSdkConfigured() {
  return Boolean(
    process.env.FIREBASE_ADMIN_CLIENT_EMAIL &&
      process.env.FIREBASE_ADMIN_PRIVATE_KEY,
  );
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    // No service account — client invite (secondary Auth app) must create the profile.
    if (!adminSdkConfigured()) {
      return NextResponse.json(
        {
          error: "Firebase Admin SDK is not configured",
          fallback: "client",
        },
        { status: 503 },
      );
    }

    const { email, password, displayName, phone, roles } = parsed.data;
    const auth = getAdminAuth();
    const db = getAdminDb();

    const userRecord = await auth.createUser({
      email,
      password,
      displayName,
      emailVerified: false,
    });

    const uid = userRecord.uid;
    const permissions = permissionsForRoles(roles as RoleKey[]);
    const now = FieldValue.serverTimestamp();

    await db.collection(COLLECTIONS.users).doc(uid).set({
      email,
      displayName,
      phone: phone ?? "",
      roles,
      permissions,
      branchIds: [],
      status: "active",
      createdAt: now,
      updatedAt: now,
      createdBy: uid,
      updatedBy: uid,
    });

    await auth.setCustomUserClaims(uid, { roles, permissions });

    await db.collection(COLLECTIONS.audit_logs).add({
      action: "users.create",
      entityType: "users",
      entityId: uid,
      before: null,
      after: { email, roles },
      createdAt: now,
      updatedAt: now,
      createdBy: uid,
      updatedBy: uid,
    });

    return NextResponse.json({ ok: true, uid });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create user";

    if (
      message.includes("Could not load the default credentials") ||
      message.includes("Unable to detect a Project Id") ||
      message.includes("FIREBASE_ADMIN")
    ) {
      return NextResponse.json(
        { error: message, fallback: "client" },
        { status: 503 },
      );
    }

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
