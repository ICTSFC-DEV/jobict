import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

const COLOR_PALETTE = [
  "#2563eb",
  "#dc2626",
  "#d97706",
  "#059669",
  "#7c3aed",
  "#0891b2",
  "#db2777",
  "#4f46e5",
  "#65a30d",
  "#ea580c",
];

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("categories")
      .select("*")
      .eq("is_active", true)
      .order("code", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ categories: data || [] });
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
    const name = String(body.name || "").trim();
    const color = String(body.color || "").trim();
    const keywords = String(body.keywords || "").trim();

    if (!name) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อหมวดหมู่งาน" },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();

    // หา code ถัดไปอัตโนมัติ
    const { data: existing } = await supabase
      .from("categories")
      .select("code")
      .order("code", { ascending: false })
      .limit(1);

    const nextCode =
      existing && existing.length > 0 ? Number(existing[0].code) + 1 : 1;
    const pickedColor =
      color || COLOR_PALETTE[(nextCode - 1) % COLOR_PALETTE.length];

    const insertPayload: Record<string, unknown> = {
      code: body.code ? Number(body.code) : nextCode,
      name,
      color: pickedColor,
      is_active: true,
    };
    if (keywords) {
      insertPayload.keywords = keywords;
    }

    const { data, error } = await supabase
      .from("categories")
      .insert(insertPayload)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ category: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
