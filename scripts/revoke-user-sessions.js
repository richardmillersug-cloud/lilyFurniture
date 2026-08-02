/**
 * Force-logs-out a user by revoking all of their Firebase Auth refresh
 * tokens. Existing ID tokens remain valid until they expire (~1 hour), but
 * the app re-checks tokens via onIdTokenChanged/session refresh, and any
 * token refresh or new sign-in attempt after this runs will require the
 * user to sign in again.
 *
 * Usage:
 *   node scripts/revoke-user-sessions.js <email>
 *   node scripts/revoke-user-sessions.js            (defaults to cashier@lillyfurniture.com)
 */
const fs = require("fs");
const path = require("path");
const { initializeApp, cert } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  const env = {};
  if (!fs.existsSync(envPath)) throw new Error(".env.local not found");
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[key] = value;
  }
  return env;
}

async function main() {
  const email = process.argv[2] || "cashier@lillyfurniture.com";
  const env = loadEnvLocal();

  const projectId = env.FIREBASE_ADMIN_PROJECT_ID || env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId || !clientEmail || !privateKey) {
    console.error(
      "Missing FIREBASE_ADMIN_PROJECT_ID / FIREBASE_ADMIN_CLIENT_EMAIL / FIREBASE_ADMIN_PRIVATE_KEY in .env.local",
    );
    process.exit(1);
  }

  initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
    projectId,
  });

  const auth = getAuth();
  const user = await auth.getUserByEmail(email);
  await auth.revokeRefreshTokens(user.uid);

  const updated = await auth.getUser(user.uid);
  const revokedAtSeconds = updated.tokensValidAfterTime
    ? Math.floor(new Date(updated.tokensValidAfterTime).getTime() / 1000)
    : null;

  console.log(`REVOKED uid=${user.uid} email=${email}`);
  if (revokedAtSeconds) {
    console.log(`tokensValidAfterTime=${updated.tokensValidAfterTime}`);
  }
  console.log(
    "The user will be signed out next time their session is refreshed or they reload the app.",
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
