// Edge funkcija "kviz-sprozi" (nameščena na Supabase, verify_jwt = false).
// Klic: sprožilec quiz_on_change ob novi zahtevi ({kind:"gen"}) ali ko je kviz pripravljen za pregled ({kind:"review"}),
// ter varovalka pg_cron "kvizi-varovalka" (vsakih 20 min, samo če kaj čaka že 2 uri).
// Zažene ustrezno načrtovano opravilo prek API sprožilca. Žetona sta skrivnosti edge funkcij
// KVIZ_IZDELAVA_TOKEN in KVIZ_PREGLED_TOKEN (lastnik ju vpiše na Supabase; NIKOLI v repozitorij).
import { createClient } from "npm:@supabase/supabase-js@2";

const ROUTINES: Record<string, { trig: string; env: string }> = {
  gen: { trig: "trig_01GuCBW5ky4uxKVaPKxMADHk", env: "KVIZ_IZDELAVA_TOKEN" },
  review: { trig: "trig_011gM5gEW3PwYFvV2BjYsSXT", env: "KVIZ_PREGLED_TOKEN" },
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: false }, 405);
  let kind = "";
  try { kind = String((await req.json()).kind || ""); } catch (_) { /* */ }
  const r = ROUTINES[kind];
  if (!r) return json({ ok: false, err: "kind" }, 400);
  const token = Deno.env.get(r.env);
  if (!token) return json({ ok: false, err: "manjka " + r.env }, 500);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  // označi en čakajoči kviz kot sprožen; če ni ničesar novega, ne zaganjaj opravila
  const { data, error } = await sb.rpc("quiz_fire_claim", { p_kind: kind });
  if (error) return json({ ok: false, err: error.message }, 500);
  if (!data) return json({ ok: true, fired: false });
  const res = await fetch(`https://api.anthropic.com/v1/claude_code/routines/${r.trig}/fire`, {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + token,
      "anthropic-beta": "experimental-cc-routine-2026-04-01",
      "anthropic-version": "2023-06-01",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text: kind === "gen" ? "Nova zahteva za kviz čaka v bazi." : "Nov kviz čaka na pregled v bazi." }),
  });
  if (!res.ok) return json({ ok: false, status: res.status, err: (await res.text()).slice(0, 300) }, 502);
  return json({ ok: true, fired: true });
});
