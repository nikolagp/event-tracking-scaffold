"use client";

import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

interface Day {
  day: string;
  events: number;
}

export default function EventsChart() {
  const [days, setDays] = useState<Day[]>([]);

  useEffect(() => {
    fetch("/api/events/daily")
      .then((r) => r.json())
      .then((d) => setDays(d.days ?? []));
  }, []);

  if (days.length === 0) {
    return <p className="text-sm text-gray-400">No events in the last 7 days.</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={days} barSize={28}>
        <XAxis
          dataKey="day"
          tick={{ fontSize: 12, fill: "#9ca3af" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          allowDecimals={false}
          tick={{ fontSize: 12, fill: "#9ca3af" }}
          axisLine={false}
          tickLine={false}
          width={28}
        />
        <Tooltip
          cursor={{ fill: "rgba(255,255,255,0.04)" }}
          contentStyle={{ background: "#18181b", border: "1px solid #27272a", borderRadius: 8, fontSize: 13 }}
          labelStyle={{ color: "#e4e4e7" }}
          itemStyle={{ color: "#a1a1aa" }}
        />
        <Bar dataKey="events" radius={[4, 4, 0, 0]}>
          {days.map((_, i) => (
            <Cell key={i} fill={i === days.length - 1 ? "#6366f1" : "#3f3f46"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
