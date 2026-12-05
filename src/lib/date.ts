const BANGKOK_TZ = "Asia/Bangkok";

/**
 * แปลง ISO timestamp เป็นรูปแบบ "5/12/69 : 1411"
 * (วัน/เดือน/พ.ศ.2หลัก : เวลา 24 ชม. แบบ 4 หลัก ตามแบบร่าง)
 */
export function formatThaiMilitaryDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "-";

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: BANGKOK_TZ,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "";

  const day = Number(get("day"));
  const month = Number(get("month"));
  const buddhistYearShort = (Number(get("year")) + 543) % 100;
  const hour = get("hour").padStart(2, "0");
  const minute = get("minute").padStart(2, "0");

  return `${day}/${month}/${String(buddhistYearShort).padStart(2, "0")} : ${hour}${minute}`;
}

/**
 * คืนค่าวันที่ปัจจุบันในเขตเวลาไทย รูปแบบ YYYY-MM-DD
 */
export function getBangkokTodayString(baseDate: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BANGKOK_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(baseDate);

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "";

  return `${get("year")}-${get("month")}-${get("day")}`;
}

/**
 * แปลงช่วงวันที่ YYYY-MM-DD (เวลาไทย) เป็น ISO timestamp สำหรับ query Supabase
 */
export function bangkokDateRangeToIso(fromDate: string, toDate: string): {
  startIso: string;
  endIso: string;
} {
  const startIso = `${fromDate}T00:00:00.000+07:00`;
  const endIso = `${toDate}T23:59:59.999+07:00`;
  return { startIso, endIso };
}

/**
 * แปลง YYYY-MM-DD เป็นข้อความวันที่ไทยสั้น เช่น 5/12/69
 */
export function formatShortThaiDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const beShort = (y + 543) % 100;
  return `${d}/${m}/${String(beShort).padStart(2, "0")}`;
}
