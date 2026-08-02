"use client";

import { Fragment } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  DualSeriesPoint,
  HeatmapCell,
  NamedValue,
  StackedSeriesPoint,
  ThresholdBarPoint,
} from "@/components/dashboard/types";
import { ChartCard, formatUgx } from "@/components/dashboard/kpi";

/* Series colours are graphical objects — each keeps >=3:1 against white. */
const ORANGE = "#b45309";
const ORANGE_DARK = "#7c2d12";
const ORANGE_SOFT = "#c2660b";
const GREEN = "#15803d";
const RED = "#b91c1c";
const GRID = "#e6e2dc";
const CREAM = "#ffffff";

function MoneyTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name?: string; value?: number; color?: string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-[var(--lf-border)] bg-white px-3 py-2 text-xs shadow-[var(--shadow-soft)]">
      {label ? (
        <p className="mb-1 font-semibold text-[var(--lf-accent-dark)]">{label}</p>
      ) : null}
      {payload.map((p) => (
        <p key={p.name} style={{ color: p.color ?? ORANGE }}>
          {p.name}: {formatUgx(Number(p.value ?? 0))}
        </p>
      ))}
    </div>
  );
}

/** Vertical grouped bar — e.g. Sales by Hour (Today vs Yesterday). */
export function GroupedBarChartWidget({
  title,
  data,
  primaryKey = "primary",
  secondaryKey = "secondary",
  primaryLabel = "Primary",
  secondaryLabel = "Secondary",
  tooltip,
  money = false,
  loading = false,
}: {
  title: string;
  data: DualSeriesPoint[];
  primaryKey?: string;
  secondaryKey?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  tooltip?: string;
  money?: boolean;
  loading?: boolean;
}) {
  return (
    <ChartCard title={title} tooltip={tooltip} loading={loading}>
      <div className="h-56 w-full sm:h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="GRID" opacity={0.4} />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: ORANGE }} />
            <YAxis
              tick={{ fontSize: 11, fill: ORANGE }}
              tickFormatter={money ? (v) => `${Math.round(Number(v) / 1000)}k` : undefined}
            />
            <Tooltip content={money ? <MoneyTooltip /> : undefined} />
            <Legend />
            <Bar dataKey={primaryKey} name={primaryLabel} fill={ORANGE} radius={[4, 4, 0, 0]} />
            <Bar dataKey={secondaryKey} name={secondaryLabel} fill={ORANGE_SOFT} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

/** Horizontal bar — e.g. Top 5 Selling Products. */
export function HorizontalBarChartWidget({
  title,
  data,
  tooltip,
  money = false,
  loading = false,
  action,
}: {
  title: string;
  data: NamedValue[];
  tooltip?: string;
  money?: boolean;
  loading?: boolean;
  action?: React.ReactNode;
}) {
  return (
    <ChartCard title={title} tooltip={tooltip} loading={loading} action={action}>
      <div className="h-56 w-full sm:h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 8, right: 16, left: 8, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="GRID" opacity={0.4} />
            <XAxis
              type="number"
              tick={{ fontSize: 11, fill: ORANGE }}
              tickFormatter={money ? (v) => formatUgx(Number(v)) : undefined}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={100}
              tick={{ fontSize: 11, fill: ORANGE }}
            />
            <Tooltip
              formatter={(value) =>
                money
                  ? formatUgx(Number(value ?? 0))
                  : String(value ?? 0)
              }
            />
            <Bar dataKey="value" fill={ORANGE} radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

/** Stacked bar — Raw / WIP / Finished inventory value by category. */
export function StackedBarChartWidget({
  title,
  data,
  tooltip,
  loading = false,
}: {
  title: string;
  data: StackedSeriesPoint[];
  tooltip?: string;
  loading?: boolean;
}) {
  return (
    <ChartCard title={title} tooltip={tooltip} loading={loading}>
      <div className="h-56 w-full sm:h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="GRID" opacity={0.4} />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: ORANGE }} />
            <YAxis
              tick={{ fontSize: 11, fill: ORANGE }}
              tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
            />
            <Tooltip content={<MoneyTooltip />} />
            <Legend />
            <Bar dataKey="raw" name="Raw materials" stackId="a" fill={ORANGE_SOFT} />
            <Bar dataKey="wip" name="WIP" stackId="a" fill="ORANGE_SOFT" />
            <Bar
              dataKey="finished"
              name="Finished goods"
              stackId="a"
              fill={ORANGE}
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

/** Bar chart with reorder threshold line — Low Stock Alert. */
export function ThresholdBarChartWidget({
  title,
  data,
  tooltip,
  loading = false,
  action,
}: {
  title: string;
  data: ThresholdBarPoint[];
  tooltip?: string;
  loading?: boolean;
  action?: React.ReactNode;
}) {
  return (
    <ChartCard title={title} tooltip={tooltip} loading={loading} action={action}>
      <div className="h-56 w-full sm:h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 40 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="GRID" opacity={0.4} />
            <XAxis
              dataKey="name"
              interval={0}
              angle={-25}
              textAnchor="end"
              height={50}
              tick={{ fontSize: 10, fill: ORANGE }}
            />
            <YAxis tick={{ fontSize: 11, fill: ORANGE }} />
            <Tooltip />
            <Legend />
            <Bar dataKey="value" name="On hand" radius={[4, 4, 0, 0]}>
              {data.map((entry) => (
                <Cell
                  key={entry.name}
                  fill={entry.value <= 0 ? RED : entry.value <= entry.threshold ? ORANGE_SOFT : GREEN}
                />
              ))}
            </Bar>
            <Bar dataKey="threshold" name="Reorder level" fill="#d9cbb5" radius={[4, 4, 0, 0]} />
            <ReferenceLine y={0} stroke="GRID" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

/** Weekday × hour heatmap for stock movement intensity. */
export function HeatmapWidget({
  title,
  data,
  tooltip,
  loading = false,
}: {
  title: string;
  data: HeatmapCell[];
  tooltip?: string;
  loading?: boolean;
}) {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const hours = ["AM", "Mid", "PM", "Eve"];
  const max = Math.max(1, ...data.map((d) => d.value));
  const lookup = new Map(data.map((d) => [`${d.day}-${d.hour}`, d.value]));

  return (
    <ChartCard title={title} tooltip={tooltip} loading={loading}>
      <div className="overflow-x-auto">
        <div
          className="grid min-w-[280px] gap-1"
          style={{ gridTemplateColumns: `48px repeat(${hours.length}, 1fr)` }}
          role="img"
          aria-label={`${title} heatmap`}
        >
          <div />
          {hours.map((h) => (
            <div
              key={h}
              className="text-center text-[10px] font-semibold text-[var(--lf-accent)]"
            >
              {h}
            </div>
          ))}
          {days.map((day) => (
            <Fragment key={day}>
              <div className="flex items-center text-[10px] font-semibold text-[var(--lf-accent-dark)]">
                {day}
              </div>
              {hours.map((hour) => {
                const value = lookup.get(`${day}-${hour}`) ?? 0;
                const intensity = value / max;
                return (
                  <div
                    key={`${day}-${hour}`}
                    title={`${day} ${hour}: ${value} movements`}
                    className="flex h-8 items-center justify-center rounded text-[10px] font-semibold text-[var(--lf-accent-dark)]"
                    style={{
                      backgroundColor: `rgba(217, 119, 6, ${0.1 + intensity * 0.65})`,
                      color: intensity > 0.55 ? CREAM : ORANGE_DARK,
                    }}
                  >
                    {value || "·"}
                  </div>
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>
    </ChartCard>
  );
}

/** Donut chart — max 5 slices (Sales by Category). */
export function DonutChartWidget({
  title,
  data,
  tooltip,
  loading = false,
}: {
  title: string;
  data: NamedValue[];
  tooltip?: string;
  loading?: boolean;
}) {
  const slices = data.slice(0, 5);
  const palette = [ORANGE, ORANGE_DARK, ORANGE_SOFT, GREEN, "#6f6862"];

  return (
    <ChartCard title={title} tooltip={tooltip} loading={loading}>
      <div className="h-56 w-full sm:h-64">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="name"
              innerRadius="55%"
              outerRadius="80%"
              paddingAngle={2}
            >
              {slices.map((entry, i) => (
                <Cell key={entry.name} fill={palette[i % palette.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(value) => formatUgx(Number(value ?? 0))} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

/** Single vertical bar series — e.g. Sales by Cashier. */
export function BarChartWidget({
  title,
  data,
  tooltip,
  money = false,
  loading = false,
}: {
  title: string;
  data: NamedValue[];
  tooltip?: string;
  money?: boolean;
  loading?: boolean;
}) {
  return (
    <ChartCard title={title} tooltip={tooltip} loading={loading}>
      <div className="h-56 w-full sm:h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 40 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="GRID" opacity={0.4} />
            <XAxis
              dataKey="name"
              interval={0}
              angle={-20}
              textAnchor="end"
              height={50}
              tick={{ fontSize: 10, fill: ORANGE }}
            />
            <YAxis
              tick={{ fontSize: 11, fill: ORANGE }}
              tickFormatter={money ? (v) => `${Math.round(Number(v) / 1000)}k` : undefined}
            />
            <Tooltip
              formatter={(value) =>
                money ? formatUgx(Number(value ?? 0)) : String(value ?? 0)
              }
            />
            <Bar dataKey="value" fill={ORANGE} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
