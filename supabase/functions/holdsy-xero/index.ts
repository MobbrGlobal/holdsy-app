// Holdsy ↔ Xero. One Xero organisation per company.
//   POST { action: "connect", company_id }                 owner → Xero sign-in URL
//   GET  /callback?code&state                              Xero sends the owner back here
//   POST { action: "status" | "disconnect", company_id }   status: member; disconnect: owner
//   POST { action: "push", company_id, kind: "client"|"crew", id }  member → draft sales invoice / draft bill in Xero
// Everything goes into Xero as a DRAFT, so their bookkeeper checks the account codes before approving.
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CLIENT_ID = Deno.env.get("XERO_CLIENT_ID") ?? "";
const CLIENT_SECRET = Deno.env.get("XERO_CLIENT_SECRET") ?? "";
const APP_URL = (Deno.env.get("APP_URL") ?? "https://holdsy.app").replace(/\/$/, "");
const REDIRECT = `${SUPABASE_URL}/functions/v1/holdsy-xero/callback`;
// Apps made after 2 March 2026 must use Xero's granular scopes.
const SCOPES = "openid profile email offline_access accounting.invoices accounting.contacts";
const ORIGINS = ["https://holdsy.app", "https://www.holdsy.app", "http://localhost:8765"];

function cors(req: Request) {
  const o = req.headers.get("origin") ?? "";
  return { "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0], "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" };
}
function json(req: Request, body: unknown, status = 200) { return new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } }); }
async function db(path: string, init: RequestInit = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers ?? {}) } });
  if (!res.ok) throw new Error(`db ${res.status}: ${await res.text()}`);
  const t = await res.text(); return t ? JSON.parse(t) : null;
}
async function hmac(secret: string, msg: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
// state = company.user.time.signature, so the callback knows who asked and that we sent it.
export async function makeState(secret: string, cid: string, uid: string, now = Date.now()) { const m = `${cid}.${uid}.${now}`; return `${m}.${await hmac(secret, m)}`; }
export async function readState(secret: string, state: string, now = Date.now()) {
  const p = String(state).split("."); if (p.length !== 4) return null;
  const [cid, uid, ts, sig] = p, good = await hmac(secret, `${cid}.${uid}.${ts}`);
  if (good !== sig || now - Number(ts) > 15 * 60 * 1000) return null;
  return { cid, uid };
}
// VAT rate → Xero UK tax type. Unknown rates are left for the bookkeeper.
export function taxType(rate: number, kind: "client" | "crew") {
  if (+rate === 20) return kind === "client" ? "OUTPUT2" : "INPUT2";
  if (+rate === 5) return kind === "client" ? "RRSERVICES" : "RRINPUT";
  if (+rate === 0) return "NONE";
  return undefined;
}
export function xeroInvoice(kind: "client" | "crew", inv: any, contact: { name: string; email?: string | null }, jobTitle?: string | null) {
  const lines = (kind === "client" ? inv.items : inv.lines) ?? [];
  const tt = taxType(+inv.vat_rate, kind);
  return {
    Type: kind === "client" ? "ACCREC" : "ACCPAY",
    Status: "DRAFT",
    Contact: { Name: String(contact.name || "Unknown").slice(0, 255), ...(contact.email ? { EmailAddress: contact.email } : {}) },
    Date: (kind === "client" ? inv.issue_date : inv.invoice_date) ?? undefined,
    DueDate: inv.due_date ?? undefined,
    LineAmountTypes: "Exclusive",
    Reference: (kind === "client" ? `Holdsy invoice #${inv.number}` : `Crew invoice ${inv.number ?? ""}`.trim()) + (jobTitle ? ` · ${jobTitle}` : ""),
    ...(kind === "crew" && inv.number ? { InvoiceNumber: String(inv.number).slice(0, 255) } : {}),
    LineItems: lines.map((l: any) => ({
      Description: String(l.desc ?? l.description ?? "Line").slice(0, 4000) || "Line",
      Quantity: +(l.qty ?? l.quantity ?? 1) || 1,
      UnitAmount: +(l.rate ?? l.unit_amount ?? l.amount ?? 0) || 0,
      ...(tt ? { TaxType: tt } : {}),
    })),
  };
}

async function member(req: Request, cid: string) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${token}` } });
  if (!u.ok) return null;
  const user = await u.json();
  const m = await db(`company_members?company_id=eq.${cid}&user_id=eq.${user.id}&select=role`);
  return m && m[0] ? { user, role: m[0].role } : null;
}
async function tokenCall(body: Record<string, string>) {
  const res = await fetch("https://identity.xero.com/connect/token", { method: "POST", headers: { Authorization: "Basic " + btoa(`${CLIENT_ID}:${CLIENT_SECRET}`), "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(body) });
  const data = await res.json(); if (!res.ok) throw new Error(data?.error_description ?? data?.error ?? `Xero ${res.status}`); return data;
}
// A live access token for the company, refreshing it (and saving the new refresh token) when it has run out.
async function access(cid: string) {
  const c = (await db(`xero_connections?company_id=eq.${cid}&select=*`))?.[0]; if (!c) return null;
  if (new Date(c.expires_at).getTime() - Date.now() > 60_000) return c;
  const t = await tokenCall({ grant_type: "refresh_token", refresh_token: c.refresh_token });
  const upd = { access_token: t.access_token, refresh_token: t.refresh_token, expires_at: new Date(Date.now() + (t.expires_in ?? 1800) * 1000).toISOString() };
  await db(`xero_connections?company_id=eq.${cid}`, { method: "PATCH", body: JSON.stringify(upd) });
  return { ...c, ...upd };
}
async function xero(c: any, method: string, path: string, body?: unknown) {
  const res = await fetch(`https://api.xero.com/api.xro/2.0/${path}`, { method, headers: { Authorization: `Bearer ${c.access_token}`, "Xero-tenant-id": c.tenant_id, Accept: "application/json", "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const t = await res.text(); let data: any = null; try { data = JSON.parse(t); } catch { /* not json */ }
  if (!res.ok) { const v = data?.Elements?.[0]?.ValidationErrors?.map((e: any) => e.Message).join("; "); throw new Error(v || data?.Message || data?.Detail || `Xero ${res.status}`); }
  return data;
}

