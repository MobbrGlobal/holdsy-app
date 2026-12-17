// Holdsy in-app support assistant: answers how-to and troubleshooting questions with Claude,
// logs every conversation, and can hand a conversation to the Holdsy team by email.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { getKB } from "./kb.ts";

const MODEL = Deno.env.get("SUPPORT_MODEL") ?? "claude-haiku-5-5";
const DAILY_LIMIT = Number(Deno.env.get("SUPPORT_DAILY_LIMIT") ?? "40");
const SUPPORT_EMAIL = Deno.env.get("SUPPORT_EMAIL") ?? "hello@mobbr.co";
const FROM_EMAIL = Deno.env.get("SUPPORT_FROM_EMAIL") ?? "Holdsy support <support@mail.holdsy.app>";
const ALLOWED = ["https://holdsy.app", "https://www.holdsy.app", "https://holdsy-app.wispy-darkness-c4d0.workers.dev", "http://localhost:8765"];

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

function cors(req: Request) {
  const o = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED.includes(o) ? o : ALLOWED[0],
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
const clip = (s: unknown, n: number) => String(s ?? "").slice(0, n);
const escHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const PLAN: Record<string, string> = { freelancer: "Freelancer", solo: "Solo PM", production: "Production company", studio: "Studio" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "POST only" }, 405);
  try {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: ud, error: ue } = await admin.auth.getUser(token);
    if (ue || !ud?.user) return json(req, { error: "Please sign in again." }, 401);
    const user = ud.user;
    const body = await req.json().catch(() => ({}));
    const action = body.action === "escalate" ? "escalate" : "chat";
    const page = clip(body.page, 60);
    const companyId = typeof body.company_id === "string" ? body.company_id : null;

    // Company context (only if they're really a member)
    let ctx = "The user hasn't set up a company yet.", company: any = null, role = "";
    if (companyId) {
      const { data: m } = await admin.from("company_members").select("role").eq("company_id", companyId).eq("user_id", user.id).maybeSingle();
      if (m) {
        role = m.role;
        const [{ data: c }, crew, jobs, live, members] = await Promise.all([
          admin.from("companies").select("name, plan, subscription_status, trial_ends_at, currency").eq("id", companyId).single(),
          admin.from("crew").select("id", { count: "exact", head: true }).eq("company_id", companyId),
          admin.from("jobs").select("id", { count: "exact", head: true }).eq("company_id", companyId),
          admin.from("jobs").select("id", { count: "exact", head: true }).eq("company_id", companyId).eq("status", "live"),
          admin.from("company_members").select("user_id", { count: "exact", head: true }).eq("company_id", companyId),
        ]);
        company = c;
        const days = c?.trial_ends_at ? Math.ceil((new Date(c.trial_ends_at).getTime() - Date.now()) / 864e5) : null;
        ctx = `Company: ${c?.name}. Plan: ${PLAN[c?.plan] ?? c?.plan} (${c?.subscription_status === "trialing" ? `free trial, ${days} days left` : c?.subscription_status}). Currency: ${c?.currency}. ` +
          `The user is the ${role === "owner" ? "owner" : "a team member (booker), not the owner"}. Crew on list: ${crew.count ?? 0}. Jobs: ${jobs.count ?? 0} (${live.count ?? 0} live). Team logins in use: ${members.count ?? 0}.`;
      }
    }

    if (action === "escalate") {
      const transcript = (Array.isArray(body.messages) ? body.messages : []).slice(-30).map((m: any) => ({ role: m.role === "assistant" ? "assistant" : "user", content: clip(m.content, 4000) }));
      const note = clip(body.note, 2000);
      const { data: t } = await admin.from("support_tickets").insert({ user_id: user.id, company_id: company ? companyId : null, email: user.email, note, transcript, page }).select("id").single();
      let emailed = false, err = "";
      const key = Deno.env.get("RESEND_API_KEY");
      if (key) {
        const html = `<p><b>${escHtml(user.email ?? "")}</b> (${escHtml(company?.name ?? "no company")}, ${escHtml(PLAN[company?.plan] ?? "")}, ${escHtml(role || "no role")}) asked for help from the <b>${escHtml(page || "app")}</b> screen.</p>` +
          (note ? `<p><b>Their note:</b> ${escHtml(note)}</p>` : "") +
          `<hr>` + transcript.map((m: any) => `<p><b>${m.role === "user" ? "Them" : "Assistant"}:</b><br>${escHtml(m.content).replace(/\n/g, "<br>")}</p>`).join("") +
          `<p style="color:#777">Ticket ${t?.id}. Reply to this email to answer them directly.</p>`;
        const r = await fetch("https://api.resend.com/emails", {
          method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: FROM_EMAIL, to: [SUPPORT_EMAIL], reply_to: user.email, subject: `Holdsy help: ${company?.name ?? user.email}`, html }),
        });
        emailed = r.ok; if (!r.ok) err = clip(await r.text(), 500);
      } else err = "RESEND_API_KEY not set";
      if (t?.id) await admin.from("support_tickets").update({ emailed, email_error: err || null }).eq("id", t.id);
      return json(req, { ok: true, emailed });
    }

    // Chat
    const msgs = (Array.isArray(body.messages) ? body.messages : [])
      .filter((m: any) => m && typeof m.content === "string" && m.content.trim())
      .slice(-12).map((m: any) => ({ role: m.role === "assistant" ? "assistant" : "user", content: clip(m.content, 2000) }));
    while (msgs.length && msgs[0].role !== "user") msgs.shift();
    if (!msgs.length || msgs[msgs.length - 1].role !== "user") return json(req, { error: "Ask a question first." }, 400);
    const question = msgs[msgs.length - 1].content;

    const since = new Date(Date.now() - 864e5).toISOString();
    const { count } = await admin.from("support_messages").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("role", "user").gte("created_at", since);
    if ((count ?? 0) >= DAILY_LIMIT) {
      return json(req, { reply: "You've asked a lot today, so I've paused for now. Tap \"Send this to the Holdsy team\" and a real person will get back to you.", limited: true });
    }
    await admin.from("support_messages").insert({ user_id: user.id, company_id: company ? companyId : null, role: "user", content: question, page });

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) {
      const reply = "The help assistant isn't switched on yet. Tap \"Send this to the Holdsy team\" below and a real person will reply by email.";
      return json(req, { reply, offline: true });
    }

    const system = `You are the Holdsy help assistant, inside the Holdsy web app. Help the signed-in user with how-to questions and technical problems.

Rules:
- Use only the facts in HOLDSY KNOWLEDGE below. If something isn't covered, or it's in "Not available yet", say so plainly and offer to pass it to the Holdsy team (they can tap "Send this to the Holdsy team" under the chat). Never invent features, buttons, prices, dates or policies.
- Write in UK English, friendly and plain, like a helpful person at a small company. Short answers: a sentence or two, or a few numbered steps naming the exact buttons. No headings. Use **bold** sparingly for button names.
- You can't see or change their data and can't take actions for them. Never ask for passwords or card details.
- For billing, refunds, account deletion, legal or data requests, bugs you can't explain, or if they're frustrated, suggest sending the conversation to the team.
- Stay on Holdsy and crew booking. Politely decline unrelated requests.

What you know about this user right now: ${ctx} They're on the "${page || "unknown"}" screen.

HOLDSY KNOWLEDGE
${await getKB()}`;

    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL, max_tokens: 700, system, messages: msgs }),
    });
    if (!r.ok) {
      console.error("anthropic", r.status, clip(await r.text(), 500));
      return json(req, { reply: "Sorry, I couldn't answer just now. Try again in a minute, or tap \"Send this to the Holdsy team\".", error: true });
    }
    const out = await r.json();
    const reply = (out.content ?? []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("\n").trim() || "Sorry, I didn't catch that. Could you ask another way?";
    await admin.from("support_messages").insert({ user_id: user.id, company_id: company ? companyId : null, role: "assistant", content: reply, page });
    return json(req, { reply });
  } catch (e) {
    console.error(e);
    return json(req, { reply: "Something went wrong on our side. Tap \"Send this to the Holdsy team\" and we'll pick it up.", error: true }, 200);
  }
});
