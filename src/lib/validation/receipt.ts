import { z } from "zod";
import { optionalTextField, requiredNumberField, requiredTextField } from "./helpers";

export const receiptSchema = z.object({
  number: optionalTextField(60),
  paymentId: requiredTextField("Payment ID"),
  salesOrderId: requiredTextField("Sales order ID"),
  customerId: requiredTextField("Customer ID"),
  branchId: requiredTextField("Branch ID"),
  amount: requiredNumberField("Amount", { positive: true }),
});

export type ReceiptFormValues = z.infer<typeof receiptSchema>;
