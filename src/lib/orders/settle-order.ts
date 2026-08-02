import { formatISO } from "date-fns";
import { serverTimestamp } from "firebase/firestore";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { createDocument, updateDocument } from "@/lib/firebase/writes";
import { buildInstallmentSchedule } from "@/lib/installments";
import type {
  CashlessChannel,
  InstallmentFrequency,
  OrderSettlementType,
  PaymentMethod,
  SalesOrderDoc,
} from "@/types/firestore";

export type CashlessPaymentDetails = {
  channel: CashlessChannel;
  /** Transaction / receipt / confirmation reference (required). */
  reference: string;
  mobileMoneyProvider?: string;
  payerPhone?: string;
  payerName?: string;
  bankName?: string;
  accountName?: string;
};

export type SettleOrderParams = {
  orderId: string;
  order: Pick<
    SalesOrderDoc,
    | "number"
    | "customerId"
    | "branchId"
    | "grandTotal"
    | "amountPaid"
    | "customerSnapshot"
    | "isWalkIn"
  >;
  settlement: OrderSettlementType;
  downPayment?: number;
  installments?: number;
  frequency?: InstallmentFrequency;
  startDate?: string;
  cashless?: CashlessPaymentDetails;
};

export type SettleOrderResult = {
  paymentId?: string;
  receiptId?: string;
  installmentPlanId?: string;
  nextStatus: SalesOrderDoc["status"];
};

function cashlessMethod(channel: CashlessChannel): PaymentMethod {
  return channel === "mobile_money" ? "mobile_money" : "bank_transfer";
}

function cashlessNotes(
  orderNumber: string,
  details: CashlessPaymentDetails,
): string {
  const parts = [
    `Cashless settlement for order ${orderNumber}`,
    details.channel === "mobile_money" ? "Mobile money" : "Bank transfer",
    details.mobileMoneyProvider
      ? `Provider: ${details.mobileMoneyProvider}`
      : null,
    details.payerPhone ? `Phone: ${details.payerPhone}` : null,
    details.payerName ? `Payer: ${details.payerName}` : null,
    details.bankName ? `Bank: ${details.bankName}` : null,
    details.accountName ? `Account name: ${details.accountName}` : null,
    details.reference ? `Ref: ${details.reference}` : null,
  ];
  return parts.filter(Boolean).join(" · ");
}

