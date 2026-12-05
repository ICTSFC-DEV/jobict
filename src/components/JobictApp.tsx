"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, PieChart, RefreshCw, Calendar } from "lucide-react";
import type { Category, WorkLog } from "@/lib/supabase";
import {
  formatShortThaiDate,
  formatThaiMilitaryDateTime,
  getBangkokTodayString,
} from "@/lib/date";
import AddModal from "./AddModal";
import SummaryChartModal from "./SummaryChartModal";
import LogDetailModal from "./LogDetailModal";

export default function JobictApp() {
  const todayStr = getBangkokTodayString();

  const [mode, setMode] = useState<"today" | "custom">("today");
  const [fromDate, setFromDate] = useState<string>(todayStr);
  const [toDate, setToDate] = useState<string>(todayStr);

  const [categories, setCategories] = useState<Category[]>([]);
  const [logs, setLogs] = useState<WorkLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>("");

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isChartOpen, setIsChartOpen] = useState(false);
  const [selectedLog, setSelectedLog] = useState<WorkLog | null>(null);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await fetch("/api/categories");
      const data = await res.json();
      if (res.ok) {
        setCategories(data.categories || []);
      }
    } catch {
      // handled on logs fetch
    }
  }, []);

  const fetchLogs = useCallback(async (from: string, to: string) => {
    setLoading(true);
    setErrorMsg("");
    try {
      const params = new URLSearchParams({ from, to });
      const res = await fetch(`/api/logs?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "ไม่สามารถดึงข้อมูลได้");
        setLogs([]);
      } else {
        setLogs(data.logs || []);
      }
    } catch {
      setErrorMsg("ไม่สามารถเชื่อมต่อฐานข้อมูลได้ (กรุณาตรวจสอบค่า .env)");
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  useEffect(() => {
    if (mode === "today") {
      const today = getBangkokTodayString();
      fetchLogs(today, today);
    } else {
      fetchLogs(fromDate, toDate);
    }
  }, [mode, fromDate, toDate, fetchLogs]);

  const handleSelectToday = () => {
    const today = getBangkokTodayString();
    setMode("today");
    setFromDate(today);
    setToDate(today);
  };

  const handleSelectPresetDays = (days: number) => {
    const now = new Date();
    const past = new Date(now.getTime() - (days - 1) * 24 * 60 * 60 * 1000);
    setMode("custom");
    setFromDate(getBangkokTodayString(past));
    setToDate(getBangkokTodayString(now));
  };

  const handleSelectThisMonth = () => {
    const today = getBangkokTodayString();
    const firstOfMonth = `${today.slice(0, 7)}-01`;
    setMode("custom");
    setFromDate(firstOfMonth);
    setToDate(today);
  };

  const handleRefresh = () => {
    if (mode === "today") {
      const today = getBangkokTodayString();
      fetchLogs(today, today);
    } else {
      fetchLogs(fromDate, toDate);
    }
  };

  const activeFrom = mode === "today" ? getBangkokTodayString() : fromDate;
  const activeTo = mode === "today" ? getBangkokTodayString() : toDate;

  return (
    <div className="min-h-screen bg-slate-100 flex justify-center sm:py-6 sm:px-4">
      {/* Main App Frame (ตามสัดส่วนแบบร่างแนวตั้ง) */}
      <div className="relative w-full max-w-md bg-white sm:rounded-2xl sm:shadow-lg sm:border sm:border-slate-200 flex flex-col min-h-screen sm:min-h-[82vh] overflow-hidden">
        {/* Top 3-Column Header Bar: วันนี้ | กำหนดวันเอง | + */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-300 grid grid-cols-[1fr_1.15fr_64px] divide-x divide-slate-300">
          <button
            type="button"
            onClick={handleSelectToday}
            className={`py-4 text-center text-base font-bold transition ${
              mode === "today"
                ? "bg-blue-600 text-white"
                : "bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            วันนี้
          </button>

          <button
            type="button"
            onClick={() => setMode("custom")}
            className={`py-4 text-center text-base font-bold transition ${
              mode === "custom"
                ? "bg-blue-600 text-white"
                : "bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            กำหนดวันเอง
          </button>

          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="flex items-center justify-center bg-white text-slate-800 hover:bg-blue-50 hover:text-blue-700 transition"
            aria-label="เพิ่มบันทึกงานหรือหมวดหมู่"
            title="เพิ่มงาน / จัดการหมวดหมู่"
          >
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </button>
        </header>

        {/* Custom Date Range Panel (แสดงเมื่อกด "กำหนดวันเอง") */}
        {mode === "custom" && (
          <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  ตั้งแต่วันที่
                </label>
                <input
                  type="date"
                  value={fromDate}
                  max={toDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  ถึงวันที่
                </label>
                <input
                  type="date"
                  value={toDate}
                  min={fromDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => handleSelectPresetDays(7)}
                className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-[11px] font-medium text-slate-600 hover:bg-blue-50 hover:text-blue-700"
              >
                7 วันล่าสุด
              </button>
              <button
                type="button"
                onClick={() => handleSelectPresetDays(30)}
                className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-[11px] font-medium text-slate-600 hover:bg-blue-50 hover:text-blue-700"
              >
                30 วันล่าสุด
              </button>
              <button
                type="button"
                onClick={handleSelectThisMonth}
                className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-[11px] font-medium text-slate-600 hover:bg-blue-50 hover:text-blue-700"
              >
                เดือนนี้
              </button>
            </div>
          </div>
        )}

        {/* Sub-status bar */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50/70 border-b border-slate-100 text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-blue-600" />
            <span>
              {mode === "today" || activeFrom === activeTo
                ? `วันที่ ${formatShortThaiDate(activeFrom)}`
                : `${formatShortThaiDate(activeFrom)} – ${formatShortThaiDate(activeTo)}`}
            </span>
            <span className="text-slate-300">|</span>
            <span className="font-semibold text-slate-700">
              {logs.length} รายการ
            </span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="flex items-center gap-1 text-slate-500 hover:text-blue-600 transition"
            title="รีเฟรชข้อมูล"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>รีเฟรช</span>
          </button>
        </div>

        {/* Work Logs List */}
        <main className="flex-1 p-4 pb-24 space-y-2.5 overflow-y-auto">
          {errorMsg && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800 space-y-1">
              <p className="font-semibold">ยังไม่ได้เชื่อมต่อฐานข้อมูล Supabase</p>
              <p>{errorMsg}</p>
            </div>
          )}

          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-14 rounded-lg border border-slate-200 bg-slate-50 animate-pulse"
                />
              ))}
            </div>
          ) : logs.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-500">
                ยังไม่มีบันทึกงานในช่วงเวลานี้
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                พิมพ์ในกลุ่มไลน์ เช่น{" "}
                <span className="font-mono bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                  #งาน 3 ซ่อมเครื่องปริ้น
                </span>
                <br />
                หรือกดปุ่ม <span className="font-bold text-slate-600">+</span>{" "}
                มุมขวาบนเพื่อเพิ่มงาน
              </p>
            </div>
          ) : (
            logs.map((log, index) => {
              const catName = log.categories?.name || "ไม่ระบุหมวดหมู่";
              const catColor = log.categories?.color || "#2563eb";
              return (
                <button
                  key={log.id}
                  type="button"
                  onClick={() => setSelectedLog(log)}
                  className="w-full text-left rounded-lg border border-slate-400/80 bg-white px-3.5 py-3 hover:border-blue-500 hover:bg-blue-50/30 transition shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: catColor }}
                      />
                      <span className="text-[15px] font-semibold text-slate-900 truncate">
                        {index + 1}. {catName}
                      </span>
                    </div>
                    <span className="text-xs font-mono font-semibold text-slate-600 shrink-0 tabular-nums">
                      {formatThaiMilitaryDateTime(log.logged_at)}
                    </span>
                  </div>

                  {log.detail && (
                    <p className="mt-1 pl-4.5 text-xs text-slate-500 line-clamp-1">
                      {log.detail}
                    </p>
                  )}
                </button>
              );
            })
          )}
        </main>

        {/* Floating Pie Chart Button (มุมขวาล่างตามแบบร่าง) */}
        <button
          type="button"
          onClick={() => setIsChartOpen(true)}
          className="fixed sm:absolute bottom-5 right-5 z-30 w-14 h-14 rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/30 hover:bg-blue-700 active:scale-95 transition flex items-center justify-center border-2 border-white"
          aria-label="ดูกราฟสรุปงาน"
          title="กราฟสรุปผลการปฏิบัติงาน"
        >
          <PieChart className="w-7 h-7" />
        </button>

        {/* Modals */}
        <AddModal
          isOpen={isAddOpen}
          onClose={() => setIsAddOpen(false)}
          categories={categories}
          onLogCreated={handleRefresh}
          onCategoriesChanged={fetchCategories}
        />

        <SummaryChartModal
          isOpen={isChartOpen}
          onClose={() => setIsChartOpen(false)}
          logs={logs}
          fromDate={activeFrom}
          toDate={activeTo}
          mode={mode}
        />

        <LogDetailModal
          log={selectedLog}
          categories={categories}
          onClose={() => setSelectedLog(null)}
          onUpdated={handleRefresh}
        />
      </div>
    </div>
  );
}
