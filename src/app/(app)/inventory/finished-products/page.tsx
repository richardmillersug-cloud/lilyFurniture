import { redirect } from "next/navigation";

/** Legacy path — renamed to finished goods. */
export default function LegacyFinishedProductsRedirect() {
  redirect("/inventory/finished-goods");
}
