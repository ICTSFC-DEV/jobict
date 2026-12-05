-- ============================================================
-- JobICT (ผู้ช่วย ICT อย.) — Supabase Database Schema
-- วิธีใช้: คัดลอกไฟล์นี้ทั้งหมดไปวางใน Supabase -> SQL Editor -> กด Run
-- ============================================================

-- 1. ตารางหมวดหมู่งาน (Categories)
CREATE TABLE IF NOT EXISTS public.categories (
  id SERIAL PRIMARY KEY,
  code INTEGER UNIQUE NOT NULL,
  name TEXT UNIQUE NOT NULL,
  color TEXT NOT NULL DEFAULT '#2563eb',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. ตารางบันทึกผลการปฏิบัติงาน (Work Logs)
CREATE TABLE IF NOT EXISTS public.work_logs (
  id BIGSERIAL PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  detail TEXT NOT NULL DEFAULT '',
  reporter_name TEXT NOT NULL DEFAULT 'จนท.IT',
  source TEXT NOT NULL DEFAULT 'web' CHECK (source IN ('line', 'web')),
  line_user_id TEXT,
  line_group_id TEXT,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- สร้าง Index เพื่อให้ดึงข้อมูลตามวันที่และหมวดหมู่ได้รวดเร็ว
CREATE INDEX IF NOT EXISTS idx_work_logs_logged_at ON public.work_logs (logged_at DESC);
CREATE INDEX IF NOT EXISTS idx_work_logs_category_id ON public.work_logs (category_id);

-- 3. เพิ่มหมวดหมู่เริ่มต้น 5 หัวข้อ
INSERT INTO public.categories (code, name, color)
VALUES
  (1, 'เครือข่าย ทอ.', '#2563eb'),
  (2, 'ด้านไซเบอร์', '#dc2626'),
  (3, 'งานซ่อมทั่วไป', '#d97706'),
  (4, 'อัพเดทข่าวสารในเว็บไซต์ อย.', '#059669'),
  (5, 'สนับสนุนโปรแกรม ZOOM', '#7c3aed')
ON CONFLICT (code) DO NOTHING;

-- 4. สิทธิ์การใช้งานผ่าน API (Next.js Server ใช้ service_role)
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.categories, public.work_logs TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT SELECT ON TABLE public.categories, public.work_logs TO anon, authenticated;
