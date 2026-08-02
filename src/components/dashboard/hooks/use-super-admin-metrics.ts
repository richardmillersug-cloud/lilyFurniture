"use client";

import { useEffect, useMemo, useState } from "react";
import { useCollection } from "@/hooks/use-collection";
import { COLLECTIONS } from "@/lib/firebase/collections";
import {
  monthKey,
  monthLabel,
  toDate,
} from "@/components/dashboard/date-utils";
import { resolveOrderProduction } from "@/lib/orders/workshop-progress";
import type {
  ActivityRow,
  DualSeriesPoint,
  NamedValue,
  SuperAdminMetrics,
} from "@/components/dashboard/types";
import type {
  AuditLogDoc,
  CategoryDoc,
  PaymentDoc,
  ProductDoc,
  SalesOrderDoc,
  UserDoc,
} from "@/types/firestore";

/**
 * Super Admin dashboard metrics — executive & system focus.
 * Fetches orders, payments, users, audit logs, products, categories.
 */
export function useSuperAdminMetrics(enabled = true) {
  const { docs: orders, loading: ordersLoading } = useCollection<SalesOrderDoc>(
    COLLECTIONS.sales_orders,
    { enabled, limit: 500 },
  );
  const { docs: payments, loading: paymentsLoading } = useCollection<PaymentDoc>(
    COLLECTIONS.payments,
    { enabled, limit: 500 },
  );
  const { docs: users, loading: usersLoading } = useCollection<UserDoc>(
    COLLECTIONS.users,
    { enabled, limit: 200 },
  );
  const { docs: audits, loading: auditsLoading } = useCollection<AuditLogDoc>(
    COLLECTIONS.audit_logs,
    { enabled, limit: 50 },
  );
  const { docs: products } = useCollection<ProductDoc>(COLLECTIONS.products, {
    enabled,
    limit: 500,
  });
  const { docs: categories } = useCollection<CategoryDoc>(
    COLLECTIONS.categories,
    { enabled, limit: 200 },
  );

  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  useEffect(() => {
    setUpdatedAt(new Date());
  }, [orders, payments, users, audits]);

  const metrics = useMemo<SuperAdminMetrics>(() => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const mtdPayments = payments.filter((p) => {
      if (p.direction === "out") return false;
      const d = toDate(p.createdAt);
      return d !== null && d >= monthStart;
    });
    const revenueMtd = mtdPayments.reduce((s, p) => s + (p.amount || 0), 0);

    // Estimated COGS from product cost × qty on MTD orders.
    const productMap = new Map(products.map((p) => [p.id, p]));
    const categoryMap = new Map(categories.map((c) => [c.id, c]));
    const mtdOrders = orders.filter((o) => {
      if (o.status === "cancelled") return false;
      const d = toDate(o.createdAt);
      return d !== null && d >= monthStart;
    });
    let cogs = 0;
    for (const o of mtdOrders) {
      for (const item of o.items ?? []) {
        const cost = productMap.get(item.productId)?.costPrice ?? item.unitPrice * 0.55;
        cogs += cost * (item.quantity || 0);
      }
    }
    const gross = revenueMtd - cogs;
    const netProfitMargin =
      revenueMtd > 0 ? Number(((gross / revenueMtd) * 100).toFixed(1)) : 0;

    // OTIF: closed/delivered on or before expectedCompletionDate.
    const completed = orders.filter((o) => {
      const { stage } = resolveOrderProduction(o);
      return stage === "delivered" || stage === "closed";
    });
    const onTime = completed.filter((o) => {
      if (!o.expectedCompletionDate) return true;
      const done = toDate(o.updatedAt ?? o.completedAt ?? o.createdAt);
      if (!done) return true;
      return dayKey(done) <= o.expectedCompletionDate;
    });
    const otifPercent =
      completed.length > 0
        ? Number(((onTime.length / completed.length) * 100).toFixed(1))
        : 100;

    const activeUsers = users.filter((u) => u.status === "active").length;

    // Last 6 months revenue vs gross profit.
    const months: Date[] = [];
    for (let i = 5; i >= 0; i--) {
      months.push(new Date(now.getFullYear(), now.getMonth() - i, 1));
    }
    const revenueVsProfit: DualSeriesPoint[] = months.map((m) => {
      const key = monthKey(m);
      const next = new Date(m.getFullYear(), m.getMonth() + 1, 1);
      const monthPay = payments
        .filter((p) => {
          if (p.direction === "out") return false;
          const d = toDate(p.createdAt);
          return d !== null && d >= m && d < next;
        })
        .reduce((s, p) => s + (p.amount || 0), 0);
      const monthOrders = orders.filter((o) => {
        if (o.status === "cancelled") return false;
        const d = toDate(o.createdAt);
        return d !== null && d >= m && d < next;
      });
      let monthCogs = 0;
      for (const o of monthOrders) {
        for (const item of o.items ?? []) {
          const cost =
            productMap.get(item.productId)?.costPrice ?? item.unitPrice * 0.55;
          monthCogs += cost * (item.quantity || 0);
        }
      }
      return {
        label: monthLabel(m),
        primary: monthPay,
        secondary: Math.max(monthPay - monthCogs, 0),
        _key: key,
      } as DualSeriesPoint & { _key: string };
    });

    // Sales by cashier (createdBy).
    const byCashier = new Map<string, number>();
    const userName = new Map(users.map((u) => [u.id, u.displayName || u.email]));
    for (const o of mtdOrders) {
      const id = o.createdBy || "unknown";
      byCashier.set(id, (byCashier.get(id) ?? 0) + (o.grandTotal ?? 0));
    }
    const salesByCashier: NamedValue[] = [...byCashier.entries()]
      .map(([id, value]) => ({
        name: (userName.get(id) || id).split(" ")[0] || "Staff",
        value,
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);

    // Sales by category — max 5 slices.
    const byCat = new Map<string, number>();
    for (const o of mtdOrders) {
      for (const item of o.items ?? []) {
        const product = productMap.get(item.productId);
        const catName =
          (product?.categoryId && categoryMap.get(product.categoryId)?.name) ||
          "Other";
        byCat.set(catName, (byCat.get(catName) ?? 0) + (item.lineTotal || 0));
      }
    }
    const sortedCats = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
    const top = sortedCats.slice(0, 4);
    const rest = sortedCats.slice(4).reduce((s, [, v]) => s + v, 0);
    const salesByCategory: NamedValue[] = top.map(([name, value]) => ({
      name,
      value,
    }));
    if (rest > 0) salesByCategory.push({ name: "Other", value: rest });

    const activityLog: ActivityRow[] = audits.slice(0, 10).map((a) => {
      const d = toDate(a.createdAt);
      return {
        id: a.id,
        action: a.action || "event",
        actor: a.createdBy || "system",
        entity: a.entityType
          ? `${a.entityType}${a.entityId ? ` · ${a.entityId.slice(0, 8)}` : ""}`
          : "—",
        when: d ? d.toLocaleString() : "—",
      };
    });

    return {
      revenueMtd,
      netProfitMargin,
      otifPercent,
      activeUsers,
      revenueVsProfit: revenueVsProfit.map(({ label, primary, secondary }) => ({
        label,
        primary,
        secondary,
      })),
      salesByCashier,
      salesByCategory,
      activityLog,
    };
  }, [orders, payments, users, audits, products, categories]);

  return {
    metrics,
    loading: ordersLoading || paymentsLoading || usersLoading || auditsLoading,
    updatedAt,
  };
}

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}
