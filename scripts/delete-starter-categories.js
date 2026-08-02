/**
 * Deletes the starter furniture category taxonomy by slug (children first, then parents).
 *
 * Prefers Firebase Admin SDK when FIREBASE_ADMIN_* is set; otherwise signs in as
 * Super Admin and deletes via the Firestore REST API (same pattern as seed-cashier-profile).
 *
 * Usage (Admin SDK):
 *   node scripts/delete-starter-categories.js
 *
 * Usage (REST / client):
 *   $env:SEED_SUPER_ADMIN_EMAIL="you@example.com"
 *   $env:SEED_SUPER_ADMIN_PASSWORD="your-password"
 *   node scripts/delete-starter-categories.js
 */
const fs = require("fs");
const path = require("path");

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

/** Child slugs first, then top-level parents (current defaults + legacy starter set). */
const SLUGS_TO_DELETE = [
  // Current defaults
  "living-room-sofa-sets",
  "living-room-corner-sofas",
  "living-room-recliners",
  "living-room-coffee-tables",
  "living-room-tv-stands",
  "living-room-side-tables",
  "living-room-console-tables",
  "bedroom-beds",
  "bedroom-wardrobes",
  "bedroom-dressing-tables",
  "bedroom-bedside-tables",
  "bedroom-chest-of-drawers",
  "dining-room-dining-tables",
  "dining-room-dining-chairs",
  "dining-room-dining-sets",
  "office-furniture-executive-desks",
  "office-furniture-office-chairs",
  "office-furniture-filing-cabinets",
  "office-furniture-conference-tables",
  "office-furniture",
  "living-room",
  "dining-room",
  "bedroom",
  // Legacy starter set
  "office-workspaces",
  "bedroom-vanity",
  "living-room-surfaces",
  "living-room-storage-display",
  "bedroom-storage",
  "office-storage",
  "bedroom-sleeping",
  "dining-room-serving",
  "living-room-seating",
  "outdoor-patio",
  "dining-room-eating",
  "outdoor",
  "office",
];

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

function fieldString(fields, key) {
  return fields?.[key]?.stringValue ?? null;
}

async function listCategoriesRest(projectId, idToken) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/categories`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || "LIST_CATEGORIES_FAILED");
  }
  const docs = data.documents ?? [];
  const bySlug = new Map();
  for (const doc of docs) {
    const id = doc.name.split("/").pop();
    const slug = fieldString(doc.fields, "slug");
    const name = fieldString(doc.fields, "name") || slug || id;
    if (slug) bySlug.set(slug, { id, name });
  }
  return bySlug;
}

async function deleteCategoryRest(projectId, idToken, id) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/categories/${encodeURIComponent(id)}`;
  const res = await fetch(url, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error?.message || `DELETE_FAILED:${id}`);
  }
}

async function deleteWithAdmin(env) {
  const { initializeApp, cert } = require("firebase-admin/app");
  const { getFirestore } = require("firebase-admin/firestore");

  const projectId =
    env.FIREBASE_ADMIN_PROJECT_ID || env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) return null;

  initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
    projectId,
  });
  const db = getFirestore();
  const snap = await db.collection("categories").get();
  const bySlug = new Map();
  snap.forEach((doc) => {
    const slug = doc.data().slug;
    if (slug) bySlug.set(slug, { id: doc.id, name: doc.data().name });
  });

  return {
    bySlug,
    async deleteOne(id) {
      await db.collection("categories").doc(id).delete();
    },
  };
}

async function deleteWithRest(env) {
  const apiKey = env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const projectId = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!apiKey || !projectId) {
    throw new Error("Missing NEXT_PUBLIC_FIREBASE_API_KEY / PROJECT_ID in .env.local");
  }

  const saEmail = process.env.SEED_SUPER_ADMIN_EMAIL;
  const saPassword = process.env.SEED_SUPER_ADMIN_PASSWORD;
  if (!saEmail || !saPassword) {
    throw new Error(
      "No FIREBASE_ADMIN_* credentials. Set SEED_SUPER_ADMIN_EMAIL and SEED_SUPER_ADMIN_PASSWORD, then re-run.\n" +
        "Or use Clear all categories on /categories while signed in as admin.",
    );
  }

  const admin = await signIn(apiKey, saEmail, saPassword);
  console.log(`Signed in as Super Admin (uid=${admin.localId})`);
  const bySlug = await listCategoriesRest(projectId, admin.idToken);

  return {
    bySlug,
    async deleteOne(id) {
      await deleteCategoryRest(projectId, admin.idToken, id);
    },
  };
}

async function main() {
  const env = loadEnvLocal();
  let client = await deleteWithAdmin(env);
  if (!client) {
    console.log("Admin SDK credentials not found; using REST + Super Admin sign-in…");
    client = await deleteWithRest(env);
  } else {
    console.log("Using Firebase Admin SDK…");
  }

  let deleted = 0;
  let missing = 0;

  for (const slug of SLUGS_TO_DELETE) {
    const row = client.bySlug.get(slug);
    if (!row) {
      console.log(`Skip (not found): ${slug}`);
      missing += 1;
      continue;
    }
    await client.deleteOne(row.id);
    deleted += 1;
    console.log(`Deleted "${row.name}" (${slug}) → ${row.id}`);
  }

  console.log(`\nDone. Deleted ${deleted}, not found ${missing}.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
