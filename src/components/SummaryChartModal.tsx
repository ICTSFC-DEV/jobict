"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { X, Download, ImageDown } from "lucide-react";
import type { WorkLog } from "@/lib/supabase";
import { formatShortThaiDate, formatThaiMilitaryDateTime } from "@/lib/date";

interface SummaryChartModalProps {
  isOpen: boolean;
  onClose: () => void;
  logs: WorkLog[];
  fromDate: string;
  toDate: string;
  mode: "today" | "custom";
}

interface SummaryItem {
  name: string;
  code: number;
  color: string;
  count: number;
  percent: number;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawClipboardIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
) {
  ctx.save();
  ctx.strokeStyle = "#ffffff";
  ctx.fillStyle = "#ffffff";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const w = size * 0.78;
  const h = size * 0.92;
  const left = x;
  const top = y + size * 0.08;

  // Board outline
  drawRoundedRect(ctx, left, top, w, h, 8);
  ctx.stroke();

  // Top clip
  const clipW = w * 0.44;
  const clipH = size * 0.14;
  drawRoundedRect(ctx, left + (w - clipW) / 2, top - clipH / 2, clipW, clipH, 4);
  ctx.fill();

  // Two text lines
  ctx.beginPath();
  ctx.moveTo(left + w * 0.22, top + h * 0.34);
  ctx.lineTo(left + w * 0.76, top + h * 0.34);
  ctx.moveTo(left + w * 0.22, top + h * 0.50);
  ctx.lineTo(left + w * 0.62, top + h * 0.50);
  ctx.stroke();

  // Small bar chart inside bottom-right
  const barBaseY = top + h * 0.82;
  const barW = w * 0.10;
  ctx.fillRect(left + w * 0.46, barBaseY - h * 0.12, barW, h * 0.12);
  ctx.fillRect(left + w * 0.60, barBaseY - h * 0.20, barW, h * 0.20);
  ctx.fillRect(left + w * 0.74, barBaseY - h * 0.28, barW, h * 0.28);

  ctx.restore();
}

function splitThaiGraphemes(text: string): string[] {
  // จับกลุ่มพยัญชนะพร้อมสระบน/ล่างและวรรณยุกต์ไม่ให้ตัดแยกจากกัน
  return text.match(/[^\u0E31\u0E34-\u0E3A\u0E47-\u0E4E][\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]*/g) || [text];
}

function wrapThaiLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number = 3
): string[] {
  if (ctx.measureText(text).width <= maxWidth) return [text];

  const lines: string[] = [];
  const words = text.split(/\s+/).filter(Boolean);
  let current = "";

  const pushWrappedWord = (word: string) => {
    const clusters = splitThaiGraphemes(word);
    let chunk = "";
    for (const ch of clusters) {
      const test = chunk + ch;
      if (ctx.measureText(test).width <= maxWidth || !chunk) {
        chunk = test;
      } else {
        lines.push(chunk);
        chunk = ch;
      }
    }
    return chunk;
  };

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) {
        lines.push(current);
        current = "";
      }
      if (ctx.measureText(word).width <= maxWidth) {
        current = word;
      } else {
        current = pushWrappedWord(word);
      }
    }
  }
  if (current) lines.push(current);

  return lines.slice(0, maxLines);
}

