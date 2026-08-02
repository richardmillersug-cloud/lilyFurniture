import type { UserDoc } from "@/types/firestore";

/** Primary branch assigned to the user (first in `branchIds`). */
export function primaryBranchId(
  profile: Pick<UserDoc, "branchIds"> | null | undefined,
): string {
  const id = profile?.branchIds?.[0];
  return typeof id === "string" ? id.trim() : "";
}
