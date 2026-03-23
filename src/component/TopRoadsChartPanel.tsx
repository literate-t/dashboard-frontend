import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TopRoadStat } from "../hook/useTrafficWebSocket";

interface TopRoadsChartPanelProps {
  data: TopRoadStat[];
}

// 빨강(혼잡) -> 주황 -> 노랑 -> 초록 -> 파랑(원활)
const BAR_COLORS = [
  "#ef4444", // 1위 - 극심한 정체
  "#f97316", // 2위
  "#f59e0b", // 3위
  "#eab308", // 4위
  "#84cc16", // 5위
  "#22c55e", // 6위
  "#14b8a6", // 7위
  "#06b6d4", // 8위
  "#3b82f6", // 9위
  "#8b5cf6", // 10위 - 원활
];

export default function TopRoadsChartPanel({
  data = [],
}: TopRoadsChartPanelProps) {
  const chartData = useMemo(() => {
    return data.map((item, index) => ({
      ...item,
      fill: BAR_COLORS[index] || BAR_COLORS[BAR_COLORS.length - 1],
    }));
  }, [data]);

  return (
    <div className="fixed top-4 left-4 w-96 h-144 flex flex-col bg-black/70 backdrop-blur-sm border-gray-700 rounded-lg shadow-lg z-99 p-5 font-sans">
      <div className="flex shrink-0 items-center justify-between mb-4 border-b border-gray-600 pb-2">
        <h3 className="flex items-center text-gray-100 font-extrabold uppercase tracking-wider text-sm ">
          <span className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></span>
          <span className="ml-2">실시간 혼잡 도로 Top 10</span>
        </h3>
        <span className="text-gray-400 text-xs font-mono">단위: 대</span>
      </div>
      <div className="flex-1 w-full relative min-h-100">
        {chartData.length === 0 ? (
          <div className="flex flex-1 items-center justify-center border-2 border-dashed border-gray-700 rounded-lg">
            <p className="text-gray-700 text-sm font-medium">
              교통 데이터 수집 중...
            </p>
          </div>
        ) : (
          <ResponsiveContainer
            width="100%"
            height="100%"
            minWidth={0}
            minHeight={0}
          >
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 5, right: 30, left: 10, bottom: 5 }}
              barSize={12}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#4b5563"
                horizontal={false}
              />
              <XAxis
                type="number"
                tick={{ fill: "#9ca3af", fontSize: 10 }}
                stroke="#6b7280"
              />

              {/* Y축을 원본 도로명으로 설정 */}
              <YAxis
                dataKey="roadName"
                type="category"
                tick={{ fill: "#e5e7eb", fontSize: 11, fontWeight: 500 }}
                stroke="#6b7280"
                width={100}
              />
              <Tooltip
                cursor={{ fill: "rgba(255,255,255,0.05)" }}
                contentStyle={{
                  backgroundColor: "rgba(0,0,0,0.8)",
                  borderColor: "#4b5563",
                  color: "#fff",
                }}
                itemStyle={{ color: "#93c5fd" }}
              />
              <Bar dataKey="vehicleCount" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
