import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import {
  bangkokDateRangeToIso,
  formatShortThaiDate,
  getBangkokTodayString,
} from "@/lib/date";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface SummaryRow {
  name: string;
  code: number;
  color: string;
  count: number;
  percent: number;
}

let cachedBoldFont: ArrayBuffer | null = null;
let cachedRegularFont: ArrayBuffer | null = null;

async function loadThaiFonts(): Promise<{
  bold: ArrayBuffer | null;
  regular: ArrayBuffer | null;
}> {
  if (!cachedBoldFont) {
    try {
      const res = await fetch(
        "https://cdn.jsdelivr.net/fontsource/fonts/noto-sans-thai@latest/thai-700-normal.woff"
      );
      if (res.ok) cachedBoldFont = await res.arrayBuffer();
    } catch {
      // fallback
    }
  }
  if (!cachedRegularFont) {
    try {
      const res = await fetch(
        "https://cdn.jsdelivr.net/fontsource/fonts/noto-sans-thai@latest/thai-400-normal.woff"
      );
      if (res.ok) cachedRegularFont = await res.arrayBuffer();
    } catch {
      // fallback
    }
  }
  return { bold: cachedBoldFont, regular: cachedRegularFont };
}

function polarToCartesian(cx: number, cy: number, r: number, angleRad: number) {
  return {
    x: cx + r * Math.cos(angleRad),
    y: cy + r * Math.sin(angleRad),
  };
}

