import crypto from "crypto";
import type { Category } from "./supabase";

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

export type ParsedLineCommand =
  | { type: "help" }
  | { type: "summary" }
  | { type: "log"; category: Category; detail: string }
  | { type: "invalid_log"; reason: string }
  | { type: "ignore" };

/**
 * แปลงข้อความจากแชท LINE เป็นคำสั่ง
 * รองรับ:
 * - #งาน 3 ซ่อมเครื่องปริ้นห้องธุรการ
 * - #งาน งานซ่อมทั่วไป ซ่อมเครื่องปริ้น
 * - #บันทึก 1 ตรวจสอบสาย LAN ตึก 2
 * - #หมวด หรือ #วิธีใช้
 * - #สรุป (สรุปยอดงานวันนี้)
 */
export function parseLineMessage(
  rawText: string,
  categories: Category[]
): ParsedLineCommand {
  const text = rawText.trim();
  if (!text) return { type: "ignore" };

  if (/^[#/]?(หมวด|วิธีใช้|help|คำสั่ง)$/i.test(text)) {
    return { type: "help" };
  }

  if (/^[#/]สรุป$/i.test(text)) {
    return { type: "summary" };
  }

  const workPrefixMatch = text.match(/^[#/](?:งาน|บันทึก)(?:\s+([\s\S]+))?$/i);
  if (!workPrefixMatch) {
    return { type: "ignore" };
  }

  const body = (workPrefixMatch[1] || "").trim();
  if (!body) {
    return {
      type: "invalid_log",
      reason: "กรุณาระบุหมวดหมู่และรายละเอียดงาน เช่น #งาน 3 ซ่อมเครื่องปริ้น",
    };
  }

  // 1) เช็กว่าขึ้นต้นด้วยตัวเลขหมวดหมู่หรือไม่ เช่น "3 ซ่อมเครื่องปริ้น" หรือ "3. ซ่อม..."
  const codeMatch = body.match(/^(\d+)\.?(?:\s+([\s\S]*))?$/);
  if (codeMatch) {
    const code = Number(codeMatch[1]);
    const detail = (codeMatch[2] || "").trim();
    const matched = categories.find((c) => c.code === code);
    if (!matched) {
      return {
        type: "invalid_log",
        reason: `ไม่พบหมวดหมู่หมายเลข ${code} (พิมพ์ #หมวด เพื่อดูรายการทั้งหมด)`,
      };
    }
    return { type: "log", category: matched, detail };
  }

  // 2) เช็กว่าขึ้นต้นด้วยชื่อหมวดหมู่ (เรียงจากชื่อยาวไปสั้นเพื่อจับคู่แม่นที่สุด)
  const sortedByNameLen = [...categories].sort(
    (a, b) => b.name.length - a.name.length
  );
  const lowerBody = body.toLowerCase();

  for (const cat of sortedByNameLen) {
    const lowerName = cat.name.toLowerCase();
    if (lowerBody.startsWith(lowerName)) {
      const detail = body.slice(cat.name.length).trim();
      return { type: "log", category: cat, detail };
    }
  }

  // 3) เช็กคำแรกกับชื่อหมวดแบบ partial match เช่น "#งาน zoom ตั้งค่าห้องประชุม" หรือ "#งาน ไซเบอร์ ตรวจ Log"
  const firstSpaceIdx = body.search(/\s/);
  const firstToken =
    firstSpaceIdx === -1 ? body : body.slice(0, firstSpaceIdx);
  const restDetail =
    firstSpaceIdx === -1 ? "" : body.slice(firstSpaceIdx).trim();

  const partialMatched = categories.find((c) =>
    c.name.toLowerCase().includes(firstToken.toLowerCase())
  );

  if (partialMatched) {
    return { type: "log", category: partialMatched, detail: restDetail };
  }

  return {
    type: "invalid_log",
    reason: `ไม่พบหมวดหมู่ที่ตรงกับ "${firstToken}" (พิมพ์ #หมวด เพื่อดูเลขหมวดหมู่)`,
  };
}

export function buildHelpReply(categories: Category[]): string {
  const catLines = categories
    .map((c) => `${c.code}. ${c.name}`)
    .join("\n");

  return [
    "📋 ผู้ช่วย ICT อย. — วิธีบันทึกงาน",
    "",
    "พิมพ์ #งาน ตามด้วย [เลขหมวด หรือ ชื่อหมวด] และ [รายละเอียด]",
    "ตัวอย่าง:",
    "• #งาน 3 ซ่อมเครื่องปริ้นห้องธุรการ",
    "• #งาน 5 เซ็ตห้องประชุม ZOOM ชั้น 2",
    "• #งาน งานซ่อมทั่วไป เปลี่ยนเมาส์แผนกกำลังพล",
    "",
    "📌 หมวดหมู่งานปัจจุบัน:",
    catLines || "(ยังไม่มีหมวดหมู่)",
    "",
    "คำสั่งอื่น: พิมพ์ #สรุป เพื่อดูยอดงานวันนี้",
  ].join("\n");
}
