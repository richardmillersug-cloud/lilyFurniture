import { NextResponse } from "next/server";
import {
  COLLECTIONS,
  SETTINGS_DOCS,
} from "@/lib/firebase/collections";
import { getAppEnvironment } from "@/lib/firebase/config";

/**
 * Health endpoint confirming env-driven Firebase wiring (no secrets exposed).
 */
export async function GET() {
  return NextResponse.json({
    app: process.env.NEXT_PUBLIC_APP_NAME ?? "Lilly Furniture",
    environment: getAppEnvironment(),
    firebaseProjectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? null,
    collections: Object.values(COLLECTIONS),
    settingsDocs: SETTINGS_DOCS,
    configured: Boolean(
      process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
        process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
        process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    ),
  });
}
