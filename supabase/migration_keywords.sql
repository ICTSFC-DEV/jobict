-- ============================================================
-- Migration: เพิ่มระบบจัดการคีย์เวิร์ด LINE (รันเพิ่มใน Supabase SQL Editor)
-- ============================================================

-- 1. เพิ่มคอลัมน์ keywords ในตาราง categories (เก็บคีย์ลัดคั่นด้วยลูกน้ำ)
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS keywords TEXT NOT NULL DEFAULT '';

-- ใส่คีย์ลัดเริ่มต้นให้ 5 หมวดเดิม (ถ้ายังว่างอยู่)
UPDATE public.categories SET keywords = 'เน็ต, lan, net, เครือข่าย' WHERE code = 1 AND keywords = '';
UPDATE public.categories SET keywords = 'ไซเบอร์, cyber, ไวรัส' WHERE code = 2 AND keywords = '';
UPDATE public.categories SET keywords = 'ซ่อม, ปริ้น, คอม' WHERE code = 3 AND keywords = '';
UPDATE public.categories SET keywords = 'เว็บ, ข่าว, อย' WHERE code = 4 AND keywords = '';
UPDATE public.categories SET keywords = 'zoom, ซูม, ประชุม' WHERE code = 5 AND keywords = '';

-- 2. สร้างตาราง bot_settings สำหรับตั้งค่าคีย์คำสั่งหลักใน LINE
CREATE TABLE IF NOT EXISTS public.bot_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.bot_settings (key, value)
VALUES
  ('command_prefixes', '#งาน, #บันทึก, /งาน, /บันทึก'),
  ('help_keywords', '#หมวด, #วิธีใช้'),
  ('summary_keywords', '#สรุป')
ON CONFLICT (key) DO NOTHING;

-- 3. สิทธิ์การใช้งานผ่าน API
GRANT ALL ON TABLE public.bot_settings TO service_role;
GRANT SELECT ON TABLE public.bot_settings TO anon, authenticated;
