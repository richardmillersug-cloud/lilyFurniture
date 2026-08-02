import { z } from "zod";
import { optionalTextField, requiredNumberField, requiredTextField } from "./helpers";

/** Receivable ("customer") vs. payable ("supplier") payment direction. */
export const partyTypeValues = ["customer", "supplier"] as const;

export const paymentMethodValues = [
  "cash",
  "card",
  "bank_transfer",
  "mobile_money",
  "cheque",
  "online_payment",
  "credit_note",
  "other",
] as const;

export const paymentSchema = z
  .object({
    number: optionalTextField(60),
    partyType: z.enum(partyTypeValues, "Select customer or supplier"),
    customerId: optionalTextField(200),
    salesOrderId: optionalTextField(200),
    invoiceNumber: optionalTextField(120),
    supplierId: optionalTextField(200),
    purchaseReference: optionalTextField(200),
    branchId: requiredTextField("Branch ID"),
    amount: requiredNumberField("Amount", { positive: true }),
    method: z.enum(paymentMethodValues, "Select a payment method"),
    reference: optionalTextField(120),
    installmentPlanId: optionalTextField(200),
    notes: optionalTextField(1000),
  })
  .superRefine((data, ctx) => {
    if (data.partyType === "customer" && !data.customerId?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["customerId"],
        message: "Customer is required for a customer payment",
      });
    }
    if (data.partyType === "supplier" && !data.supplierId?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["supplierId"],
        message: "Supplier is required for a supplier payment",
      });
    }
  });

export type PaymentFormValues = z.infer<typeof paymentSchema>;
