import { addDays, addMonths, formatISO } from "date-fns";
import type {
  InstallmentFrequency,
  InstallmentScheduleItem,
  InstallmentStatus,
} from "@/types/firestore";

/** Builds an even installment schedule for the amount remaining after any down payment. */
export function buildInstallmentSchedule(params: {
  totalAmount: number;
  downPayment: number;
  numberOfInstallments: number;
  frequency: InstallmentFrequency;
  startDate: string;
}): InstallmentScheduleItem[] {
  const count = Math.max(1, Math.floor(params.numberOfInstallments));
  const financed = Math.max(
    Math.round((params.totalAmount - params.downPayment) * 100) / 100,
    0,
  );
  const base = Math.floor((financed / count) * 100) / 100;
  const start = new Date(`${params.startDate}T00:00:00`);

  const items: InstallmentScheduleItem[] = [];
  let allocated = 0;
  for (let i = 0; i < count; i++) {
    const isLast = i === count - 1;
    const amount = isLast ? Math.round((financed - allocated) * 100) / 100 : base;
    allocated += amount;

    const due =
      params.frequency === "weekly"
        ? addDays(start, i * 7)
        : params.frequency === "biweekly"
          ? addDays(start, i * 14)
          : addMonths(start, i);

    items.push({
      index: i + 1,
      dueDate: formatISO(due, { representation: "date" }),
      amount,
      paidAmount: 0,
      status: "pending",
      paidAt: null,
    });
  }
  return items;
}

/** Total scheduled and paid across a plan's installments. */
export function summarizeInstallments(installments: InstallmentScheduleItem[]) {
  const totalScheduled = installments.reduce((sum, item) => sum + item.amount, 0);
  const totalPaid = installments.reduce((sum, item) => sum + item.paidAmount, 0);
  const allPaid = installments.length > 0 && installments.every((item) => item.status === "paid");
  return { totalScheduled, totalPaid, allPaid };
}

/** Refreshes "pending" installments to "overdue" when their due date has passed. */
export function withOverdueFlags(installments: InstallmentScheduleItem[]): InstallmentScheduleItem[] {
  const today = formatISO(new Date(), { representation: "date" });
  return installments.map((item) =>
    item.status === "pending" && item.dueDate < today
      ? { ...item, status: "overdue" as InstallmentStatus }
      : item,
  );
}

/** Applies a payment amount to a specific installment, returning the updated schedule. */
export function applyPaymentToInstallment(
  installments: InstallmentScheduleItem[],
  targetIndex: number,
  amount: number,
): InstallmentScheduleItem[] {
  const nowIso = new Date().toISOString();
  return installments.map((item) => {
    if (item.index !== targetIndex) return item;
    const paidAmount = Math.min(
      item.amount,
      Math.round((item.paidAmount + amount) * 100) / 100,
    );
    const status: InstallmentStatus =
      paidAmount >= item.amount ? "paid" : paidAmount > 0 ? "partial" : item.status;
    return {
      ...item,
      paidAmount,
      status,
      paidAt: status === "paid" ? nowIso : item.paidAt,
    };
  });
}

export function nextPayableInstallment(
  installments: InstallmentScheduleItem[],
): InstallmentScheduleItem | undefined {
  return installments.find((item) => item.status !== "paid");
}
