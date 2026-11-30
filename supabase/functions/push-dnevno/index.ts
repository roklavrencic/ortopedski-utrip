// Edge funkcija "push-dnevno" (nameščena na Supabase, verify_jwt = false).
// Klic: pg_cron "dnevno-obvestilo" ob 11:00 in 12:00 UTC; ura 13 po slovenskem času in enkratnost na dan se preverita v SQL (push_daily_claim).
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const APP = "https://roklavrencic.github.io/ortopedski-utrip/";
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: false }, 405);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  // ura (13h po slovenskem casu) in enkratnost na dan se preverita v bazi
  const { data, error } = await sb.rpc("push_daily_claim", { p_force: false });
  if (error) return json({ ok: false, err: error.message }, 500);
  if (!data) return json({ ok: true, sent: 0, skipped: true });

  const payload = JSON.stringify({ title: data.title, body: data.summary, id: "dnevno", url: APP });
  const opts = { vapidDetails: { subject: APP, publicKey: data.vapid_public, privateKey: data.vapid_private }, TTL: 21600, urgency: "normal" as const };
  const subs = (data.subs || []) as { endpoint: string; p256dh: string; auth: string }[];
  const gone: string[] = [];
  let sent = 0, failed = 0;
  for (let i = 0; i < subs.length; i += 20) {
    await Promise.all(subs.slice(i, i + 20).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, opts);
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) gone.push(s.endpoint); else failed++;
      }
    }));
  }
  if (gone.length) await sb.rpc("push_gone", { p_endpoints: gone });
  return json({ ok: true, sent, failed, gone: gone.length, title: data.title });
});
