"use client";

import { COLLECTIONS } from "@/lib/firebase/collections";
import { createDocument } from "@/lib/firebase/writes";
import type { BranchDoc } from "@/types/firestore";

export const NATETE_BRANCH = {
  name: "Natete",
  code: "NATETE",
  address: "Natete, Kampala",
  phone: "",
  isActive: true,
} as const;

export type EnsureNateteBranchResult =
  | { status: "created"; id: string }
  | { status: "exists"; id: string };

/**
 * Ensures the Natete branch exists (matched by code NATETE). Safe to re-run.
 */
export async function ensureNateteBranch(
  existing: (Pick<BranchDoc, "code" | "name"> & { id: string })[],
): Promise<EnsureNateteBranchResult> {
  const found = existing.find(
    (b) =>
      (b.code || "").toUpperCase() === NATETE_BRANCH.code ||
      (b.name || "").toLowerCase() === "natete" ||
      (b.name || "").toLowerCase() === "nattete",
  );
  if (found) {
    return { status: "exists", id: found.id };
  }

  const id = await createDocument(COLLECTIONS.branches, {
    name: NATETE_BRANCH.name,
    code: NATETE_BRANCH.code,
    address: NATETE_BRANCH.address,
    phone: NATETE_BRANCH.phone,
    isActive: true,
  });
  return { status: "created", id };
}
