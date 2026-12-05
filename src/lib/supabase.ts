import { createClient, SupabaseClient } from "@supabase/supabase-js";

export interface Category {
  id: number;
  code: number;
  name: string;
  color: string;
  keywords?: string;
  is_active: boolean;
  created_at: string;
}

export interface BotSettings {
  command_prefixes: string;
  help_keywords: string;
  summary_keywords: string;
}

export const DEFAULT_BOT_SETTINGS: BotSettings = {
  command_prefixes: "#งาน, #บันทึก, /งาน, /บันทึก",
  help_keywords: "#หมวด, #วิธีใช้",
  summary_keywords: "#สรุป",
};

export interface WorkLog {
  id: number;
  category_id: number;
  detail: string;
  reporter_name: string;
  source: "line" | "web";
  line_user_id: string | null;
  line_group_id: string | null;
  logged_at: string;
  created_at: string;
  categories?: {
    id: number;
    code: number;
    name: string;
    color: string;
  } | null;
}

export function getSupabaseAdmin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Missing Supabase environment variables (NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)"
    );
  }

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
