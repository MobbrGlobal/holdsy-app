// Holdsy billing: creates Stripe Checkout and Billing Portal sessions for a company owner.
// POST { action: "checkout", company_id, plan: "freelancer"|"solo"|"production", interval: "month"|"year", from?: "signup" }
// POST { action: "portal", company_id }
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const STRIPE_KEY = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
const APP_URL = (Deno.env.get("APP_URL") ?? "https://holdsy.app").replace(/\/$/, "");
const ORIGINS = ["https://holdsy.app", "https://www.holdsy.app", "http://localhost:8765"];

function cors(req: Request) {
  const o = req.headers.get("origin") ?? "";
  return { "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0], "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" };
}
function json(req: Request, body: unknown, status = 200) { return new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } }); }

// Stripe's API takes form-encoded nested params: a[b][0][c]=x
function form(obj: Record<string, unknown>, prefix = "", out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) v.forEach((x, i) => typeof x === "object" ? form(x as Record<string, unknown>, `${key}[${i}]`, out) : out.append(`${key}[${i}]`, String(x)));
    else if (typeof v === "object") form(v as Record<string, unknown>, key, out);
    else out.append(key, String(v));
  }
  return out;
}
async function stripe(method: string, path: string, params?: Record<string, unknown>) {
  const url = `https://api.stripe.com/v1/${path}` + (method === "GET" && params ? "?" + form(params).toString() : "");
  const res = await fetch(url, { method, headers: { Authorization: `Bearer ${STRIPE_KEY}`, "Content-Type": "application/x-www-form-urlencoded", "Stripe-Version": "2024-06-20" }, body: method === "GET" ? undefined : form(params ?? {}) });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message ?? `Stripe ${res.status}`);
  return data;
}
// Founding customers get a portal without plan switching, so they keep £99 and nobody else can pick it.
async function portal(co: any) {
  let configuration: string | undefined;
  if (co.price_founding) {
    const list = await stripe("GET", "billing_portal/configurations", { active: true, limit: 20 });
    configuration = list.data?.find((c: any) => c.metadata?.kind === "founding")?.id;
  }
  return stripe("POST", "billing_portal/sessions", { customer: co.stripe_customer_id, return_url: `${APP_URL}/app.html#settings`, ...(configuration ? { configuration } : {}) });
}
// Christmas offer (16 Dec 2026): pay by the end of 8 Jan 2027 (UK; extended from 25 Dec on 16 Dec) and get 50% off Solo or Production for 12 months.
// Code XMAS50. The coupon and code are made in Stripe the first time they're needed, so they live in this account.
const XMAS_END = Date.parse("2027-01-09T00:00:00Z"); // midnight at the end of 8 Jan, UK time
const XMAS_CODE = "XMAS50", XMAS_COUPON = "holdsy_xmas50";
async function xmasPromo(): Promise<string | null> {
  if (Date.now() >= XMAS_END) return null;
  const found = await stripe("GET", "promotion_codes", { code: XMAS_CODE, active: true, limit: 1 });
  if (found.data?.length) return found.data[0].id;
  let coupon: any = null;
  try { coupon = await stripe("GET", `coupons/${XMAS_COUPON}`); } catch { /* not made yet */ }
  if (!coupon) {
    const pr = await stripe("GET", "prices", { lookup_keys: ["holdsy_solo_monthly", "holdsy_production_monthly"], active: true });
    const products = [...new Set((pr.data ?? []).map((x: any) => x.product))];
    coupon = await stripe("POST", "coupons", { id: XMAS_COUPON, name: "Christmas: 50% off for 12 months", percent_off: 50, duration: "repeating", duration_in_months: 12, redeem_by: Math.floor(XMAS_END / 1000), ...(products.length ? { applies_to: { products } } : {}) });
  }
  const pc = await stripe("POST", "promotion_codes", { coupon: coupon.id, code: XMAS_CODE, expires_at: Math.floor(XMAS_END / 1000), metadata: { offer: "xmas2026" } });
  return pc.id;
}
// Yearly Christmas (17 Dec 2026, Kieran): 50% off the first year only, so it renews at the full yearly price.
// A separate one-off coupon on the yearly prices, applied straight to the checkout (no code box on yearly).
const XMAS_YEAR_COUPON = "holdsy_xmas50_year";
async function xmasYearCoupon(): Promise<string | null> {
  if (Date.now() >= XMAS_END) return null;
  try { const c = await stripe("GET", `coupons/${XMAS_YEAR_COUPON}`); if (c?.valid) return c.id; if (c?.id) return null; } catch { /* not made yet */ }
  const pr = await stripe("GET", "prices", { lookup_keys: ["holdsy_solo_yearly", "holdsy_production_yearly"], active: true });
  const products = [...new Set((pr.data ?? []).map((x: any) => x.product))];
  const c = await stripe("POST", "coupons", { id: XMAS_YEAR_COUPON, name: "Christmas: 50% off your first year", percent_off: 50, duration: "once", redeem_by: Math.floor(XMAS_END / 1000), metadata: { offer: "xmas2026" }, ...(products.length ? { applies_to: { products } } : {}) });
  return c.id;
}
// Freelancer Christmas (17 Dec 2026, Kieran): £15/$19/€17 a month for the first 12 months, or £150/$190/€175 for the first year.
// Fixed amounts off the Freelancer prices (£4/$5/€5 a month; £40/$50/€45 a year), only on the Freelancer product, applied at checkout.
const XMAS_FL = {
  month: { id: "holdsy_xmas_fl_month", name: "Christmas: Freelancer £15 a month for 12 months", amount: { gbp: 400, usd: 500, eur: 500 }, duration: "repeating", months: 12 },
  year: { id: "holdsy_xmas_fl_year", name: "Christmas: Freelancer £150 for the first year", amount: { gbp: 4000, usd: 5000, eur: 4500 }, duration: "once", months: 0 },
} as const;
async function xmasFreelancerCoupon(interval: "month" | "year"): Promise<string | null> {
  if (Date.now() >= XMAS_END) return null;
  const c = XMAS_FL[interval];
  try { const ex = await stripe("GET", `coupons/${c.id}`); if (ex?.valid) return ex.id; if (ex?.id) return null; } catch { /* not made yet */ }
  const pr = await stripe("GET", "prices", { lookup_keys: [`holdsy_freelancer_${interval}ly`], active: true });
  const products = [...new Set((pr.data ?? []).map((x: any) => x.product))];
  if (!products.length) return null; // never make a coupon that could land on another plan
  const made = await stripe("POST", "coupons", {
    id: c.id, name: c.name, amount_off: c.amount.gbp, currency: "gbp",
    currency_options: { usd: { amount_off: c.amount.usd }, eur: { amount_off: c.amount.eur } },
    duration: c.duration, ...(c.duration === "repeating" ? { duration_in_months: c.months } : {}),
    redeem_by: Math.floor(XMAS_END / 1000), applies_to: { products }, metadata: { offer: "xmas2026", plan: "freelancer" },
  });
  return made.id;
}
async function db(path: string, init: RequestInit = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json", ...(init.headers ?? {}) } });
  if (!res.ok) throw new Error(`db ${res.status}: ${await res.text()}`);
  const t = await res.text(); return t ? JSON.parse(t) : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Use POST" }, 405);
  if (!STRIPE_KEY) return json(req, { error: "Billing isn't switched on yet. Email hello@holdsy.app and we'll sort it." }, 503);
  try {
    // who's asking?
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${token}` } });
    if (!u.ok) return json(req, { error: "Please sign in again." }, 401);
    const user = await u.json();
    const body = await req.json().catch(() => ({}));
    const cid = String(body.company_id ?? "");
    if (!/^[0-9a-f-]{36}$/.test(cid)) return json(req, { error: "Unknown company" }, 400);
    const mem = await db(`company_members?company_id=eq.${cid}&user_id=eq.${user.id}&select=role`);
    if (!mem?.length || mem[0].role !== "owner") return json(req, { error: "Only the account owner can manage billing." }, 403);
    const co = (await db(`companies?id=eq.${cid}&select=id,name,currency,plan,subscription_status,trial_ends_at,stripe_customer_id,stripe_subscription_id,price_founding`))[0];
    if (!co) return json(req, { error: "Unknown company" }, 404);
    if (co.subscription_status === "comped") return json(req, { error: "This account is complimentary, so there's nothing to pay." }, 400);

    if (body.action === "portal") {
      if (!co.stripe_customer_id) return json(req, { error: "There's no billing set up yet. Choose a plan first." }, 400);
      const s = await portal(co);
      return json(req, { url: s.url });
    }

    if (body.action === "checkout") {
      const plan = String(body.plan), interval = body.interval === "year" ? "year" : "month";
      if (!["freelancer", "solo", "production"].includes(plan)) return json(req, { error: "Studio is set up with our team. Email hello@holdsy.app." }, 400);
      if (co.stripe_subscription_id && ["active", "trialing", "past_due"].includes(co.subscription_status)) {
        const s = await portal(co);
        return json(req, { url: s.url, portal: true });
      }
      // Founding price switched off 16 Dec 2026 (replaced by the Christmas offer). Existing founding subscriptions are untouched.
      const founding = false;
      let prices = founding ? await stripe("GET", "prices", { lookup_keys: ["holdsy_production_founding_monthly"], active: true }) : { data: [] };
      if (!prices.data?.length) prices = await stripe("GET", "prices", { lookup_keys: [`holdsy_${plan}_${interval}ly`], active: true });
      if (!prices.data?.length) return json(req, { error: "That plan isn't available right now." }, 400);
      if (co.plan !== plan && co.subscription_status === "trialing" && !co.stripe_subscription_id) await db(`companies?id=eq.${co.id}`, { method: "PATCH", body: JSON.stringify({ plan }) });
      let customer = co.stripe_customer_id;
      if (!customer) {
        const c = await stripe("POST", "customers", { email: user.email, name: co.name, metadata: { company_id: co.id } });
        customer = c.id;
        await db("rpc/billing_set_customer", { method: "POST", body: JSON.stringify({ p_company: co.id, p_customer: customer }) });
      }
      // Keep any trial days they have left (Stripe needs at least 48 hours).
      const trialEnd = co.trial_ends_at ? Math.floor(new Date(co.trial_ends_at).getTime() / 1000) : 0;
      // Christmas offer: half price for 12 months (monthly) or the first year (yearly), paid now, so no trial days are kept.
      let promo: string | null = null;
      let directCoupon: string | null = null;
      // Freelancer has its own Christmas coupons (the 50% ones only cover Solo and Production).
      if (plan === "freelancer") { try { directCoupon = await xmasFreelancerCoupon(interval); } catch (e) { console.error("xmas freelancer coupon", e); } }
      else if (interval === "month") { try { promo = await xmasPromo(); } catch (e) { console.error("xmas promo", e); } }
      else { try { directCoupon = await xmasYearCoupon(); } catch (e) { console.error("xmas year coupon", e); } }
      const keepTrial = !promo && !directCoupon && co.subscription_status === "trialing" && trialEnd > Date.now() / 1000 + 48 * 3600;
      const s = await stripe("POST", "checkout/sessions", {
        mode: "subscription", customer, client_reference_id: co.id,
        managed_payments: { enabled: false }, // Mobbr Ltd sells directly (not Stripe as merchant of record)
        currency: ["gbp", "usd", "eur"].includes(String(co.currency).toLowerCase()) ? String(co.currency).toLowerCase() : "gbp",
        line_items: [{ price: prices.data[0].id, quantity: 1 }],
        subscription_data: { metadata: { company_id: co.id, plan }, ...(keepTrial ? { trial_end: trialEnd } : {}) },
        metadata: { company_id: co.id, plan },
        // Yearly: no promo code box (17 Dec 2026, Kieran); the Christmas first-year coupon goes on by itself until 8 Jan.
        ...(promo ? { discounts: [{ promotion_code: promo }] } : directCoupon ? { discounts: [{ coupon: directCoupon }] } : interval === "year" ? {} : { allow_promotion_codes: true }), billing_address_collection: "required", tax_id_collection: { enabled: true },
        customer_update: { name: "auto", address: "auto" },
        success_url: body.from === "signup" ? `${APP_URL}/app.html#welcome` : `${APP_URL}/app.html#settings/billing-done`,
        cancel_url: body.from === "signup" ? `${APP_URL}/app.html#card` : `${APP_URL}/app.html#settings/billing-cancelled`,
      });
      return json(req, { url: s.url });
    }
    return json(req, { error: "Unknown action" }, 400);
  } catch (e) {
    console.error(e);
    return json(req, { error: String((e as Error).message || e) }, 500);
  }
});
