/**
 * Seeds the starter product category taxonomy (top-level categories + sub-categories)
 * directly into Firestore via the Admin SDK. Safe to re-run — skips any category
 * whose slug already exists.
 *
 * Usage:
 *   node scripts/seed-categories.js
 */
const fs = require("fs");
const path = require("path");
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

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

const STARTER_CATEGORIES = [
  {
    name: "Living Room",
    slug: "living-room",
    children: [
      { name: "Sofa Sets", slug: "living-room-sofa-sets" },
      { name: "Corner Sofas", slug: "living-room-corner-sofas" },
      { name: "Recliners", slug: "living-room-recliners" },
      { name: "Coffee Tables", slug: "living-room-coffee-tables" },
      { name: "TV Stands", slug: "living-room-tv-stands" },
      { name: "Side Tables", slug: "living-room-side-tables" },
      { name: "Console Tables", slug: "living-room-console-tables" },
    ],
  },
  {
    name: "Bedroom",
    slug: "bedroom",
    children: [
      { name: "Beds", slug: "bedroom-beds" },
      { name: "Wardrobes", slug: "bedroom-wardrobes" },
      { name: "Dressing Tables", slug: "bedroom-dressing-tables" },
      { name: "Bedside Tables", slug: "bedroom-bedside-tables" },
      { name: "Chest of Drawers", slug: "bedroom-chest-of-drawers" },
    ],
  },
  {
    name: "Dining Room",
    slug: "dining-room",
    children: [
      { name: "Dining Tables", slug: "dining-room-dining-tables" },
      { name: "Dining Chairs", slug: "dining-room-dining-chairs" },
      { name: "Dining Sets", slug: "dining-room-dining-sets" },
    ],
  },
  {
    name: "Office Furniture",
    slug: "office-furniture",
    children: [
      { name: "Executive Desks", slug: "office-furniture-executive-desks" },
      { name: "Office Chairs", slug: "office-furniture-office-chairs" },
      { name: "Filing Cabinets", slug: "office-furniture-filing-cabinets" },
      { name: "Conference Tables", slug: "office-furniture-conference-tables" },
    ],
  },
];

async function main() {
  const env = loadEnvLocal();

  const projectId = env.FIREBASE_ADMIN_PROJECT_ID || env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId || !clientEmail || !privateKey) {
    console.error(
      "Missing FIREBASE_ADMIN_PROJECT_ID / FIREBASE_ADMIN_CLIENT_EMAIL / FIREBASE_ADMIN_PRIVATE_KEY in .env.local. " +
        "Use 'Add stock categories' / 'Add workshop categories' in the app instead.",
    );
    process.exit(1);
  }

  initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
    projectId,
  });

  const db = getFirestore();
  db.settings({ ignoreUndefinedProperties: true });

  const existing = await db.collection("categories").get();
  const slugToId = new Map();
  existing.forEach((doc) => {
    const slug = doc.data().slug;
    if (slug) slugToId.set(slug, doc.id);
  });

  let created = 0;
  let skipped = 0;

  for (const parent of STARTER_CATEGORIES) {
    let parentId = slugToId.get(parent.slug);
    if (parentId) {
      skipped += 1;
    } else {
      const ref = await db.collection("categories").add({
        name: parent.name,
        slug: parent.slug,
        parentId: null,
        productKind: "finished_product",
        isActive: true,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      parentId = ref.id;
      slugToId.set(parent.slug, parentId);
      created += 1;
      console.log(`Created "${parent.name}" (${ref.id})`);
    }

    for (const child of parent.children ?? []) {
      if (slugToId.has(child.slug)) {
        skipped += 1;
        continue;
      }
      const ref = await db.collection("categories").add({
        name: child.name,
        slug: child.slug,
        parentId,
        productKind: "finished_product",
        isActive: true,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      slugToId.set(child.slug, ref.id);
      created += 1;
      console.log(`  Created "${child.name}" (${ref.id}) under "${parent.name}"`);
    }
  }

  console.log(`\nDone. Created ${created}, skipped ${skipped} (already existed).`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
