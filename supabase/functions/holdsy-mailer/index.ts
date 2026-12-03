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

Deno.serve(async () => {
  if (!RESEND_API_KEY) {
    // Leave emails waiting until the key is added; nothing is lost.
    return Response.json({ ok: false, reason: "RESEND_API_KEY not set yet" });
  }
  const batch = await rpc("claim_outbox", { p_limit: 25 });
  let sent = 0, failed = 0;
  for (const o of batch ?? []) {
    try {
      const m = render(o, APP_URL);
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": `holdsy-outbox-${o.id}` },
        body: JSON.stringify({
          from: `${m.fromName.replace(/[<>"]/g, "")} <${FROM_EMAIL}>`,
          to: [o.to_email],
          subject: m.subject,
          html: m.html,
          text: m.text,
          reply_to: m.replyTo || DEFAULT_REPLY_TO,
          headers: { "X-Entity-Ref-ID": `holdsy-${o.id}` },
          tags: [{ name: "kind", value: o.kind.replace(/[^a-z_]/g, "") }],
        }),
      });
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
