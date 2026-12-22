// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { handleDecision } from "../../supabase/functions/notify-event-decision/handler";

const id = "eec30343-efc7-4d5a-bb62-29ca63b613ac";
const settings: Record<string, string> = {
  SUPABASE_URL: "https://local.invalid",
  SUPABASE_ANON_KEY: "test-public",
  SUPABASE_SERVICE_ROLE_KEY: "test-server",
  RESEND_API_KEY: "test-mail",
  RESEND_FROM_EMAIL: "sender@example.invalid",
};
const mail = {
  state: "claimed", token: "claim-token", decision: "approved", email: "participant@example.invalid",
  title: "Šator", location: "Trg", start: "01.04.2032. u 08:30",
};
function request(auth = true) {
  return new Request("https://local.invalid/notify", {
    method: "POST", headers: auth ? { Authorization: "Bearer test-user" } : {},
    body: JSON.stringify({ decisionId: id, email: "different@example.invalid", decision: "rejected" }),
  });
}
const env = (key: string) => settings[key];

describe("participant notifications", () => {
  it("requires an authenticated admin before claiming any mail", async () => {
    const send = vi.fn().mockResolvedValueOnce(Response.json(false));
    expect((await handleDecision(request(false), env, send)).status).toBe(401);
    expect((await handleDecision(request(), env, send)).status).toBe(403);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toMatch(/is_current_user_admin$/);
    expect(send.mock.calls[0][1].headers.Authorization).toBe("Bearer test-user");
  });

  it("does not reserve the notification when configuration is missing", async () => {
    const send = vi.fn().mockResolvedValueOnce(Response.json(true));
    const response = await handleDecision(request(), key => key === "RESEND_API_KEY" ? undefined : env(key), send);
    expect(await response.json()).toEqual({ state: "unconfigured" });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it.each(["sent", "busy", "stale", "check_provider"])("stops before contacting Resend for %s", async state => {
    const send = vi.fn().mockResolvedValueOnce(Response.json(true)).mockResolvedValueOnce(Response.json({ state }));
    expect(await (await handleDecision(request(), env, send)).json()).toEqual({ state });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it.each([["approved", "Prijava je odobrena"], ["rejected", "Prijava nije odobrena"], ["withdrawn", "Potvrda učešća je povučena"]])(
    "uses the stored %s decision, recipient and idempotency key", async (decision, subject) => {
      const send = vi.fn().mockResolvedValueOnce(Response.json(true))
        .mockResolvedValueOnce(Response.json({ ...mail, decision }))
        .mockResolvedValueOnce(Response.json({ id: "test-message" })).mockResolvedValueOnce(Response.json(true));
      expect(await (await handleDecision(request(), env, send)).json()).toEqual({ state: "sent" });
      expect(send.mock.calls[2][0]).toBe("https://api.resend.com/emails");
      expect(send.mock.calls[2][1].headers["Idempotency-Key"]).toBe("event/" + id);
      const body = JSON.parse(send.mock.calls[2][1].body);
      expect(body.to).toEqual([mail.email]);
      expect(body.subject).toContain(subject);
      expect(body.text).toContain(mail.start);
      expect(body.text.includes(mail.location)).toBe(decision === "approved");
      expect(JSON.parse(send.mock.calls[3][1].body)).toEqual({ p_decision: id, p_token: mail.token, p_result: "sent" });
    });

  it.each(["refused", "unknown"])("keeps the decision retryable after %s", async state => {
    const send = vi.fn().mockResolvedValueOnce(Response.json(true)).mockResolvedValueOnce(Response.json(mail));
    if (state === "refused") send.mockResolvedValueOnce(new Response(null, { status: 429 }));
    else send.mockRejectedValueOnce(new Error("timeout"));
    send.mockResolvedValueOnce(Response.json(true));
    expect(await (await handleDecision(request(), env, send)).json()).toEqual({ state });
    expect(JSON.parse(send.mock.calls[3][1].body).p_result).toBe(state);
  });
});
