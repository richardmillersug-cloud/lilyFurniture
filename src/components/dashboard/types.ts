/** Shared TypeScript types for role-based dashboard metrics. */

export type HealthStatus = "good" | "warn" | "critical";

export type NamedValue = {
  name: string;
  value: number;
};

export type DualSeriesPoint = {
  label: string;
  primary: number;
  secondary: number;
};

export type StackedSeriesPoint = {
  label: string;
  raw: number;
  wip: number;
  finished: number;
};

export type ThresholdBarPoint = {
  name: string;
  value: number;
  threshold: number;
  urgency: number;
};

export type HeatmapCell = {
  day: string;
  hour: string;
  value: number;
};

export type TransactionRow = {
  id: string;
  number: string;
  customer: string;
  amount: number;
  status: "Completed" | "Pending" | "Refunded";
  createdAt: string;
};

export type ReorderRow = {
  id: string;
  name: string;
  sku: string;
  onHand: number;
  reorderLevel: number;
  leadTimeDays: number;
  unitCost: number;
  supplier: string;
};

export type ActivityRow = {
  id: string;
  action: string;
  actor: string;
  entity: string;
  when: string;
};

export type CashierMetrics = {
  totalSalesToday: number;
  transactionCount: number;
  averageOrderValue: number;
  returnsAmount: number;
  salesByHour: DualSeriesPoint[];
  topProducts: NamedValue[];
  recentTransactions: TransactionRow[];
  cashDrawerExpected: number;
  cashDrawerActual: number;
};

export type StockManagerMetrics = {
  totalSkus: number;
  outOfStockCount: number;
  inventoryTurnover: number;
  shrinkagePercent: number;
  valueByCategory: StackedSeriesPoint[];
  lowStockAlerts: ThresholdBarPoint[];
  movementHeatmap: HeatmapCell[];
  criticalReorder: ReorderRow[];
};

export type SuperAdminMetrics = {
  revenueMtd: number;
  netProfitMargin: number;
  otifPercent: number;
  activeUsers: number;
  revenueVsProfit: DualSeriesPoint[];
  salesByCashier: NamedValue[];
  salesByCategory: NamedValue[];
  activityLog: ActivityRow[];
};
