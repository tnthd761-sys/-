const KOREAN_DAYS = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];

/**
 * Formats a Date into Korean photo-strip format, e.g. "2026. 12. 29. (화요일)"
 */
export function formatKoreanDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const weekday = KOREAN_DAYS[date.getDay()];
  return `${year}. ${month}. ${day}. (${weekday})`;
}
