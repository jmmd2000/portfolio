import { irishDate } from "$lib/server/visitors/irishDate";

const dayMilliseconds = 24 * 60 * 60 * 1000;

const weekdayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "Europe/Dublin" });
const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "Europe/Dublin" });
const dayAndYearFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Dublin" });

/** The day something was played, in Irish time: "Today", "Yesterday", "Saturday" in the last week, "3 December", or "3 December 2025" in another year */
export function playedLabel(playedAt: Date, now: Date): string {
  const playedDate = irishDate(playedAt);
  const today = irishDate(now);
  // Both are read as midnight UTC, so a day when the clocks change is still one whole day
  const daysAgo = (Date.parse(today) - Date.parse(playedDate)) / dayMilliseconds;

  if (daysAgo <= 0) return "Today";
  if (daysAgo === 1) return "Yesterday";
  if (daysAgo < 7) return weekdayFormat.format(playedAt);
  if (playedDate.slice(0, 4) === today.slice(0, 4)) return dayFormat.format(playedAt);
  return dayAndYearFormat.format(playedAt);
}
