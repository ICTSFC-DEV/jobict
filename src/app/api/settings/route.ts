import { NextRequest, NextResponse } from "next/server";
import {
  DEFAULT_BOT_SETTINGS,
  getSupabaseAdmin,
  type BotSettings,
} from "@/lib/supabase";

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("bot_settings")
      .select("key, value");

    if (error) {
      // หากยังไม่ได้รัน migration_keywords.sql ให้คืนค่าเริ่มต้นไปก่อน
      return NextResponse.json({
        settings: DEFAULT_BOT_SETTINGS,
        migrated: false,
      });
    }

    const settings: BotSettings = { ...DEFAULT_BOT_SETTINGS };
    for (const row of data || []) {
      if (row.key === "command_prefixes") settings.command_prefixes = row.value;
      if (row.key === "help_keywords") settings.help_keywords = row.value;
      if (row.key === "summary_keywords") settings.summary_keywords = row.value;
    }

    return NextResponse.json({ settings, migrated: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const rows: { key: string; value: string; updated_at: string }[] = [];
    const now = new Date().toISOString();

    const allowedKeys: (keyof BotSettings)[] = [
      "command_prefixes",
      "help_keywords",
      "summary_keywords",
    ];

    for (const key of allowedKeys) {
      if (body[key] !== undefined) {
        const cleaned = String(body[key]).trim();
        if (cleaned) {
          rows.push({ key, value: cleaned, updated_at: now });
        }
      }
    }

    if (rows.length === 0) {
      return NextResponse.json(
        { error: "กรุณาระบุคีย์เวิร์ดอย่างน้อย 1 รายการ" },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("bot_settings")
      .upsert(rows, { onConflict: "key" });

    if (error) {
      return NextResponse.json(
        {
          error:
            "บันทึกไม่สำเร็จ (กรุณารันไฟล์ migration_keywords.sql ใน Supabase SQL Editor ก่อน): " +
            error.message,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
