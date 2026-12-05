"use client";

import { useEffect, useState } from "react";
import { X, Plus, Trash2, Check, Pencil, KeyRound, ShieldAlert } from "lucide-react";
import {
  DEFAULT_BOT_SETTINGS,
  type BotSettings,
  type Category,
} from "@/lib/supabase";
import { formatShortThaiDate, getBangkokTodayString } from "@/lib/date";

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
  const [tab, setTab] = useState<"log" | "category" | "clear">("log");

  // Clear logs form
  const todayStr = getBangkokTodayString();
  const [clearFrom, setClearFrom] = useState<string>(todayStr);
  const [clearTo, setClearTo] = useState<string>(todayStr);
  const [clearPasscode, setClearPasscode] = useState("");
  const [clearingLogs, setClearingLogs] = useState(false);

  // Work log form
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");
  const [detail, setDetail] = useState("");
  const [reporterName, setReporterName] = useState("");
  const [savingLog, setSavingLog] = useState(false);

  // Add new category form
  const [newCatName, setNewCatName] = useState("");
  const [newCatKeywords, setNewCatKeywords] = useState("");
  const [newCatColor, setNewCatColor] = useState(PRESET_COLORS[0]);
  const [savingCat, setSavingCat] = useState(false);

  // Edit existing category state
  const [editingCatId, setEditingCatId] = useState<number | null>(null);
  const [editCode, setEditCode] = useState("");
  const [editName, setEditName] = useState("");
  const [editKeywords, setEditKeywords] = useState("");
  const [editColor, setEditColor] = useState(PRESET_COLORS[0]);
  const [savingEditCat, setSavingEditCat] = useState(false);

  // LINE Bot global command keywords
  const [botSettings, setBotSettings] = useState<BotSettings>(
    DEFAULT_BOT_SETTINGS
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [showSettingsBox, setShowSettingsBox] = useState(false);

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    if (isOpen && tab === "category") {
      fetch("/api/settings")
        .then((r) => r.json())
        .then((data) => {
          if (data.settings) setBotSettings(data.settings);
        })
        .catch(() => {});
    }
  }, [isOpen, tab]);

  if (!isOpen) return null;

  const activeCategoryId =
    selectedCategoryId || (categories[0] ? String(categories[0].id) : "");

  const handleSaveLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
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

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setSavingSettings(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(botSettings),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "บันทึกคีย์คำสั่งไม่สำเร็จ");
        return;
      }
      setSuccessMsg("บันทึกคีย์คำสั่ง LINE เรียบร้อยแล้ว");
    } catch {
      setErrorMsg("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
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
          keywords: newCatKeywords.trim(),
          color: newCatColor,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "เพิ่มหมวดหมู่ไม่สำเร็จ");
        return;
      }
      setNewCatName("");
      setNewCatKeywords("");
      setSuccessMsg("เพิ่มหมวดหมู่เรียบร้อยแล้ว");
      onCategoriesChanged();
    } catch {
      setErrorMsg("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setSavingCat(false);
    }
  };

  const startEditCategory = (cat: Category) => {
    setErrorMsg("");
    setSuccessMsg("");
    setEditingCatId(cat.id);
    setEditCode(String(cat.code));
    setEditName(cat.name);
    setEditKeywords(cat.keywords || "");
    setEditColor(cat.color || PRESET_COLORS[0]);
  };

  const handleSaveEditCategory = async (catId: number) => {
    setErrorMsg("");
    setSuccessMsg("");
    if (!editName.trim()) {
      setErrorMsg("ชื่อหมวดหมู่ห้ามว่าง");
      return;
    }

    setSavingEditCat(true);
    try {
      const res = await fetch(`/api/categories/${catId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: Number(editCode),
          name: editName.trim(),
          keywords: editKeywords.trim(),
          color: editColor,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "แก้ไขหมวดหมู่ไม่สำเร็จ");
        return;
      }
      setEditingCatId(null);
      setSuccessMsg("อัปเดตหมวดหมู่และคีย์ LINE เรียบร้อยแล้ว");
      onCategoriesChanged();
    } catch {
      setErrorMsg("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setSavingEditCat(false);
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

  const handleClearLogs = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!clearFrom || !clearTo) {
      setErrorMsg("กรุณาเลือกวันที่ที่ต้องการล้างข้อมูล");
      return;
    }
    if (!clearPasscode.trim()) {
      setErrorMsg("กรุณากรอกรหัสยืนยัน");
      return;
    }

    const rangeLabel =
      clearFrom === clearTo
        ? `วันที่ ${formatShortThaiDate(clearFrom)}`
        : `วันที่ ${formatShortThaiDate(clearFrom)} ถึง ${formatShortThaiDate(clearTo)}`;

    if (
      !confirm(
        `ยืนยันการล้างข้อมูลงานของ ${rangeLabel} ใช่หรือไม่? (ข้อมูลที่ลบแล้วไม่สามารถกู้คืนได้)`
      )
    ) {
      return;
    }

    setClearingLogs(true);
    try {
      const res = await fetch("/api/logs/clear", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from: clearFrom,
          to: clearTo,
          passcode: clearPasscode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "ล้างข้อมูลไม่สำเร็จ");
        setClearPasscode("");
        return;
      }

      setClearPasscode("");
      setSuccessMsg(
        `ล้างข้อมูล ${rangeLabel} เรียบร้อยแล้ว (ลบทั้งหมด ${data.deletedCount} รายการ)`
      );
      onLogCreated();
    } catch {
      setErrorMsg("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setClearingLogs(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-0 sm:p-4">
      <div className="w-full max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200 gap-2">
          <div className="flex gap-1.5 flex-wrap">
            <button
              onClick={() => {
                setTab("log");
                setErrorMsg("");
                setSuccessMsg("");
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
                tab === "log"
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              บันทึกงาน
            </button>
            <button
              onClick={() => {
                setTab("category");
                setErrorMsg("");
                setSuccessMsg("");
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
                tab === "category"
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              หมวดหมู่ & คีย์
            </button>
            <button
              onClick={() => {
                setTab("clear");
                setErrorMsg("");
                setSuccessMsg("");
                setClearPasscode("");
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
                tab === "clear"
                  ? "bg-red-600 text-white"
                  : "text-red-600 hover:bg-red-50"
              }`}
            >
              ล้างข้อมูล
            </button>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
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

          {successMsg && (
            <div className="mb-4 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
              {successMsg}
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
          ) : tab === "clear" ? (
            <form onSubmit={handleClearLogs} className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/70 p-3 text-xs text-red-800">
                <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <p>
                  เลือกรายการวันที่ที่ต้องการลบประวัติการปฏิบัติงาน
                  ข้อมูลที่ถูกล้างแล้วจะไม่สามารถกู้คืนได้
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    ตั้งแต่วันที่
                  </label>
                  <input
                    type="date"
                    value={clearFrom}
                    max={clearTo}
                    onChange={(e) => {
                      setClearFrom(e.target.value);
                      if (e.target.value > clearTo) setClearTo(e.target.value);
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    ถึงวันที่
                  </label>
                  <input
                    type="date"
                    value={clearTo}
                    min={clearFrom}
                    onChange={(e) => setClearTo(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  รหัสยืนยัน
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  value={clearPasscode}
                  onChange={(e) => setClearPasscode(e.target.value)}
                  placeholder="กรอกรหัสยืนยัน"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-red-500"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={clearingLogs}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50 transition"
              >
                <Trash2 className="w-4 h-4" />
                {clearingLogs ? "กำลังล้างข้อมูล..." : "ยืนยันล้างข้อมูล"}
              </button>
            </form>
          ) : (
            <div className="space-y-5">
              {/* Global LINE Command Keywords */}
              <div className="rounded-xl border border-blue-200 bg-blue-50/50 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowSettingsBox((v) => !v)}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 text-left"
                >
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-blue-600" />
                    <span className="text-xs font-bold text-blue-900">
                      ตั้งค่าคีย์คำสั่งหลักใน LINE
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-blue-600">
                    {showSettingsBox ? "ซ่อน" : "แก้ไข"}
                  </span>
                </button>

                {showSettingsBox && (
                  <form
                    onSubmit={handleSaveSettings}
                    className="px-3.5 pb-3.5 pt-1 space-y-2.5 border-t border-blue-100"
                  >
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        คีย์นำหน้าบันทึกงาน (คั่นด้วยลูกน้ำ)
                      </label>
                      <input
                        type="text"
                        value={botSettings.command_prefixes}
                        onChange={(e) =>
                          setBotSettings((s) => ({
                            ...s,
                            command_prefixes: e.target.value,
                          }))
                        }
                        placeholder="#งาน, #บันทึก, /งาน"
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          คีย์ดูคำแนะนำ
                        </label>
                        <input
                          type="text"
                          value={botSettings.help_keywords}
                          onChange={(e) =>
                            setBotSettings((s) => ({
                              ...s,
                              help_keywords: e.target.value,
                            }))
                          }
                          placeholder="#แนะนำ"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          คีย์ดูสรุปวันนี้
                        </label>
                        <input
                          type="text"
                          value={botSettings.summary_keywords}
                          onChange={(e) =>
                            setBotSettings((s) => ({
                              ...s,
                              summary_keywords: e.target.value,
                            }))
                          }
                          placeholder="#สรุป"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={savingSettings}
                      className="w-full py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
                    >
                      {savingSettings ? "กำลังบันทึก..." : "บันทึกคีย์คำสั่ง LINE"}
                    </button>
                  </form>
                )}
              </div>

              {/* Add new category form */}
              <form onSubmit={handleAddCategory} className="space-y-2.5">
                <label className="block text-xs font-semibold text-slate-600">
                  เพิ่มหมวดหมู่งานใหม่
                </label>
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="ชื่อหมวดหมู่ เช่น งานระบบกล้องวงจรปิด"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCatKeywords}
                    onChange={(e) => setNewCatKeywords(e.target.value)}
                    placeholder="คีย์ลัดใน LINE (เช่น กล้อง, cctv)"
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="submit"
                    disabled={savingCat}
                    className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    เพิ่ม
                  </button>
                </div>

                {/* Color picker */}
                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-xs text-slate-500">สีกราฟ:</span>
                  <div className="flex gap-1.5 flex-wrap">
                    {PRESET_COLORS.map((c) => (
                      <button
                        type="button"
                        key={c}
                        onClick={() => setNewCatColor(c)}
                        className="w-5 h-5 rounded-full flex items-center justify-center border border-slate-200"
                        style={{ backgroundColor: c }}
                        aria-label={`เลือกสี ${c}`}
                      >
                        {newCatColor === c && (
                          <Check className="w-3 h-3 text-white" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </form>

              {/* Current categories list with inline edit */}
              <div className="space-y-2 pt-3 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500">
                  หมวดหมู่ทั้งหมด (กดรูปดินสอเพื่อแก้ไขชื่อหรือคีย์ LINE)
                </p>
                <div className="space-y-2">
                  {categories.map((cat) => {
                    const isEditing = editingCatId === cat.id;

                    if (isEditing) {
                      return (
                        <div
                          key={cat.id}
                          className="p-3 rounded-xl bg-blue-50/40 border border-blue-300 space-y-2.5"
                        >
                          <div className="flex gap-2">
                            <input
                              type="number"
                              value={editCode}
                              onChange={(e) => setEditCode(e.target.value)}
                              className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-center"
                              title="เลขหมวดหมู่"
                            />
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              placeholder="ชื่อหมวดหมู่"
                              className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                              คีย์ลัดใน LINE (คั่นด้วยลูกน้ำ)
                            </label>
                            <input
                              type="text"
                              value={editKeywords}
                              onChange={(e) => setEditKeywords(e.target.value)}
                              placeholder="เช่น zoom, ซูม, ประชุม"
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <div className="flex gap-1 flex-wrap">
                              {PRESET_COLORS.map((c) => (
                                <button
                                  type="button"
                                  key={c}
                                  onClick={() => setEditColor(c)}
                                  className="w-5 h-5 rounded-full flex items-center justify-center border border-slate-200"
                                  style={{ backgroundColor: c }}
                                >
                                  {editColor === c && (
                                    <Check className="w-3 h-3 text-white" />
                                  )}
                                </button>
                              ))}
                            </div>

                            <div className="flex gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setEditingCatId(null)}
                                className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs text-slate-600 hover:bg-slate-50"
                              >
                                ยกเลิก
                              </button>
                              <button
                                type="button"
                                disabled={savingEditCat}
                                onClick={() => handleSaveEditCategory(cat.id)}
                                className="px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
                              >
                                {savingEditCat ? "..." : "บันทึก"}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={cat.id}
                        className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200/70"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: cat.color }}
                            />
                            <span className="text-sm font-medium text-slate-800 truncate">
                              {cat.code}. {cat.name}
                            </span>
                          </div>
                          {cat.keywords && (
                            <p className="mt-0.5 pl-4.5 text-[11px] text-slate-500 truncate">
                              คีย์ LINE: {cat.keywords}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditCategory(cat)}
                            className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-blue-50"
                            title="แก้ไขหมวดหมู่และคีย์ LINE"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                            title="ลบหมวดหมู่"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
