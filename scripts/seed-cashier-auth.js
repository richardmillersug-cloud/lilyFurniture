/**
 * Creates the Cashier Firebase Auth account via Identity Toolkit REST API.
 * Does not write Firestore (needs Super Admin invite for the profile).
 * Usage: node scripts/seed-cashier-auth.js
 */
const fs = require("fs");
const path = require("path");

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  const env = {};
  if (!fs.existsSync(envPath)) {
    throw new Error(".env.local not found");
  }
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
  const env = loadEnvLocal();
  const apiKey = env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!apiKey) throw new Error("NEXT_PUBLIC_FIREBASE_API_KEY missing");

  const email = "cashier@lillyfurniture.com";
  const password = "Cashier@2026";
  const displayName = "Cashier";

  const url = `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      password,
      displayName,
      returnSecureToken: true,
    }),
  });
  const data = await res.json();

  if (!res.ok) {
    const code = data?.error?.message || "UNKNOWN";
    if (code === "EMAIL_EXISTS") {
      console.log("AUTH_EXISTS");
      console.log("Email already registered in Firebase Auth.");
      console.log("If login still fails, reset the password in Firebase Console → Authentication,");
      console.log("or re-invite from /users/new while signed in as Super Admin (same email/password).");
      process.exit(0);
    }
    console.error("AUTH_CREATE_FAILED", code);
    process.exit(1);
  }

  console.log("AUTH_CREATED");
  console.log(`uid=${data.localId}`);
  console.log("Next: sign in as Super Admin → Users → Invite user → Create user");
  console.log("(same email/password; Cashier role) to write the Firestore profile.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