/** Record cash / cashless / credit / installment settlement against a sales order. */
export async function settleSalesOrder(
  params: SettleOrderParams,
): Promise<SettleOrderResult> {
  const {
    orderId,
    order,
    settlement,
    downPayment = 0,
    installments = 3,
    frequency = "monthly",
    startDate = formatISO(new Date(), { representation: "date" }),
    cashless,
  } = params;

  const customerId = order.customerId;
  const branchId = order.branchId || "";
  const total = order.grandTotal ?? 0;
  const customerName =
    order.customerSnapshot?.name || (order.isWalkIn ? "Walk-in" : "") || "";
  const orderNumber = order.number || "";
  const paymentPartyFields = {
    partyType: "customer" as const,
    direction: "in" as const,
    customerId,
    salesOrderId: orderId,
    branchId,
    ...(customerName ? { customerName } : {}),
    ...(orderNumber ? { orderNumber } : {}),
  };
  let paymentId: string | undefined;
  let receiptId: string | undefined;
  let installmentPlanId: string | undefined;
  let amountPaid = order.amountPaid ?? 0;
  let nextStatus: SalesOrderDoc["status"] = "invoiced";

  if (settlement === "cash") {
    const receiptNumber = `RCP-${Date.now()}`;
    paymentId = await createDocument(COLLECTIONS.payments, {
      number: `PAY-${Date.now()}`,
      ...paymentPartyFields,
      amount: total,
      method: "cash",
      invoiceNumber: receiptNumber,
      notes: `Cash settlement for order ${order.number}`,
    });
    receiptId = await createDocument(COLLECTIONS.receipts, {
      number: receiptNumber,
      paymentId,
      salesOrderId: orderId,
      customerId,
      branchId,
      amount: total,
      issuedAt: serverTimestamp(),
    });
    amountPaid = total;
  }

  if (settlement === "cashless") {
    if (!cashless?.channel || !cashless.reference.trim()) {
      throw new Error("Cashless payment requires a channel and transaction reference.");
    }
    const method = cashlessMethod(cashless.channel);
    const receiptNumber = `RCP-${Date.now()}`;
    paymentId = await createDocument(COLLECTIONS.payments, {
      number: `PAY-${Date.now()}`,
      ...paymentPartyFields,
      amount: total,
      method,
      reference: cashless.reference.trim(),
      cashlessChannel: cashless.channel,
      invoiceNumber: receiptNumber,
      ...(cashless.mobileMoneyProvider
        ? { mobileMoneyProvider: cashless.mobileMoneyProvider.trim() }
        : {}),
      ...(cashless.payerPhone ? { payerPhone: cashless.payerPhone.trim() } : {}),
      ...(cashless.bankName ? { bankName: cashless.bankName.trim() } : {}),
      ...(cashless.accountName
        ? { accountName: cashless.accountName.trim() }
        : {}),
      notes: cashlessNotes(order.number, cashless),
    });
    receiptId = await createDocument(COLLECTIONS.receipts, {
      number: receiptNumber,
      paymentId,
      salesOrderId: orderId,
      customerId,
      branchId,
      amount: total,
      issuedAt: serverTimestamp(),
    });
    amountPaid = total;
  }

  if (settlement === "credit") {
    const receiptNumber = `RCP-${Date.now()}`;
    paymentId = await createDocument(COLLECTIONS.payments, {
      number: `PAY-${Date.now()}`,
      ...paymentPartyFields,
      amount: 0,
      method: "other",
      invoiceNumber: receiptNumber,
      notes: `On credit — order ${order.number}`,
    });
    receiptId = await createDocument(COLLECTIONS.receipts, {
      number: receiptNumber,
      paymentId,
      salesOrderId: orderId,
      customerId,
      branchId,
      amount: total,
      issuedAt: serverTimestamp(),
    });
    amountPaid = 0;
    nextStatus = "on_credit";
  }

  if (settlement === "installment") {
    const schedule = buildInstallmentSchedule({
      totalAmount: total,
      downPayment,
      numberOfInstallments: installments,
      frequency,
      startDate,
    });

    installmentPlanId = await createDocument(COLLECTIONS.installment_plans, {
      number: `INST-${Date.now()}`,
      partyType: "customer",
      customerId,
      branchId,
      referenceType: "sales_order",
      referenceLabel: order.number,
      salesOrderId: orderId,
      totalAmount: total,
      downPayment,
      numberOfInstallments: installments,
      frequency,
      startDate,
      installments: schedule,
      amountPaid: downPayment,
      status: "active",
      notes: `Installments for order ${order.number}`,
    });

    if (downPayment > 0) {
      const receiptNumber = `RCP-${Date.now()}`;
      paymentId = await createDocument(COLLECTIONS.payments, {
        number: `PAY-${Date.now()}`,
        ...paymentPartyFields,
        amount: downPayment,
        method: "cash",
        installmentPlanId,
        installmentIndex: 0,
        invoiceNumber: receiptNumber,
        notes: `Down payment for order ${order.number}`,
      });
      receiptId = await createDocument(COLLECTIONS.receipts, {
        number: receiptNumber,
        paymentId,
        salesOrderId: orderId,
        customerId,
        branchId,
        amount: downPayment,
        issuedAt: serverTimestamp(),
      });
    }

    amountPaid = downPayment;
  }

  await updateDocument(COLLECTIONS.sales_orders, orderId, {
    status: nextStatus,
    settlementType: settlement,
    amountPaid,
    invoiceStatus: settlement === "credit" ? "on_credit" : "invoiced",
    ...(paymentId ? { paymentId } : {}),
    ...(receiptId ? { receiptId } : {}),
    ...(installmentPlanId ? { installmentPlanId } : {}),
  });

  return { paymentId, receiptId, installmentPlanId, nextStatus };
}

export function settleRedirectHref(
  orderId: string,
  result: SettleOrderResult,
): string {
  if (result.receiptId) return `/orders/${orderId}/receipt`;
  if (result.installmentPlanId) {
    return `/installment-plans/${result.installmentPlanId}`;
  }
  return `/orders/${orderId}`;
}
