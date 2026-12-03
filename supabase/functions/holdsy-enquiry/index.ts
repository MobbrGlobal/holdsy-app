// Holdsy enquiry connector: lets a company's existing website form (or Zapier/Make/Wix/Squarespace
// form forwarding) send enquiries straight into Holdsy.
// POST https://<project>.supabase.co/functions/v1/holdsy-enquiry?k=<enquiry_key>
// Accepts JSON or normal form posts. Field names are matched loosely (name, email, phone, message…).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, GET, OPTIONS" };
const SOURCES = ["Instagram", "Facebook", "TikTok", "LinkedIn", "Google", "Word of mouth", "Returning client", "Recommended by crew", "Event or festival", "Other"];

function flat(o: any, out: Record<string, string> = {}, pre = ""): Record<string, string> {
  if (o == null) return out;
  if (Array.isArray(o)) { o.forEach((v, i) => flat(v, out, pre + i + "_")); return out; }
  if (typeof o === "object") {
    // Common "fields: [{label/name, value}]" shapes from form builders
    if ((o.name || o.label || o.title || o.key) && ("value" in o) && typeof o.value !== "object") { out[String(o.name || o.label || o.title || o.key)] = String(o.value ?? ""); return out; }
    for (const [k, v] of Object.entries(o)) { if (v != null && typeof v === "object") flat(v, out, pre ? pre + k + "_" : k + "_"); else out[pre + k] = String(v ?? ""); }
    return out;
  }
  out[pre.replace(/_$/, "") || "value"] = String(o); return out;
}
function norm(k: string) { return k.toLowerCase().replace(/[^a-z]/g, ""); }
function pick(f: Record<string, string>, tests: RegExp[], avoid?: RegExp): string {
  for (const t of tests) for (const [k, v] of Object.entries(f)) { const n = norm(k); if (t.test(n) && (!avoid || !avoid.test(n)) && v && v.trim()) return v.trim(); }
  return "";
}
function guessSource(s: string): string {
  const x = s.toLowerCase();
  if (!x) return "";
  for (const o of SOURCES) if (x === o.toLowerCase()) return o;
  if (/insta|\big\b/.test(x)) return "Instagram"; if (/facebook|\bfb\b|meta/.test(x)) return "Facebook"; if (/tiktok/.test(x)) return "TikTok";
  if (/linkedin/.test(x)) return "LinkedIn"; if (/google|search|seo/.test(x)) return "Google"; if (/word|friend|colleague|referr|recommend/.test(x)) return "Word of mouth";
  if (/before|returning|again|existing/.test(x)) return "Returning client"; if (/event|festival|show|expo/.test(x)) return "Event or festival";
  return "Other";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = new URL(req.url);
  if (req.method === "GET") return new Response(JSON.stringify({ ok: true, service: "holdsy-enquiry" }), { headers: { ...cors, "Content-Type": "application/json" } });
  if (req.method !== "POST") return new Response("POST only", { status: 405, headers: cors });
  try {
    const ct = req.headers.get("content-type") ?? "";
    let raw: any = {};
    if (ct.includes("application/json")) raw = await req.json().catch(() => ({}));
    else if (ct.includes("form")) { const fd = await req.formData(); raw = {}; for (const [k, v] of fd.entries()) if (typeof v === "string") raw[k] = v; }
    else { const t = await req.text(); try { raw = JSON.parse(t); } catch { raw = Object.fromEntries(new URLSearchParams(t)); } }
    const f = flat(raw);
    const key = url.searchParams.get("k") || f["holdsy_key"] || f["k"] || "";
    if (!UUID.test(key)) return new Response(JSON.stringify({ ok: false, error: "Missing or wrong Holdsy key (?k=...)" }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });

    let name = pick(f, [/^(full)?name$/, /yourname/, /contactname/, /^name/], /company|business|org|project|file/);
    const first = pick(f, [/firstname|forename|givenname/]), last = pick(f, [/lastname|surname|familyname/]);
    if (!name && (first || last)) name = [first, last].filter(Boolean).join(" ");
    const email = pick(f, [/^e?mail$/, /emailaddress/, /email/, /replyto/]);
    if (!name && email) name = email.split("@")[0].replace(/[._-]+/g, " ");
    const body = {
      p_key: key, p_name: name, p_email: email,
      p_phone: pick(f, [/phone|mobile|tel|whatsapp/]),
      p_org: pick(f, [/company|business|organi[sz]ation|brand|agency/]),
      p_project: pick(f, [/projecttype|typeofproject|service|enquirytype|inquirytype|category/]),
      p_dates: pick(f, [/date|when|shoot/], /created|submitted|time/),
      p_budget: pick(f, [/budget|price|spend/]),
      p_message: pick(f, [/message|enquiry|inquiry|details|description|project|comments?|notes?|brief|tellus|body/], /type|email|name/),
      p_source: guessSource(pick(f, [/hear|found|source|referral|howdid/], /utm/)) || guessSource(f["utm_source"] || ""),
      p_source_other: pick(f, [/hear|found|source|referral|howdid/], /utm/),
      p_hp: pick(f, [/^website$/, /honeypot|botfield|_gotcha/]),
      p_tracking: { page: f["page"] || req.headers.get("referer") || "", referrer: f["referrer"] || "", utm_source: f["utm_source"] || "", utm_medium: f["utm_medium"] || "", utm_campaign: f["utm_campaign"] || "", form: "connected" },
      p_via: "connected",
    };
    if (body.p_source && body.p_source !== "Other") body.p_source_other = "";
    // Don't treat the whole message as a 'source' answer
    const { data, error } = await admin.rpc("submit_enquiry", body);
    if (error) throw error;
    const ok = (data as any)?.ok;
    // Plain HTML form posts: send the visitor somewhere friendly
    const back = f["redirect"] || f["_next"] || f["thanks"] || "";
    if (ct.includes("form") || ct === "") {
      const dest = /^https?:\/\//i.test(back) ? back : `https://holdsy.app/enquire.html?k=${key}&sent=${ok ? 1 : 0}`;
      return new Response(null, { status: 303, headers: { ...cors, Location: dest } });
    }
    return new Response(JSON.stringify(data), { status: ok ? 200 : 400, headers: { ...cors, "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ ok: false, error: "Something went wrong" }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
  }
});
