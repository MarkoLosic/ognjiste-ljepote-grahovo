type Decision = "approved" | "rejected" | "withdrawn";
type Claim = {
  state: "claimed";
  token: string;
  decision: Decision;
  email: string;
  title: string;
  location: string;
  start: string;
};

function compose(mail: Claim) {
  const title = mail.title.replace(/[\r\n]+/g, " ");
  const subject = {
    approved: "Prijava je odobrena", rejected: "Prijava nije odobrena", withdrawn: "Potvrda učešća je povučena",
  }[mail.decision];
  const message = {
    approved: "Potvrđujemo Vaše učešće na događaju „" + title + "“. Vidimo se na okupljanju!",
    rejected: "Hvala Vam na interesovanju za događaj „" + title + "“. Nažalost, Vaša prijava ovog puta nije odobrena.",
    withdrawn: "Žao nam je što Vas moramo obavijestiti da prethodna potvrda za događaj „" + title + "“ više ne važi.",
  }[mail.decision];
  const lines = ["Poštovani,", "", message, "", "Termin događaja je " + mail.start + " po vremenu u BiH."];
  if (mail.decision === "approved") lines.push("Mjesto okupljanja je " + mail.location + ".");
  lines.push("", "Za dodatna pitanja možete nam pisati putem kontakt forme.",
    "https://www.ognjistebosanskograhovo.com/o-nama#kontakt", "", "Planinarsko ekološko društvo Ognjište Bosansko Grahovo");
  return { to: [mail.email], subject: subject + " — " + title, text: lines.join("\n") };
}

export async function handleDecision(request: Request, env: (name: string) => string | undefined, send: typeof fetch) {
  const origins = [
    "https://www.ognjistebosanskograhovo.com", "https://ognjistebosanskograhovo.com",
    "http://localhost:8080", "http://localhost:5173", "http://127.0.0.1:4186",
    ...(env("SITE_ORIGINS") ?? "").split(",").map(s => s.trim()).filter(Boolean),
  ];
  const origin = request.headers.get("origin");
  const headers = {
    "Access-Control-Allow-Origin": origin && origins.includes(origin) ? origin : origins[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin", "Cache-Control": "no-store",
  };
  const reply = (state: string, status = 200) => Response.json({ state }, { status, headers });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return reply("invalid", 405);
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return reply("unauthorized", 401);
  const input = await request.json().catch(() => null);
  const id = input?.decisionId;
  if (typeof id !== "string" || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)) return reply("invalid", 400);
  const base = env("SUPABASE_URL");
  const service = env("SUPABASE_SERVICE_ROLE_KEY");
  const anon = env("SUPABASE_ANON_KEY");
  if (!base || !service || !anon) return reply("unavailable", 503);

  async function rpc(name: string, args: object, asCaller = false) {
    const res = await send(base + "/rest/v1/rpc/" + name, {
      method: "POST", signal: AbortSignal.timeout(8000),
      headers: { apikey: asCaller ? anon! : service!, Authorization: asCaller ? auth! : "Bearer " + service,
        "Content-Type": "application/json" },
      body: JSON.stringify(args),
    });
    if (!res.ok) throw new Error("Database request failed");
    return res.json();
  }

  try {
    if (await rpc("is_current_user_admin", {}, true) !== true) return reply("forbidden", 403);
    const key = env("RESEND_API_KEY");
    const from = env("RESEND_FROM_EMAIL");
    if (!key || !from) return reply("unconfigured");
    const claim = await rpc("claim_event_email", { p_decision: id });
    if (claim.state !== "claimed") return reply(claim.state);

    let result = "unknown";
    try {
      const res = await send("https://api.resend.com/emails", {
        method: "POST", signal: AbortSignal.timeout(12000),
        headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", "Idempotency-Key": "event/" + id },
        body: JSON.stringify({ from, ...compose(claim) }),
      });
      if (res.ok && (await res.json()).id) result = "sent";
      else if ([400, 401, 403, 422, 429].includes(res.status)) result = "refused";
    } catch {
      // A timeout can mean acceptance without a response. Keep the same key on retry.
    }
    const recorded = await rpc("finish_event_email", { p_decision: id, p_token: claim.token, p_result: result });
    return reply(recorded === true ? result : "unknown");
  } catch {
    return reply("unknown", 503);
  }
}
