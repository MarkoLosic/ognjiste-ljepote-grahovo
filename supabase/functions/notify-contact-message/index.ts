import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = [
  "https://www.ognjistebosanskograhovo.com",
  "http://localhost:8080",
  "http://localhost:5173",
  ...(Deno.env.get("SITE_ORIGINS") ?? "").split(",").map((origin) => origin.trim()).filter(Boolean),
];
const corsHeaders = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowedOrigins.includes(origin) ? origin : allowedOrigins[0],
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
});

Deno.serve(async (request) => {
  const headers = corsHeaders(request.headers.get("Origin"));
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const fromAddress = Deno.env.get("RESEND_FROM_EMAIL");
  if (!supabaseUrl || !serviceKey || !resendKey || !fromAddress) {
    return Response.json({ error: "Email notification is not configured" }, { status: 503, headers });
  }

  const admin = createClient(supabaseUrl, serviceKey);
  let claimedMessageId: string | null = null;
  try {
    const { messageId } = await request.json();
    if (typeof messageId !== "string" || messageId.length > 64) {
      return Response.json({ error: "Invalid message" }, { status: 400, headers });
    }

    const { data: message, error: claimError } = await admin
      .from("contact_messages")
      .update({ notification_sent_at: new Date().toISOString() })
      .eq("id", messageId)
      .is("notification_sent_at", null)
      .select("id, name, email, subject, message")
      .maybeSingle();
    if (claimError) throw claimError;
    if (!message) return Response.json({ ok: true, duplicate: true }, { headers });
    claimedMessageId = message.id;

    const { data: roleRows, error: rolesError } = await admin.from("user_roles").select("user_id").eq("role", "admin");
    if (rolesError) throw rolesError;
    const adminIds = new Set((roleRows ?? []).map((row) => row.user_id));
    const recipients: string[] = [];
    for (let page = 1; page <= 10; page += 1) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      for (const user of data.users) {
        if (adminIds.has(user.id) && user.email) recipients.push(user.email);
      }
      if (data.users.length < 1000) break;
    }
    if (recipients.length === 0) throw new Error("No admin email addresses found");

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: fromAddress,
        to: [...new Set(recipients)],
        subject: `Nova poruka sa sajta: ${message.subject}`,
        text: `Nova kontakt poruka\n\nOd: ${message.name} <${message.email}>\nNaslov: ${message.subject}\n\n${message.message}`,
      }),
    });
    if (!response.ok) throw new Error(`Email provider returned ${response.status}`);
    claimedMessageId = null;
    return Response.json({ ok: true }, { headers });
  } catch (error) {
    console.error("Contact notification failed", error);
    if (claimedMessageId) await admin.from("contact_messages").update({ notification_sent_at: null }).eq("id", claimedMessageId);
    return Response.json({ error: "Could not send email notification" }, { status: 500, headers });
  }
});
