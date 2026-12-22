type Job = { id: string; token: string };
type Reminder = { email: string; title: string; location: string; start: string; key: string };

function compose(mail: Reminder) {
  const title = mail.title.replace(/[\r\n]+/g, " ");
  return {
    to: [mail.email],
    subject: "Podsjetnik za događaj „" + title + "“",
    text: [
      "Poštovani,", "",
      "Podsjećamo Vas da je Vaše učešće na događaju „" + title + "“ potvrđeno.",
      "Događaj počinje " + mail.start + " po vremenu u BiH.",
      "Mjesto okupljanja je " + mail.location + ".", "",
      "Ako ne možete doći, javite nam da bismo oslobodili mjesto za sljedeću osobu.",
      "https://www.ognjistebosanskograhovo.com/o-nama#kontakt", "",
      "Planinarsko ekološko društvo Ognjište Bosansko Grahovo",
    ].join("\n"),
  };
}

export async function handleReminders(
  request: Request, env: (name: string) => string | undefined, send: typeof fetch,
  pause = () => new Promise<void>(resolve => setTimeout(resolve, 550)),
) {
  const reply = (status: number) => new Response(null, { status });
  if (request.method !== "POST") return reply(405);
  const input = await request.json().catch(() => null);
  const ticket = input?.ticket;
  if (typeof ticket !== "string" || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(ticket)) return reply(403);
  const base = env("SUPABASE_URL");
  const service = env("SUPABASE_SERVICE_ROLE_KEY");
  const key = env("RESEND_API_KEY");
  const from = env("RESEND_FROM_EMAIL");
  if (!base || !service || !key || !from) return reply(503);

  async function rpc<T>(name: string, body: object): Promise<T> {
    const response = await send(base + "/rest/v1/rpc/" + name, {
      method: "POST", signal: AbortSignal.timeout(5000),
      headers: { apikey: service!, Authorization: "Bearer " + service, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error("Reminder database request failed");
    return response.json();
  }

  try {
    // A ticket is consumed atomically and is never a participant or event selector.
    const jobs = await rpc<Job[] | null>("claim_event_reminders", { p_ticket: ticket });
    if (!jobs) return reply(403);
    let sent = 0;
    let skipped = 0;
    for (const [index, job] of jobs.entries()) {
      if (index) await pause();
      const args = { p_id: job.id, p_token: job.token };
      try {
        const mail = await rpc<Reminder | null>("read_event_reminder", args);
        if (!mail) { skipped++; continue; }
        const result = await send("https://api.resend.com/emails", {
          method: "POST", signal: AbortSignal.timeout(8000),
          headers: { Authorization: "Bearer " + key, "Content-Type": "application/json",
            "Idempotency-Key": "reminder/" + mail.key },
          body: JSON.stringify({ from, ...compose(mail) }),
        });
        if (result.ok && (await result.json()).id && await rpc<boolean>("finish_event_reminder", args)) sent++;
      } catch {
        // Leave the lease in place for the next scheduled retry. Never log participant data.
      }
    }
    const failed = jobs.length - sent - skipped;
    return Response.json({ sent, skipped, failed }, { status: failed ? 502 : 200 });
  } catch {
    return reply(503);
  }
}
