// Holdsy card payments on client invoices (Stripe Connect, Standard accounts, direct charges).
// The production company is the seller: money goes straight to its own Stripe account. Holdsy takes no cut.
//   POST { action: "connect", company_id }   owner only → Stripe onboarding link
//   POST { action: "status",  company_id }   member → refresh whether the account can take payments
//   POST { action: "checkout", token }       public (the invoice link) → Stripe Checkout URL
//   POST /webhook                            Stripe Connect webhook (checkout.session.completed, account.updated)
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const STRIPE_KEY = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
const HOOK_SECRET = Deno.env.get("STRIPE_CONNECT_WEBHOOK_SECRET") ?? "";
const APP_URL = (Deno.env.get("APP_URL") ?? "https://holdsy.app").replace(/\/$/, "");
const ORIGINS = ["https://holdsy.app", "https://www.holdsy.app", "http://localhost:8765"];

function cors(req: Request) {
  const o = req.headers.get("origin") ?? "";
  return { "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0], "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" };
}
function json(req: Request, body: unknown, status = 200) { return new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } }); }
export function form(obj: Record<string, unknown>, prefix = "", out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) v.forEach((x, i) => typeof x === "object" ? form(x as Record<string, unknown>, `${key}[${i}]`, out) : out.append(`${key}[${i}]`, String(x)));
    else if (typeof v === "object") form(v as Record<string, unknown>, key, out);
    else out.append(key, String(v));
  }
  return out;
}
async function stripe(method: string, path: string, params?: Record<string, unknown>, account?: string) {
  const headers: Record<string, string> = { Authorization: `Bearer ${STRIPE_KEY}`, "Content-Type": "application/x-www-form-urlencoded", "Stripe-Version": "2024-06-20" };
  if (account) headers["Stripe-Account"] = account;
  const url = `https://api.stripe.com/v1/${path}` + (method === "GET" && params ? "?" + form(params).toString() : "");
  const res = await fetch(url, { method, headers, body: method === "GET" ? undefined : form(params ?? {}) });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message ?? `Stripe ${res.status}`);
  return data;
}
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
function safeEq(a: string, b: string) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
export async function verify(raw: string, header: string, secret: string, now = Date.now() / 1000) {
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=")).filter((p) => p.length === 2).map(([k, v]) => [k.trim(), v.trim()]));
  const sigs = header.split(",").filter((p) => p.trim().startsWith("v1=")).map((p) => p.trim().slice(3));
  const t = Number(parts.t);
  if (!t || !sigs.length || Math.abs(now - t) > 300) return false;
  const expected = await hmac(secret, `${t}.${raw}`);
  return sigs.some((s) => safeEq(s, expected));
}
const ZERO_DECIMAL = ["jpy", "krw"];
export function minor(total: number, currency: string) { return ZERO_DECIMAL.includes(currency.toLowerCase()) ? Math.round(total) : Math.round(total * 100); }

