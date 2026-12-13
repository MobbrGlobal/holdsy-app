// Holdsy mailer: sends whatever the booking engine has queued in the outbox, via Resend.
// Runs every minute from pg_cron. Safe to call more often: each email is claimed once.
import { render } from "./emails.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const FROM_EMAIL = Deno.env.get("FROM_EMAIL") ?? "bookings@mail.holdsy.app";
// mail.holdsy.app has no inbox, so replies always need somewhere real to go.
const DEFAULT_REPLY_TO = Deno.env.get("DEFAULT_REPLY_TO") ?? "hello@holdsy.app";
const APP_URL = (Deno.env.get("APP_URL") ?? "https://holdsy.app").replace(/\/$/, "");

async function rpc(name: string, body: unknown) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${name} failed: ${res.status} ${await res.text()}`);
  const txt = await res.text();
  return txt ? JSON.parse(txt) : null;
}

// US companies get US wording in crew emails. Anything else, or any failure here, keeps the UK wording.
async function addCountry(batch: any[]) {
  try {
    const ids = [...new Set(batch.map((o) => o.company_id).filter((x) => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x)))];
    if (!ids.length) return;
    const res = await fetch(`${SUPABASE_URL}/rest/v1/companies?select=id,country&id=in.(${ids.join(",")})`, { headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` } });
    if (!res.ok) return;
    const us = new Set((await res.json()).filter((c: any) => c.country === "US").map((c: any) => c.id));
    for (const o of batch) if (us.has(o.company_id)) o.data = { ...(o.data || {}), country: "US" };
  } catch (_) { /* UK wording */ }
}

Deno.serve(async () => {
  if (!RESEND_API_KEY) {
    // Leave emails waiting until the key is added; nothing is lost.
    return Response.json({ ok: false, reason: "RESEND_API_KEY not set yet" });
  }
  const batch = await rpc("claim_outbox", { p_limit: 25 });
  await addCountry(batch ?? []);
  let sent = 0, failed = 0;
  for (const o of batch ?? []) {
    try {
      const m = render(o, APP_URL);
      const send = (fromEmail: string, key: string) => fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": key },
        body: JSON.stringify({
          from: `${m.fromName.replace(/[<>"]/g, "")} <${fromEmail}>`,
          to: [o.to_email],
          subject: m.subject,
          html: m.html,
          text: m.text,
          reply_to: m.replyTo || DEFAULT_REPLY_TO,
          headers: { "X-Entity-Ref-ID": `holdsy-${o.id}` },
          tags: [{ name: "kind", value: o.kind.replace(/[^a-z_]/g, "") }],
        }),
      });
      let res = await send(m.fromEmail || FROM_EMAIL, `holdsy-outbox-${o.id}`);
      // A sender on a domain Resend hasn't verified yet (e.g. hello@holdsy.app before 14 Dec) falls back to the usual one.
      if (!res.ok && m.fromEmail && m.fromEmail !== FROM_EMAIL && (res.status === 403 || res.status === 422)) res = await send(FROM_EMAIL, `holdsy-outbox-${o.id}-fb`);
      if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
      await rpc("finish_outbox", { p_id: o.id, p_ok: true });
      sent++;
    } catch (e) {
      await rpc("finish_outbox", { p_id: o.id, p_ok: false, p_error: String(e) });
      failed++;
    }
    await new Promise((r) => setTimeout(r, 120)); // stay under Resend's rate limit
  }
  return Response.json({ ok: true, sent, failed });
});
