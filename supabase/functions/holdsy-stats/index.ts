// Holdsy stats: fills views, likes and comments on published Creator content from the platforms' public numbers.
//   POST { action: "refresh", company_id }  member, from the app  → that company's content + media kit followers
//   POST { action: "all" }                  daily cron (pg_cron → stats_kick) → every company
// YouTube only for now (public Data API, needs YOUTUBE_API_KEY). Instagram and TikTok need the creator to
// connect their own account through Meta / TikTok apps, which aren't approved yet, so they stay typed in.
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const YT_KEY = Deno.env.get("YOUTUBE_API_KEY") ?? "";
const ORIGINS = ["https://holdsy.app", "https://www.holdsy.app", "http://localhost:8765"];

function cors(req: Request) {
  const o = req.headers.get("origin") ?? "";
  return { "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0], "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" };
}
function json(req: Request, body: unknown, status = 200) { return new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } }); }
async function db(path: string, init: RequestInit = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json", Prefer: "return=minimal", ...(init.headers ?? {}) } });
  if (!res.ok) throw new Error(`db ${res.status}: ${await res.text()}`);
  const t = await res.text(); return t ? JSON.parse(t) : null;
}
async function member(req: Request, cid: string) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${token}` } });
  if (!u.ok) return null;
  const user = await u.json();
  const m = await db(`company_members?company_id=eq.${cid}&user_id=eq.${user.id}&select=role`);
  return m && m[0] ? { user, role: m[0].role } : null;
}

// youtube.com/watch?v=ID, youtu.be/ID, youtube.com/shorts/ID, /live/ID, /embed/ID
export function ytId(url: string): string | null {
  try {
    const u = new URL(url);
    const h = u.hostname.replace(/^(www|m|music)\./, "");
    let id = "";
    if (h === "youtu.be") id = u.pathname.slice(1).split("/")[0];
    else if (h === "youtube.com") id = u.searchParams.get("v") || (u.pathname.match(/^\/(shorts|live|embed)\/([^/?#]+)/) || [])[2] || "";
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch (_) { return null; }
}
export function ytHandle(x: { handle?: string; url?: string }): string | null {
  const m = String(x.url || "").match(/youtube\.com\/@([A-Za-z0-9._-]{3,30})/i) || String(x.handle || "").match(/^@?([A-Za-z0-9._-]{3,30})$/);
  return m ? m[1] : null;
}

async function refresh(cid: string | null) {
  const filter = cid ? `&company_id=eq.${cid}` : "";
  const items = (await db(`content_items?select=id,published_url&stage=eq.published&published_url=ilike.*youtu*${filter}`, { headers: { Prefer: "return=representation" } })) ?? [];
  const byId = new Map<string, string[]>();
  for (const i of items) { const v = ytId(i.published_url); if (v) byId.set(v, [...(byId.get(v) ?? []), i.id]); }
  const ids = [...byId.keys()];
  let updated = 0;
  for (let k = 0; k < ids.length; k += 50) {
    const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${ids.slice(k, k + 50).join(",")}&key=${YT_KEY}`);
    if (!r.ok) throw new Error(`YouTube ${r.status}`);
    for (const v of (await r.json()).items ?? []) {
      const s = v.statistics ?? {}, n = (x: unknown) => (x == null || x === "" ? null : Math.max(0, Math.round(Number(x)) || 0));
      const patch = { views: n(s.viewCount), likes: n(s.likeCount), comments: n(s.commentCount), stats_at: new Date().toISOString() };
      for (const rowId of byId.get(v.id) ?? []) { await db(`content_items?id=eq.${rowId}`, { method: "PATCH", body: JSON.stringify(patch) }); updated++; }
    }
  }
  // Media kit: subscriber counts for YouTube channels (only where the channel shows them publicly)
  let kits = 0;
  const ks = (await db(`media_kits?select=company_id,channels${filter}`, { headers: { Prefer: "return=representation" } })) ?? [];
  for (const kit of ks) {
    let changed = false;
    const chs = Array.isArray(kit.channels) ? kit.channels : [];
    for (const ch of chs) {
      if (ch?.channel !== "youtube") continue;
      const h = ytHandle(ch); if (!h) continue;
      const r = await fetch(`https://www.googleapis.com/youtube/v3/channels?part=statistics&forHandle=${encodeURIComponent("@" + h)}&key=${YT_KEY}`);
      if (!r.ok) continue;
      const st = (await r.json()).items?.[0]?.statistics;
      if (st && !st.hiddenSubscriberCount && st.subscriberCount) { ch.followers = Number(st.subscriberCount); ch.auto = true; changed = true; }
    }
    if (changed) { await db(`media_kits?company_id=eq.${kit.company_id}`, { method: "PATCH", body: JSON.stringify({ channels: chs }) }); kits++; }
  }
  return { videos: ids.length, updated, kits };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Use POST" }, 405);
  if (!YT_KEY) return json(req, { error: "Automatic stats aren't switched on yet. Type your numbers in for now." }, 503);
  try {
    const body = await req.json().catch(() => ({}));
    if (body.action === "all") return json(req, { ok: true, ...(await refresh(null)) });
    const cid = String(body.company_id ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(cid)) return json(req, { error: "Missing company." }, 400);
    if (!(await member(req, cid))) return json(req, { error: "Please sign in again." }, 401);
    return json(req, { ok: true, ...(await refresh(cid)) });
  } catch (e) {
    console.log("stats", String(e));
    return json(req, { error: "Couldn't fetch stats right now. Try again later." }, 502);
  }
});