async function member(req: Request, cid: string) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${token}` } });
  if (!u.ok) return null;
  const user = await u.json();
  const m = await db(`company_members?company_id=eq.${cid}&user_id=eq.${user.id}&select=role`);
  return m && m[0] ? { user, role: m[0].role } : null;
}
async function refreshAccount(co: any) {
  if (!co.stripe_account) return false;
  const acct = await stripe("GET", `accounts/${co.stripe_account}`);
  const ready = !!acct.charges_enabled;
  if (ready !== co.stripe_account_ready) await db(`companies?id=eq.${co.id}`, { method: "PATCH", body: JSON.stringify({ stripe_account_ready: ready }) });
  return ready;
}

async function webhook(req: Request) {
  const raw = await req.text();
  if (!HOOK_SECRET || !(await verify(raw, req.headers.get("stripe-signature") ?? "", HOOK_SECRET))) return new Response("bad signature", { status: 400 });
  const ev = JSON.parse(raw), obj = ev.data?.object ?? {}, account = ev.account ?? "";
  if (ev.type === "account.updated" && account) {
    await db(`companies?stripe_account=eq.${encodeURIComponent(account)}`, { method: "PATCH", body: JSON.stringify({ stripe_account_ready: !!obj.charges_enabled }) });
  }
  if ((ev.type === "checkout.session.completed" || ev.type === "checkout.session.async_payment_succeeded") && obj.payment_status === "paid" && obj.metadata?.holdsy_invoice) {
    // Only trust it if the payment landed in the account of the company that owns the invoice.
    const rows = await db(`client_invoices?id=eq.${encodeURIComponent(obj.metadata.holdsy_invoice)}&select=id,company_id,job_id,number,title,status,client_id`);
    const inv = rows?.[0];
    if (inv) {
      const co = (await db(`companies?id=eq.${inv.company_id}&select=stripe_account`))?.[0];
      if (co?.stripe_account === account && inv.status !== "paid" && inv.status !== "void") {
        await db(`client_invoices?id=eq.${inv.id}`, { method: "PATCH", body: JSON.stringify({ status: "paid", paid_via: "card", stripe_session: obj.id }) });
        const cl = (await db(`clients?id=eq.${inv.client_id}&select=name`))?.[0];
        await db("activity", { method: "POST", body: JSON.stringify({ company_id: inv.company_id, job_id: inv.job_id, message: `${cl?.name ?? "Your client"} paid invoice ${inv.number} (${inv.title}) by card` }) });
      }
    }
  }
  return new Response("ok");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
  if (new URL(req.url).pathname.endsWith("/webhook")) return webhook(req);
  if (req.method !== "POST") return json(req, { error: "Use POST" }, 405);
  if (!STRIPE_KEY) return json(req, { error: "Card payments aren't switched on yet." }, 503);
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? "");

    if (action === "checkout") {
      const tok = String(body.token ?? "");
      if (!/^[0-9a-f-]{36}$/i.test(tok)) return json(req, { error: "That link isn't right." }, 400);
      const inv = (await db(`client_invoices?token=eq.${tok}&select=id,company_id,client_id,number,title,total,status,token`))?.[0];
      if (!inv || !["sent", "viewed"].includes(inv.status)) return json(req, { error: "This invoice can't be paid online." }, 400);
      const co = (await db(`companies?id=eq.${inv.company_id}&select=id,name,currency,stripe_account,stripe_account_ready,plan`))?.[0];
      if (!co?.stripe_account || !co.stripe_account_ready || !["production", "studio"].includes(co.plan)) return json(req, { error: "Card payments aren't set up for this company. Please use the bank details instead." }, 400);
      const cl = (await db(`clients?id=eq.${inv.client_id}&select=email`))?.[0];
      const cur = String(co.currency || "GBP").toLowerCase();
      const back = `${APP_URL}/portal.html?i=${inv.token}`;
      const s = await stripe("POST", "checkout/sessions", {
        mode: "payment",
        line_items: [{ quantity: 1, price_data: { currency: cur, unit_amount: minor(+inv.total, cur), product_data: { name: `Invoice #${inv.number}: ${inv.title}`.slice(0, 250) } } }],
        success_url: back + "&paid=1", cancel_url: back,
        customer_email: cl?.email || undefined,
        metadata: { holdsy_invoice: inv.id, holdsy_company: co.id },
        payment_intent_data: { description: `${co.name} invoice #${inv.number}`, metadata: { holdsy_invoice: inv.id } },
      }, co.stripe_account);
      return json(req, { url: s.url });
    }

    const cid = String(body.company_id ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(cid)) return json(req, { error: "Missing company." }, 400);
    const who = await member(req, cid);
    if (!who) return json(req, { error: "Please sign in again." }, 401);
    const co = (await db(`companies?id=eq.${cid}&select=id,name,plan,stripe_account,stripe_account_ready,reply_to_email`))?.[0];
    if (!co) return json(req, { error: "Company not found." }, 404);

    if (action === "status") return json(req, { connected: !!co.stripe_account, ready: await refreshAccount(co) });

    if (action === "connect") {
      if (who.role !== "owner") return json(req, { error: "Only the account owner can connect Stripe." }, 403);
      if (!["production", "studio"].includes(co.plan)) return json(req, { error: "Card payments come with Production company and Studio." }, 403);
      let acct = co.stripe_account;
      if (!acct) {
        const a = await stripe("POST", "accounts", { type: "standard", email: co.reply_to_email || who.user.email, business_profile: { name: co.name }, metadata: { holdsy_company: co.id } });
        acct = a.id;
        await db(`companies?id=eq.${co.id}`, { method: "PATCH", body: JSON.stringify({ stripe_account: acct, stripe_account_ready: false }) });
      }
      const link = await stripe("POST", "account_links", { account: acct, type: "account_onboarding", refresh_url: `${APP_URL}/app.html#settings`, return_url: `${APP_URL}/app.html?stripe=done#settings` });
      return json(req, { url: link.url });
    }
    return json(req, { error: "Unknown action" }, 400);
  } catch (e) {
    console.log("holdsy-pay error", String((e as Error)?.stack ?? e));
    return json(req, { error: String((e as Error)?.message ?? e) }, 500);
  }
});
