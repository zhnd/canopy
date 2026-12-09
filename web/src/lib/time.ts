/** "3 天前" style relative time for unix seconds. */
export function relTime(sec: number, now = Date.now()) {
  const s = Math.max(0, Math.round(now / 1000 - sec));
  if (s < 60) return "刚刚";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} 分钟前`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} 小时前`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} 天前`;
  const mo = Math.round(d / 30);
  if (mo < 12) return `${mo} 个月前`;
  return `${Math.round(mo / 12)} 年前`;
}

/** 2026-03-04 15:20 */
export function absTime(sec: number) {
  const d = new Date(sec * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** 2026-03-04 */
export function dateOnly(sec: number) {
  return absTime(sec).slice(0, 10);
}

export type TimeFormat = "relative" | "date" | "datetime";

/** A time in the format the settings chose. */
export function formatTime(sec: number, format: TimeFormat) {
  return format === "relative" ? relTime(sec) : format === "date" ? dateOnly(sec) : absTime(sec);
}
