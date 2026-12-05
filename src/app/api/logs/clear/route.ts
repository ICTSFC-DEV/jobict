import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { bangkokDateRangeToIso } from "@/lib/date";

const PASSCODE_HASH =
  "bf96b3dc4d292679876f068d68917c18736156b450ced49d3e520a99676a2cfe";

function verifyPasscode(input: string): boolean {
  const expectedHash = process.env.CLEAR_LOGS_PASSCODE
    ? crypto
        .createHash("sha256")
        .update(process.env.CLEAR_LOGS_PASSCODE)
        .digest("hex")
    : PASSCODE_HASH;

  const inputHash = crypto.createHash("sha256").update(input).digest("hex");
  const a = Buffer.from(inputHash, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const from = String(body.from || "").trim();
    const to = String(body.to || from).trim();
    const passcode = String(body.passcode || "").trim();

    if (!passcode || !verifyPasscode(passcode)) {
      return NextResponse.json(
        { error: "รหัสยืนยันไม่ถูกต้อง" },
        { status: 403 }
      );
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      return NextResponse.json(
        { error: "กรุณาเลือกวันที่ให้ถูกต้อง" },
        { status: 400 }
      );
    }

    if (from > to) {
      return NextResponse.json(
        { error: "วันที่เริ่มต้นต้องไม่มากกว่าวันที่สิ้นสุด" },
        { status: 400 }
      );
    }

    const { startIso, endIso } = bangkokDateRangeToIso(from, to);
    const supabase = getSupabaseAdmin();

    const { count, error } = await supabase
      .from("work_logs")
      .delete({ count: "exact" })
      .gte("logged_at", startIso)
      .lte("logged_at", endIso);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      deletedCount: count ?? 0,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
