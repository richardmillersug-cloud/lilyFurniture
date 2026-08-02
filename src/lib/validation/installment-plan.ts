import { z } from "zod";
import { partyTypeValues } from "./payment";
import {
  optionalNumberField,
  optionalTextField,
  requiredNumberField,
  requiredTextField,
} from "./helpers";

export const installmentFrequencyValues = ["weekly", "biweekly", "monthly"] as const;
export const installmentReferenceTypeValues = ["sales_order", "purchase", "other"] as const;

export const installmentPlanSchema = z
  .object({
    number: optionalTextField(60),
    partyType: z.enum(partyTypeValues, "Select customer or supplier"),
    customerId: optionalTextField(200),
    supplierId: optionalTextField(200),
    branchId: requiredTextField("Branch ID"),
    referenceType: z.enum(installmentReferenceTypeValues, "Select a reference type"),
    referenceLabel: optionalTextField(200),
    totalAmount: requiredNumberField("Total amount", { positive: true }),
    downPayment: optionalNumberField({ min: 0 }),
    numberOfInstallments: requiredNumberField("Number of installments", { min: 1 }),
    frequency: z.enum(installmentFrequencyValues, "Select a frequency"),
    startDate: requiredTextField("Start date"),
    notes: optionalTextField(1000),
  })
  .superRefine((data, ctx) => {
    if (data.partyType === "customer" && !data.customerId?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["customerId"],
        message: "Customer is required for a customer installment plan",
      });
    }
    if (data.partyType === "supplier" && !data.supplierId?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["supplierId"],
        message: "Supplier is required for a supplier installment plan",
      });
    }
    if (data.downPayment > data.totalAmount) {
      ctx.addIssue({
        code: "custom",
        path: ["downPayment"],
        message: "Down payment cannot exceed the total amount",
      });
    }
  });

export type InstallmentPlanFormValues = z.infer<typeof installmentPlanSchema>;