function describePieSlice(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
  return [
    `M ${cx} ${cy}`,
    `L ${start.x.toFixed(2)} ${start.y.toFixed(2)}`,
    `A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const today = getBangkokTodayString();
  const from = searchParams.get("from") || today;
  const to = searchParams.get("to") || from;

  const { startIso, endIso } = bangkokDateRangeToIso(from, to);
  const supabase = getSupabaseAdmin();

  const { data: logs } = await supabase
    .from("work_logs")
    .select("category_id, categories(id, code, name, color)")
    .gte("logged_at", startIso)
    .lte("logged_at", endIso);

  const total = (logs || []).length;

  const map = new Map<
    string,
    { name: string; code: number; color: string; count: number }
  >();

  for (const row of logs || []) {
    const cat = Array.isArray(row.categories)
      ? row.categories[0]
      : row.categories;
    const key = cat ? String(cat.id) : "other";
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(key, {
        name: cat?.name || "ไม่ระบุหมวดหมู่",
        code: cat?.code ?? 99,
        color: cat?.color || "#64748b",
        count: 1,
      });
    }
  }

  const summary: SummaryRow[] = Array.from(map.values())
    .sort((a, b) => a.code - b.code)
    .map((item) => ({
      ...item,
      percent: total > 0 ? (item.count / total) * 100 : 0,
    }));

  const dateLabel =
    from === to
      ? `ประจำวันที่ ${formatShortThaiDate(from)}`
      : `ช่วงวันที่ ${formatShortThaiDate(from)} – ${formatShortThaiDate(to)}`;

  const { bold, regular } = await loadThaiFonts();
  const fonts: {
    name: string;
    data: ArrayBuffer;
    weight: 400 | 700;
    style: "normal";
  }[] = [];
  if (regular) {
    fonts.push({
      name: "NotoSansThai",
      data: regular,
      weight: 400,
      style: "normal",
    });
  }
  if (bold) {
    fonts.push({
      name: "NotoSansThai",
      data: bold,
      weight: 700,
      style: "normal",
    });
  }

  // Precompute pie slices & inside labels
  const cx = 260;
  const cy = 260;
  const radius = 236;
  let currentAngle = -Math.PI / 2;

  const slices = summary.map((item) => {
    const sliceAngle = total > 0 ? (item.count / total) * Math.PI * 2 : 0;
    const startAngle = currentAngle;
    const endAngle = startAngle + sliceAngle;
    currentAngle = endAngle;

    const midAngle = startAngle + sliceAngle / 2;
    const isFull = summary.length === 1;
    const isLarge = sliceAngle >= 1.5;
    const isMedium = sliceAngle >= 0.9 && sliceAngle < 1.5;
    const isSmall = sliceAngle >= 0.45 && sliceAngle < 0.9;

    const dist = isFull
      ? 0
      : isLarge
        ? radius * 0.52
        : isMedium
          ? radius * 0.58
          : radius * 0.66;
    const labelPos = polarToCartesian(cx, cy, dist, midAngle);

    const chordWidth = isFull
      ? radius * 1.4
      : 2 * dist * Math.sin(Math.min(sliceAngle, Math.PI * 0.85) / 2);
    const boxW = Math.round(
      Math.max(76, Math.min(isLarge ? 185 : isMedium ? 136 : 104, chordWidth * 0.9))
    );
    const fontSize = isFull || isLarge ? 20 : isMedium ? 16 : isSmall ? 12 : 11;

    return {
      ...item,
      startAngle,
      endAngle,
      sliceAngle,
      isFull,
      isLarge,
      boxW,
      fontSize,
      showName: sliceAngle >= 0.42,
      path: isFull
        ? ""
        : describePieSlice(cx, cy, radius, startAngle, endAngle),
      labelX: labelPos.x,
      labelY: labelPos.y,
    };
  });

  const compactRows = summary.length > 6;

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "740px",
          backgroundColor: "#ffffff",
          display: "flex",
          flexDirection: "column",
          padding: "26px 36px 28px 36px",
          fontFamily: fonts.length > 0 ? "NotoSansThai" : "sans-serif",
        }}
      >
        {/* Top Navy Header Banner */}
        <div
          style={{
            width: "100%",
            height: "102px",
            backgroundColor: "#134686",
            borderRadius: "24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "20px",
          }}
        >
          <svg
            width="54"
            height="58"
            viewBox="0 0 54 58"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect
              x="4"
              y="9"
              width="46"
              height="45"
              rx="7"
              stroke="#FFFFFF"
              strokeWidth="4"
            />
            <rect x="16" y="3" width="22" height="10" rx="4" fill="#FFFFFF" />
            <line
              x1="14"
              y1="24"
              x2="40"
              y2="24"
              stroke="#FFFFFF"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <line
              x1="14"
              y1="33"
              x2="31"
              y2="33"
              stroke="#FFFFFF"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <rect x="26" y="42" width="4" height="6" fill="#FFFFFF" />
            <rect x="33" y="38" width="4" height="10" fill="#FFFFFF" />
            <rect x="40" y="34" width="4" height="14" fill="#FFFFFF" />
          </svg>
          <span
            style={{
              color: "#ffffff",
              fontSize: "46px",
              fontWeight: 700,
              letterSpacing: "0.5px",
            }}
          >
            สรุปการปฏิบัติงาน
          </span>
        </div>

        {/* Date Subtitle */}
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            marginTop: "10px",
            marginBottom: "4px",
            paddingRight: "8px",
          }}
        >
          <span style={{ fontSize: "20px", color: "#64748b", fontWeight: 400 }}>
            {dateLabel}
          </span>
        </div>

        {/* Main Content: Left Pie + Right Legend Card */}
        {total === 0 ? (
          <div
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "28px",
              color: "#94a3b8",
            }}
          >
            ยังไม่มีบันทึกการปฏิบัติงานในช่วงเวลานี้
          </div>
        ) : (
          <div
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "28px",
            }}
          >
            {/* Left Pie Chart */}
            <div
              style={{
                width: "520px",
                height: "520px",
                position: "relative",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg
                width="520"
                height="520"
                viewBox="0 0 520 520"
                xmlns="http://www.w3.org/2000/svg"
              >
                {slices.map((s) =>
                  s.isFull ? (
                    <circle
                      key={s.code}
                      cx={cx}
                      cy={cy}
                      r={radius}
                      fill={s.color}
                      stroke="#ffffff"
                      strokeWidth="3.5"
                    />
                  ) : (
                    <path
                      key={s.code}
                      d={s.path}
                      fill={s.color}
                      stroke="#ffffff"
                      strokeWidth="3.5"
                    />
                  )
                )}
              </svg>

              {/* Overlay crisp white labels inside slices */}
              {slices.map((s) => {
                if (s.sliceAngle < 0.24) return null;
                return (
                  <div
                    key={`lbl-${s.code}`}
                    style={{
                      position: "absolute",
                      left: `${Math.round(s.labelX - s.boxW / 2)}px`,
                      top: `${Math.round(s.labelY - 46)}px`,
                      width: `${s.boxW}px`,
                      height: "92px",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      textAlign: "center",
                      color: "#ffffff",
                      fontWeight: 700,
                      lineHeight: 1.2,
                      wordBreak: "break-word",
                    }}
                  >
                    {s.showName && (
                      <span style={{ fontSize: `${s.fontSize}px` }}>
                        {s.name}
                      </span>
                    )}
                    <span style={{ fontSize: `${s.fontSize}px` }}>
                      {s.count} งาน
                    </span>
                    <span
                      style={{
                        fontSize: `${Math.max(11, s.fontSize - 1)}px`,
                      }}
                    >
                      ({s.percent.toFixed(1)}%)
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Right Legend Box */}
            <div
              style={{
                flex: 1,
                backgroundColor: "#f4f8fd",
                border: "2px solid #d5e2f2",
                borderRadius: "20px",
                padding: compactRows ? "20px 26px" : "28px 30px",
                display: "flex",
                flexDirection: "column",
                gap: compactRows ? "14px" : "22px",
              }}
            >
              {summary.map((item) => (
                <div
                  key={`row-${item.code}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "16px",
                      flex: 1,
                    }}
                  >
                    <div
                      style={{
                        width: compactRows ? "26px" : "34px",
                        height: compactRows ? "26px" : "34px",
                        borderRadius: "9999px",
                        backgroundColor: item.color,
                        flexShrink: 0,
                      }}
                    />
                    <span
                      style={{
                        fontSize: compactRows ? "19px" : "22px",
                        fontWeight: 700,
                        color: "#162d4c",
                      }}
                    >
                      {item.name}
                    </span>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "14px",
                      flexShrink: 0,
                    }}
                  >
                    <span
                      style={{
                        fontSize: compactRows ? "19px" : "22px",
                        fontWeight: 700,
                        color: "#162d4c",
                      }}
                    >
                      {item.count} งาน
                    </span>
                    <span
                      style={{
                        fontSize: compactRows ? "18px" : "20px",
                        fontWeight: 400,
                        color: "#334155",
                        width: "82px",
                        textAlign: "right",
                      }}
                    >
                      ({item.percent.toFixed(1)}%)
                    </span>
                  </div>
                </div>
              ))}

              {/* Divider */}
              <div
                style={{
                  width: "100%",
                  height: "2px",
                  backgroundColor: "#c8d7ea",
                  marginTop: "4px",
                }}
              />

              {/* Total Row */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingLeft: compactRows ? "42px" : "50px",
                }}
              >
                <span
                  style={{
                    fontSize: "24px",
                    fontWeight: 700,
                    color: "#0f294a",
                  }}
                >
                  รวมทั้งหมด
                </span>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "14px",
                  }}
                >
                  <span
                    style={{
                      fontSize: "24px",
                      fontWeight: 700,
                      color: "#0f294a",
                    }}
                  >
                    {total} งาน
                  </span>
                  <span
                    style={{
                      fontSize: "22px",
                      fontWeight: 700,
                      color: "#1e3a5f",
                      width: "82px",
                      textAlign: "right",
                    }}
                  >
                    (100%)
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    ),
    {
      width: 1200,
      height: 740,
      fonts: fonts.length > 0 ? fonts : undefined,
    }
  );
}
