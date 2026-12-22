// @vitest-environment node
import { expect, it, vi } from "vitest";
import { handleReminders } from "../../supabase/functions/send-event-reminders/handler";
import { reminderStatus, type Registration, type ClubEvent } from "@/lib/events";

const ticket = "bdc722e4-1a9b-4dd4-bf26-b2b03c1a8564";
const settings: Record<string, string> = {
  SUPABASE_URL: "https://test.invalid", SUPABASE_SERVICE_ROLE_KEY: "example",
  RESEND_API_KEY: "test", RESEND_FROM_EMAIL: "example@example.invalid",
};
const env = (key: string) => settings[key];
const req = (value = ticket) => new Request("https://test.invalid/run", {
  method: "POST", body: JSON.stringify({ ticket: value, email: "wrong@example.invalid" }),
});
const job = { id: "record", token: "lease" };
const mail = { email: "right@example.invalid", title: "Izlet", start: "23.12.2030. u 09:00", location: "Trg", key: "r1/123" };

it("refuses missing, invalid or consumed tickets before sending", async () => {
  const send = vi.fn().mockResolvedValueOnce(Response.json(null));
  expect((await handleReminders(req(""), env, send)).status).toBe(403);
  expect((await handleReminders(req(), env, send)).status).toBe(403);
  expect(send).toHaveBeenCalledTimes(1);
});

it("does not lock any participant without a provider", async () => {
  const send = vi.fn();
  expect((await handleReminders(req(), k => k === "RESEND_API_KEY" ? undefined : env(k), send)).status).toBe(503);
  expect(send).not.toHaveBeenCalled();
});

it("skips revoked approvals, sends individually and acknowledges only accepted reminders", async () => {
  const send = vi.fn().mockResolvedValueOnce(Response.json([job, { id: "changed", token: "other" }]))
    .mockResolvedValueOnce(Response.json(mail)).mockResolvedValueOnce(Response.json({ id: "msg" }))
    .mockResolvedValueOnce(Response.json(true)).mockResolvedValueOnce(Response.json(null));
  const res = await handleReminders(req(), env, send, async () => {});
  expect(await res.json()).toEqual({ sent: 1, skipped: 1, failed: 0 });
  expect(send.mock.calls[2][1].headers["Idempotency-Key"]).toBe("reminder/r1/123");
  const body = JSON.parse(send.mock.calls[2][1].body);
  expect(body.to).toEqual([mail.email]);
  expect(body.text).toContain(mail.start);
  expect(body.text).toContain(mail.location);
  expect(send.mock.calls[3][0]).toMatch(/finish_event_reminder$/);
  expect(JSON.parse(send.mock.calls[3][1].body)).toEqual({ p_id: job.id, p_token: job.token });
});

it("does not acknowledge a provider timeout", async () => {
  const send = vi.fn().mockResolvedValueOnce(Response.json([job]))
    .mockResolvedValueOnce(Response.json(mail)).mockRejectedValueOnce(new Error("timeout"));
  const res = await handleReminders(req(), env, send);
  expect(res.status).toBe(502);
  expect(send).toHaveBeenCalledTimes(3);
});

it("only displays a reminder for a timely approval and the current event date", () => {
  const event = { status: "published", starts_at: "2030-12-23T08:00:00Z" } as ClubEvent;
  const person = { status: "approved", approved_at: "2030-12-01", reminder_for: event.starts_at, reminder_sent_at: "2030-12-22" } as Registration;
  expect(reminderStatus(event, person)).toBe("Podsjetnik poslan");
  expect(reminderStatus({ ...event, status: "cancelled" }, person)).toBeNull();
  expect(reminderStatus(event, { ...person, status: "pending" })).toBeNull();
  expect(reminderStatus({ ...event, starts_at: "2030-12-26T08:00:00Z" }, person, Date.parse("2030-12-23"))).toContain("24 sata");
});
