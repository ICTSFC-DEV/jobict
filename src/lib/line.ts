import crypto from "crypto";
import {
  DEFAULT_BOT_SETTINGS,
  type BotSettings,
  type Category,
} from "./supabase";

export function verifyLineSignature(
  rawBody: string,
  signature: string | null,
  channelSecret: string
): boolean {
  if (!signature || !channelSecret) return false;
  const hash = crypto
    .createHmac("SHA256", channelSecret)
    .update(rawBody)
    .digest("base64");
  const hashBuf = Buffer.from(hash);
  const sigBuf = Buffer.from(signature);
  if (hashBuf.length !== sigBuf.length) return false;
  return crypto.timingSafeEqual(hashBuf, sigBuf);
}

export async function replyLineMessages(
  replyToken: string,
  messages: Record<string, unknown>[]
): Promise<void> {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token || !replyToken || messages.length === 0) return;

  const res = await fetch("https://api.line.me/v2/bot/message/reply", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      replyToken,
      messages: messages.slice(0, 5),
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("LINE reply error:", res.status, errText);
  }
}

export async function replyLineMessage(
  replyToken: string,
  text: string
): Promise<void> {
  await replyLineMessages(replyToken, [{ type: "text", text }]);
}

export async function replyLineFlex(
  replyToken: string,
  altText: string,
  contents: Record<string, unknown>
): Promise<void> {
  await replyLineMessages(replyToken, [
    {
      type: "flex",
      altText,
      contents,
    },
  ]);
}

/**
 * การ์ดเมนู #สรุป — ให้เลือก วันนี้ / เลือกวันเดียว / กำหนดช่วงวันที่ (พร้อมปฏิทิน LINE)
 */
export function buildSummaryMenuFlex(todayStr: string): Record<string, unknown> {
  return {
    type: "bubble",
    size: "kilo",
    header: {
      type: "box",
      layout: "vertical",
      backgroundColor: "#134686",
      paddingAll: "14px",
      contents: [
        {
          type: "text",
          text: "📊 สรุปผลการปฏิบัติงาน",
          color: "#FFFFFF",
          weight: "bold",
          size: "md",
        },
        {
          type: "text",
          text: "เลือกช่วงเวลาที่ต้องการดูกราฟสรุปค่ะ",
          color: "#DBEAFE",
          size: "xs",
          margin: "xs",
        },
      ],
    },
    body: {
      type: "box",
      layout: "vertical",
      spacing: "sm",
      paddingAll: "14px",
      contents: [
        {
          type: "button",
          style: "primary",
          color: "#134686",
          height: "sm",
          action: {
            type: "postback",
            label: "สรุปงานวันนี้",
            data: "action=summary_today",
          },
        },
        {
          type: "button",
          style: "secondary",
          height: "sm",
          action: {
            type: "datetimepicker",
            label: "เลือกวันเดียว",
            data: "action=summary_single",
            mode: "date",
            initial: todayStr,
            max: todayStr,
          },
        },
        {
          type: "button",
          style: "secondary",
          height: "sm",
          action: {
            type: "datetimepicker",
            label: "กำหนดช่วงวันที่ (วันเริ่มต้น)",
            data: "action=summary_range_start",
            mode: "date",
            initial: todayStr,
            max: todayStr,
          },
        },
      ],
    },
  };
}

/**
 * การ์ดขั้นตอนที่ 2 สำหรับเลือกวันที่สิ้นสุด
 */
export function buildRangeEndPickerFlex(
  fromDate: string,
  fromThaiLabel: string,
  todayStr: string
): Record<string, unknown> {
  const safeInitial = fromDate > todayStr ? fromDate : todayStr;
  return {
    type: "bubble",
    size: "kilo",
    body: {
      type: "box",
      layout: "vertical",
      spacing: "sm",
      paddingAll: "16px",
      contents: [
        {
          type: "text",
          text: "📅 เลือกวันที่สิ้นสุด",
          weight: "bold",
          size: "md",
          color: "#0F172A",
        },
        {
          type: "text",
          text: `ตั้งแต่วันที่: ${fromThaiLabel}`,
          size: "sm",
          color: "#475569",
        },
      ],
    },
    footer: {
      type: "box",
      layout: "vertical",
      paddingTop: "0px",
      paddingBottom: "14px",
      paddingStart: "16px",
      paddingEnd: "16px",
      contents: [
        {
          type: "button",
          style: "primary",
          color: "#134686",
          height: "sm",
          action: {
            type: "datetimepicker",
            label: "เลือกวันที่สิ้นสุด",
            data: `action=summary_range_end&from=${fromDate}`,
            mode: "date",
            initial: safeInitial,
            min: fromDate,
            max: todayStr,
          },
        },
      ],
    },
  };
}

