import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const logId = Number(id);
    if (!logId) {
      return NextResponse.json({ error: "Invalid log id" }, { status: 400 });
    }

    const body = await req.json();
    const updates: Record<string, unknown> = {};
    if (body.category_id !== undefined) updates.category_id = Number(body.category_id);
    if (body.detail !== undefined) updates.detail = String(body.detail).trim();
    if (body.reporter_name !== undefined) {
      updates.reporter_name = String(body.reporter_name).trim() || "จนท.IT";
    }
    if (body.logged_at !== undefined) {
      updates.logged_at = new Date(body.logged_at).toISOString();
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("work_logs")
      .update(updates)
      .eq("id", logId)
      .select("*, categories(id, code, name, color)")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ log: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const logId = Number(id);
    if (!logId) {
      return NextResponse.json({ error: "Invalid log id" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("work_logs").delete().eq("id", logId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
