"use client";

import {
  initializeApp,
  deleteApp,
  getApps,
  type FirebaseApp,
} from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  addDoc,
} from "firebase/firestore";
import { getFirebaseClientConfig } from "@/lib/firebase/config";
import { getClientAuth, getClientDb } from "@/lib/firebase/client";
import { COLLECTIONS } from "@/lib/firebase/collections";
import {
  permissionsForRoles,
  type RoleKey,
} from "@/lib/auth/permissions";
import { withCreateAudit, withUpdateAudit } from "@/lib/firebase/timestamps";

const SECONDARY_APP_NAME = "lilly-user-invite";

function getInviteApp(): FirebaseApp {
  const existing = getApps().find((a) => a.name === SECONDARY_APP_NAME);
  if (existing) return existing;
  return initializeApp(getFirebaseClientConfig(), SECONDARY_APP_NAME);
}

function authErrorCode(err: unknown): string {
  if (err && typeof err === "object" && "code" in err) {
    return String((err as { code: string }).code);
  }
  const message = err instanceof Error ? err.message : String(err);
  const match = message.match(/auth\/[a-z0-9-]+/i);
  return match?.[0]?.toLowerCase() ?? "";
}

function friendlyInviteError(err: unknown): Error {
  const code = authErrorCode(err);
  if (code === "auth/email-already-in-use") {
    return new Error(
      "That email already has a login. Use the same temporary password they were given, or reset it in Firebase Console → Authentication, then try again.",
    );
  }
  if (code === "auth/wrong-password" || code === "auth/invalid-credential") {
    return new Error(
      "That email already exists in Authentication, but this password does not match. Reset the password in Firebase Console → Authentication, then invite again with the new password.",
    );
  }
  if (code === "auth/weak-password") {
    return new Error("Password is too weak. Use at least 8 characters.");
  }
  if (code === "auth/invalid-email") {
    return new Error("Enter a valid email address.");
  }
  if (code === "auth/operation-not-allowed") {
    return new Error(
      "Email/Password sign-in is disabled. Enable it in Firebase Console → Authentication → Sign-in method.",
    );
  }
  if (code === "auth/too-many-requests") {
    return new Error("Too many attempts. Wait a moment and try again.");
  }
  if (err instanceof Error && /permission|insufficient/i.test(err.message)) {
    return new Error(
      "You do not have permission to create users. Sign in as Super Admin (or a role with users:write) and try again.",
    );
  }
  return err instanceof Error ? err : new Error(String(err));
}

export type InviteUserInput = {
  email: string;
  password: string;
  displayName: string;
  phone?: string;
  roles: RoleKey[];
  /** Optional primary branch for the new user. */
  branchId?: string;
};

/**
 * Creates an Auth user + Firestore staff profile without signing the current
 * Super Admin out (secondary Firebase app for Auth only).
 */
export async function inviteUserClient(
  input: InviteUserInput,
): Promise<{ uid: string }> {
  const currentUser = getClientAuth().currentUser;
  if (!currentUser) {
    throw new Error("You must be signed in to invite users.");
  }

  // Ensure Firestore rules see a fresh Super Admin session.
  await currentUser.getIdToken(true);

  const inviteApp = getInviteApp();
  const inviteAuth = getAuth(inviteApp);

  try {
    let uid: string;

    try {
      const credential = await createUserWithEmailAndPassword(
        inviteAuth,
        input.email.trim(),
        input.password,
      );
      uid = credential.user.uid;
      await updateProfile(credential.user, {
        displayName: input.displayName.trim(),
      });
    } catch (err) {
      const code = authErrorCode(err);
      if (code !== "auth/email-already-in-use") {
        throw friendlyInviteError(err);
      }
      // Auth already exists — verify password on secondary app to resolve UID,
      // then write/update the Firestore profile as the signed-in Super Admin.
      try {
        const existing = await signInWithEmailAndPassword(
          inviteAuth,
          input.email.trim(),
          input.password,
        );
        uid = existing.user.uid;
        await updateProfile(existing.user, {
          displayName: input.displayName.trim(),
        });
      } catch (signInErr) {
        throw friendlyInviteError(signInErr);
      }
    }

    const permissions = permissionsForRoles(input.roles);
    const db = getClientDb();
    const branchId = input.branchId?.trim() ?? "";
    const profile = {
      email: input.email.trim().toLowerCase(),
      displayName: input.displayName.trim(),
      phone: input.phone?.trim() ?? "",
      roles: input.roles,
      permissions,
      branchIds: branchId ? [branchId] : ([] as string[]),
      status: "active" as const,
    };

    const userRef = doc(db, COLLECTIONS.users, uid);
    const existingProfile = await getDoc(userRef);
    try {
      if (existingProfile.exists()) {
        await updateDoc(userRef, withUpdateAudit(profile, currentUser.uid));
      } else {
        await setDoc(userRef, withCreateAudit(profile, currentUser.uid));
      }
    } catch (writeErr) {
      throw friendlyInviteError(writeErr);
    }

    try {
      await addDoc(collection(db, COLLECTIONS.audit_logs), {
        action: existingProfile.exists() ? "users.update" : "users.create",
        entityType: "users",
        entityId: uid,
        before: null,
        after: { email: profile.email, roles: input.roles },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: currentUser.uid,
        updatedBy: currentUser.uid,
      });
    } catch {
      // Profile is the source of truth; audit failure should not block invites.
    }

    try {
      await signOut(inviteAuth);
    } catch {
      // ignore
    }

    return { uid };
  } finally {
    try {
      await deleteApp(inviteApp);
    } catch {
      // ignore — app may already be cleaned up
    }
  }
}
