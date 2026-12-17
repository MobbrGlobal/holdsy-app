// Public enquiry form for a production company: /enquire.html?k=<enquiry_key>
import { sb, esc, friendly } from "/js/sb.js";
import { applyBrand } from "/js/brand.js";
var box = document.getElementById("r");
var QS = new URLSearchParams(location.search), key = QS.get("k") || "", EMBED = QS.get("embed") === "1";
if (EMBED) document.body.classList.add("embed");
if (/^[0-9a-f-]{36}$/i.test(key)) applyBrand("enquiry", key);
// Where the visitor came from, passed in by embed.js (or read from this page's own link when shared directly)
var TRACK = { page: QS.get("src_page") || "", referrer: QS.get("src_ref") || (EMBED ? "" : document.referrer || "") };
["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach(function (k) { if (QS.get(k)) TRACK[k] = QS.get(k); });
function detect() {
  var u = (TRACK.utm_source || "").toLowerCase(), m = (TRACK.utm_medium || "").toLowerCase(), r = "";
  try { r = TRACK.referrer ? new URL(TRACK.referrer).hostname.toLowerCase() : ""; } catch (e) { r = ""; }
  var x = u + " " + r;
  if (/instagram|\big\b/.test(x)) return "Instagram"; if (/facebook|fb\.|\bfb\b|meta/.test(x)) return "Facebook"; if (/tiktok/.test(x)) return "TikTok";
  if (/linkedin|lnkd/.test(x)) return "LinkedIn"; if (/google|bing|duckduckgo|ecosia|yahoo/.test(x) || /cpc|organic|search/.test(m)) return "Google";
  return "";
}
var AUTO = detect(); if (AUTO) TRACK.detected = AUTO;
function tellHeight() { if (EMBED && window.parent !== window) window.parent.postMessage({ holdsy: "height", h: Math.ceil(document.body.getBoundingClientRect().height) + 12 }, "*"); }
if (EMBED && window.ResizeObserver) new ResizeObserver(tellHeight).observe(document.body);
var SOURCES = ["Instagram", "Facebook", "TikTok", "LinkedIn", "Google", "Word of mouth", "Returning client", "Recommended by crew", "Event or festival", "Other"];
function head(c) { return (c.company_logo ? '<img src="' + esc(c.company_logo) + '" alt="" style="max-height:48px;max-width:180px;margin-bottom:8px">' : "") + '<h1 style="font-size:26px;margin:0 0 4px">' + esc(c.company_name) + "</h1>"; }
function foot() { return '<p class="small muted" style="text-align:center;margin-top:18px">Sent securely with <a href="https://holdsy.app" class="link" target="_blank" rel="noopener">holdsy</a> · <a class="link" href="/privacy.html" target="_blank">Privacy</a></p>'; }
async function boot() {
  if (!/^[0-9a-f-]{36}$/i.test(key)) throw new Error("bad");
  var r = await sb.rpc("get_enquiry_form", { p_key: key }); if (r.error) throw r.error;
  var c = r.data; if (!c) { box.innerHTML = '<h1 style="font-size:22px">This form isn\'t available</h1><p class="muted">The link may be old. Please contact the company directly.</p>' + foot(); return; }
  document.title = "Start a project with " + c.company_name;
  box.innerHTML = head(c) + '<p class="muted" style="margin-top:0">Tell us about your project and we\'ll get back to you.</p>' +
    '<form id="f" novalidate><div class="f"><label>Your name<input name="name" required autocomplete="name"></label><label>Company <span class="muted" style="font-weight:400">(optional)</span><input name="org" autocomplete="organization"></label>' +
    '<label>Email<input name="email" type="email" autocomplete="email"></label><label>Phone <span class="muted" style="font-weight:400">(optional)</span><input name="phone" type="tel" autocomplete="tel"></label>' +
    '<label>Type of project<select name="project"><option value="">Choose…</option>' + ["Commercial", "Branded content", "Corporate film", "Music video", "Documentary", "TV", "Film", "Photography", "Event", "Social content", "Other"].map(function (x) { return "<option>" + x + "</option>"; }).join("") + '</select></label><label>Dates <span class="muted" style="font-weight:400">(if you know)</span><input name="dates" placeholder="e.g. mid March"></label>' +
    '<label class="full">Budget <span class="muted" style="font-weight:400">(optional)</span><input name="budget" placeholder="e.g. £5–10k"></label>' +
    '<label class="full">Tell us about it<textarea name="msg" style="min-height:110px" placeholder="What you\'re making, where, and anything else that helps"></textarea></label>' +
    '<label class="full">How did you hear about us?<select name="source"><option value="">Choose…</option>' + SOURCES.map(function (x) { return "<option>" + x + "</option>"; }).join("") + '</select></label>' +
    '<label class="full" id="oth" hidden>Where? <input name="other" maxlength="120"></label>' +
    '<label class="hp" aria-hidden="true">Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div><p class="err"></p><button class="btn" style="width:100%">Send enquiry</button></form>' + foot();
  var f = document.getElementById("f");
  if (AUTO) { f.elements.source.value = AUTO; }
  if (QS.get("sent")) { box.innerHTML = head(c) + '<div class="empty" style="padding:28px 0"><div class="big">' + (QS.get("sent") === "1" ? "✓" : "!") + "</div><b>" + (QS.get("sent") === "1" ? "Thanks, your enquiry has been sent." : "That didn't send.") + "</b><br>" + (QS.get("sent") === "1" ? "We'll be in touch soon." : "Please try again, or contact us directly.") + "</div>" + foot(); tellHeight(); return; }
  f.elements.source.addEventListener("change", function () { document.getElementById("oth").hidden = f.elements.source.value !== "Other"; });
  f.addEventListener("submit", async function (e) {
    e.preventDefault(); var el = f.elements, err = f.querySelector(".err"), b = f.querySelector(".btn"); err.textContent = "";
    if (!el.name.value.trim()) { err.textContent = "Please add your name."; return; }
    if (!el.email.value.trim() && !el.phone.value.trim()) { err.textContent = "Please add an email or phone number so we can reply."; return; }
    if (!el.source.value) { err.textContent = "Please tell us how you heard about us."; return; }
    b.disabled = true;
    try {
      var res = await sb.rpc("submit_enquiry", { p_key: key, p_name: el.name.value, p_email: el.email.value, p_phone: el.phone.value, p_org: el.org.value, p_project: el.project.value, p_dates: el.dates.value, p_budget: el.budget.value, p_message: el.msg.value, p_source: el.source.value, p_source_other: el.other.value, p_hp: el.website.value, p_tracking: TRACK, p_via: EMBED ? "website" : "form" });
      if (res.error) throw res.error;
      if (!res.data.ok) { err.textContent = res.data.error || "That didn't send. Please try again."; b.disabled = false; return; }
      setTimeout(tellHeight, 50);
      box.innerHTML = head(c) + '<div class="empty" style="padding:28px 0"><div class="big">✓</div><b>Thanks, ' + esc(el.name.value.trim().split(/\s+/)[0]) + "!</b><br>Your enquiry has been sent. We'll be in touch soon.</div>" + foot();
    } catch (x) { err.textContent = friendly(x); b.disabled = false; }
  });
}
boot().catch(function () { box.innerHTML = '<h1 style="font-size:22px">This form isn\'t available</h1><p class="muted">Please check the link, or contact the company directly.</p>' + foot(); });
