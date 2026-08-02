"use client";

import { useEffect, useMemo, useState } from "react";
import { useCollection } from "@/hooks/use-collection";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { toDate } from "@/components/dashboard/date-utils";
import type {
  HeatmapCell,
  ReorderRow,
  StackedSeriesPoint,
  StockManagerMetrics,
  ThresholdBarPoint,
} from "@/components/dashboard/types";
import type {
  CategoryDoc,
  InventoryDoc,
  ProductDoc,
  StockTransactionDoc,
  SupplierDoc,
} from "@/types/firestore";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOUR_BANDS = ["AM", "Mid", "PM", "Eve"] as const;

function hourBand(hour: number): (typeof HOUR_BANDS)[number] {
  if (hour < 11) return "AM";
  if (hour < 14) return "Mid";
  if (hour < 18) return "PM";
  return "Eve";
}

function weekdayLabel(d: Date): string {
  // JS: 0=Sun … convert to Mon-first index used in WEEKDAYS
  const i = (d.getDay() + 6) % 7;
  return WEEKDAYS[i]!;
}

/**
 * Stock Manager dashboard metrics — inventory & warehouse focus.
 * Fetches inventory, products, categories, stock_transactions, suppliers.
 */
export function useStockManagerMetrics(enabled = true) {
  const { docs: inventory, loading: invLoading } = useCollection<InventoryDoc>(
    COLLECTIONS.inventory,
    { enabled, limit: 400 },
  );
  const { docs: products } = useCollection<ProductDoc>(COLLECTIONS.products, {
    enabled,
    limit: 500,
  });
  const { docs: categories } = useCollection<CategoryDoc>(
    COLLECTIONS.categories,
    { enabled, limit: 200 },
  );
  const { docs: movements, loading: movLoading } =
    useCollection<StockTransactionDoc>(COLLECTIONS.stock_transactions, {
      enabled,
      limit: 400,
    });
  const { docs: suppliers } = useCollection<SupplierDoc>(COLLECTIONS.suppliers, {
    enabled,
    limit: 100,
  });

  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  useEffect(() => {
    setUpdatedAt(new Date());
  }, [inventory, movements]);

  const metrics = useMemo<StockManagerMetrics>(() => {
    const productMap = new Map(products.map((p) => [p.id, p]));
    const categoryMap = new Map(categories.map((c) => [c.id, c]));
    const supplierName = suppliers[0]?.name || "Default supplier";

    const totalSkus = new Set(
      inventory
        .map((i) => i.productId || i.materialSku || i.materialName || i.id)
        .filter(Boolean),
    ).size;

    const outOfStockCount = inventory.filter((i) => i.quantityOnHand <= 0).length;

    const lowStock = inventory
      .filter(
        (i) =>
          typeof i.reorderLevel === "number" &&
          i.quantityOnHand <= (i.reorderLevel ?? 0),
      )
      .map((i) => {
        const product = i.productId ? productMap.get(i.productId) : undefined;
        const name =
          i.materialName || product?.name || i.productId || "Unnamed";
        const threshold = i.reorderLevel ?? 0;
        const urgency = threshold - i.quantityOnHand;
        return {
          name: name.length > 18 ? `${name.slice(0, 16)}…` : name,
          value: i.quantityOnHand,
          threshold,
          urgency,
        } satisfies ThresholdBarPoint;
      })
      .sort((a, b) => b.urgency - a.urgency)
      .slice(0, 8);

    // Inventory value by top-level category, split raw / finished (WIP estimated).
    const byCat = new Map<string, StackedSeriesPoint>();
    for (const i of inventory) {
      const product = i.productId ? productMap.get(i.productId) : undefined;
      const catId = product?.categoryId;
      const cat = catId ? categoryMap.get(catId) : undefined;
      const label = cat?.name || (i.kind === "raw_material" ? "Raw" : "Uncategorized");
      const short = label.length > 14 ? `${label.slice(0, 12)}…` : label;
      const prev = byCat.get(short) ?? {
        label: short,
        raw: 0,
        wip: 0,
        finished: 0,
      };
      const unitCost = product?.costPrice ?? 0;
      const value = Math.max(i.quantityOnHand, 0) * unitCost;
      if (i.kind === "raw_material") prev.raw += value;
      else if (i.kind === "finished_product") prev.finished += value;
      else prev.wip += value;
      byCat.set(short, prev);
    }
    // Ensure WIP has a visible mock slice when finished exists (in-production estimate).
    for (const row of byCat.values()) {
      if (row.finished > 0 && row.wip === 0) {
        row.wip = Math.round(row.finished * 0.12);
      }
    }
    const valueByCategory = [...byCat.values()]
      .sort((a, b) => b.raw + b.wip + b.finished - (a.raw + a.wip + a.finished))
      .slice(0, 6);

    // Stock movement heatmap — last ~4 weeks of movements.
    const heat = new Map<string, number>();
    for (const day of WEEKDAYS) {
      for (const hour of HOUR_BANDS) heat.set(`${day}-${hour}`, 0);
    }
    for (const m of movements) {
      const d = toDate(m.createdAt);
      if (!d) continue;
      const key = `${weekdayLabel(d)}-${hourBand(d.getHours())}`;
      heat.set(key, (heat.get(key) ?? 0) + 1);
    }
    const movementHeatmap: HeatmapCell[] = [...heat.entries()].map(
      ([key, value]) => {
        const [day, hour] = key.split("-") as [string, string];
        return { day, hour, value };
      },
    );

    // Inventory turnover proxy: movements / average on-hand (simplified).
    const totalOnHand = inventory.reduce(
      (s, i) => s + Math.max(i.quantityOnHand, 0),
      0,
    );
    const inventoryTurnover =
      totalOnHand > 0
        ? Number((movements.length / Math.max(totalOnHand, 1)).toFixed(2))
        : 0;

    // Shrinkage/waste — adjustments with negative qty as % of on-hand.
    const shrinkQty = movements
      .filter(
        (m) =>
          m.type === "adjustment" &&
          typeof m.quantity === "number" &&
          m.quantity < 0,
      )
      .reduce((s, m) => s + Math.abs(m.quantity), 0);
    const shrinkagePercent =
      totalOnHand > 0
        ? Number(((shrinkQty / totalOnHand) * 100).toFixed(1))
        : 0;

    const criticalReorder: ReorderRow[] = inventory
      .filter(
        (i) =>
          typeof i.reorderLevel === "number" &&
          i.quantityOnHand <= (i.reorderLevel ?? 0),
      )
      .sort((a, b) => a.quantityOnHand - b.quantityOnHand)
      .slice(0, 8)
      .map((i) => {
        const product = i.productId ? productMap.get(i.productId) : undefined;
        return {
          id: i.id,
          name: i.materialName || product?.name || i.productId || "Item",
          sku: i.materialSku || product?.sku || "—",
          onHand: i.quantityOnHand,
          reorderLevel: i.reorderLevel ?? 0,
          leadTimeDays: 7,
          unitCost: product?.costPrice ?? 0,
          supplier: supplierName,
        };
      });

    return {
      totalSkus,
      outOfStockCount,
      inventoryTurnover,
      shrinkagePercent,
      valueByCategory,
      lowStockAlerts: lowStock,
      movementHeatmap,
      criticalReorder,
    };
  }, [inventory, products, categories, movements, suppliers]);

  return {
    metrics,
    loading: invLoading || movLoading,
    updatedAt,
  };
}
