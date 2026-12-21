"use client";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export const PALETTE = ["#121a2e", "#3346d3", "#0d7a5f", "#b8432f", "#c58a00", "#7b4bb3", "#2b8fb8", "#8a8f99"];

export default function TrendLines({
  data, series, unit = "%", height = 280, colors,
}: { data: Record<string, string | number | null>[]; series: string[]; unit?: "%" | "Rs" | ""; height?: number; colors?: Record<string, string> }) {
  const fmt = (v: number) => (unit === "Rs" ? `Rs ${Math.round(v).toLocaleString("en-PK")}` : unit === "%" ? `${v}%` : String(v));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: unit === "Rs" ? 8 : -8 }}>
        <CartesianGrid stroke="#c3cad6" strokeDasharray="2 4" vertical={false} />
        <XAxis dataKey="date" tick={{ fill: "#6b7489", fontSize: 12 }} tickLine={false} axisLine={{ stroke: "#c3cad6" }} minTickGap={24} />
        <YAxis tick={{ fill: "#6b7489", fontSize: 12 }} tickLine={false} axisLine={false} tickFormatter={(v) => (unit === "Rs" ? `${Math.round(v / 1000)}k` : `${v}${unit}`)} width={unit === "Rs" ? 44 : 40} />
        <Tooltip
          formatter={(v) => fmt(Number(v))}
          contentStyle={{ background: "#121a2e", border: 0, borderRadius: 4, color: "#e4e8ee", fontSize: 13 }}
          labelStyle={{ color: "#e4e8ee" }}
        />
        {series.length > 1 && <Legend iconType="plainline" wrapperStyle={{ fontSize: 13, paddingTop: 8, textTransform: "capitalize" }} />}
        {series.map((s, i) => (
          <Line key={s} type="monotone" dataKey={s} name={s} stroke={colors?.[s] ?? PALETTE[i % PALETTE.length]} strokeWidth={2.25}
            dot={false} connectNulls isAnimationActive animationDuration={1100} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
