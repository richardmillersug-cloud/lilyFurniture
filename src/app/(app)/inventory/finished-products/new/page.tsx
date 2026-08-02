import { redirect } from "next/navigation";

/** Legacy path — renamed to finished goods. */
export default function LegacyFinishedProductsNewRedirect() {
  redirect("/inventory/finished-goods/new");
}
