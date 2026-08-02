/**
 * Ensures the Natete branch exists in Firestore.
 *
 * Usage (PowerShell):
 *   $env:SEED_SUPER_ADMIN_EMAIL="your-super-admin@email.com"
 *   $env:SEED_SUPER_ADMIN_PASSWORD="your-password"
 *   node scripts/seed-natete-branch.js
 */
const fs = require("fs");
const path = require("path");

const BRANCH = {
  name: "Natete",
  code: "NATETE",
  address: "Natete, Kampala",
  phone: "",
  isActive: true,
};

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

async function signIn(apiKey, email, password) {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || "SIGN_IN_FAILED");
  }
  return data;
}

function firestoreValue(value) {
  if (value === null) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") {
    return Number.isInteger(value)
      ? { integerValue: String(value) }
      : { doubleValue: value };
  }
  throw new Error(`Unsupported value type: ${typeof value}`);
}

async function listBranches(projectId, idToken) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/branches?pageSize=200`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || "LIST_BRANCHES_FAILED");
  }
  return data.documents || [];
}

async function createBranch(projectId, idToken, uid) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/branches`;
  const now = new Date().toISOString();
  const fields = {
    name: firestoreValue(BRANCH.name),
    code: firestoreValue(BRANCH.code),
    address: firestoreValue(BRANCH.address),
    phone: firestoreValue(BRANCH.phone),
    isActive: firestoreValue(BRANCH.isActive),
    createdAt: { timestampValue: now },
    updatedAt: { timestampValue: now },
    createdBy: { stringValue: uid },
    updatedBy: { stringValue: uid },
  };
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${idToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ fields }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      data?.error?.message || JSON.stringify(data.error || data),
    );
  }
  return data.name?.split("/").pop();
}

async function main() {
  const env = loadEnvLocal();
  const apiKey = env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const projectId = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!apiKey || !projectId) {
    throw new Error("Missing Firebase public config in .env.local");
  }

  const saEmail = process.env.SEED_SUPER_ADMIN_EMAIL;
  const saPassword = process.env.SEED_SUPER_ADMIN_PASSWORD;
  if (!saEmail || !saPassword) {
    throw new Error(
      "Set SEED_SUPER_ADMIN_EMAIL and SEED_SUPER_ADMIN_PASSWORD env vars",
    );
  }

  const auth = await signIn(apiKey, saEmail, saPassword);
  const docs = await listBranches(projectId, auth.idToken);
  const exists = docs.some((d) => {
    const code = (d.fields?.code?.stringValue || "").toUpperCase();
    const name = (d.fields?.name?.stringValue || "").toLowerCase();
    return (
      code === BRANCH.code || name === "natete" || name === "nattete"
    );
  });

  if (exists) {
    console.log("Natete branch already exists.");
    return;
  }

  const id = await createBranch(projectId, auth.idToken, auth.localId);
  console.log(`Created Natete branch (${BRANCH.code}) id=${id}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
