import {
  isSameDay,
  toDate,
} from "@/components/dashboard/date-utils";
import type {
  CashCloseMethodTotal,
  PaymentDoc,
  PaymentMethod,
  SalesOrderDoc,
} from "@/types/firestore";

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  card: "Card",
  bank_transfer: "Bank transfer",
  mobile_money: "Mobile money",
  cheque: "Cheque",
  online_payment: "Online payment",
  credit_note: "Credit note",
  other: "Other",
};

export function toBusinessDate(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseBusinessDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y || 1970, (m || 1) - 1, d || 1);
  date.setHours(0, 0, 0, 0);
  return date;
}

export type DailyCashSummary = {
  businessDate: string;
  totalSales: number;
  orderCount: number;
  cashIn: number;
  cashOut: number;
  totalReceived: number;
  methodBreakdown: CashCloseMethodTotal[];
};

export function summarizeDailyCash(
  businessDate: string,
  orders: (SalesOrderDoc & { id: string })[],
  payments: (PaymentDoc & { id: string })[],
): DailyCashSummary {
  const day = parseBusinessDate(businessDate);
  const todayOrders = orders.filter((o) => {
    if (o.status === "cancelled") return false;
    const created = toDate(o.createdAt);
    return created !== null && isSameDay(created, day);
  });

  const dayPayments = payments.filter((p) => {
    const created = toDate(p.createdAt);
    return created !== null && isSameDay(created, day);
  });

  const methodMap = new Map<PaymentMethod, CashCloseMethodTotal>();
  let cashIn = 0;
  let cashOut = 0;
  let totalReceived = 0;

  for (const p of dayPayments) {
    const amount = p.amount || 0;
    if (p.direction === "out") {
      if (p.method === "cash") cashOut += amount;
      continue;
    }
    totalReceived += amount;
    if (p.method === "cash") cashIn += amount;
    const prev = methodMap.get(p.method) ?? {
      method: p.method,
      amount: 0,
      count: 0,
    };
    prev.amount += amount;
    prev.count += 1;
    methodMap.set(p.method, prev);
  }

  const methodOrder: PaymentMethod[] = [
    "cash",
    "mobile_money",
    "card",
    "bank_transfer",
    "cheque",
    "online_payment",
    "credit_note",
    "other",
  ];

  const methodBreakdown = [...methodMap.values()].sort(
    (a, b) =>
      methodOrder.indexOf(a.method) - methodOrder.indexOf(b.method) ||
      b.amount - a.amount,
  );

  return {
    businessDate,
    totalSales: todayOrders.reduce((s, o) => s + (o.grandTotal ?? 0), 0),
    orderCount: todayOrders.length,
    cashIn,
    cashOut,
    totalReceived,
    methodBreakdown,
  };
}

export function expectedDrawer(
  openingFloat: number,
  cashIn: number,
  cashOut: number,
): number {
  return openingFloat + cashIn - cashOut;
}

export function formatCashCloseNumber(businessDate: string, seq: number): string {
  return `CC-${businessDate.replace(/-/g, "")}-${String(seq).padStart(3, "0")}`;
}
