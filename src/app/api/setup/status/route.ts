import { NextResponse } from "next/server";
import { isSetupComplete } from "@/lib/auth/bootstrap";

export async function GET() {
  try {
    const complete = await isSetupComplete();
    return NextResponse.json({ setupComplete: complete });
  } catch {
    // Admin SDK unavailable — client will probe Firestore directly
    return NextResponse.json({
      setupComplete: null,
      fallback: "client",
    });
  }
}
