import type { ClubEvent } from "./events";

function utc(time: string | number) {
  return new Date(time)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}
function escapeText(text: string) {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/[;,]/g, "\\$&");
}
function fold(line: string) {
  const encoder = new TextEncoder();
  let result = "",
    length = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (length + bytes > 75) {
      result += "\r\n ";
      length = 1;
    }
    result += char;
    length += bytes;
  }
  return result;
}
export function calendarFile(event: ClubEvent, now = Date.now()) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Ognjiste//Grahovo//BS",
    "BEGIN:VEVENT",
    "UID:" + event.id + "@ognjistebosanskograhovo.com",
    "DTSTAMP:" + utc(now),
    "DTSTART:" + utc(event.starts_at),
    "SUMMARY:" + escapeText(event.title),
    "LOCATION:" + escapeText(event.location),
    "DESCRIPTION:" + escapeText(event.description),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
export function googleCalendar(event: ClubEvent) {
  const start = utc(event.starts_at);
  return (
    "https://calendar.google.com/calendar/render?" +
    new URLSearchParams({
      action: "TEMPLATE",
      text: event.title,
      dates: start + "/" + start,
      location: event.location,
      details: event.description,
      ctz: "Europe/Sarajevo",
    })
  );
}
