import { redirect } from "next/navigation";

/** Legacy create URL — inventory is now split by kind. */
export default function LegacyInventoryNewRedirect() {
  redirect("/inventory/finished-goods/new");
}
