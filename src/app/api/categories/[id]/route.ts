import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const categoryId = Number(id);
    if (!categoryId) {
      return NextResponse.json({ error: "Invalid category id" }, { status: 400 });
    }

    const body = await req.json();
    const updates: Record<string, unknown> = {};
    if (body.name !== undefined) updates.name = String(body.name).trim();
    if (body.color !== undefined) updates.color = String(body.color).trim();
    if (body.code !== undefined) updates.code = Number(body.code);
    if (body.keywords !== undefined) {
      updates.keywords = String(body.keywords).trim();
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("categories")
      .update(updates)
      .eq("id", categoryId)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ category: data });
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
    const categoryId = Number(id);
    if (!categoryId) {
      return NextResponse.json({ error: "Invalid category id" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    // Soft-delete เพื่อให้ข้อมูลงานย้อนหลังยังแสดงชื่อหมวดหมู่ได้ไม่หาย
    const { error } = await supabase
      .from("categories")
      .update({ is_active: false })
      .eq("id", categoryId);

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
