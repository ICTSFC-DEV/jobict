"use client";

import { useState, useEffect } from "react";
import { X, Trash2, Pencil, Check, MessageSquare, Globe } from "lucide-react";
import type { Category, WorkLog } from "@/lib/supabase";
import { formatThaiMilitaryDateTime } from "@/lib/date";

interface LogDetailModalProps {
  log: WorkLog | null;
  categories: Category[];
  onClose: () => void;
  onUpdated: () => void;
}

export default function LogDetailModal({
  log,
  categories,
  onClose,
  onUpdated,
}: LogDetailModalProps) {
  const [editing, setEditing] = useState(false);
  const [categoryId, setCategoryId] = useState<string>("");
  const [detail, setDetail] = useState("");
  const [reporterName, setReporterName] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (log) {
      setEditing(false);
      setCategoryId(String(log.category_id));
      setDetail(log.detail || "");
      setReporterName(log.reporter_name || "จนท.IT");
    }
  }, [log]);

  if (!log) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/logs/${log.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category_id: Number(categoryId),
          detail,
          reporter_name: reporterName,
        }),
      });
      if (res.ok) {
        onUpdated();
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("ต้องการลบรายการงานนี้ใช่หรือไม่?")) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/logs/${log.id}`, { method: "DELETE" });
      if (res.ok) {
        onUpdated();
        onClose();
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-0 sm:p-4">
      <div className="w-full max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <span
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: log.categories?.color || "#2563eb" }}
            />
            <h2 className="text-base font-bold text-slate-900">
              {log.categories?.name || "รายละเอียดงาน"}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="ปิด"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5">
          {!editing ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>วันเวลา: {formatThaiMilitaryDateTime(log.logged_at)}</span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium ${
                    log.source === "line"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-blue-50 text-blue-700"
                  }`}
                >
                  {log.source === "line" ? (
                    <>
                      <MessageSquare className="w-3 h-3" /> LINE
                    </>
                  ) : (
                    <>
                      <Globe className="w-3 h-3" /> Web
                    </>
                  )}
                </span>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 min-h-[72px]">
                <p className="text-xs font-semibold text-slate-500 mb-1">
                  รายละเอียดการปฏิบัติงาน
                </p>
                <p className="text-sm text-slate-800 whitespace-pre-wrap">
                  {log.detail || "(ไม่ได้ระบุรายละเอียดเพิ่มเติม)"}
                </p>
              </div>

              <div className="text-xs text-slate-500">
                ผู้บันทึก:{" "}
                <span className="font-semibold text-slate-700">
                  {log.reporter_name || "จนท.IT"}
                </span>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => setEditing(true)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Pencil className="w-4 h-4" />
                  แก้ไข
                </button>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-red-200 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                  {deleting ? "กำลังลบ..." : "ลบ"}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  หมวดหมู่งาน
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.code}. {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  รายละเอียดงาน
                </label>
                <textarea
                  value={detail}
                  onChange={(e) => setDetail(e.target.value)}
                  rows={3}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  ผู้บันทึก
                </label>
                <input
                  type="text"
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  {saving ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
