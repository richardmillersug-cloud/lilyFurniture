import { NextResponse } from "next/server";
import {
  bootstrapSuperAdmin,
  isSetupComplete,
} from "@/lib/auth/bootstrap";
import { bootstrapSuperAdminSchema } from "@/lib/auth/setup-schema";

export async function POST(request: Request) {
  try {
    if (await isSetupComplete()) {
      return NextResponse.json(
        { error: "Setup is already complete." },
        { status: 409 },
      );
    }

    const body = await request.json();
    const parsed = bootstrapSuperAdminSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const result = await bootstrapSuperAdmin(parsed.data);
    return NextResponse.json({
      ok: true,
      uid: result.uid,
      message: "Super Admin created successfully.",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Setup failed unexpectedly.";

    // Signal client to use Firestore client bootstrap when Admin SDK is missing
    if (
      message.includes("Could not load the default credentials") ||
      message.includes("Unable to detect a Project Id") ||
      message.includes("FIREBASE_ADMIN")
    ) {
      return NextResponse.json(
        { error: message, fallback: "client" },
        { status: 503 },
      );
    }

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
