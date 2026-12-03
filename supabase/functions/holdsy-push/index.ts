// Holdsy push: sends phone/desktop notifications to the team when something happens that needs them
// (crew said yes or maybe, a list ran out, an invoice or signed memo came in, a new enquiry or applicant...).
// The database queues them (activity trigger -> push_queue) and pokes this function; pg_cron also runs it every minute.
// VAPID keys are made on first run and kept in the database (private schema), so no secret has to be pasted anywhere.
import webpush from "npm:web-push@3.6.7";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CONTACT = "mailto:hello@holdsy.app";

async function rpc(name: string, body: unknown = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${name} failed: ${res.status} ${await res.text()}`);
  const txt = await res.text();
  return txt ? JSON.parse(txt) : null;
}

let keys: { public_key: string; private_key: string } | null = null;
async function vapid() {
  if (keys) return keys;
  let k = await rpc("push_get_keys");
  if (!k || !k.public_key) {
    const g = webpush.generateVAPIDKeys();
    await rpc("push_set_keys", { p_public: g.publicKey, p_private: g.privateKey }); // keeps the first one if two runs race
    k = await rpc("push_get_keys");
  }
  keys = k;
  webpush.setVapidDetails(CONTACT, k.public_key, k.private_key);
  return k;
}

// Short headline for the notification, from the activity message.
export function shape(msg: string, jobId: string | null) {
  const rules: [RegExp, string, string][] = [
    [/said yes to .* and is booked/i, "Crew booked", "job"],
    [/replied maybe/i, "Needs you", "job"],
    [/can't do /i, "Crew can't do it", "job"],
    [/is fully booked/i, "Role filled", "job"],
    [/list for .* has run out/i, "List ran out", "job"],
    [/^Heads up:/i, "Double booking", "job"],
    [/ applied for /i, "New applicant", "job"],
    [/^New enquiry/i, "New enquiry", "clients"],
    [/forwarding confirmation/i, "Enquiries", "clients"],
    [/ signed "/i, "Signed", "job"],
    [/has a question about "/i, "Memo question", "job"],
    [/ (sent|updated) their invoice/i, "Invoice in", "invoices"],
    [/filled in their start form/i, "Start form in", "crew"],
    [/confirmed they've got the call sheet/i, "Call sheet confirmed", "job"],
    [/(accepted|declined) quote/i, "Quote", "clients"],
    [/(has expired|expires on)/i, "Paperwork expiring", "crew"],
  ];
  for (const [re, title, where] of rules) {
    if (re.test(msg)) {
      const url = where === "job" && jobId ? `/app.html#job/${jobId}` : `/app.html#${where === "job" ? "today" : where}`;
      return { title, url };
    }
  }
  return { title: "Holdsy", url: jobId ? `/app.html#job/${jobId}` : "/app.html#today" };
}

Deno.serve(async (req) => {
  const u = new URL(req.url);
  if (u.searchParams.get("key") === "public") {
    const k = await vapid();
    return Response.json({ publicKey: k.public_key }, { headers: { "Cache-Control": "public, max-age=3600", "Access-Control-Allow-Origin": "*" } });
  }
  await vapid();
  const batch = await rpc("push_claim", { p_limit: 50 });
  let sent = 0, gone = 0, failed = 0;
  for (const item of batch ?? []) {
    const s = item.test ? { title: "Notifications are on", url: "/app.html#settings" } : shape(item.message || "", item.job_id);
    const payload = JSON.stringify({ title: s.title, body: item.message, url: s.url, tag: item.job_id ? `job-${item.job_id}` : `q-${item.id}`, ts: item.created_at });
    for (const sub of item.subs ?? []) {
      try {
        await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, { TTL: 60 * 60 * 24, urgency: "high" });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) { await rpc("push_drop", { p_endpoint: sub.endpoint }); gone++; }
        else { failed++; console.log("push failed", code, String((e as Error).message || e).slice(0, 200)); }
      }
    }
    await rpc("push_done", { p_id: item.id });
  }
  return Response.json({ ok: true, items: (batch ?? []).length, sent, gone, failed });
});
