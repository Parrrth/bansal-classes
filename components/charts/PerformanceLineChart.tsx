// src/components/charts/PerformanceLineChart.tsx
'use client';

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from 'recharts';

type DataPoint = {
  name: string;       // label on X axis (e.g. "10/10 – Unit Test 1")
  percentage: number; // 0–100
};

export function PerformanceLineChart({ data }: { data: DataPoint[] }) {
  if (!data.length) {
    return <p className="text-sm text-white/70">No marks yet for this student.</p>;
  }

  return (
    <div className="w-full h-72">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 10, right: 20, left: 0, bottom: 5 }}
        >
          <CartesianGrid stroke="#333" strokeDasharray="3 3" />
          <XAxis dataKey="name" />
          <YAxis domain={[0, 100]} />
          <Tooltip />
          <Line
            type="monotone"
            dataKey="percentage"
            stroke="#14b8a6"
            strokeWidth={2}
            dot
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
