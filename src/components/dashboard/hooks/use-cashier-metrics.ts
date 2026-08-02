"use client";

import { useEffect, useMemo, useState } from "react";
import { useCollection } from "@/hooks/use-collection";
import { COLLECTIONS } from "@/lib/firebase/collections";
import {
  isSameDay,
  startOfDay,
  toDate,
} from "@/components/dashboard/date-utils";
import type { CashierMetrics, DualSeriesPoint, NamedValue, TransactionRow } from "@/components/dashboard/types";
import type { PaymentDoc, ProductDoc, SalesOrderDoc } from "@/types/firestore";

function hourBuckets(): DualSeriesPoint[] {
  // Group into 8 business-hour slots for readability on mobile.
  const labels = ["8a", "10a", "12p", "2p", "4p", "6p", "8p", "10p"];
  return labels.map((label) => ({ label, primary: 0, secondary: 0 }));
}

function slotIndex(hour: number): number {
  if (hour < 10) return 0;
  if (hour < 12) return 1;
  if (hour < 14) return 2;
  if (hour < 16) return 3;
  if (hour < 18) return 4;
  if (hour < 20) return 5;
  if (hour < 22) return 6;
  return 7;
}

/**
 * Cashier dashboard metrics — POS / daily sales focus.
 * Fetches only sales_orders, payments, and products.
 */
export function useCashierMetrics(enabled = true) {
  const { docs: orders, loading: ordersLoading } = useCollection<SalesOrderDoc>(
    COLLECTIONS.sales_orders,
    { enabled, limit: 300 },
  );
  const { docs: payments, loading: paymentsLoading } = useCollection<PaymentDoc>(
    COLLECTIONS.payments,
    { enabled, limit: 300 },
  );
  const { docs: products } = useCollection<ProductDoc>(COLLECTIONS.products, {
    enabled,
    limit: 400,
  });

  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  useEffect(() => {
    setUpdatedAt(new Date());
  }, [orders, payments]);

  const metrics = useMemo<CashierMetrics>(() => {
    const today = startOfDay();
    const yesterday = new Date(today.getTime() - 86_400_000);
    const productMap = new Map(products.map((p) => [p.id, p]));

    const todayOrders = orders.filter((o) => {
      if (o.status === "cancelled") return false;
      const d = toDate(o.createdAt);
      return d !== null && isSameDay(d, today);
    });

    const yesterdayOrders = orders.filter((o) => {
      if (o.status === "cancelled") return false;
      const d = toDate(o.createdAt);
      return d !== null && isSameDay(d, yesterday);
    });

    const totalSalesToday = todayOrders.reduce(
      (s, o) => s + (o.grandTotal ?? 0),
      0,
    );
    const transactionCount = todayOrders.length;
    const averageOrderValue =
      transactionCount > 0 ? totalSalesToday / transactionCount : 0;

    // Refunds aren't modeled yet — approximate with cancelled orders' totals today.
    const returnsAmount = orders
      .filter((o) => {
        if (o.status !== "cancelled") return false;
        const d = toDate(o.updatedAt ?? o.createdAt);
        return d !== null && isSameDay(d, today);
      })
      .reduce((s, o) => s + (o.grandTotal ?? 0), 0);

    const salesByHour = hourBuckets();
    for (const o of todayOrders) {
      const d = toDate(o.createdAt);
      if (!d) continue;
      const i = slotIndex(d.getHours());
      salesByHour[i]!.primary += o.grandTotal ?? 0;
    }
    for (const o of yesterdayOrders) {
      const d = toDate(o.createdAt);
      if (!d) continue;
      const i = slotIndex(d.getHours());
      salesByHour[i]!.secondary += o.grandTotal ?? 0;
    }

    const productQty = new Map<string, NamedValue>();
    for (const o of todayOrders) {
      for (const item of o.items ?? []) {
        const key = item.productId || item.description;
        const name =
          productMap.get(item.productId)?.name || item.description || "Item";
        const prev = productQty.get(key) ?? { name, value: 0 };
        prev.value += item.quantity || 0;
        productQty.set(key, prev);
      }
    }
    const topProducts = [...productQty.values()]
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);

    const recentTransactions: TransactionRow[] = [...orders]
      .filter((o) => o.status !== "cancelled" || true)
      .slice(0, 10)
      .map((o) => {
        let status: TransactionRow["status"] = "Pending";
        if (o.status === "cancelled") status = "Refunded";
        else if (
          o.settlementType ||
          o.status === "invoiced" ||
          o.status === "on_credit" ||
          ((o.amountPaid ?? 0) >= (o.grandTotal ?? 0) && (o.grandTotal ?? 0) > 0)
        ) {
          status = "Completed";
        } else if ((o.amountPaid ?? 0) > 0) {
          status = "Pending";
        }
        const d = toDate(o.createdAt);
        return {
          id: o.id,
          number: o.number || o.id,
          customer:
            o.customerSnapshot?.name ||
            (o.isWalkIn ? "Walk-in" : o.customerId) ||
            "—",
          amount: o.grandTotal ?? 0,
          status,
          createdAt: d ? d.toLocaleString() : "—",
        };
      });

    const cashPaymentsToday = payments
      .filter((p) => {
        if (p.direction === "out") return false;
        if (p.method !== "cash") return false;
        const d = toDate(p.createdAt);
        return d !== null && isSameDay(d, today);
      })
      .reduce((s, p) => s + (p.amount || 0), 0);

    return {
      totalSalesToday,
      transactionCount,
      averageOrderValue,
      returnsAmount,
      salesByHour,
      topProducts,
      recentTransactions,
      cashDrawerExpected: cashPaymentsToday,
      // Actual is recorded at reconcile time — mirror expected until counted.
      cashDrawerActual: cashPaymentsToday,
    };
  }, [orders, payments, products]);

  return {
    metrics,
    loading: ordersLoading || paymentsLoading,
    updatedAt,
  };
}
