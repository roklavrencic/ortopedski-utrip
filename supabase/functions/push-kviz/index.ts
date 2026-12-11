// Edge funkcija "push-kviz" (nameščena na Supabase, verify_jwt = false).
// Klic: sprožilec quiz_on_change, ko je kviz objavljen, zavrnjen ali neuspešen ({id}). Pošlje samo na naprave avtorja kviza (push_subs.user_id).
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const APP = "https://roklavrencic.github.io/ortopedski-utrip/";
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: false }, 405);
  let id = "";
  try { id = String((await req.json()).id || ""); } catch (_) { /* */ }
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ ok: false, err: "id" }, 400);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  // samo enkrat na kviz in samo na naprave avtorja
  const { data, error } = await sb.rpc("quiz_push_claim", { p_id: id });
  if (error) return json({ ok: false, err: error.message }, 500);
  if (!data) return json({ ok: true, sent: 0, skipped: true });
  const payload = JSON.stringify({ title: data.title, body: data.summary, id: "kviz-" + id, url: APP + "?kviz=" + id });
  const opts = { vapidDetails: { subject: APP, publicKey: data.vapid_public, privateKey: data.vapid_private }, TTL: 86400, urgency: "normal" as const };
  const subs = (data.subs || []) as { endpoint: string; p256dh: string; auth: string }[];
  const gone: string[] = [];
  let sent = 0, failed = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, opts);
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) gone.push(s.endpoint); else failed++;
    }
  }
  if (gone.length) await sb.rpc("push_gone", { p_endpoints: gone });
  return json({ ok: true, sent, failed, gone: gone.length });
});
