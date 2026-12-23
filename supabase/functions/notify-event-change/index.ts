import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.91.0";
import { allowedPushURL } from "./providers.ts";

Deno.serve(async (req) => {
  const headers = {
    "Access-Control-Allow-Origin": Deno.env.get("SITE_URL") || "https://www.ognjistebosanskograhovo.com",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  const reply = (state: string, status = 200) => Response.json({ state }, { headers, status });
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return reply("blocked", 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const auth = req.headers.get("authorization");
  if (!auth) return reply("blocked", 401);
  const user = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
  });
  const admin = await user.rpc("is_current_user_admin");
  if (admin.data !== true || admin.error) return reply("blocked", 403);
  const { eventId } = await req.json().catch(() => ({}));
  if (typeof eventId !== "string") return reply("invalid", 400);
  const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: event } = await db
    .from("events")
    .select("id,title,status,starts_local,location")
    .eq("id", eventId)
    .in("status", ["published", "cancelled"])
    .single();
  if (!event) return reply("invalid", 400);
  const subject = Deno.env.get("VAPID_SUBJECT"),
    publicKey = Deno.env.get("VAPID_PUBLIC_KEY"),
    privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  if (!subject || !publicKey || !privateKey) return reply("unconfigured");
  const payload = JSON.stringify({
    title: event.title,
    body:
      event.status === "cancelled"
        ? "Događaj je otkazan."
        : "Izmjena · " + event.starts_local.slice(0, 16).replace("T", " ") + " · " + event.location,
  });
  let failed = false,
    cursor = "";
  for (;;) {
    let query = db.from("event_subscriptions").select("*").eq("event_id", eventId).order("id").limit(40);
    if (cursor) query = query.gt("id", cursor);
    const { data: rows, error } = await query;
    if (error) return reply("failed", 500);
    await Promise.all(
      rows.map(async (row) => {
        if (!allowedPushURL(row.endpoint)) {
          failed = true;
          return;
        }
        try {
          await webpush.sendNotification(
            { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth_key } },
            payload,
            { TTL: 3600, timeout: 7000, vapidDetails: { subject, publicKey, privateKey } },
          );
        } catch (err) {
          if ([404, 410].includes((err as { statusCode: number }).statusCode))
            await db.from("event_subscriptions").delete().eq("id", row.id);
          else failed = true;
        }
      }),
    );
    if (rows.length < 40) break;
    cursor = rows[rows.length - 1].id;
  }
  return reply(failed ? "partial" : "sent");
});