async function callback(req: Request) {
  const u = new URL(req.url), back = (msg: string) => Response.redirect(`${APP_URL}/app.html?xero=${encodeURIComponent(msg)}#settings`, 302);
  if (u.searchParams.get("error")) return back("cancelled");
  const st = await readState(SERVICE_KEY, u.searchParams.get("state") ?? "");
  if (!st) return back("expired");
  try {
    const t = await tokenCall({ grant_type: "authorization_code", code: u.searchParams.get("code") ?? "", redirect_uri: REDIRECT });
    const conns = await (await fetch("https://api.xero.com/connections", { headers: { Authorization: `Bearer ${t.access_token}` } })).json();
    const org = Array.isArray(conns) ? conns.find((x: any) => x.tenantType === "ORGANISATION") ?? conns[0] : null;
    if (!org) return back("no-org");
    const row = { company_id: st.cid, tenant_id: org.tenantId, tenant_name: org.tenantName, access_token: t.access_token, refresh_token: t.refresh_token, expires_at: new Date(Date.now() + (t.expires_in ?? 1800) * 1000).toISOString(), connected_by: st.uid, connected_at: new Date().toISOString() };
    await db("xero_connections?on_conflict=company_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(row) });
    await db(`companies?id=eq.${st.cid}`, { method: "PATCH", body: JSON.stringify({ xero_tenant_name: org.tenantName }) });
    return back("done");
  } catch (e) { console.log("xero callback", String(e)); return back("failed"); }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
  if (new URL(req.url).pathname.endsWith("/callback")) return callback(req);
  if (req.method !== "POST") return json(req, { error: "Use POST" }, 405);
  if (!CLIENT_ID || !CLIENT_SECRET) return json(req, { error: "Xero isn't switched on yet. We're setting it up." }, 503);
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? ""), cid = String(body.company_id ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(cid)) return json(req, { error: "Missing company." }, 400);
    const who = await member(req, cid);
    if (!who) return json(req, { error: "Please sign in again." }, 401);

    if (action === "connect") {
      if (who.role !== "owner") return json(req, { error: "Only the account owner can connect Xero." }, 403);
      const state = await makeState(SERVICE_KEY, cid, who.user.id);
      const url = "https://login.xero.com/identity/connect/authorize?" + new URLSearchParams({ response_type: "code", client_id: CLIENT_ID, redirect_uri: REDIRECT, scope: SCOPES, state });
      return json(req, { url });
    }
    if (action === "status") { const c = (await db(`xero_connections?company_id=eq.${cid}&select=tenant_name,connected_at`))?.[0]; return json(req, { connected: !!c, org: c?.tenant_name ?? null }); }
    if (action === "disconnect") {
      if (who.role !== "owner") return json(req, { error: "Only the account owner can disconnect Xero." }, 403);
      const c = await access(cid).catch(() => null);
      if (c) { try { const conns = await (await fetch("https://api.xero.com/connections", { headers: { Authorization: `Bearer ${c.access_token}` } })).json(); const hit = (conns || []).find((x: any) => x.tenantId === c.tenant_id); if (hit) await fetch(`https://api.xero.com/connections/${hit.id}`, { method: "DELETE", headers: { Authorization: `Bearer ${c.access_token}` } }); } catch { /* still remove ours */ } }
      await db(`xero_connections?company_id=eq.${cid}`, { method: "DELETE" });
      await db(`companies?id=eq.${cid}`, { method: "PATCH", body: JSON.stringify({ xero_tenant_name: null }) });
      return json(req, { ok: true });
    }
    if (action === "push") {
      const kind = body.kind === "crew" ? "crew" : "client", id = String(body.id ?? "");
      if (!/^[0-9a-f-]{36}$/i.test(id)) return json(req, { error: "Missing invoice." }, 400);
      const c = await access(cid); if (!c) return json(req, { error: "Connect Xero in Settings first." }, 400);
      const table = kind === "client" ? "client_invoices" : "invoices";
      const inv = (await db(`${table}?id=eq.${id}&company_id=eq.${cid}&select=*`))?.[0];
      if (!inv) return json(req, { error: "Invoice not found." }, 404);
      if (inv.xero_id) return json(req, { ok: true, already: true, xero_id: inv.xero_id });
      const who2 = kind === "client" ? (await db(`clients?id=eq.${inv.client_id}&select=name,email`))?.[0] : (await db(`crew?id=eq.${inv.crew_id}&select=name,email`))?.[0];
      const job = inv.job_id ? (await db(`jobs?id=eq.${inv.job_id}&select=title`))?.[0] : null;
      const out = await xero(c, "PUT", "Invoices", { Invoices: [xeroInvoice(kind, inv, { name: who2?.name ?? "Unknown", email: who2?.email }, job?.title)] });
      const xid = out?.Invoices?.[0]?.InvoiceID;
      if (xid) await db(`${table}?id=eq.${id}`, { method: "PATCH", body: JSON.stringify({ xero_id: xid }) });
      return json(req, { ok: true, xero_id: xid });
    }
    return json(req, { error: "Unknown action" }, 400);
  } catch (e) {
    console.log("holdsy-xero error", String((e as Error)?.stack ?? e));
    return json(req, { error: String((e as Error)?.message ?? e) }, 500);
  }
});
