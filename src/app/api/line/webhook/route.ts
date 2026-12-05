import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_BOT_SETTINGS,
  getSupabaseAdmin,
  type BotSettings,
  type Category,
} from "@/lib/supabase";
import {
  buildHelpReply,
  buildRangeEndPickerFlex,
  buildSummaryMenuFlex,
  getLineDisplayName,
  parseLineMessage,
  replyLineFlex,
  replyLineMessage,
  replyLineMessages,
  verifyLineSignature,
} from "@/lib/line";
import {
  bangkokDateRangeToIso,
  formatShortThaiDate,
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
  postback?: {
    data?: string;
    params?: {
      date?: string;
    };
  };
}

async function sendSummaryReport(
  replyToken: string,
  fromDate: string,
  toDate: string,
  supabase: SupabaseClient
): Promise<void> {
  const { startIso, endIso } = bangkokDateRangeToIso(fromDate, toDate);
  const { data: logs } = await supabase
    .from("work_logs")
    .select("category_id, categories(code, name)")
    .gte("logged_at", startIso)
    .lte("logged_at", endIso);

  const counts = new Map<string, number>();
  for (const row of logs || []) {
    const catObj = Array.isArray(row.categories)
      ? row.categories[0]
      : row.categories;
    const label = catObj ? catObj.name : "อื่นๆ";
    counts.set(label, (counts.get(label) || 0) + 1);
  }

  const total = (logs || []).length;
  const headerTitle =
    fromDate === toDate
      ? `📊 สรุปงานประจำวันที่ ${formatShortThaiDate(fromDate)}`
      : `📊 สรุปงานวันที่ ${formatShortThaiDate(fromDate)} – ${formatShortThaiDate(toDate)}`;

  const summaryText = [
    headerTitle,
    `รวมทั้งหมด: ${total} งาน`,
    "",
    ...(total > 0
      ? Array.from(counts.entries()).map(([k, v]) => `• ${k}: ${v} งาน`)
      : ["ยังไม่มีบันทึกงานในช่วงเวลานี้ค่ะ"]),
  ].join("\n");

  if (total === 0) {
    await replyLineMessage(replyToken, summaryText);
    return;
  }

  const appUrl =
    (process.env.NEXT_PUBLIC_APP_URL || "https://jobict.vercel.app").replace(
      /\/$/,
      ""
    );
  const imageUrl = `${appUrl}/api/report/image?from=${encodeURIComponent(
    fromDate
  )}&to=${encodeURIComponent(toDate)}&v=${Date.now()}`;

  await replyLineMessages(replyToken, [
    {
      type: "image",
      originalContentUrl: imageUrl,
      previewImageUrl: imageUrl,
    },
    {
      type: "text",
      text: summaryText,
    },
  ]);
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
    return NextResponse.json({ ok: true });
  }

  const supabase = getSupabaseAdmin();
  const today = getBangkokTodayString();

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
    const replyToken = event.replyToken || "";

    // จัดการปุ่มกด / ปฏิทินเลือกวันที่ (Postback)
    if (event.type === "postback" && event.postback?.data) {
      const params = new URLSearchParams(event.postback.data);
      const action = params.get("action");
      const pickedDate = event.postback.params?.date;

      if (action === "summary_today") {
        await sendSummaryReport(replyToken, today, today, supabase);
        continue;
      }

      if (action === "summary_single" && pickedDate) {
        await sendSummaryReport(replyToken, pickedDate, pickedDate, supabase);
        continue;
      }

      if (action === "summary_range_start" && pickedDate) {
        await replyLineFlex(
          replyToken,
          "เลือกวันที่สิ้นสุด",
          buildRangeEndPickerFlex(
            pickedDate,
            formatShortThaiDate(pickedDate),
            today
          )
        );
        continue;
      }

      if (action === "summary_range_end" && pickedDate) {
        const fromDate = params.get("from") || pickedDate;
        const start = fromDate <= pickedDate ? fromDate : pickedDate;
        const end = fromDate <= pickedDate ? pickedDate : fromDate;
        await sendSummaryReport(replyToken, start, end, supabase);
        continue;
      }

      continue;
    }

    if (event.type !== "message" || event.message?.type !== "text") {
      continue;
    }

    const text = event.message.text || "";
    const parsed = parseLineMessage(text, categories, botSettings);

    if (parsed.type === "ignore") {
      continue;
    }

    if (parsed.type === "help") {
      await replyLineMessage(replyToken, buildHelpReply(categories, botSettings));
      continue;
    }

    if (parsed.type === "summary_menu") {
      await replyLineFlex(
        replyToken,
        "เลือกช่วงเวลาที่ต้องการสรุปงาน",
        buildSummaryMenuFlex(today)
      );
      continue;
    }

    if (parsed.type === "summary_range") {
      await sendSummaryReport(replyToken, parsed.from, parsed.to, supabase);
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
        await replyLineMessage(replyToken, "✅บันทึกงานเรียบร้อยค่ะ");
      }
    }
  }

  return NextResponse.json({ ok: true });
}
