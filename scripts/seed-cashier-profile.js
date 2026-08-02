/**
 * Ensures Cashier exists in Auth AND has a Firestore users/{uid} profile
 * so they appear under Super Admin → Users.
 *
 * Usage (PowerShell):
 *   $env:SEED_SUPER_ADMIN_EMAIL="your-super-admin@email.com"
 *   $env:SEED_SUPER_ADMIN_PASSWORD="your-password"
 *   node scripts/seed-cashier-profile.js
 */
const fs = require("fs");
const path = require("path");

const CASHIER = {
  email: "cashier@lillyfurniture.com",
  password: "Cashier@2026",
  displayName: "Cashier",
  roles: ["cashier"],
  permissions: [
    "customers:read",
    "customers:write",
    "products:read",
    "categories:read",
    "quotations:read",
    "quotations:write",
    "quotations:create",
    "proforma_invoices:read",
    "proforma_invoices:write",
    "sales_orders:read",
    "sales_orders:create",
    "sales_orders:write",
    "payments:read",
    "payments:write",
    "receipts:read",
    "receipts:write",
    "installment_plans:read",
    "installment_plans:write",
    "branches:read",
  ],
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

async function signUp(apiKey, email, password, displayName) {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password,
        displayName,
        returnSecureToken: true,
      }),
    },
  );
  const data = await res.json();
  if (!res.ok) {
    const code = data?.error?.message || "SIGN_UP_FAILED";
    if (code === "EMAIL_EXISTS") return null;
    throw new Error(code);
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
  if (Array.isArray(value)) {
    return {
      arrayValue: { values: value.map((v) => firestoreValue(v)) },
    };
  }
  if (typeof value === "object") {
    const fields = {};
    for (const [k, v] of Object.entries(value)) {
      fields[k] = firestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  throw new Error(`Unsupported value type: ${typeof value}`);
}

async function upsertUserDoc(projectId, idToken, uid, createdBy, profile) {
  const name = `projects/${projectId}/databases/(default)/documents/users/${uid}`;
  const url = `https://firestore.googleapis.com/v1/${name}`;
  const fields = {};
  for (const [k, v] of Object.entries(profile)) {
    fields[k] = firestoreValue(v);
  }
  // serverTimestamp equivalents
  fields.createdAt = { timestampValue: new Date().toISOString() };
  fields.updatedAt = { timestampValue: new Date().toISOString() };
  fields.createdBy = { stringValue: createdBy };
  fields.updatedBy = { stringValue: createdBy };

  const getRes = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` },
  });

  if (getRes.status === 404) {
    const createUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users?documentId=${encodeURIComponent(uid)}`;
    const createRes = await fetch(createUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${idToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ fields }),
    });
    const createData = await createRes.json();
    if (!createRes.ok) {
      throw new Error(
        createData?.error?.message || JSON.stringify(createData.error || createData),
      );
    }
    return "created";
  }

  if (!getRes.ok) {
    const err = await getRes.json();
    throw new Error(err?.error?.message || "PROFILE_READ_FAILED");
  }

  const existing = await getRes.json();
  const createdAt = existing.fields?.createdAt;
  const createdByField = existing.fields?.createdBy;
  if (createdAt) fields.createdAt = createdAt;
  if (createdByField) fields.createdBy = createdByField;
  fields.updatedAt = { timestampValue: new Date().toISOString() };
  fields.updatedBy = { stringValue: createdBy };

  const patchRes = await fetch(
    `${url}?updateMask.fieldPaths=email&updateMask.fieldPaths=displayName&updateMask.fieldPaths=phone&updateMask.fieldPaths=roles&updateMask.fieldPaths=permissions&updateMask.fieldPaths=branchIds&updateMask.fieldPaths=status&updateMask.fieldPaths=updatedAt&updateMask.fieldPaths=updatedBy`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${idToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ fields }),
    },
  );
  const patchData = await patchRes.json();
  if (!patchRes.ok) {
    throw new Error(
      patchData?.error?.message || JSON.stringify(patchData.error || patchData),
    );
  }
  return "updated";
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
    console.error(
      "Set SEED_SUPER_ADMIN_EMAIL and SEED_SUPER_ADMIN_PASSWORD, then re-run.",
    );
    process.exit(1);
  }

  // Ensure Cashier Auth exists
  let cashier = await signUp(
    apiKey,
    CASHIER.email,
    CASHIER.password,
    CASHIER.displayName,
  );
  if (!cashier) {
    cashier = await signIn(apiKey, CASHIER.email, CASHIER.password);
  }
  const cashierUid = cashier.localId;
  console.log(`Cashier Auth uid=${cashierUid}`);

  // Super Admin token is required to write users/{uid} under security rules
  const admin = await signIn(apiKey, saEmail, saPassword);
  console.log(`Super Admin uid=${admin.localId}`);

  const result = await upsertUserDoc(
    projectId,
    admin.idToken,
    cashierUid,
    admin.localId,
    {
      email: CASHIER.email,
      displayName: CASHIER.displayName,
      phone: "",
      roles: CASHIER.roles,
      permissions: CASHIER.permissions,
      branchIds: [],
      status: "active",
    },
  );

  console.log(`PROFILE_${result.toUpperCase()}`);
  console.log("Cashier should now appear under Users. Login:");
  console.log(`  ${CASHIER.email} / ${CASHIER.password}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
