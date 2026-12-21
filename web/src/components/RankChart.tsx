"use client";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const SERIES_COLORS = ["#121a2e", "#3346d3", "#0d7a5f", "#b8432f"];

export default function RankChart({ data, series }: { data: Record<string, string | number | null>[]; series: string[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -12 }}>
        <CartesianGrid stroke="#c3cad6" strokeDasharray="2 4" vertical={false} />
        <XAxis dataKey="date" tick={{ fill: "#6b7489", fontSize: 12 }} tickLine={false} axisLine={{ stroke: "#c3cad6" }} />
        <YAxis reversed allowDecimals={false} tick={{ fill: "#6b7489", fontSize: 12 }} tickLine={false} axisLine={false} domain={[1, "dataMax"]} />
        <Tooltip contentStyle={{ background: "#121a2e", border: 0, borderRadius: 4, color: "#e4e8ee" }} labelStyle={{ color: "#e4e8ee" }} />
        {series.map((s, i) => (
          <Line key={s} type="linear" dataKey={s} name={s} stroke={SERIES_COLORS[i % 4]} strokeWidth={2.25} dot={false} connectNulls />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
