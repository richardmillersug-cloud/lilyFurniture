import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import {
  initializeFirestore,
  getFirestore,
  type Firestore,
} from "firebase/firestore";
import { getStorage, type FirebaseStorage } from "firebase/storage";
import { getFirebaseClientConfig } from "./config";

let app: FirebaseApp | undefined;
let auth: Auth | undefined;
let db: Firestore | undefined;
let storage: FirebaseStorage | undefined;

function assertBrowser() {
  if (typeof window === "undefined") {
    throw new Error("Firebase client SDK must only be used in the browser.");
  }
}

export function getFirebaseApp(): FirebaseApp {
  assertBrowser();
  if (app) return app;
  app = getApps().length ? getApp() : initializeApp(getFirebaseClientConfig());
  return app;
}

export function getClientAuth(): Auth {
  if (auth) return auth;
  auth = getAuth(getFirebaseApp());
  return auth;
}

export function getClientDb(): Firestore {
  if (db) return db;
  const firebaseApp = getFirebaseApp();
  try {
    // Auto long-polling helps when WebChannel is blocked (VPN, proxies, some browsers).
    // ignoreUndefinedProperties drops `undefined` fields instead of throwing, since several
    // forms build optional fields with `value || undefined`.
    db = initializeFirestore(firebaseApp, {
      experimentalAutoDetectLongPolling: true,
      ignoreUndefinedProperties: true,
    });
  } catch {
    db = getFirestore(firebaseApp);
  }
  return db;
}

export function getClientStorage(): FirebaseStorage {
  if (storage) return storage;
  storage = getStorage(getFirebaseApp());
  return storage;
}
