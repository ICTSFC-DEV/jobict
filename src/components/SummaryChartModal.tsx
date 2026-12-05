"use client";

import { useMemo, useState } from "react";
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
} from "chart.js";
import { Doughnut, Bar } from "react-chartjs-2";
import { X, PieChart, BarChart3, Download } from "lucide-react";
import type { WorkLog } from "@/lib/supabase";
import { formatShortThaiDate, formatThaiMilitaryDateTime } from "@/lib/date";

ChartJS.register(
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement
);

interface SummaryChartModalProps {
  isOpen: boolean;
  onClose: () => void;
  logs: WorkLog[];
  fromDate: string;
  toDate: string;
  mode: "today" | "custom";
}

export default function SummaryChartModal({
  isOpen,
  onClose,
  logs,
  fromDate,
  toDate,
  mode,
}: SummaryChartModalProps) {
  const [chartType, setChartType] = useState<"doughnut" | "bar">("doughnut");

  const summary = useMemo(() => {
    const map = new Map<
      string,
      { name: string; code: number; color: string; count: number }
    >();

    for (const log of logs) {
      const cat = log.categories;
      const key = cat ? String(cat.id) : "other";
      const current = map.get(key);
      if (current) {
        current.count += 1;
      } else {
        map.set(key, {
          name: cat?.name || "ไม่ระบุหมวดหมู่",
          code: cat?.code ?? 99,
          color: cat?.color || "#64748b",
          count: 1,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [logs]);

  if (!isOpen) return null;

  const total = logs.length;
  const dateLabel =
    mode === "today" || fromDate === toDate
      ? `วันที่ ${formatShortThaiDate(fromDate)}`
      : `${formatShortThaiDate(fromDate)} – ${formatShortThaiDate(toDate)}`;

  const chartData = {
    labels: summary.map((s) => s.name),
    datasets: [
      {
        label: "จำนวนงาน",
        data: summary.map((s) => s.count),
        backgroundColor: summary.map((s) => s.color),
        borderColor: "#ffffff",
        borderWidth: 2,
        borderRadius: chartType === "bar" ? 6 : 0,
      },
    ],
  };

  const handleExportCsv = () => {
    const header = ["ลำดับ", "วันเวลา", "หมวดหมู่", "รายละเอียด", "ผู้บันทึก", "ช่องทาง"];
    const rows = logs.map((log, idx) => [
      String(idx + 1),
      formatThaiMilitaryDateTime(log.logged_at),
      log.categories?.name || "-",
      (log.detail || "-").replace(/\r?\n/g, " "),
      log.reporter_name || "-",
      log.source === "line" ? "LINE" : "Web",
    ]);

    const csvContent =
      "\uFEFF" +
      [header, ...rows]
        .map((r) => r.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","))
        .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `jobict-report-${fromDate}-to-${toDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-0 sm:p-4">
      <div className="w-full max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              กราฟสรุปผลการปฏิบัติงาน
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {dateLabel} • รวมทั้งหมด {total} งาน
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="ปิด"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Switch chart type + Export */}
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-1">
              <button
                onClick={() => setChartType("doughnut")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition ${
                  chartType === "doughnut"
                    ? "bg-white text-blue-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <PieChart className="w-3.5 h-3.5" />
                กราฟวงกลม
              </button>
              <button
                onClick={() => setChartType("bar")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition ${
                  chartType === "bar"
                    ? "bg-white text-blue-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                กราฟแท่ง
              </button>
            </div>

            {total > 0 && (
              <button
                onClick={handleExportCsv}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="w-3.5 h-3.5" />
                ส่งออก Excel
              </button>
            )}
          </div>

          {total === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              ยังไม่มีข้อมูลงานในช่วงวันที่เลือก
            </div>
          ) : (
            <>
              {/* Chart */}
              <div className="w-full max-w-[280px] mx-auto">
                {chartType === "doughnut" ? (
                  <Doughnut
                    data={chartData}
                    options={{
                      responsive: true,
                      cutout: "58%",
                      plugins: {
                        legend: { display: false },
                      },
                    }}
                  />
                ) : (
                  <div className="h-56 w-full">
                    <Bar
                      data={chartData}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                          legend: { display: false },
                        },
                        scales: {
                          y: {
                            beginAtZero: true,
                            ticks: { stepSize: 1, precision: 0 },
                          },
                          x: {
                            ticks: {
                              font: { size: 10 },
                            },
                          },
                        },
                      }}
                    />
                  </div>
                )}
              </div>

              {/* Breakdown table */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500">
                  รายละเอียดแยกตามหมวดหมู่
                </p>
                {summary.map((item) => {
                  const pct = Math.round((item.count / total) * 100);
                  return (
                    <div
                      key={item.name}
                      className="flex items-center justify-between gap-3 py-2 px-3 rounded-lg bg-slate-50"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="text-sm text-slate-800 truncate">
                          {item.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-sm font-bold text-slate-900">
                          {item.count} งาน
                        </span>
                        <span className="text-xs text-slate-500 w-10 text-right">
                          ({pct}%)
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
