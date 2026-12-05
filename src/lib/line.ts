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

export async function replyLineMessage(
  replyToken: string,
  text: string
): Promise<void> {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token || !replyToken) return;

  const res = await fetch("https://api.line.me/v2/bot/message/reply", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      replyToken,
      messages: [{ type: "text", text }],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("LINE reply error:", res.status, errText);
  }
}

export async function getLineDisplayName(
  userId?: string,
  groupId?: string
): Promise<string> {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token || !userId) return "จนท.IT";

  const url = groupId
    ? `https://api.line.me/v2/bot/group/${groupId}/member/${userId}`
    : `https://api.line.me/v2/bot/profile/{userId}`.replace("{userId}", userId);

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

export type ParsedLineCommand =
  | { type: "help" }
  | { type: "summary" }
  | { type: "log"; category: Category; detail: string }
  | { type: "invalid_log"; reason: string }
  | { type: "ignore" };

/**
 * แปลงข้อความจากแชท LINE เป็นคำสั่ง โดยอิงคีย์เวิร์ดที่ตั้งค่าไว้ในระบบ
 */
export function parseLineMessage(
  rawText: string,
  categories: Category[],
  settings: BotSettings = DEFAULT_BOT_SETTINGS
): ParsedLineCommand {
  const text = rawText.trim();
  if (!text) return { type: "ignore" };

  const lowerText = text.toLowerCase();

  // ตรวจสอบคีย์คำสั่งดูหมวดหมู่ / วิธีใช้
  const helpKeys = splitKeywords(settings.help_keywords);
  if (
    helpKeys.some((k) => lowerText === k.toLowerCase()) ||
    /^[#/]?(help|คำสั่ง)$/i.test(text)
  ) {
    return { type: "help" };
  }

  // ตรวจสอบคีย์คำสั่งสรุปยอดวันนี้
  const summaryKeys = splitKeywords(settings.summary_keywords);
  if (summaryKeys.some((k) => lowerText === k.toLowerCase())) {
    return { type: "summary" };
  }

  // ตรวจสอบคีย์คำสั่งนำหน้าการบันทึกงาน (เรียงจากยาวไปสั้น)
  const prefixes = splitKeywords(settings.command_prefixes).sort(
    (a, b) => b.length - a.length
  );

  let matchedPrefix: string | null = null;
  let body = "";

  for (const prefix of prefixes) {
    const lowerPrefix = prefix.toLowerCase();
    if (lowerText === lowerPrefix) {
      matchedPrefix = prefix;
      body = "";
      break;
    }
    if (
      lowerText.startsWith(lowerPrefix) &&
      /\s/.test(text.charAt(prefix.length))
    ) {
      matchedPrefix = prefix;
      body = text.slice(prefix.length).trim();
      break;
    }
  }

  if (!matchedPrefix) {
    return { type: "ignore" };
  }

  const primaryHelpKey = helpKeys[0] || "#หมวด";

  if (!body) {
    return {
      type: "invalid_log",
      reason: `กรุณาระบุหมวดหมู่และรายละเอียดงาน เช่น ${matchedPrefix} 3 ซ่อมเครื่องปริ้น`,
    };
  }

  // 1) เช็กว่าขึ้นต้นด้วยตัวเลขหมวดหมู่หรือไม่ เช่น "3 ซ่อมเครื่องปริ้น"
  const codeMatch = body.match(/^(\d+)\.?(?:\s+([\s\S]*))?$/);
  if (codeMatch) {
    const code = Number(codeMatch[1]);
    const detail = (codeMatch[2] || "").trim();
    const matched = categories.find((c) => c.code === code);
    if (!matched) {
      return {
        type: "invalid_log",
        reason: `ไม่พบหมวดหมู่หมายเลข ${code} (พิมพ์ ${primaryHelpKey} เพื่อดูรายการทั้งหมด)`,
      };
    }
    return { type: "log", category: matched, detail };
  }

  const lowerBody = body.toLowerCase();

  // 2) เช็กคีย์ลัด (keywords) ของแต่ละหมวดหมู่ก่อน (เรียงจากคำยาวไปสั้น)
  const keywordEntries: { keyword: string; category: Category }[] = [];
  for (const cat of categories) {
    for (const kw of splitKeywords(cat.keywords)) {
      keywordEntries.push({ keyword: kw, category: cat });
    }
  }
  keywordEntries.sort((a, b) => b.keyword.length - a.keyword.length);

  for (const entry of keywordEntries) {
    const lowerKw = entry.keyword.toLowerCase();
    if (
      lowerBody === lowerKw ||
      (lowerBody.startsWith(lowerKw) &&
        /\s/.test(body.charAt(entry.keyword.length)))
    ) {
      const detail = body.slice(entry.keyword.length).trim();
      return { type: "log", category: entry.category, detail };
    }
  }

  // 3) เช็กชื่อหมวดหมู่เต็ม (เรียงจากชื่อยาวไปสั้น)
  const sortedByNameLen = [...categories].sort(
    (a, b) => b.name.length - a.name.length
  );

  for (const cat of sortedByNameLen) {
    const lowerName = cat.name.toLowerCase();
    if (lowerBody.startsWith(lowerName)) {
      const detail = body.slice(cat.name.length).trim();
      return { type: "log", category: cat, detail };
    }
  }

  // 4) เช็กคำแรกกับชื่อหมวดหมู่หรือคีย์ลัดแบบ partial match
  const firstSpaceIdx = body.search(/\s/);
  const firstToken =
    firstSpaceIdx === -1 ? body : body.slice(0, firstSpaceIdx);
  const restDetail =
    firstSpaceIdx === -1 ? "" : body.slice(firstSpaceIdx).trim();

  const partialMatched = categories.find(
    (c) =>
      c.name.toLowerCase().includes(firstToken.toLowerCase()) ||
      splitKeywords(c.keywords).some((kw) =>
        kw.toLowerCase().includes(firstToken.toLowerCase())
      )
  );

  if (partialMatched) {
    return { type: "log", category: partialMatched, detail: restDetail };
  }

  return {
    type: "invalid_log",
    reason: `ไม่พบหมวดหมู่ที่ตรงกับ "${firstToken}" (พิมพ์ ${primaryHelpKey} เพื่อดูรายการทั้งหมด)`,
  };
}

export function buildHelpReply(
  categories: Category[],
  settings: BotSettings = DEFAULT_BOT_SETTINGS
): string {
  const prefixes = splitKeywords(settings.command_prefixes);
  const primaryPrefix = prefixes[0] || "#งาน";
  const summaryKeys = splitKeywords(settings.summary_keywords);
  const primarySummary = summaryKeys[0] || "#สรุป";

  const catLines = categories
    .map((c) => {
      const kws = splitKeywords(c.keywords);
      const kwHint = kws.length > 0 ? ` (คีย์: ${kws.join(", ")})` : "";
      return `${c.code}. ${c.name}${kwHint}`;
    })
    .join("\n");

  return [
    "📋 ผู้ช่วย ICT อย. — วิธีบันทึกงาน",
    "",
    `คีย์คำสั่ง: ${prefixes.join(" , ")}`,
    "ตัวอย่าง:",
    `• ${primaryPrefix} 3 ซ่อมเครื่องปริ้นห้องธุรการ`,
    `• ${primaryPrefix} 5 เซ็ตห้องประชุม ZOOM ชั้น 2`,
    "",
    "📌 หมวดหมู่งานปัจจุบัน:",
    catLines || "(ยังไม่มีหมวดหมู่)",
    "",
    `คำสั่งอื่น: พิมพ์ ${primarySummary} เพื่อดูยอดงานวันนี้`,
  ].join("\n");
}
