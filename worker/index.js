// holdsy.app Worker: serves the static site, and receives enquiry emails.
// Each Production/Studio company has an address like enquiries.<name>-<code>@holdsy.app.
// Cloudflare Email Routing sends those emails here; we read them and add an enquiry in Holdsy.
import PostalMime from "./vendor/postal-mime/postal-mime.js";

const SB_URL = "https://hiudnsbslwwesqlpmqhy.supabase.co";
const SB_KEY = "sb_publishable_ig8TZf7qr4oxSKlYFk45Gg_n5CSWGXo"; // public key; the function it calls is public and rate-limited
const ADDR = /^enquiries\.(?:[a-z0-9-]*-)?([a-z0-9]{6})@holdsy\.app$/;

export function stripHtml(h) {
  return String(h || "").replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|tr|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ").replace(/\n\s*\n\s*\n+/g, "\n\n").trim();
}

// If a team member forwarded the client's email, find the original sender in the forwarded block.
export function originalSender(text) {
  const t = String(text || "");
  const block = t.search(/-{2,}\s*Forwarded message\s*-{2,}|Begin forwarded message:|-{3,}\s*Original Message\s*-{3,}|^_{5,}\s*$/im);
  if (block < 0) return null;
  const after = t.slice(block, block + 1500);
  const m = after.match(/^\s*\*?From:\*?\s*(?:"?([^"<\n]*?)"?\s*)?<?([^\s<>@"]+@[^\s<>"]+\.[^\s<>"]+)>?/im);
  if (!m) return null;
  const bodyStart = after.search(/\n\s*\n/);
  const body = bodyStart > -1 ? (after.slice(bodyStart).trim() + t.slice(block + 1500)).trim() : "";
  const subj = (after.match(/^\s*\*?Subject:\*?\s*(.+)$/im) || [])[1] || "";
  return { name: (m[1] || "").trim().replace(/^["']|["']$/g, ""), email: m[2].toLowerCase(), body, subject: subj.trim() };
}

export async function handleEmail(raw, to, envelopeFrom, post) {
  const m = String(to || "").toLowerCase().match(ADDR);
  if (!m) return { action: "not-ours" };
  const email = await PostalMime.parse(raw);
  const hdr = (n) => ((email.headers || []).find((x) => x.key === n) || {}).value || "";
  const fromAddr = ((email.from && email.from.address) || envelopeFrom || "").toLowerCase();
  const subject = (email.subject || "").trim();
  let kind = "enquiry";
  if (/forwarding-noreply@google\.com$/.test(fromAddr) || /forwarding confirmation/i.test(subject)) kind = "forwarding_check";
  else if (/^auto-(replied|generated)/i.test(hdr("auto-submitted")) || hdr("list-unsubscribe") || /^(mailer-daemon|postmaster)@/.test(fromAddr) || /^(out of office|automatic reply|auto(matic)?[- ]?reply)/i.test(subject)) return { action: "ignored" };
  let text = (email.text || stripHtml(email.html) || "").replace(/\r/g, "");
  let name = (email.from && email.from.name) || "", addr = fromAddr, subj = subject.replace(/^((fwd?|fw|re)\s*:\s*)+/gi, "");
  const orig = kind === "enquiry" ? originalSender(text) : null;
  if (orig) { name = orig.name; addr = orig.email; text = orig.body || text; if (orig.subject) subj = orig.subject.replace(/^((fwd?|fw|re)\s*:\s*)+/gi, ""); }
  text = text.split(/\n(?:--\s*\n|Sent from my (?:iPhone|Android|phone))/i)[0].trim();
  const payload = { p_code: m[1], p_from_name: name.slice(0, 120), p_from_email: addr.slice(0, 200), p_subject: subj.slice(0, 200), p_text: text.slice(0, 8000), p_kind: kind };
  const res = await post(payload);
  return { action: kind, payload, res };
}

async function postToHoldsy(payload) {
  const r = await fetch(SB_URL + "/rest/v1/rpc/submit_email_enquiry", { method: "POST", headers: { apikey: SB_KEY, "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  return { status: r.status, body: await r.text() };
}

export default {
  async fetch(request, env) { return env.ASSETS.fetch(request); },
  async email(message, env) {
    try {
      if (message.rawSize > 8 * 1024 * 1024) { message.setReject("Message too large"); return; }
      const raw = await new Response(message.raw).arrayBuffer();
      const out = await handleEmail(raw, message.to, message.from, postToHoldsy);
      if (out.action === "not-ours") {
        if (env.FORWARD_TO) { await message.forward(env.FORWARD_TO); return; }
        message.setReject("Unknown address");
        return;
      }
      if (out.res && out.res.status >= 300) console.log("holdsy enquiry not saved", out.res.status, out.res.body);
      if (out.res && /unknown address/.test(out.res.body || "")) message.setReject("Unknown address");
    } catch (e) {
      console.log("email handler error", String(e && e.stack || e));
    }
  },
};
