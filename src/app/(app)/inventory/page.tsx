"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Inventory hub → Stock (finished goods on hand). */
export default function InventoryHubRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/inventory/finished-goods");
  }, [router]);

  return <p className="text-[var(--lf-muted)]">Opening stock…</p>;
}
