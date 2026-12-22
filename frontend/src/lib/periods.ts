// Dates are handled as "YYYY-MM-DD" in UTC, so a browser's time zone can't shift a day.
const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const toIso = (date: Date) => date.toISOString().slice(0, 10);

export function addDays(iso: string, days: number) {
  const date = toDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return toIso(date);
}

export const daysBetween = (start: string, end: string) => Math.round((toDate(end).getTime() - toDate(start).getTime()) / 86_400_000) + 1;

const fullDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dayMonth = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const monthYear = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });

export const formatDay = (iso: string) => fullDate.format(toDate(iso));

export function monthEnd(iso: string) {
  const date = toDate(iso);
  return toIso(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)));
}

/** "June 2026" for a whole month, otherwise "1 – 15 Jun 2026" style dates. */
export function formatPeriod(start: string, end: string) {
  if (start === end) return formatDay(start);
  if (start.endsWith("-01") && end === monthEnd(start)) return monthYear.format(toDate(start));
  return `${start.slice(0, 4) === end.slice(0, 4) ? dayMonth.format(toDate(start)) : formatDay(start)} – ${formatDay(end)}`;
}

export interface MonthOption {
  start: string;
  end: string;
  label: string;
}

/** Every month in the data, newest first. The newest stops at the last sale: "November 2026 so far". */
export function monthOptions(dataStart: string, dataEnd: string): MonthOption[] {
  const options: MonthOption[] = [];
  let start = `${dataEnd.slice(0, 7)}-01`;
  while (start.slice(0, 7) >= dataStart.slice(0, 7)) {
    const wholeEnd = monthEnd(start);
    const end = wholeEnd > dataEnd ? dataEnd : wholeEnd;
    options.push({ start, end, label: `${monthYear.format(toDate(start))}${end < wholeEnd ? " so far" : ""}` });
    start = `${addDays(start, -1).slice(0, 7)}-01`;
  }
  return options;
}
