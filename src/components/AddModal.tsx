"use client";

import { useState } from "react";
import { X, Plus, Trash2, Check } from "lucide-react";
import type { Category } from "@/lib/supabase";

interface AddModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: Category[];
  onLogCreated: () => void;
  onCategoriesChanged: () => void;
}

const PRESET_COLORS = [
  "#2563eb",
  "#dc2626",
  "#d97706",
  "#059669",
  "#7c3aed",
  "#0891b2",
  "#db2777",
  "#4f46e5",
];

export default function AddModal({
  isOpen,
  onClose,
  categories,
  onLogCreated,
  onCategoriesChanged,
}: AddModalProps) {
  const [tab, setTab] = useState<"log" | "category">("log");

  // Work log form
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");
  const [detail, setDetail] = useState("");
  const [reporterName, setReporterName] = useState("");
  const [savingLog, setSavingLog] = useState(false);

  // Category form
  const [newCatName, setNewCatName] = useState("");
  const [newCatColor, setNewCatColor] = useState(PRESET_COLORS[0]);
  const [savingCat, setSavingCat] = useState(false);

  const [errorMsg, setErrorMsg] = useState("");

  if (!isOpen) return null;

  const activeCategoryId =
    selectedCategoryId || (categories[0] ? String(categories[0].id) : "");

  const handleSaveLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (!activeCategoryId) {
      setErrorMsg("กรุณาเลือกหมวดหมู่งาน");
      return;
    }

    setSavingLog(true);
    try {
      const res = await fetch("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category_id: Number(activeCategoryId),
          detail,
          reporter_name: reporterName || "จนท.IT",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "บันทึกไม่สำเร็จ");
        return;
      }
      setDetail("");
      onLogCreated();
      onClose();
    } catch {
      setErrorMsg("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setSavingLog(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (!newCatName.trim()) {
      setErrorMsg("กรุณากรอกชื่อหมวดหมู่");
      return;
    }

    setSavingCat(true);
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newCatName.trim(),
          color: newCatColor,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "เพิ่มหมวดหมู่ไม่สำเร็จ");
        return;
      }
      setNewCatName("");
      onCategoriesChanged();
    } catch {
      setErrorMsg("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    if (!confirm(`ต้องการซ่อนหมวดหมู่ "${cat.code}. ${cat.name}" ใช่หรือไม่?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/categories/${cat.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        onCategoriesChanged();
      }
    } catch {
      setErrorMsg("ลบหมวดหมู่ไม่สำเร็จ");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-0 sm:p-4">
      <div className="w-full max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <div className="flex gap-2">
            <button
              onClick={() => {
                setTab("log");
                setErrorMsg("");
              }}
              className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition ${
                tab === "log"
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              บันทึกงานใหม่
            </button>
            <button
              onClick={() => {
                setTab("category");
                setErrorMsg("");
              }}
              className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition ${
                tab === "category"
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              จัดการหมวดหมู่
            </button>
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
        <div className="p-5 overflow-y-auto">
          {errorMsg && (
            <div className="mb-4 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          {tab === "log" ? (
            <form onSubmit={handleSaveLog} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  หมวดหมู่งาน
                </label>
                <select
                  value={activeCategoryId}
                  onChange={(e) => setSelectedCategoryId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.code}. {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  รายละเอียดการปฏิบัติงาน
                </label>
                <textarea
                  value={detail}
                  onChange={(e) => setDetail(e.target.value)}
                  rows={3}
                  placeholder="เช่น ซ่อมเครื่องปริ้นห้องธุรการ / ตั้งค่าห้องประชุม ZOOM ชั้น 2"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  ผู้ปฏิบัติงาน / ผู้บันทึก
                </label>
                <input
                  type="text"
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  placeholder="จนท.IT"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <button
                type="submit"
                disabled={savingLog}
                className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition"
              >
                {savingLog ? "กำลังบันทึก..." : "บันทึกผลการปฏิบัติงาน"}
              </button>
            </form>
          ) : (
            <div className="space-y-5">
              {/* Add new category form */}
              <form onSubmit={handleAddCategory} className="space-y-3">
                <label className="block text-xs font-semibold text-slate-600">
                  เพิ่มหมวดหมู่งานใหม่
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="เช่น งานระบบกล้องวงจรปิด"
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="submit"
                    disabled={savingCat}
                    className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    เพิ่ม
                  </button>
                </div>

                {/* Color picker */}
                <div className="flex items-center gap-2 pt-1">
                  <span className="text-xs text-slate-500">สีกราฟ:</span>
                  <div className="flex gap-1.5 flex-wrap">
                    {PRESET_COLORS.map((c) => (
                      <button
                        type="button"
                        key={c}
                        onClick={() => setNewCatColor(c)}
                        className="w-6 h-6 rounded-full flex items-center justify-center border border-slate-200"
                        style={{ backgroundColor: c }}
                        aria-label={`เลือกสี ${c}`}
                      >
                        {newCatColor === c && (
                          <Check className="w-3.5 h-3.5 text-white" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </form>

              {/* Current categories list */}
              <div className="space-y-2 pt-3 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500">
                  หมวดหมู่ทั้งหมด (ใช้เลขนำหน้าใน LINE ได้ เช่น #งาน 1 ...)
                </p>
                <div className="space-y-1.5">
                  {categories.map((cat) => (
                    <div
                      key={cat.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="text-sm font-medium text-slate-800 truncate">
                          {cat.code}. {cat.name}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(cat)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                        title="ลบหมวดหมู่"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
