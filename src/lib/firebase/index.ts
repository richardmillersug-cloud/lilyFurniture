/**
 * Re-exports for Firestore data access helpers.
 */
export { COLLECTIONS, SETTINGS_DOCS } from "./collections";
export { getFirebaseApp, getClientAuth, getClientDb, getClientStorage } from "./client";
export { withCreateAudit, withUpdateAudit } from "./timestamps";
export {
  getAppEnvironment,
  getFirebaseClientConfig,
  getFirebaseAdminConfig,
} from "./config";