export default function SummaryChartModal({
  isOpen,
  onClose,
  logs,
  fromDate,
  toDate,
  mode,
}: SummaryChartModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [downloading, setDownloading] = useState(false);

  const summary = useMemo<SummaryItem[]>(() => {
    const total = logs.length;
    if (total === 0) return [];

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

    return Array.from(map.values())
      .sort((a, b) => a.code - b.code)
      .map((item) => ({
        ...item,
        percent: (item.count / total) * 100,
      }));
  }, [logs]);

  const total = logs.length;
  const dateLabel =
    mode === "today" || fromDate === toDate
      ? `ประจำวันที่ ${formatShortThaiDate(fromDate)}`
      : `ระหว่างวันที่ ${formatShortThaiDate(fromDate)} – ${formatShortThaiDate(toDate)}`;

  useEffect(() => {
    if (!isOpen || total === 0) return;

    let cancelled = false;

    const drawInfographic = async () => {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      if (cancelled) return;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const W = 1200;
      const H = 740;
      canvas.width = W;
      canvas.height = H;

      const fontFamily = '"Noto Sans Thai", system-ui, sans-serif';

      // 1) White background
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, W, H);

      // 2) Top Navy Banner (ตามแบบภาพตัวอย่าง)
      const bannerX = 36;
      const bannerY = 26;
      const bannerW = W - 72;
      const bannerH = 104;

      ctx.fillStyle = "#134686";
      drawRoundedRect(ctx, bannerX, bannerY, bannerW, bannerH, 24);
      ctx.fill();

      // Title & Clipboard Icon centered in banner
      ctx.font = `700 46px ${fontFamily}`;
      const titleText = "สรุปผลการปฏิบัติงาน";
      const titleWidth = ctx.measureText(titleText).width;
      const iconSize = 62;
      const gap = 22;
      const groupW = iconSize * 0.78 + gap + titleWidth;
      const startX = (W - groupW) / 2;

      drawClipboardIcon(ctx, startX, bannerY + (bannerH - iconSize) / 2, iconSize);

      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(
        titleText,
        startX + iconSize * 0.78 + gap,
        bannerY + bannerH / 2 + 2
      );

      // Date subtitle right under banner
      ctx.font = `500 20px ${fontFamily}`;
      ctx.fillStyle = "#64748b";
      ctx.textAlign = "right";
      ctx.fillText(dateLabel, W - 44, bannerY + bannerH + 26);

      // 3) Solid Pie Chart (Left side)
      const cx = 330;
      const cy = 442;
      const radius = 248;

      let startAngle = -Math.PI / 2; // 12 นาฬิกา

      for (const item of summary) {
        const sliceAngle = (item.count / total) * Math.PI * 2;
        const endAngle = startAngle + sliceAngle;

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, startAngle, endAngle);
        ctx.closePath();

        ctx.fillStyle = item.color;
        ctx.fill();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3.5;
        ctx.stroke();

        // Draw white labels inside slice — auto-scale font & wrap to fit cleanly
        if (sliceAngle >= 0.24) {
          const midAngle = startAngle + sliceAngle / 2;
          const isFull = summary.length === 1;
          const isLarge = sliceAngle >= 1.5;
          const isMedium = sliceAngle >= 0.9 && sliceAngle < 1.5;
          const isSmall = sliceAngle >= 0.45 && sliceAngle < 0.9;

          const dist = isFull
            ? 0
            : isLarge
              ? radius * 0.54
              : isMedium
                ? radius * 0.60
                : radius * 0.67;

          const lx = cx + Math.cos(midAngle) * dist;
          const ly = cy + Math.sin(midAngle) * dist;

          const fontSize = isFull || isLarge ? 22 : isMedium ? 17 : isSmall ? 13 : 12;
          // คำนวณความกว้างจริงที่ข้อความใส่ได้ในช่องกราฟโดยไม่ล้นขอบ
          const chordWidth = isFull
            ? radius * 1.4
            : 2 * dist * Math.sin(Math.min(sliceAngle, Math.PI * 0.85) / 2);
          const maxLabelW = Math.max(
            72,
            Math.min(isLarge ? 195 : isMedium ? 140 : 105, chordWidth * 0.88)
          );

          ctx.save();
          ctx.font = `700 ${fontSize}px ${fontFamily}`;
          ctx.fillStyle = "#ffffff";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.shadowColor = "rgba(0, 0, 0, 0.28)";
          ctx.shadowBlur = 4;

          const showName = sliceAngle >= 0.42;
          const nameLines = showName
            ? wrapThaiLabel(ctx, item.name, maxLabelW, isSmall ? 2 : 3)
            : [];
          const allLines = [
            ...nameLines,
            `${item.count} งาน`,
            `(${item.percent.toFixed(1)}%)`,
          ];

          const lineHeight = fontSize * 1.26;
          const totalTextH = allLines.length * lineHeight;
          const firstY = ly - totalTextH / 2 + lineHeight / 2;

          allLines.forEach((line, idx) => {
            ctx.fillText(line, lx, firstY + idx * lineHeight);
          });
          ctx.restore();
        }

        startAngle = endAngle;
      }

      // 4) Right Summary Legend Card (กล่องสีฟ้าอ่อนมุมโค้ง)
      const cardX = 636;
      const cardW = 526;
      const rowH = summary.length > 6 ? 54 : 68;
      const headerPad = 26;
      const footerH = 74;
      const cardH = Math.min(
        520,
        headerPad + summary.length * rowH + 16 + footerH
      );
      const cardY = cy - cardH / 2;

      ctx.fillStyle = "#f4f8fd";
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 20);
      ctx.fill();

      ctx.strokeStyle = "#d5e2f2";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Legend rows
      let currentY = cardY + headerPad + rowH / 2;
      const dotRadius = summary.length > 6 ? 14 : 18;

      for (const item of summary) {
        // Colored dot
        ctx.beginPath();
        ctx.arc(cardX + 38, currentY, dotRadius, 0, Math.PI * 2);
        ctx.fillStyle = item.color;
        ctx.fill();

        // Category name
        ctx.font = `700 ${summary.length > 6 ? 19 : 21}px ${fontFamily}`;
        ctx.fillStyle = "#162d4c";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";

        let displayName = item.name;
        const maxNameW = 240;
        while (
          ctx.measureText(displayName).width > maxNameW &&
          displayName.length > 4
        ) {
          displayName = displayName.slice(0, -2) + "…";
        }
        ctx.fillText(displayName, cardX + 72, currentY);

        // Count
        ctx.font = `700 ${summary.length > 6 ? 19 : 21}px ${fontFamily}`;
        ctx.fillStyle = "#162d4c";
        ctx.textAlign = "right";
        ctx.fillText(`${item.count} งาน`, cardX + cardW - 115, currentY);

        // Percent
        ctx.font = `500 ${summary.length > 6 ? 18 : 20}px ${fontFamily}`;
        ctx.fillStyle = "#334155";
        ctx.textAlign = "right";
        ctx.fillText(
          `(${item.percent.toFixed(1)}%)`,
          cardX + cardW - 24,
          currentY
        );

        currentY += rowH;
      }

      // Divider line
      const dividerY = cardY + cardH - footerH;
      ctx.beginPath();
      ctx.moveTo(cardX + 24, dividerY);
      ctx.lineTo(cardX + cardW - 24, dividerY);
      ctx.strokeStyle = "#c8d7ea";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Total row
      const totalY = dividerY + footerH / 2;
      ctx.font = `700 24px ${fontFamily}`;
      ctx.fillStyle = "#0f294a";
      ctx.textAlign = "left";
      ctx.fillText("รวมทั้งหมด", cardX + 72, totalY);

      ctx.textAlign = "right";
      ctx.fillText(`${total} งาน`, cardX + cardW - 115, totalY);

      ctx.font = `600 22px ${fontFamily}`;
      ctx.fillStyle = "#1e3a5f";
      ctx.fillText("(100%)", cardX + cardW - 24, totalY);
    };

    drawInfographic();

    return () => {
      cancelled = true;
    };
  }, [isOpen, summary, total, dateLabel]);

  if (!isOpen) return null;

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setDownloading(true);
    try {
      const dataUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `สรุปผลการปฏิบัติงาน-${fromDate}-ถึง-${toDate}.png`;
      a.click();
    } finally {
      setDownloading(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      "ลำดับ",
      "วันเวลา",
      "หมวดหมู่",
      "รายละเอียด",
      "ผู้บันทึก",
      "ช่องทาง",
    ];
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-[2px] p-0 sm:p-4">
      <div className="w-full max-w-3xl bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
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
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {total === 0 ? (
            <div className="py-16 text-center text-sm text-slate-400">
              ยังไม่มีข้อมูลงานในช่วงวันที่เลือก
            </div>
          ) : (
            <>
              {/* High-res Infographic Canvas Preview */}
              <div className="w-full rounded-xl overflow-hidden border border-slate-200 bg-white shadow-xs">
                <canvas
                  ref={canvasRef}
                  className="w-full h-auto block"
                  aria-label="กราฟสรุปผลการปฏิบัติงาน"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={downloading}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 active:scale-[0.99] transition disabled:opacity-50"
                >
                  <ImageDown className="w-4 h-4" />
                  {downloading ? "กำลังสร้างรูป..." : "ดาวน์โหลดเป็นรูปภาพ (.PNG)"}
                </button>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition"
                >
                  <Download className="w-4 h-4" />
                  ส่งออก Excel (.CSV)
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
