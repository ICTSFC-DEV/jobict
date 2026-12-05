import { NextRequest, NextResponse } from "next/server";
import {
  DEFAULT_BOT_SETTINGS,
  getSupabaseAdmin,
  type BotSettings,
  type Category,
} from "@/lib/supabase";
import {
  buildHelpReply,
  getLineDisplayName,
  parseLineMessage,
  replyLineMessage,
  verifyLineSignature,
} from "@/lib/line";
import {
  bangkokDateRangeToIso,
  formatShortThaiDate,
  formatThaiMilitaryDateTime,
  getBangkokTodayString,
} from "@/lib/date";

interface LineEvent {
  type: string;
  replyToken?: string;
  source?: {
    type: "user" | "group" | "room";
    userId?: string;
    groupId?: string;
    roomId?: string;
  };
  message?: {
    type: string;
    text?: string;
  };
}

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "JobICT LINE Webhook",
  });
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-line-signature");
  const channelSecret = process.env.LINE_CHANNEL_SECRET || "";

  if (!verifyLineSignature(rawBody, signature, channelSecret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: { events?: LineEvent[] };
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const events = payload.events || [];
  if (events.length === 0) {
    // LINE Webhook Verify sends an empty events array — return 200 OK
    return NextResponse.json({ ok: true });
  }

  const supabase = getSupabaseAdmin();
  const [{ data: catRows }, { data: settingRows }] = await Promise.all([
    supabase
      .from("categories")
      .select("*")
      .eq("is_active", true)
      .order("code", { ascending: true }),
    supabase.from("bot_settings").select("key, value"),
  ]);

  const categories = (catRows || []) as Category[];
  const botSettings: BotSettings = { ...DEFAULT_BOT_SETTINGS };
  for (const row of settingRows || []) {
    if (row.key === "command_prefixes") botSettings.command_prefixes = row.value;
    if (row.key === "help_keywords") botSettings.help_keywords = row.value;
    if (row.key === "summary_keywords") botSettings.summary_keywords = row.value;
  }

  for (const event of events) {
    if (event.type !== "message" || event.message?.type !== "text") {
      continue;
    }

    const text = event.message.text || "";
    const replyToken = event.replyToken || "";
    const parsed = parseLineMessage(text, categories, botSettings);

    if (parsed.type === "ignore") {
      continue;
    }

    if (parsed.type === "help") {
      await replyLineMessage(replyToken, buildHelpReply(categories, botSettings));
      continue;
    }

    if (parsed.type === "summary") {
      const today = getBangkokTodayString();
      const { startIso, endIso } = bangkokDateRangeToIso(today, today);
      const { data: todayLogs } = await supabase
        .from("work_logs")
        .select("category_id, categories(code, name)")
        .gte("logged_at", startIso)
        .lte("logged_at", endIso);

      const counts = new Map<string, number>();
      for (const row of todayLogs || []) {
        const catObj = Array.isArray(row.categories)
          ? row.categories[0]
          : row.categories;
        const label = catObj ? `${catObj.code}. ${catObj.name}` : "อื่นๆ";
        counts.set(label, (counts.get(label) || 0) + 1);
      }

      const total = (todayLogs || []).length;
      const lines = [
        `📊 สรุปงานประจำวันที่ ${formatShortThaiDate(today)}`,
        `รวมทั้งหมด: ${total} งาน`,
        "",
        ...(total > 0
          ? Array.from(counts.entries()).map(([k, v]) => `• ${k}: ${v} งาน`)
          : ["ยังไม่มีบันทึกงานในวันนี้"]),
      ];

      await replyLineMessage(replyToken, lines.join("\n"));
      continue;
    }

    if (parsed.type === "invalid_log") {
      await replyLineMessage(replyToken, `⚠️ ${parsed.reason}`);
      continue;
    }

    if (parsed.type === "log") {
      const userId = event.source?.userId;
      const groupId = event.source?.groupId;
      const reporterName = await getLineDisplayName(userId, groupId);
      const nowIso = new Date().toISOString();

      const { error } = await supabase.from("work_logs").insert({
        category_id: parsed.category.id,
        detail: parsed.detail,
        reporter_name: reporterName,
        source: "line",
        line_user_id: userId || null,
        line_group_id: groupId || null,
        logged_at: nowIso,
      });

      if (error) {
        console.error("Failed to insert work log:", error);
        await replyLineMessage(
          replyToken,
          "❌ บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง"
        );
      } else {
        const timeText = formatThaiMilitaryDateTime(nowIso);
        const detailLine = parsed.detail
          ? `\nรายละเอียด: ${parsed.detail}`
          : "";
        await replyLineMessage(
          replyToken,
          `✅ บันทึกงานเรียบร้อย\nหมวด: ${parsed.category.code}. ${parsed.category.name}${detailLine}\nผู้บันทึก: ${reporterName}\nเวลา: ${timeText}`
        );
      }
    }
  }

  return NextResponse.json({ ok: true });
}
