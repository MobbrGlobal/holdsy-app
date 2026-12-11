// Holdsy → HubSpot: people who said yes to Holdsy updates become HubSpot contacts; people who said no are unsubscribed.
// Runs every 15 minutes (cron holdsy-hubspot-sync) only when something has changed. Crew data is never in this table.
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const TOKEN = Deno.env.get("HUBSPOT_TOKEN") ?? "";
const H = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" };

async function db(path: string, init: RequestInit = {}) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { ...H, ...(init.headers ?? {}) } });
  if (!r.ok) throw new Error(`db ${r.status}: ${await r.text()}`);
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
async function hs(method: string, path: string, body?: unknown) {
  const r = await fetch(`https://api.hubapi.com${path}`, { method, headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return { ok: r.ok, status: r.status, text: r.ok ? "" : (await r.text()).slice(0, 300) };
}
async function mark(ids: string[], error: string | null) {
  if (!ids.length) return;
  await db(`marketing_contacts?id=in.(${ids.join(",")})`, { method: "PATCH", body: JSON.stringify(error ? { hubspot_error: error } : { needs_hubspot: false, hubspot_synced_at: new Date().toISOString(), hubspot_error: null }) });
}

Deno.serve(async () => {
  if (!TOKEN) return Response.json({ ok: false, reason: "HUBSPOT_TOKEN not set" });
  const rows: any[] = await db("marketing_contacts?needs_hubspot=eq.true&select=id,email,name,company_name,source,opted_in,unsubscribed_at&limit=100") ?? [];
  const yes = rows.filter((r) => r.opted_in && !r.unsubscribed_at), no = rows.filter((r) => !(r.opted_in && !r.unsubscribed_at));
  let synced = 0, failed = 0;
  if (yes.length) {
    const inputs = yes.map((r) => {
      const [first, ...rest] = String(r.name ?? "").trim().split(/\s+/);
      const properties: Record<string, string> = { email: r.email };
      // HubSpot's dropdown has signup/landing/settings; giveaway opt-ins came from the Holdsy website, so they go in as "landing".
      const src = r.source === "giveaway" ? "landing" : r.source;
      if (["signup", "landing", "settings"].includes(src)) properties.holdsy_source = src;
      if (first) properties.firstname = first;
      if (rest.length) properties.lastname = rest.join(" ");
      if (r.company_name) properties.company = r.company_name;
      return { idProperty: "email", id: r.email, properties };
    });
    const res = await hs("POST", "/crm/v3/objects/contacts/batch/upsert", { inputs });
    if (res.ok) { await mark(yes.map((r) => r.id), null); synced += yes.length; }
    else { await mark(yes.map((r) => r.id), `upsert ${res.status}: ${res.text}`); failed += yes.length; }
  }
  for (const r of no) {
    const res = await hs("POST", `/communication-preferences/v4/statuses/${encodeURIComponent(r.email)}/unsubscribe-all?channel=EMAIL`);
    // 404 means HubSpot never had them, so there's nothing to unsubscribe.
    if (res.ok || res.status === 404) { await mark([r.id], null); synced++; }
    else { await mark([r.id], `unsubscribe ${res.status}: ${res.text}`); failed++; }
  }
  return Response.json({ ok: true, synced, failed });
});
