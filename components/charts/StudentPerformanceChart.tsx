// src/components/charts/StudentPerformanceChart.tsx
// @ts-nocheck

'use client';

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export default function StudentPerformanceChart({ data }) {
  if (!data || data.length === 0) {
    return <div className="text-sm text-gray-500">No marks data yet.</div>;
  }

  const subjectKeys = Array.from(
    new Set(
      data.flatMap((row) =>
        Object.keys(row).filter(
          (key) =>
            key !== 'test_name' &&
            key !== 'date' &&
            key !== 'total_obtained' &&
            key !== 'total_max' &&
            key !== 'exam_id'
        )
      )
    )
  );

  const colors = [
    '#2563eb',
    '#16a34a',
    '#dc2626',
    '#9333ea',
    '#ea580c',
    '#0891b2',
    '#ca8a04',
  ];

  return (
    <div className="w-full h-[420px]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 24, left: 0, bottom: 10 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="test_name" />
          <YAxis />
          <Tooltip />
          <Legend />

          <Line
            type="monotone"
            dataKey="total_obtained"
            stroke="#111827"
            strokeWidth={3}
            name="Total Obtained"
          />

          {subjectKeys.map((key, index) => (
            <Line
              key={key}
              type="monotone"
              dataKey={key}
              stroke={colors[index % colors.length]}
              strokeWidth={2}
              name={key}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
