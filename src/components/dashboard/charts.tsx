"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const axis = { fontSize: 11, fill: "#5a626a" };
const grid = "#ebedee";
const tooltipStyle = {
  border: "1px solid #dfe2e4",
  borderRadius: 4,
  fontSize: 12,
  boxShadow: "none",
};

export function AttendanceTrendChart({ data }: { data: { label: string; rate: number }[] }) {
  return (
    <div role="img" aria-label="Line chart of attendance rate over the last 8 meetings" className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid stroke={grid} vertical={false} />
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: grid }} />
          <YAxis domain={[60, 100]} tick={axis} tickLine={false} axisLine={false} unit="%" />
          <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}%`, "Attendance"]} />
          <Line
            type="monotone"
            dataKey="rate"
            stroke="#c8281e"
            strokeWidth={2}
            dot={{ r: 3, fill: "#c8281e", strokeWidth: 0 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function FinanceChart({ data }: { data: { month: string; income: number; expense: number }[] }) {
  return (
    <div
      role="img"
      aria-label="Area chart of monthly income and expenses in millions of rupiah"
      className="h-56 w-full"
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid stroke={grid} vertical={false} />
          <XAxis dataKey="month" tick={axis} tickLine={false} axisLine={{ stroke: grid }} />
          <YAxis tick={axis} tickLine={false} axisLine={false} unit="M" />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(v, name) => [`Rp ${v} juta`, name === "income" ? "Income" : "Expense"]}
          />
          <Legend
            iconType="square"
            iconSize={8}
            formatter={(v: unknown) => (
              <span className="text-xs text-muted">{v === "income" ? "Income" : "Expense"}</span>
            )}
          />
          <Area type="monotone" dataKey="income" stroke="#16191c" fill="#16191c" fillOpacity={0.1} strokeWidth={2} />
          <Area type="monotone" dataKey="expense" stroke="#c8281e" fill="#c8281e" fillOpacity={0.08} strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LettersChart({ data }: { data: { month: string; incoming: number; outgoing: number }[] }) {
  return (
    <div role="img" aria-label="Bar chart of incoming and outgoing letters per month" className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
          <CartesianGrid stroke={grid} vertical={false} />
          <XAxis dataKey="month" tick={axis} tickLine={false} axisLine={{ stroke: grid }} />
          <YAxis tick={axis} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#f5f5f3" }} />
          <Legend
            iconType="square"
            iconSize={8}
            formatter={(v: unknown) => <span className="text-xs capitalize text-muted">{String(v)}</span>}
          />
          <Bar dataKey="incoming" fill="#7b838b" radius={[2, 2, 0, 0]} />
          <Bar dataKey="outgoing" fill="#16191c" radius={[2, 2, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ApplicantsByDivisionChart({ data }: { data: { division: string; count: number }[] }) {
  return (
    <div role="img" aria-label="Bar chart of applicants per division" className="h-48 w-full">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 8 }}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="division" tick={axis} tickLine={false} axisLine={false} width={80} />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#f5f5f3" }} />
          <Bar
            dataKey="count"
            fill="#16191c"
            radius={[0, 2, 2, 0]}
            label={{ position: "right", fontSize: 11, fill: "#5a626a" }}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
