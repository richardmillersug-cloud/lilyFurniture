import {
  applicationDefault,
  cert,
  getApps,
  initializeApp,
  type App,
} from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { getFirebaseAdminConfig } from "./config";

function createAdminApp(): App {
  if (getApps().length) {
    return getApps()[0]!;
  }

  const { projectId, clientEmail, privateKey } = getFirebaseAdminConfig();

  if (clientEmail && privateKey && projectId) {
    return initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey,
      }),
      projectId,
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    });
  }

  // Local / CI: Application Default Credentials or emulator
  return initializeApp({
    credential: applicationDefault(),
    projectId: projectId || undefined,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  });
}

export function getAdminApp(): App {
  return createAdminApp();
}

export function getAdminAuth() {
  return getAuth(getAdminApp());
}

let adminDbConfigured = false;

export function getAdminDb() {
  const dbInstance = getFirestore(getAdminApp());
  if (!adminDbConfigured) {
    // Drop `undefined` fields instead of throwing, matching the client SDK config.
    dbInstance.settings({ ignoreUndefinedProperties: true });
    adminDbConfigured = true;
  }
  return dbInstance;
}

export function getAdminStorage() {
  return getStorage(getAdminApp());
}
