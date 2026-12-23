import type { Tables } from "@/integrations/supabase/types";

export type ClubEvent = Tables<"events">;
export type Registration = Tables<"event_registrations">;
export const eventLabels = { draft: "Nacrt", published: "Objavljeno", cancelled: "Otkazano" };
export const decisionLabels = { pending: "Čeka odluku", approved: "Odobreno", rejected: "Odbijeno" };

export function availability(event: ClubEvent, now = Date.now()) {
  if (event.status !== "published") return eventLabels[event.status];
  if (!(Date.parse(event.starts_at) > now)) return "Prijave su završene";
  if (!event.registration_open) return "Prijave su zatvorene";
  return null;
}

export function isFull(event: ClubEvent) {
  return event.capacity !== null && event.approved_count >= event.capacity;
}

export function reminderStatus(event: ClubEvent, person: Registration, now = Date.now()) {
  if (person.status !== "approved" || event.status !== "published") return null;
  const start = Date.parse(event.starts_at);
  const scheduled = start - 24 * 60 * 60_000;
  const current = person.reminder_for && Date.parse(person.reminder_for) === start;
  if (current && person.reminder_sent_at) return "Podsjetnik poslan";
  if (!person.approved_at || Date.parse(person.approved_at) > scheduled) return null;
  if (now < scheduled) return "Podsjetnik 24 sata prije početka";
  if (now >= scheduled + 60 * 60_000) return "Podsjetnik nije potvrđen";
  return "Čeka slanje podsjetnika";
}

export function calendarDate(date: string) {
  // DayPicker uses the device's local calendar. Preserve the Sarajevo date on every device.
  return new Date(date.slice(0, 10) + "T12:00:00");
}

export function sarajevoToday() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Europe/Sarajevo", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find(p => p.type === type)!.value;
  return calendarDate([part("year"), part("month"), part("day")].join("-"));
}

export function missingEvents(error: object) {
  return "code" in error && (error.code === "PGRST205" || error.code === "42P01");
}
