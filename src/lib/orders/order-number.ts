import { generateDocumentNumber } from "@/lib/documents/document-number";
import type { OrderChannel } from "@/types/firestore";

/** System-generated order number, e.g. ORD-G-20260721-A3F9 */
export function generateOrderNumber(channel: OrderChannel = "ground"): string {
  const channelCode = channel === "online" ? "O" : "G";
  return generateDocumentNumber(`ORD-${channelCode}`);
}

/** System-generated sales order number, e.g. SO-20260721-A3F9 */
export function generateSalesOrderNumber(): string {
  return generateDocumentNumber("SO");
}