/**
 * แปลงวันที่แบบไทย เช่น "5/12/69" หรือ "5/12/2569" หรือ "2026-12-05" เป็น YYYY-MM-DD
 */
export function parseThaiDateInput(input: string): string | null {
  const s = input.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  const m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (!m) return null;

  const day = Number(m[1]);
  const month = Number(m[2]);
  let year = Number(m[3]);
  if (year < 100) {
    // 2 หลัก พ.ศ. เช่น 69 -> 2569 -> 2026
    year = 2500 + year - 543;
  } else if (year > 2400) {
    year = year - 543;
  }

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function buildSavedFlexCard(appUrl: string): Record<string, unknown> {
  return {
    type: "bubble",
    size: "kilo",
    styles: {
      body: { backgroundColor: "#FFFFFF" },
      footer: { backgroundColor: "#FFFFFF" },
    },
    body: {
      type: "box",
      layout: "vertical",
      spacing: "sm",
      paddingAll: "16px",
      contents: [
        {
          type: "box",
          layout: "horizontal",
          spacing: "sm",
          alignItems: "center",
          contents: [
            {
              type: "box",
              layout: "vertical",
              width: "6px",
              height: "22px",
              backgroundColor: "#10B981",
              cornerRadius: "3px",
              contents: [],
            },
            {
              type: "text",
              text: "✅ บันทึกงานเรียบร้อยค่ะ",
              weight: "bold",
              size: "md",
              color: "#0F172A",
              wrap: true,
            },
          ],
        },
      ],
    },
    footer: {
      type: "box",
      layout: "vertical",
      paddingTop: "0px",
      paddingBottom: "14px",
      paddingStart: "16px",
      paddingEnd: "16px",
      contents: [
        {
          type: "button",
          style: "primary",
          color: "#134686",
          height: "sm",
          action: {
            type: "uri",
            label: "รายละเอียด",
            uri: appUrl,
          },
        },
      ],
    },
  };
}

export async function getLineDisplayName(
  userId?: string,
  groupId?: string
): Promise<string> {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token || !userId) return "จนท.IT";

  const url = groupId
    ? `https://api.line.me/v2/bot/group/${groupId}/member/${userId}`
    : `https://api.line.me/v2/bot/profile/${userId}`;

  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return "จนท.IT";
    const data = (await res.json()) as { displayName?: string };
    return data.displayName || "จนท.IT";
  } catch {
    return "จนท.IT";
  }
}

