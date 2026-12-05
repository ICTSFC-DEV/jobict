import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { bangkokDateRangeToIso, getBangkokTodayString } from "@/lib/date";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const today = getBangkokTodayString();
    const from = searchParams.get("from") || today;
    const to = searchParams.get("to") || from;

    const { startIso, endIso } = bangkokDateRangeToIso(from, to);

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("work_logs")
      .select("*, categories(id, code, name, color)")
      .gte("logged_at", startIso)
      .lte("logged_at", endIso)
      .order("logged_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      from,
      to,
      logs: data || [],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const categoryId = Number(body.category_id);
    const detail = String(body.detail || "").trim();
    const reporterName = String(body.reporter_name || "จนท.IT").trim() || "จนท.IT";
    const loggedAt = body.logged_at
      ? new Date(body.logged_at).toISOString()
      : new Date().toISOString();

    if (!categoryId) {
      return NextResponse.json(
        { error: "กรุณาเลือกหมวดหมู่งาน" },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("work_logs")
      .insert({
        category_id: categoryId,
        detail,
        reporter_name: reporterName,
        source: "web",
        logged_at: loggedAt,
      })
      .select("*, categories(id, code, name, color)")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ log: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
