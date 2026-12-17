// Holdsy Stripe webhook: keeps each company's plan and subscription status in step with Stripe.
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SECRET = Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "";
const STRIPE_KEY = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const FROM_EMAIL = Deno.env.get("FROM_EMAIL") ?? "bookings@mail.holdsy.app";
const NOTIFY_TO = Deno.env.get("ADMIN_NOTIFY_EMAIL") ?? "hello@holdsy.app";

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
async function apply(sub: any) {
  const item = sub.items?.data?.[0] ?? {};
  const price = item.price ?? {};
  const plan = (String(price.lookup_key ?? "").match(/^holdsy_(freelancer|solo|production|studio)_/) ?? [])[1] ?? price.metadata?.plan ?? sub.metadata?.plan ?? null;
  // An ended subscription stops at the moment it ended, not at the end of the period it was in.
  const end = (sub.status === "canceled" && sub.ended_at) ? sub.ended_at : (item.current_period_end ?? sub.current_period_end ?? sub.trial_end ?? null);
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/billing_apply`, {
    method: "POST", headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_customer: sub.customer, p_company: sub.metadata?.company_id ?? null, p_subscription: sub.id, p_status: sub.status, p_plan: plan,
      p_interval: price.recurring?.interval ?? null, p_period_end: end ? new Date(end * 1000).toISOString() : null, p_cancel_at_end: !!sub.cancel_at_period_end }),
  });
  if (!res.ok) throw new Error(`billing_apply ${res.status}: ${await res.text()}`);
  // Remember whether they're on the founding price (used in trial emails).
  if (sub.customer && price.lookup_key) await fetch(`${SUPABASE_URL}/rest/v1/companies?stripe_customer_id=eq.${encodeURIComponent(sub.customer)}`, { method: "PATCH", headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ price_founding: String(price.lookup_key).includes("_founding_") }) });
  // A founding place counts once the first payment has gone through.
  if (String(price.lookup_key ?? "").includes("_founding_") && sub.status === "active") {
    await fetch(`${SUPABASE_URL}/rest/v1/rpc/billing_mark_founding`, { method: "POST", headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ p_customer: sub.customer, p_founding: true }) });
  }
}

// Tell the Holdsy team when someone starts a trial or cancels. Never blocks the webhook.
async function notifyTeam(ev: any) {
  try {
    const sub = ev.data?.object ?? {}, prev = ev.data?.previous_attributes ?? {};
    let kind = "";
    if (ev.type === "customer.subscription.created") kind = "start";
    else if (ev.type === "customer.subscription.deleted") kind = "ended";
    else if (ev.type === "customer.subscription.updated" && sub.cancel_at_period_end && prev.cancel_at_period_end === false) kind = "cancel";
    else if (ev.type === "customer.subscription.updated" && prev.status === "trialing" && sub.status === "active") kind = "paid";
    if (!kind || !RESEND_API_KEY) return;
    const H = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` };
    const co = (await (await fetch(`${SUPABASE_URL}/rest/v1/companies?stripe_customer_id=eq.${encodeURIComponent(sub.customer)}&select=id,name,plan,currency`, { headers: H })).json())?.[0] ?? {};
    const owner = co.id ? (await (await fetch(`${SUPABASE_URL}/rest/v1/company_members?company_id=eq.${co.id}&role=eq.owner&select=name,email`, { headers: H })).json())?.[0] ?? {} : {};
    const left = await (await fetch(`${SUPABASE_URL}/rest/v1/rpc/founding_left`, { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: "{}" })).json().catch(() => "?");
    const price = sub.items?.data?.[0]?.price ?? {}, founding = String(price.lookup_key ?? "").includes("_founding_");
    const amount = ((sub.items?.data?.[0]?.price?.unit_amount ?? 0) / 100).toFixed(0), cur = String(sub.currency ?? "gbp").toUpperCase();
    const sym = cur === "USD" ? "$" : cur === "EUR" ? "€" : "£";
    const plan = co.plan === "freelancer" ? "Freelancer" : co.plan === "solo" ? "Solo PM" : co.plan === "studio" ? "Studio" : "Production company";
    const ends = sub.trial_end ? new Date(sub.trial_end * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long" }) : "";
    const title = { start: `New trial: ${co.name ?? "a company"}`, cancel: `Cancelled: ${co.name ?? "a company"}`, ended: `Subscription ended: ${co.name ?? "a company"}`, paid: `First payment: ${co.name ?? "a company"}` }[kind]!;
    const lines = [
      `Company: ${co.name ?? "unknown"}`,
      `Owner: ${owner.name ?? ""} ${owner.email ? "<" + owner.email + ">" : ""}`.trim(),
      `Plan: ${plan}${founding ? " (founding price)" : ""} · ${sym}${amount}/month`,
      kind === "start" && ends ? `Trial ends: ${ends}` : "",
      `Founding places left: ${left}`,
    ].filter(Boolean);
    const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#101010"><p style="font-size:18px;font-weight:bold;margin:0 0 10px">${title.replace(/</g, "&lt;")}</p>${lines.map((l) => `<div>${l.replace(/</g, "&lt;")}</div>`).join("")}<p style="margin-top:16px"><a href="https://holdsy.app/app.html#admin" style="color:#0B6B43">Open the Holdsy admin view</a></p></div>`;
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": `holdsy-team-${ev.id}` },
      body: JSON.stringify({ from: `Holdsy <${FROM_EMAIL}>`, to: [NOTIFY_TO], subject: title, html, text: [title, "", ...lines, "", "https://holdsy.app/app.html#admin"].join("\n"), tags: [{ name: "kind", value: "team_" + kind }] }),
    });
  } catch (e) { console.error("notifyTeam", e); }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  const raw = await req.text();
  if (!SECRET || !(await verify(raw, req.headers.get("stripe-signature") ?? "", SECRET))) return new Response("bad signature", { status: 400 });
  const ev = JSON.parse(raw);
  try {
    const o = ev.data?.object ?? {};
    if (ev.type.startsWith("customer.subscription.")) { await apply(o); await notifyTeam(ev); }
    else if (ev.type === "checkout.session.completed" && o.subscription && STRIPE_KEY) {
      const r = await fetch(`https://api.stripe.com/v1/subscriptions/${o.subscription}`, { headers: { Authorization: `Bearer ${STRIPE_KEY}`, "Stripe-Version": "2024-06-20" } });
      if (r.ok) await apply(await r.json());
    }
    return new Response(JSON.stringify({ received: true }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error(ev.type, e);
    return new Response("error", { status: 500 }); // Stripe retries
  }
});