function splitKeywords(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function stripLeadingHash(s: string): string {
  return s.replace(/^[#/]+/, "").trim();
}

function isValidKeywordBoundary(keyword: string, nextChar: string): boolean {
  if (!nextChar) return true;
  if (/\s/.test(nextChar)) return true;
  // ถ้าคีย์เป็นภาษาอังกฤษล้วน (เช่น zoom, lan) ห้ามชนกับตัวอักษรอังกฤษติดกัน แต่ติดกับภาษาไทย/ตัวเลขได้ (เช่น #zoomห้องประชุม)
  if (/^[a-zA-Z]+$/.test(keyword)) {
    return !/[a-zA-Z]/.test(nextChar);
  }
  // คีย์ภาษาไทย (เช่น เน็ต, ซ่อม, ไซเบอร์, เว็บ) พิมพ์ติดกับข้อความต่อท้ายได้เลย เช่น #เน็ตธุรการ
  return true;
}

function matchCategoryFromBody(
  body: string,
  categories: Category[]
): { category: Category; detail: string } | null {
  const trimmed = body.trim();
  if (!trimmed) return null;

  // 1) ตัวเลขหมวดหมู่ เช่น "3 ซ่อมเครื่องปริ้น" หรือ "3ซ่อมเครื่องปริ้น"
  const codeMatch = trimmed.match(/^(\d+)\.?\s*([\s\S]*)$/);
  if (codeMatch) {
    const code = Number(codeMatch[1]);
    const detail = (codeMatch[2] || "").trim();
    const matched = categories.find((c) => c.code === code);
    if (matched) {
      return { category: matched, detail };
    }
    return null;
  }

  const lowerBody = trimmed.toLowerCase();

  // 2) คีย์ลัดของแต่ละหมวดหมู่ (เรียงจากคำยาวไปสั้น รองรับทั้งเว้นวรรคและพิมพ์ติดกัน)
  const keywordEntries: { keyword: string; category: Category }[] = [];
  for (const cat of categories) {
    for (const rawKw of splitKeywords(cat.keywords)) {
      const kw = stripLeadingHash(rawKw);
      if (kw) {
        keywordEntries.push({ keyword: kw, category: cat });
      }
    }
  }
  keywordEntries.sort((a, b) => b.keyword.length - a.keyword.length);

  for (const entry of keywordEntries) {
    const lowerKw = entry.keyword.toLowerCase();
    if (lowerBody.startsWith(lowerKw)) {
      const nextChar = trimmed.charAt(entry.keyword.length);
      if (isValidKeywordBoundary(entry.keyword, nextChar)) {
        const detail = trimmed.slice(entry.keyword.length).trim();
        return { category: entry.category, detail };
      }
    }
  }

  // 3) ชื่อหมวดหมู่เต็ม (เรียงจากชื่อยาวไปสั้น รองรับทั้งเว้นวรรคและพิมพ์ติดกัน)
  const sortedByNameLen = [...categories].sort(
    (a, b) => b.name.length - a.name.length
  );
  for (const cat of sortedByNameLen) {
    const lowerName = cat.name.toLowerCase();
    if (lowerBody.startsWith(lowerName)) {
      const nextChar = trimmed.charAt(cat.name.length);
      if (isValidKeywordBoundary(cat.name, nextChar)) {
        const detail = trimmed.slice(cat.name.length).trim();
        return { category: cat, detail };
      }
    }
  }

  return null;
}

export type ParsedLineCommand =
  | { type: "help" }
  | { type: "summary_menu" }
  | { type: "summary_range"; from: string; to: string }
  | { type: "log"; category: Category; detail: string }
  | { type: "invalid_log"; reason: string }
  | { type: "ignore" };

/**
 * แปลงข้อความจากแชท LINE เป็นคำสั่ง
 * รองรับ:
 * - #ซ่อม คอมธุรการ อย. (ใช้ # ตามด้วยคีย์ลัดหมวดหมู่ได้เลย ไม่ต้องพิมพ์ #งาน)
 * - #3 คอมธุรการ อย. (ใช้ # ตามด้วยเลขหมวดหมู่)
 * - #งานซ่อมทั่วไป คอมธุรการ อย. (ใช้ # ตามด้วยชื่อหมวดหมู่)
 * - #งาน 3 คอมธุรการ อย. (แบบเดิมก็ยังรองรับ)
 * - #หมวด / #วิธีใช้ / #สรุป
 */
export function parseLineMessage(
  rawText: string,
  categories: Category[],
  settings: BotSettings = DEFAULT_BOT_SETTINGS
): ParsedLineCommand {
  const text = rawText.trim();
  if (!text) return { type: "ignore" };

  const lowerText = text.toLowerCase();

  // 1) คีย์คำสั่งดูคำแนะนำ / วิธีใช้ (#แนะนำ เป็นหลัก + ค่าที่ตั้งในระบบ)
  const helpKeys = splitKeywords(settings.help_keywords);
  if (
    /^[#/]?แนะนำ$/i.test(text) ||
    helpKeys.some((k) => lowerText === k.toLowerCase()) ||
    /^[#/]?(help|คำสั่ง)$/i.test(text)
  ) {
    return { type: "help" };
  }

  // 2) คีย์คำสั่งสรุปยอด (รองรับ "#สรุป" เปิดเมนู หรือ "#สรุป วันนี้" / "#สรุป 5/12/69" / "#สรุป 1/12/69-5/12/69")
  const summaryKeys = splitKeywords(settings.summary_keywords);
  for (const sk of summaryKeys) {
    const lowerSk = sk.toLowerCase();
    if (lowerText === lowerSk) {
      return { type: "summary_menu" };
    }
    if (
      lowerText.startsWith(lowerSk) &&
      /\s/.test(text.charAt(sk.length))
    ) {
      const arg = text.slice(sk.length).trim();
      const now = new Date();
      const bangkokParts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Bangkok",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(now);

      if (/^(วันนี้|today)$/i.test(arg)) {
        return { type: "summary_range", from: bangkokParts, to: bangkokParts };
      }
      if (/^(7\s*วัน|7วัน|สัปดาห์นี้)$/i.test(arg)) {
        const past = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
        const pastStr = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Bangkok",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(past);
        return { type: "summary_range", from: pastStr, to: bangkokParts };
      }
      if (/^(เดือนนี้|month)$/i.test(arg)) {
        return {
          type: "summary_range",
          from: `${bangkokParts.slice(0, 7)}-01`,
          to: bangkokParts,
        };
      }

      const rangeParts = arg.split(/\s*(?:-|ถึง|–)\s*/);
      if (rangeParts.length === 2) {
        const f = parseThaiDateInput(rangeParts[0]);
        const t = parseThaiDateInput(rangeParts[1]);
        if (f && t) {
          return f <= t
            ? { type: "summary_range", from: f, to: t }
            : { type: "summary_range", from: t, to: f };
        }
      } else {
        const single = parseThaiDateInput(arg);
        if (single) {
          return { type: "summary_range", from: single, to: single };
        }
      }

      return { type: "summary_menu" };
    }
  }

  // 3) ตรวจสอบรูปแบบสั้น: ขึ้นต้นด้วย # หรือ / ตามด้วยคีย์ลัด / เลขหมวด / ชื่อหมวดโดยตรง
  //    เช่น "#ซ่อม คอมธุรการ อย.", "#zoom ห้องประชุม 2", "#1 เดินสาย LAN"
  if (/^[#/]/.test(text)) {
    const withoutHash = text.slice(1).trim();
    const directMatch = matchCategoryFromBody(withoutHash, categories);
    if (directMatch) {
      return {
        type: "log",
        category: directMatch.category,
        detail: directMatch.detail,
      };
    }
  }

  // 4) รองรับแบบเดิมที่มีคำนำหน้า เช่น "#งาน 3 ซ่อมเครื่องปริ้น"
  const prefixes = splitKeywords(settings.command_prefixes).sort(
    (a, b) => b.length - a.length
  );
  const primaryHelpKey = "#แนะนำ";

  for (const prefix of prefixes) {
    const lowerPrefix = prefix.toLowerCase();
    if (lowerText === lowerPrefix) {
      return {
        type: "invalid_log",
        reason: `กรุณาระบุหมวดหมู่และรายละเอียดงาน เช่น #ซ่อม คอมธุรการ อย. (พิมพ์ ${primaryHelpKey} เพื่อดูคีย์ทั้งหมด)`,
      };
    }
    if (
      lowerText.startsWith(lowerPrefix) &&
      /\s/.test(text.charAt(prefix.length))
    ) {
      const body = text.slice(prefix.length).trim();
      const matched = matchCategoryFromBody(body, categories);
      if (matched) {
        return {
          type: "log",
          category: matched.category,
          detail: matched.detail,
        };
      }
      const firstToken = body.split(/\s+/)[0] || body;
      return {
        type: "invalid_log",
        reason: `ไม่พบหมวดหมู่ที่ตรงกับ "${firstToken}" (พิมพ์ ${primaryHelpKey} เพื่อดูคีย์ทั้งหมด)`,
      };
    }
  }

  return { type: "ignore" };
}

export function buildHelpReply(
  categories: Category[],
  settings: BotSettings = DEFAULT_BOT_SETTINGS
): string {
  const summaryKeys = splitKeywords(settings.summary_keywords);
  const primarySummary = summaryKeys[0] || "#สรุป";

  const catLines = categories.map((c) => {
    const kws = splitKeywords(c.keywords);
    const primaryKey =
      kws.length > 0 ? `#${stripLeadingHash(kws[0])}` : `#${c.code}`;
    return `${primaryKey} : ${c.name}`;
  });

  const firstCatKws = categories[0] ? splitKeywords(categories[0].keywords) : [];
  const exampleKey =
    firstCatKws.length > 0 ? `#${stripLeadingHash(firstCatKws[0])}` : "#เน็ต";

  return [
    "คีย์คำสั่ง",
    ...(catLines.length > 0 ? catLines : ["(ยังไม่มีหมวดหมู่)"]),
    `${primarySummary} : ส่งรูปผลการปฏิบัติงาน`,
    "#แนะนำ : เพื่อดูวิธีการใช้งาน",
    "",
    "*ตัวอย่าง*",
    `${exampleKey} เครื่องพี่หวานเน็ตหลุด แก้ไขเรียบร้อย`,
  ].join("\n");
}
