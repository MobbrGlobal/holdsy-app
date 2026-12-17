// Holdsy app: sign in, your company, crew list, jobs, and the booking engine that asks crew for you.
// All data access goes through Supabase with row-level security; the engine runs on the server every minute.
import { sb, esc, money, dates, first, initials, ago, friendly, setCountry, isUS, locale, w } from "/js/sb.js";
import { ARTICLES, HELP_CATS, searchHelp, helpMd } from "/js/help.js";
import { cvToText, parseCv, cvNote } from "/js/cvread.js";
import { industry, allCerts, DASHBOARDS } from "/js/industry.js";
import { setBrand } from "/js/brand.js";
import * as CR from "/js/creator.js?v=creator1217c";
import { pwaInit, install as pwaInstall, appCardHtml, fillPushBox, pushOn, pushOff, pushTest } from "/js/pwa.js";
import { mascot, mascotWatch, mascotOn, mascotSet, mascotDemo } from "/js/mascot.js";

var S = { user: null, member: null, companies: [], cid: "", company: null, crew: [], jobs: [], roles: [], asks: [], activity: [], members: [], invites: [], clients: [], enquiries: [], quotes: [], posts: [], apps: [] };
var V = { view: "today", id: "", crewQ: "", jobsF: "active", period: "3m", ctab: "pipeline" };
var app = document.getElementById("app");
var ICON = {
  today: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"/></svg>',
  jobs: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="6" width="18" height="14" rx="2"/><path d="M8 6V4h8v2"/></svg>',
  crew: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 010 7M21.5 20c-.4-2.4-1.7-4-3.5-4.9"/></svg>',
  invoices: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>',
  clients: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="15" rx="2"/><circle cx="9" cy="11" r="2.5"/><path d="M5.5 17c.6-1.8 2-2.8 3.5-2.8s2.9 1 3.5 2.8M15 10h4M15 14h3"/></svg>',
  team: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M19 8v6M16 11h6"/></svg>',
  settings: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>'
};
Object.assign(ICON, CR.ICONS);
var PLANS = {
  freelancer: { name: "Creator", price: { GBP: 19, USD: 24, EUR: 22 }, seats: 1, crew: 5, blurb: "For content creators, UGC creators, YouTubers, photographers and podcasters." },
  solo: { name: "Solo PM", price: { GBP: 49, USD: 59, EUR: 55 }, seats: 1, blurb: "For one production manager or coordinator." },
  production: { name: "Production company", price: { GBP: 129, USD: 159, EUR: 149 }, seats: 5, blurb: "For a small team running several jobs at once." },
  studio: { name: "Studio", price: { GBP: 349, USD: 449, EUR: 399 }, seats: null, blurb: "For bigger teams and broadcasters." }
};
var SYM = { GBP: "£", USD: "$", EUR: "€" };
var FOUND = { GBP: 99, USD: 119, EUR: 115 }; // founding price, first 25 Production companies, for life
function priceOf(p, c) { return SYM[c || "GBP"] + PLANS[p].price[c || "GBP"]; }
/* Christmas offer (16 Dec 2026): pay by the end of 8 Jan 2027 (UK; extended from 25 Dec) for 50% off Solo or Production for 12 months, code XMAS50.
   Checkout (holdsy-billing) applies the code itself and charges straight away. Everything here hides itself once it ends. */
var XMAS_END = Date.parse("2027-01-09T00:00:00Z");
function xmasOn() { return Date.now() < XMAS_END; }
// Christmas price: 50% off Solo and Production; Creator has its own (17 Dec 2026): £15/$19/€17 a month for 12 months, or £150/$190/€175 for the first year.
var XMAS_FL = { month: { GBP: 15, USD: 19, EUR: 17 }, year: { GBP: 150, USD: 190, EUR: 175 } };
function halfOf(p, c) { if (p === "freelancer") return SYM[c || "GBP"] + XMAS_FL.month[c || "GBP"]; var v = PLANS[p].price[c || "GBP"] / 2; return SYM[c || "GBP"] + (v % 1 ? v.toFixed(2) : v); }
function xmFl() { var c = (S.company && S.company.currency) || (S.ob && S.ob.cur) || "GBP"; return halfOf("freelancer", c) + " a month for 12 months, or " + halfYearOf("freelancer", c) + " for your first year"; }
function xmasStrip(btn) {
  if (!xmasOn()) return "";
  return '<div class="xmas"><img src="/media/mascot/xmas.webp" alt="" width="58" height="76"><div><b>Christmas offer: ' + (S.company && planKey() === "freelancer" ? "Creator for " + halfOf("freelancer", S.company.currency || "GBP") + " a month" : "50% off") + '</b><span>Pay by 8 January: Solo PM or Production company at half price for 12 months on monthly, or half your first year on yearly. Creator: ' + xmFl() + '. It goes on automatically.</span></div>' + (btn || "") + "</div>";
}
function viewAs() { if (!S.admin) return ""; try { var v = localStorage.getItem("holdsy-view-as") || ""; return PLANS[v] ? v : ""; } catch (e) { return ""; } }
// Plans that can send urgent call-outs (the database checks this too: public.can_urgent_callout).
function callOutOn() { var k = planKey(); return k === "production" || k === "studio"; }
// Most crew a plan can keep on file (null = no limit). Creator: 5 (17 Dec 2026).
function crewCap() { return PLANS[planKey()].crew || null; }
function planKey() { return viewAs() || (S.company && PLANS[S.company.plan] ? S.company.plan : "production"); }
function seatsUsed() { return S.members.length + S.invites.filter(function (i) { return new Date(i.created_at).getTime() + 14 * 864e5 > Date.now(); }).length; }
function wantedPlan() {
  var m = location.hash.match(/^#signup-(creator|freelancer|solo|production)$/);
  if (m) { var k = m[1] === "creator" ? "freelancer" : m[1]; try { localStorage.setItem("holdsy-plan", k); } catch (e) { /* storage off */ } return k; }
  try { var v = localStorage.getItem("holdsy-plan"); return v === "solo" || v === "freelancer" ? v : "production"; } catch (e) { return "production"; }
}
// What the page was opened with (Supabase clears its own tokens from the address bar).
var ARRIVED = location.hash;
/* ---------- signup funnel (13 Dec 2026; demo link removed 16 Dec) ----------
   No cookies or storage: the funnel id lives only in this open page; UTMs come in on the app link. */
var UTM = (function () { try { var p = new URLSearchParams(location.search); return { s: (p.get("utm_source") || "").slice(0, 60), c: (p.get("utm_campaign") || "").slice(0, 80) }; } catch (e) { return { s: "", c: "" }; } })();
var FUNNEL = { sid: "", sent: {} };
function funnel(step) {
  if (FUNNEL.sent[step] || /(?:^|;\s*)holdsy_me=1(?:;|$)/.test(document.cookie)) return; // the team's own devices
  FUNNEL.sent[step] = 1;
  if (!FUNNEL.sid) FUNNEL.sid = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : (Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
  try { sb.rpc("track_signup_step", { p_step: step, p_sid: FUNNEL.sid, p_utm_source: UTM.s, p_utm_campaign: UTM.c }).then(function () { }, function () { }); } catch (e) { /* never block sign-up */ }
}
var NAV0 = [["today", "Today"], ["jobs", "Jobs"], ["crew", "Crew"], ["invoices", "Invoices"], ["clients", "Clients"], ["team", "Team"], ["settings", "Settings"]];
var ASK_LABEL = { queued: "Waiting", asked: "Asked", maybe: "Maybe", confirmed: "Booked", declined: "Can't", no_reply: "No reply", released: "Released", cancelled: "Removed" };
var JOB_LABEL = { draft: "Draft", live: "Asking", done: "Done", cancelled: "Cancelled" };

/* ---------- helpers ---------- */
function $(s) { return document.querySelector(s); }
function byId(a, id) { return a.find(function (x) { return x.id === id; }); }
function cur() { return (S.company && S.company.currency) || "GBP"; }
function isOwner() { return S.member && S.member.role === "owner"; }
function pill(cls, txt) { return '<span class="pill s-' + esc(cls) + '">' + esc(txt) + "</span>"; }
function av(n) { return '<span class="av">' + esc(initials(n)) + "</span>"; }
var toastT;
function toast(msg, bad) { var t = $("#toast"); t.textContent = msg; t.className = "on" + (bad ? " bad" : ""); clearTimeout(toastT); toastT = setTimeout(function () { t.className = ""; }, bad ? 5000 : 3000); }
function openDrawer(title, body, foot) {
  $("#dtitle").textContent = title; $("#dbody").innerHTML = body; $("#dfoot").innerHTML = foot || "";
  $("#scrim").classList.add("on"); $("#drawer").classList.add("on");
  var f = $("#dbody input, #dbody select, #dbody textarea"); if (f && window.innerWidth > 820) setTimeout(function () { if (!$("#drawer").contains(document.activeElement)) f.focus(); }, 60);
}
function closeDrawer() { $("#scrim").classList.remove("on"); $("#drawer").classList.remove("on"); }
// Creator workspace (17 Dec 2026): shares these helpers
CR.init({ isOwner: isOwner, fnError: fnError, S: S, V: V, $: $, q: q, run: run, toast: toast, openDrawer: openDrawer, closeDrawer: closeDrawer, refresh: refresh, render: render, go: go, byId: byId, cur: cur, todayStr: todayStr, IND: IND, WD: WD, pill: pill });
async function run(fn, btn) {
  if (btn) btn.disabled = true;
  try { return await fn(); }
  catch (e) { var m = friendly(e); if (/^Confirm your email/.test(m)) { S.emailOk = false; flashEmailBanner(); toast(m, true); throw e; } var err = $("#drawer.on .err"); if (err) err.textContent = m; else toast(m, true); throw e; }
  finally { if (btn) btn.disabled = false; }
}
function q(r) { if (r.error) throw r.error; return r.data; }

/* ---------- data ---------- */
async function loadAll() {
  if (!S.cid) return;
  if (!S.xero && !S.xeroAsked) { S.xeroAsked = true; xeroStatus(); }
  var res = await Promise.all([
    sb.from("companies").select("*").eq("id", S.cid).single(),
    sb.from("crew").select("*").eq("company_id", S.cid).order("name"),
    sb.from("jobs").select("*").eq("company_id", S.cid).order("start_date", { ascending: true, nullsFirst: false }),
    sb.from("job_roles").select("*").eq("company_id", S.cid).order("created_at"),
    sb.from("asks").select("*").eq("company_id", S.cid).order("rank").order("created_at"),
    sb.from("activity").select("*").eq("company_id", S.cid).order("created_at", { ascending: false }).limit(80),
    sb.from("company_members").select("*").eq("company_id", S.cid).order("created_at"),
    sb.from("clients").select("*").eq("company_id", S.cid).order("name"),
    sb.from("enquiries").select("*").eq("company_id", S.cid).order("created_at", { ascending: false }),
    sb.from("quotes").select("*").eq("company_id", S.cid).order("created_at", { ascending: false }),
    sb.from("job_posts").select("*").eq("company_id", S.cid).order("created_at", { ascending: false }),
    sb.from("applications").select("*").eq("company_id", S.cid).order("created_at", { ascending: false }),
    sb.from("crew_unavailable").select("crew_id, day").eq("company_id", S.cid).gte("day", todayStr()).order("day"),
    sb.from("files").select("*").eq("company_id", S.cid).order("created_at", { ascending: false }),
    sb.from("start_forms").select("crew_id, company_id, data, insurance_provider, insurance_policy, insurance_expiry, insurance_file, rtw_type, rtw_expiry, rtw_file, rtw_checked_by, rtw_checked_at, declared, submitted_at, updated_at, ins_notice, rtw_notice").eq("company_id", S.cid),
    sb.from("templates").select("*").eq("company_id", S.cid).order("name"),
    sb.from("call_sheets").select("*").eq("company_id", S.cid),
    sb.from("call_sheet_recipients").select("*").eq("company_id", S.cid),
    sb.from("memos").select("*").eq("company_id", S.cid).order("created_at", { ascending: false }),
    sb.from("invoices").select("*").eq("company_id", S.cid).order("created_at", { ascending: false }),
    sb.from("client_invoices").select("*").eq("company_id", S.cid).order("created_at", { ascending: false }),
    sb.from("shots").select("*").eq("company_id", S.cid).order("pos").order("created_at"),
    sb.from("post_versions").select("*").eq("company_id", S.cid).order("created_at", { ascending: false }),
    sb.from("job_calls").select("*").eq("company_id", S.cid).order("day").order("start_time"),
    sb.from("tour_stops").select("*").eq("company_id", S.cid).order("start_date"),
    sb.from("deps").select("*").eq("company_id", S.cid).order("created_at"),
    sb.from("crew_certs").select("*").eq("company_id", S.cid).order("kind"),
    sb.from("rtw_checks").select("*").eq("company_id", S.cid).order("checked_on", { ascending: false }).order("created_at", { ascending: false }),
    sb.from("job_tasks").select("*").eq("company_id", S.cid).order("pos").order("created_at"),
    sb.from("task_defaults").select("*").eq("company_id", S.cid).order("pos").order("created_at")
  ].concat(CR.TABLES.map(function (t) { return sb.from(t).select("*").eq("company_id", S.cid).order("created_at"); })));
  CR.TABLES.forEach(function (t, i) { var r0 = res[res.length - CR.TABLES.length + i]; S[t] = r0 && !r0.error ? r0.data || [] : []; });
  S.company = q(res[0]); setCountry(S.company && S.company.country); S.crew = q(res[1]); S.jobs = q(res[2]); S.roles = q(res[3]); S.asks = q(res[4]); S.activity = q(res[5]); S.members = q(res[6]);
  S.clients = res[7].error ? [] : res[7].data; S.enquiries = res[8].error ? [] : res[8].data; S.quotes = res[9].error ? [] : res[9].data; S.posts = res[10].error ? [] : res[10].data; S.apps = res[11].error ? [] : res[11].data; S.off = res[12] && !res[12].error ? res[12].data || [] : [];
  var opt = function (i) { return res[i] && !res[i].error ? res[i].data || [] : []; };
  S.files = opt(13); S.forms = opt(14);
  // Bank, NI and UTR are encrypted in the database; only this company's signed-in team can get them back.
  if (S.forms.length) { try { var sec = await sb.rpc("start_form_secrets", { p_company: S.cid }); (sec.data || []).forEach(function (x) { var f = S.forms.find(function (y) { return y.crew_id === x.crew_id; }); if (f) { var cp = Object.assign({}, x); delete cp.crew_id; f.data = Object.assign({}, f.data || {}, cp); } }); } catch (e) { /* older database: details are already in data */ } } S.templates = opt(15); S.sheets = opt(16); S.recips = opt(17); S.memos = opt(18); S.invoices = opt(19); S.cinv = opt(20); S.shots = opt(21); S.versions = opt(22); S.calls = opt(23); S.stops = opt(24); S.deps = opt(25); S.certs = opt(26); S.rtw = opt(27); S.tasks = opt(28); S.taskDefs = opt(29); S.tasksOn = !res[28].error;
  S.member = S.members.find(function (m) { return m.user_id === S.user.id; }) || null;
  S.invites = isOwner() ? q(await sb.from("invites").select("*").eq("company_id", S.cid).is("accepted_at", null).order("created_at", { ascending: false })) : [];
}
async function loadCompanies() {
  var rows = q(await sb.from("company_members").select("company_id, role, companies(id, name)").eq("user_id", S.user.id));
  S.companies = rows.map(function (r) { return { id: r.company_id, role: r.role, name: (r.companies || {}).name || "Company" }; });
  var saved = ""; try { saved = localStorage.getItem("holdsy-company") || ""; } catch (e) { /* storage off */ }
  try { S.admin = !!q(await sb.rpc("is_platform_admin")); } catch (e) { S.admin = false; }
  S.cid = (S.companies.find(function (c) { return c.id === saved; }) || S.companies[0] || {}).id || "";
}
function needsYou() { return S.asks.filter(function (a) { return a.status === "maybe"; }); }
function emptyRoles() {
  return S.roles.filter(function (r) {
    var j = byId(S.jobs, r.job_id); if (!j || j.status !== "live" || r.status === "filled") return false;
    return !S.asks.some(function (a) { return a.role_id === r.id && ["queued", "asked", "maybe"].indexOf(a.status) > -1; });
  });
}
/* ---------- holds & double-booking ---------- */
var ACTIVE = ["asked", "maybe", "confirmed"];
function overlaps(a, b) {
  if (!a || !b || a.id === b.id) return false;
  if (a.status === "cancelled" || b.status === "cancelled") return false;
  // Theatre: a job with calls only takes the days it has calls on, so a get-in on Monday doesn't clash with a Tuesday show elsewhere.
  var da = workDays(a), db = workDays(b);
  if (da && db) return da.some(function (d) { return db.indexOf(d) > -1; });
  if (da || db) { var dd = da || db, o = da ? b : a; if (!o.start_date) return false; return dd.some(function (d) { return d >= o.start_date && d <= (o.end_date || o.start_date); }); }
  if (!a.start_date || !b.start_date) return false;
  return a.start_date <= (b.end_date || b.start_date) && b.start_date <= (a.end_date || a.start_date);
}
// Other jobs where this person is booked or pencilled on overlapping dates.
function clashes(crewId, job) {
  return S.asks.filter(function (x) { return x.crew_id === crewId && ACTIVE.indexOf(x.status) > -1 && x.job_id !== job.id; })
    .map(function (x) { return { ask: x, job: byId(S.jobs, x.job_id) }; })
    .filter(function (o) { return o.job && overlaps(job, o.job); });
}
// 1st / 2nd hold: among overlapping pencils (asked or maybe), the earliest ask holds the dates first.
function holdRank(a, job) {
  if (a.status !== "asked" && a.status !== "maybe") return 0;
  var cl = clashes(a.crew_id, job).filter(function (o) { return o.ask.status !== "confirmed"; });
  if (!cl.length) return 0;
  var t = a.asked_at || a.created_at;
  return 1 + cl.filter(function (o) { var u = o.ask.asked_at || o.ask.created_at; return u < t || (u === t && o.ask.id < a.id); }).length;
}
function todayStr() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function offDays(crewId) { return (S.off || []).filter(function (o) { return o.crew_id === crewId; }).map(function (o) { return o.day; }); }
// First day this person said they can't work, within the job's dates.
function awayOn(crewId, job) {
  if (!job) return "";
  var wd = workDays(job); if (wd) return offDays(crewId).filter(function (d) { return wd.indexOf(d) > -1; })[0] || "";
  if (!job.start_date) return "";
  var end = job.end_date || job.start_date;
  return offDays(crewId).filter(function (d) { return d >= job.start_date && d <= end; })[0] || "";
}
// "12–14 May, 2 Jun" from a sorted list of days.
function dayRanges(days, max) {
  var out = [], i = 0;
  while (i < days.length) {
    var a = days[i], b = a;
    while (i + 1 < days.length && nextDay(days[i]) === days[i + 1]) { i++; b = days[i]; }
    out.push(dates(a, b)); i++;
  }
  return out.slice(0, max || 99).join(", ") + (out.length > (max || 99) ? " +" + (out.length - max) + " more" : "");
}
function nextDay(s) { var p = s.split("-"), d = new Date(+p[0], +p[1] - 1, +p[2] + 1); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function availLink(c) { return location.origin + "/avail.html?t=" + encodeURIComponent(c.avail_token || ""); }
function ordinal(n) { return n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : n + "th"; }
function clashNote(a, job) {
  var cl = clashes(a.crew_id, job), booked = cl.filter(function (o) { return o.ask.status === "confirmed"; });
  var out = "";
  if (booked.length) out += '<span class="chip ' + (a.status === "confirmed" ? "bad" : "warn") + '" title="' + esc(booked.map(function (o) { return o.job.title + ", " + dates(o.job.start_date, o.job.end_date); }).join("; ")) + '">' + (a.status === "confirmed" ? "Double-booked: " : "Booked on ") + esc(booked[0].job.title) + (booked.length > 1 ? " +" + (booked.length - 1) : "") + "</span>";
  var aw = a.status !== "confirmed" && awayOn(a.crew_id, job);
  if (aw) out += '<span class="chip off">Away ' + esc(dates(aw)) + "</span>";
  var hr = holdRank(a, job);
  if (hr) out += '<span class="chip ' + (hr === 1 ? "ok" : "warn") + '" title="Also pencilled on ' + esc(cl.filter(function (o) { return o.ask.status !== "confirmed"; }).map(function (o) { return o.job.title; }).join(", ")) + '">' + ordinal(hr) + " hold</span>";
  return out ? '<div class="chips">' + out + "</div>" : "";
}
// One row per double-booking: the later booking is the one flagged.
function doubleBooked() {
  return S.asks.filter(function (a) { var j = byId(S.jobs, a.job_id); return a.status === "confirmed" && j && j.status !== "done" && j.status !== "cancelled"; })
    .map(function (a) { var j = byId(S.jobs, a.job_id); var o = clashes(a.crew_id, j).filter(function (x) { return x.ask.status === "confirmed" && (x.ask.updated_at || x.ask.created_at) <= (a.updated_at || a.created_at) && x.ask.id !== a.id; })[0]; return o ? { ask: a, job: j, other: o.job } : null; })
    .filter(Boolean);
}
// Paperwork that needs a person: questions on deal memos, and expired insurance / right to work for crew booked on upcoming jobs.
function paperIssues() {
  var out = [], today = todayStr(), seen = {};
  var ic = (S.invoices || []).filter(function (i) { return i.status === "submitted"; });
  if (ic.length) out.push({ t: ic.length + " invoice" + (ic.length === 1 ? "" : "s") + " to check", s: ic.filter(function (i) { return i.expected != null && +i.subtotal !== +i.expected; }).length + " don't match the booking", b: "Check", btn: 'data-go="invoices"' });
  (S.memos || []).filter(function (m) { return m.status === "declined"; }).forEach(function (m) { var c = byId(S.crew, m.crew_id) || {}; out.push({ t: (c.name || "Someone") + " has a question about " + m.title, s: m.decline_note || "They didn't sign it", b: "Open", btn: 'data-act="memo-open" data-id="' + esc(m.id) + '"' }); });
  S.asks.filter(function (a) { var j = byId(S.jobs, a.job_id); return a.status === "confirmed" && j && j.status !== "done" && j.status !== "cancelled" && (!j.start_date || (j.end_date || j.start_date) >= today); }).forEach(function (a) {
    if (seen[a.crew_id]) return; var f = formOf(a.crew_id); if (!f) return; var j = byId(S.jobs, a.job_id), c = byId(S.crew, a.crew_id) || {};
    var bad = [["insurance", f.insurance_expiry]].filter(function (x) { return x[1] && x[1] < (j.end_date || j.start_date || today); });
    if (bad.length) { seen[a.crew_id] = 1; out.push({ t: c.name + "'s " + bad.map(function (x) { return x[0]; }).join(" and ") + (bad[0][1] < today ? " has expired" : " runs out before the job"), s: j.title + " · " + dates(j.start_date, j.end_date), b: "Ask to update", btn: 'data-act="sf-send" data-id="' + esc(c.id) + '"' }); }
  });
  return out.concat(rtwIssues(), certIssues());
}
// UK: crew booked on upcoming jobs without a right to work check that covers the job.
function rtwIssues() {
  if (isUS() || !S.company || S.company.rtw_warnings === false) return [];
  var out = [], today = todayStr(), seen = {};
  S.asks.filter(function (a) { var j = byId(S.jobs, a.job_id); return a.status === "confirmed" && j && j.status !== "done" && j.status !== "cancelled" && (!j.start_date || (j.end_date || j.start_date) >= today); })
    .sort(function (x, y) { return String((byId(S.jobs, x.job_id) || {}).start_date || "9").localeCompare(String((byId(S.jobs, y.job_id) || {}).start_date || "9")); })
    .forEach(function (a) {
      if (seen[a.crew_id]) return; var j = byId(S.jobs, a.job_id), c = byId(S.crew, a.crew_id); if (!c) return;
      if (rtwOkFor(c.id, j.end_date || j.start_date)) return;
      seen[c.id] = 1; var st = rtwStatus(c.id);
      out.push({ t: c.name + (st.s === "no" ? " has no right to work" : st.s === "expired" ? "'s permission to work has ended" : st.k ? "'s permission to work ends before the job" : " hasn't had a right to work check"), s: j.title + " · " + dates(j.start_date, j.end_date), b: "Check", btn: 'data-act="rtw-open" data-id="' + esc(c.id) + '"' });
    });
  return out;
}
function jobClashCount(j) {
  return S.asks.filter(function (a) { return a.job_id === j.id && a.status === "confirmed"; })
    .filter(function (a) { return clashes(a.crew_id, j).some(function (o) { return o.ask.status === "confirmed"; }); }).length;
}
function roleStats(r) {
  var as = S.asks.filter(function (a) { return a.role_id === r.id; });
  return { booked: as.filter(function (a) { return a.status === "confirmed"; }).length, asked: as.filter(function (a) { return a.status === "asked"; }).length, maybe: as.filter(function (a) { return a.status === "maybe"; }).length, queued: as.filter(function (a) { return a.status === "queued"; }).length, total: as.length };
}
function jobStats(j) {
  var rs = S.roles.filter(function (r) { return r.job_id === j.id; });
  var need = rs.reduce(function (n, r) { return n + r.positions; }, 0);
  var booked = rs.reduce(function (n, r) { return n + Math.min(r.positions, roleStats(r).booked); }, 0);
  return { roles: rs.length, need: need, booked: booked, pct: need ? Math.round(booked / need * 100) : 0 };
}

/* ---------- auth ---------- */
function authView(mode, msg, good) {
  mode = mode || "in";
  var inv = !!pendingInvite();
  if (mode === "up") {
    app.innerHTML = obShell(1,
      '<h1 class="ob-h">Let\u2019s get you set up</h1><p class="ob-sub">14 days free with every tool switched on. No card needed.</p>' +
      (inv ? '<p class="note" style="margin:0 0 14px">You\'ve been invited to a team. Use <b>the email the invite went to</b>.</p>' : "") +
      '<form id="af"><label>Your name<input name="name" required autocomplete="name" placeholder="e.g. Sam Taylor"></label>' +
      '<label>Work email<input name="email" type="email" required autocomplete="email" placeholder="you@yourcompany.com"></label>' +
      '<label>Password<span class="pw"><input name="password" type="password" required minlength="10" autocomplete="new-password" aria-describedby="pw-help"><button type="button" class="pw-eye" aria-label="Show password">Show</button></span></label>' +
      '<p class="small muted" id="pw-help" style="margin:-6px 0 12px">At least 10 characters.</p>' +
      '<label class="tick-opt"><input type="checkbox" name="news"> <span>Send me the occasional Holdsy update: new features and tips. No spam, unsubscribe any time.</span></label>' +
      '<p class="err' + (good ? " ok" : "") + '">' + esc(msg || "") + '</p><button class="btn ob-go">Create my account</button>' +
      '<p class="small muted ob-fine">By creating an account you agree to our <a class="link" href="/terms.html" target="_blank">terms</a> and <a class="link" href="/privacy.html" target="_blank">privacy policy</a>.</p>' +
      '<p class="small ob-alt">Already on Holdsy? <button type="button" class="link" data-auth="in">Sign in</button></p></form>',
      obArt("off-we-go", OB_TAGS.production,
        "<b>Here\u2019s how it works</b><ol class=\"ob-list\"><li><b>Create your account</b><span>Takes 30 seconds.</span></li><li><b>Tell us about your company</b><span>So Holdsy uses your roles and your words.</span></li><li><b>Pick the plan to try</b><span>Free for 14 days. Nothing to cancel if it\u2019s not for you.</span></li></ol>"));
    var eye = app.querySelector(".pw-eye");
    eye.addEventListener("click", function () { var p = app.querySelector("[name=password]"), s = p.type === "password"; p.type = s ? "text" : "password"; eye.textContent = s ? "Hide" : "Show"; eye.setAttribute("aria-label", s ? "Hide password" : "Show password"); });
  } else app.innerHTML = '<div class="auth"><div class="box"><div class="brand"><i></i>holdsy</div>' +
    (inv ? '<p class="muted" style="margin-top:0">You\'ve been invited to a team on Holdsy. Sign in or create an account <b>with the email the invite went to</b>.</p>' : "") +
    '<div class="tabs" role="tablist"><button data-auth="in" aria-selected="' + (mode === "in") + '">Sign in</button><button data-auth="up" aria-selected="false">Create account</button></div>' +
    (mode === "reset" ? '<form id="af"><p class="muted" style="margin-top:0">We\'ll email you a link to set a new password.</p><label>Email<input name="email" type="email" required autocomplete="email"></label><p class="err"></p><button class="btn" style="width:100%">Send reset link</button><p class="small" style="text-align:center"><button type="button" class="link" data-auth="in">Back to sign in</button></p></form>'
      : '<form id="af"><label>Email<input name="email" type="email" required autocomplete="email"></label><label>Password<input name="password" type="password" required minlength="6" autocomplete="current-password"></label>' +
      '<p class="err' + (good ? " ok" : "") + '">' + esc(msg || "") + '</p><button class="btn" style="width:100%">Sign in</button>' +
      '<p class="small" style="text-align:center"><button type="button" class="link" data-auth="reset">Forgotten your password?</button></p><p class="small muted" style="text-align:center">New to Holdsy? <button type="button" class="link" data-auth="up">Start your 14 days free</button></p></form>') +
    "</div></div>";
  if (mode === "up" && !inv) funnel("signup_started");
  var f = $("#af");
  f.addEventListener("submit", async function (e) {
    e.preventDefault(); var el = f.elements, err = f.querySelector(".err"), b = f.querySelector(".btn"); err.textContent = ""; b.disabled = true;
    if (mode === "up") funnel("email_entered");
    try {
      var redirect = location.origin + "/app.html";
      if (mode === "reset") { q(await sb.auth.resetPasswordForEmail(el.email.value.trim(), { redirectTo: location.origin + "/app.html#reset" })); f.innerHTML = '<p>Check your inbox for a link to set a new password.</p>'; return; }
      if (mode === "up") {
        var md = { name: el.name.value.trim(), marketing: !!(el.news && el.news.checked) };
        if (UTM.s) md.utm_source = UTM.s; if (UTM.c) md.utm_campaign = UTM.c;
        var em = el.email.value.trim();
        var r = await sb.auth.signUp({ email: em, password: el.password.value, options: { data: md, emailRedirectTo: redirect } });
        q(r);
        if (!r.data.session) {
          // Only while Supabase still asks for the email before sign-in. Once that's off, sign-up goes straight in.
          f.innerHTML = "<p><b>Check your inbox.</b> We've sent a link to " + esc(em) + " to confirm your email. Tap it and you'll be signed straight in.</p>" +
            '<p class="small muted">Can\'t see it? Check your junk folder, or <button type="button" class="link" id="resend-up">resend it</button>.</p><p class="err ok" id="resend-msg"></p>' +
            '<p class="small muted">Already confirmed? <button type="button" class="link" data-auth="in">Sign in</button></p>';
          $("#resend-up").addEventListener("click", async function (ev) {
            var bt = ev.target, out = $("#resend-msg"); bt.disabled = true;
            try { q(await sb.auth.resend({ type: "signup", email: em, options: { emailRedirectTo: redirect } })); out.className = "err ok"; out.textContent = "Sent again. It can take a minute, and check junk too."; }
            catch (x) { out.className = "err"; out.textContent = friendly(x); }
            setTimeout(function () { bt.disabled = false; }, 30000);
          });
          return;
        }
      } else q(await sb.auth.signInWithPassword({ email: el.email.value.trim(), password: el.password.value }));
      await boot();
    } catch (x) { err.textContent = friendly(x); b.disabled = false; }
  });
}
function resetView() {
  app.innerHTML = '<div class="auth"><div class="box"><div class="brand"><i></i>holdsy</div><form id="rf"><label>New password<input name="p" type="password" minlength="10" required autocomplete="new-password"></label><p class="small muted" style="margin:-6px 0 10px">At least 10 characters.</p><p class="err"></p><button class="btn" style="width:100%">Save password</button></form></div></div>';
  $("#rf").addEventListener("submit", async function (e) { e.preventDefault(); try { q(await sb.auth.updateUser({ password: e.target.elements.p.value })); history.replaceState(null, "", "/app.html"); boot(); } catch (x) { e.target.querySelector(".err").textContent = friendly(x); } });
}

/* ---------- guided sign-up (17 Dec 2026) ----------
   Three steps, each with a side panel that says why we ask: 1 account, 2 company, 3 plan to try (monthly or yearly).
   Nothing is charged at sign-up; the plan and billing period they pick here are what Settings offers when the trial ends. */
var OB_STEPS = ["Your account", "Your company", "Your plan"];
function obSteps(n) {
  return '<ol class="ob-steps" aria-label="Step ' + n + ' of 3">' + OB_STEPS.map(function (t, i) { var k = i + 1; return '<li class="' + (k < n ? "done" : k === n ? "on" : "") + '"' + (k === n ? ' aria-current="step"' : "") + "><span>" + (k < n ? "✓" : k) + "</span>" + t + "</li>"; }).join("") + "</ol>";
}
function obShell(n, left, right, wide) {
  return '<div class="ob' + (wide ? " ob-wide" : "") + '"><div class="ob-l"><div class="ob-in"><div class="brand"><i></i>holdsy</div>' + obSteps(n) + left + "</div></div>" + (right ? '<aside class="ob-r">' + right + "</aside>" : "") + "</div>";
}
function obArt(pose, tags, cap) {
  return '<div class="ob-art" aria-hidden="true"><div class="ob-blob"></div>' + tags.map(function (t, i) { return '<span class="ob-tag t' + i + '">' + esc(t) + "</span>"; }).join("") +
    '<img src="/media/mascot/' + pose + '.webp" alt="" width="200" height="240"></div><div class="ob-cap">' + cap + "</div>";
}
var OB_TAGS = {
  production: ["DoP", "Gaffer", "Sound", "Stage Manager", "Runner"],
  tv: ["Floor Manager", "Vision Mixer", "Researcher", "Self-shooting PD", "Sound"],
  film: ["DoP", "1st AC", "Gaffer", "Key Grip", "Script Supervisor"],
  theatre: ["Stage Manager", "DSM", "Head of LX", "Flys", "Wardrobe"],
  freelance: ["Videographer", "Photographer", "Editor", "Model", "Make-up Artist"]
};
var OB_IND = [["tv", "TV", "📺"], ["film", "Film", "🎬"], ["theatre", "Theatre", "🎭"], ["freelance", "Creator", "🎥"], ["production", "A mix", "✨"]];
var OB_FEAT = {
  freelancer: ["1 user", "Creator dashboard, content planner and calendar", "Brand deals, campaigns and deliverables tracker", "Shoot plans with templates for UGC, YouTube, reels, TikTok and more", "Quotes, invoices, card payments and client sign-off", "Up to 5 collaborators"],
  solo: ["1 user", "Quotes, client invoices and client sign-off", "Unlimited crew of your own", "\u201cWho\u2019s free?\u201d to several crew at once", "1st and 2nd holds, crew files and start forms"],
  production: ["Up to 5 users", "Everything in Solo PM", "Urgent call-outs to all your crew", "Deal memos, e-sign and start forms", "Crew invoices and payment runs"],
  studio: ["Unlimited users", "Everything in Production company", "We move your crew list over for you", "Priority support"]
};
function fmtAmt(v, c) { return SYM[c || "GBP"] + (v % 1 ? v.toFixed(2) : v.toLocaleString("en-GB")); }
// Yearly is ten months' price (two months free), the same as the yearly prices in Stripe.
function yearOf(p, c) { return fmtAmt(PLANS[p].price[c || "GBP"] * 10, c); }
// Christmas yearly (17 Dec 2026): 50% off the first year only.
function halfYearOf(p, c) { if (p === "freelancer") return fmtAmt(XMAS_FL.year[c || "GBP"], c); return fmtAmt(PLANS[p].price[c || "GBP"] * 5, c); }
function perMonthYearly(p, c) { return fmtAmt(Math.round(PLANS[p].price[c || "GBP"] * 1000 / 12) / 100, c); }
function wantedInterval() { try { return localStorage.getItem("holdsy-interval") === "year" ? "year" : "month"; } catch (e) { return "month"; } }
function setWantedInterval(v) { try { localStorage.setItem("holdsy-interval", v === "year" ? "year" : "month"); } catch (e) { /* storage off */ } }
function intervalSwitch(cur, act) {
  return '<div class="ob-int" role="radiogroup" aria-label="Billing period">' + [["month", "Monthly"], ["year", "Yearly"]].map(function (x) { return '<button type="button" role="radio" aria-checked="' + (cur === x[0]) + '" data-' + act + '="' + x[0] + '">' + x[1] + (x[0] === "year" ? " <em>2 months free</em>" : "") + "</button>"; }).join("") + "</div>";
}

/* ---------- onboarding ---------- */
// US time zones for US accounts. The browser's own zone if it's one of them, otherwise Eastern.
var US_ZONES = [["America/New_York", "Eastern (New York)"], ["America/Chicago", "Central (Chicago)"], ["America/Denver", "Mountain (Denver)"], ["America/Phoenix", "Arizona (Phoenix)"], ["America/Los_Angeles", "Pacific (Los Angeles)"], ["America/Anchorage", "Alaska (Anchorage)"], ["Pacific/Honolulu", "Hawaii (Honolulu)"]];
function usZone(tz) {
  if (!tz) { try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { tz = ""; } }
  if (US_ZONES.some(function (z) { return z[0] === tz; })) return tz;
  if (/^America\/(Detroit|Indiana|Kentucky)/.test(tz)) return "America/New_York";
  if (/^America\/(North_Dakota|Menominee)/.test(tz)) return "America/Chicago";
  if (/^America\/Boise/.test(tz)) return "America/Denver";
  if (/^America\/(Juneau|Sitka|Nome|Yakutat|Metlakatla)/.test(tz)) return "America/Anchorage";
  return "America/New_York";
}
function tzField(c, own) {
  var dis = own ? "" : " disabled";
  if (!isUS()) return '<label>Time zone<input name="tz" value="' + esc(c.timezone) + '"' + dis + "></label>";
  var cur = US_ZONES.some(function (z) { return z[0] === c.timezone; }) ? c.timezone : usZone();
  return '<label>Time zone<select name="tz"' + dis + ">" + US_ZONES.map(function (z) { return '<option value="' + z[0] + '"' + (z[0] === cur ? " selected" : "") + ">" + esc(z[1]) + "</option>"; }).join("") + "</select></label>";
}
// Came from the US page (it sets holdsy-country), or a US time zone: start the country on United States.
function signupUS() {
  try { if (localStorage.getItem("holdsy-country") === "US") return true; } catch (e) { /* storage off */ }
  try { return /^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Indiana|Kentucky|North_Dakota|Menominee|Juneau|Sitka|Nome|Yakutat|Metlakatla|Adak)/.test(Intl.DateTimeFormat().resolvedOptions().timeZone) || /^Pacific\/Honolulu$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch (e) { return false; }
}
// "Free for 14 days, then £49/mo": free first, so the setup screen doesn't read like a checkout.
function trialPrice(k, c) { return '<span class="tp-free">Free for 14 days</span><span class="tp-then">then ' + esc(priceOf(k, c)) + "/mo</span>"; }
function onboardView() {
  if (S.inviteMsg) { setTimeout(function () { toast(S.inviteMsg, S.inviteBad); S.inviteMsg = ""; S.inviteBad = false; }, 50); }
  var nm = (S.user.user_metadata && S.user.user_metadata.name) || "", us = signupUS();
  var ob = S.ob || (S.ob = { step: 2, name: "", me: nm, ind: /theatre/i.test(location.search + location.hash) ? "theatre" : wantedPlan() === "freelancer" ? "freelance" : "", country: us ? "US" : "GB", cur: us ? "USD" : "GBP", plan: wantedPlan(), interval: wantedInterval() });
  if (ob.step === 3) return obPlanStep(ob);
  var ind = ob.ind || "production";
  app.innerHTML = obShell(2,
    '<h1 class="ob-h">Set up your company</h1><p class="ob-sub">We use this to tailor Holdsy to the way you crew. You can change all of it later in Settings.</p>' +
    '<form id="of"><label>Company name<input name="name" required maxlength="120" value="' + esc(ob.name) + '" placeholder="e.g. Northern Lights Productions" aria-describedby="co-help"></label><p class="small muted" id="co-help" style="margin:-6px 0 12px">Crew see this name when Holdsy asks if they\'re free.</p>' +
    '<label>Your name<input name="me" required value="' + esc(ob.me) + '"></label>' +
    '<fieldset class="ob-ind"><legend>What do you mostly crew?</legend><div>' + OB_IND.map(function (x) { return '<label><input type="radio" name="ind" value="' + x[0] + '"' + (ind === x[0] ? " checked" : "") + '><span><i aria-hidden="true">' + x[2] + "</i>" + x[1] + "</span></label>"; }).join("") + "</div></fieldset>" +
    '<div class="f"><label>Country<select name="country"><option value="GB">United Kingdom</option><option value="US"' + (ob.country === "US" ? " selected" : "") + '>United States</option><option value="XX"' + (ob.country === "XX" ? " selected" : "") + '>Somewhere else</option></select></label>' +
    '<label>Currency<select name="cur"><option value="GBP">£ GBP</option><option value="EUR"' + (ob.cur === "EUR" ? " selected" : "") + '>€ EUR</option><option value="USD"' + (ob.cur === "USD" ? " selected" : "") + '>$ USD</option></select></label></div>' +
    '<p class="small muted" style="margin:-4px 0 14px">Currency is used for your crew rates, quotes and invoices, and for your plan price.</p>' +
    '<p class="err"></p><button class="btn ob-go">Continue</button></form>' +
    '<p class="small muted ob-alt">Been invited to a team? Use the link in your invite email. <button class="link" data-act="signout">Sign out</button></p>',
    obArt("clipboard", OB_TAGS[ind], obIndCap(ind)));
  var f = $("#of");
  function keep() { var el = f.elements; ob.name = el.name.value; ob.me = el.me.value; var r = f.querySelector("[name=ind]:checked"); ob.ind = r ? r.value : ""; ob.country = el.country.value; ob.cur = el.cur.value; }
  f.querySelectorAll("[name=ind]").forEach(function (r) {
    r.addEventListener("change", function () {
      var k = r.value, tags = app.querySelectorAll(".ob-tag");
      OB_TAGS[k].forEach(function (t, i) { if (tags[i]) { tags[i].textContent = t; tags[i].classList.remove("pop"); void tags[i].offsetWidth; tags[i].classList.add("pop"); } });
      var cap = app.querySelector(".ob-cap"); if (cap) cap.innerHTML = obIndCap(k);
    });
  });
  f.elements.country.addEventListener("change", function (e) { if (e.target.value === "US") f.elements.cur.value = "USD"; else if (e.target.value === "GB") f.elements.cur.value = "GBP"; });
  f.addEventListener("submit", function (e) { e.preventDefault(); keep(); ob.name = ob.name.trim(); ob.me = ob.me.trim(); ob.step = 3;
    if (!ob.planPicked) ob.plan = ob.ind === "freelance" ? "freelancer" : (ob.plan === "freelancer" && !/#signup-(freelancer|creator)/.test(ARRIVED) ? "production" : ob.plan); obPlanStep(ob); window.scrollTo(0, 0); });
}
function obIndCap(k) {
  var words = { production: ["shoot day", "all types of production"], tv: ["record day", "TV"], film: ["shoot day", "film"], theatre: ["show and rehearsal", "theatre"], freelance: ["shoot", "creators"] }[k] || ["shoot day", "production"];
  return "<b>Holdsy, set up for " + esc(words[1]) + "</b><p>Your role list starts with " + esc(OB_TAGS[k].slice(0, 3).join(", ")) + " and more, and crew messages talk about the " + esc(words[0]) + ".</p><p>Prices, quotes and invoices use your currency. Type any role you like; nothing is fixed.</p>";
}
function obPlanStep(ob) {
  var cur = ob.cur || "GBP", xmOn = xmasOn(), xm = xmOn;
  function price(k) {
    var xm = xmOn;
    if (ob.interval === "year") return '<span class="tp-free">Free for 14 days</span><span class="tp-then">then <b>' + yearOf(k, cur) + "/year</b></span>" + (xm ? '<span class="tp-note">Christmas: ' + halfYearOf(k, cur) + " for your first year if you pay by 8 Jan</span>" : "<span class=\"tp-note\">Works out at " + perMonthYearly(k, cur) + "/month</span>");
    return '<span class="tp-free">Free for 14 days</span><span class="tp-then">then <b>' + priceOf(k, cur) + "/month</b></span>" + (xm ? '<span class="tp-note">Christmas: ' + halfOf(k, cur) + "/month for 12 months if you pay by 8 Jan</span>" : '<span class="tp-note">Cancel any time</span>');
  }
  app.innerHTML = obShell(3,
    '<div class="ob-plan-h"><div><h1 class="ob-h">Pick the plan to try</h1><p class="ob-sub">Free for 14 days with no card. Switch plans any time while you try it.</p></div><img src="/media/mascot/sorted.webp" alt="" width="85" height="100"></div>' +
    (xm ? xmasStrip() : "") +
    '<form id="of">' + intervalSwitch(ob.interval, "int") +
    '<div class="ob-plans ob-plans4">' + ["freelancer", "solo", "production"].map(function (k) {
      return '<label class="ob-plan"><input type="radio" name="plan" value="' + k + '"' + (ob.plan === k ? " checked" : "") + ">" + (k === "production" ? '<em class="ob-pop">Most teams</em>' : "") +
        "<b>" + esc(PLANS[k].name) + '</b><span class="small muted">' + esc(PLANS[k].blurb) + '</span><span class="pp">' + price(k) + "</span>" +
        "<ul>" + OB_FEAT[k].map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul></label>";
    }).join("") +
    '<div class="ob-plan ob-studio"><b>Studio</b><span class="small muted">' + esc(PLANS.studio.blurb) + '</span><span class="pp"><span class="tp-free">From ' + priceOf("studio", cur) + '/month</span><span class="tp-note">Set up with our team</span></span><ul>' + OB_FEAT.studio.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + '</ul><a class="btn btn-line btn-sm" href="mailto:hello@holdsy.app?subject=Holdsy%20Studio">Talk to us</a></div></div>' +
    '<div class="ob-foot"><button type="button" class="btn btn-ghost" data-ob-back>← Back</button><div><p class="err"></p><button class="btn ob-go">Start my free trial</button></div></div>' +
    '<p class="small muted ob-fine" style="text-align:right">Nothing is taken today. Near the end of your trial we\'ll ask if you want to carry on' + (ob.interval === "year" ? ", paying yearly" : "") + '. Prices exclude VAT where it applies.</p></form>',
    null, true);
  var f = $("#of");
  f.querySelectorAll("[name=plan]").forEach(function (r) { r.addEventListener("change", function () { ob.plan = r.value; ob.planPicked = true; }); });
  app.querySelectorAll("[data-int]").forEach(function (b) { b.addEventListener("click", function () { var p = f.querySelector("[name=plan]:checked"); if (p) ob.plan = p.value; ob.interval = b.getAttribute("data-int"); obPlanStep(ob); }); });
  app.querySelector("[data-ob-back]").addEventListener("click", function () { var p = f.querySelector("[name=plan]:checked"); if (p) ob.plan = p.value; ob.step = 2; onboardView(); });
  f.addEventListener("submit", async function (e) {
    e.preventDefault(); var b = f.querySelector(".ob-go"); b.disabled = true;
    try {
      var tz = "Europe/London"; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; } catch (x) { /* default */ }
      var plan = (f.querySelector("[name=plan]:checked") || {}).value || "production";
      var args = { p_name: ob.name, p_my_name: ob.me, p_currency: cur, p_timezone: tz, p_plan: plan };
      if (ob.country === "US") args.p_timezone = usZone(tz); // UK sign-ups send exactly what they always have
      var cid = q(await sb.rpc("create_company", args));
      if (ob.country === "US") q(await sb.from("companies").update({ country: "US" }).eq("id", cid));
      if (ob.ind && ob.ind !== "production") { try { q(await sb.from("companies").update({ industry: ob.ind }).eq("id", cid)); } catch (x) { console.warn(x); } }
      setWantedInterval(ob.interval);
      try { localStorage.removeItem("holdsy-plan"); } catch (x) { /* storage off */ }
      try { localStorage.setItem("holdsy-company", cid); } catch (x) { /* storage off */ }
      S.cid = cid; S.ob = null;
      S.inviteMsg = "You're in! Your 14-day free trial has started. No card needed."; S.inviteBad = false;
      try { history.replaceState(null, "", "/app.html#today"); } catch (x) { /* old browser */ }
      await boot();
    } catch (x) { f.querySelector(".err").textContent = friendly(x); b.disabled = false; }
  });
}
function pendingInvite() {
  var m = location.hash.match(/invite=([0-9a-f-]{36})/i);
  if (m) { try { localStorage.setItem("holdsy-invite", m[1]); } catch (e) { /* storage off */ } return m[1]; }
  try { return localStorage.getItem("holdsy-invite") || ""; } catch (e) { return ""; }
}
async function handleInvite() {
  var tok = pendingInvite(); if (!tok) return;
  try { localStorage.removeItem("holdsy-invite"); } catch (e) { /* storage off */ }
  if (location.hash.indexOf("invite=") > -1) history.replaceState(null, "", "/app.html");
  var m = [0, tok];
  try {
    var nm = (S.user.user_metadata && S.user.user_metadata.name) || "";
    var cid = q(await sb.rpc("accept_invite", { p_token: m[1], p_my_name: nm }));
    try { localStorage.setItem("holdsy-company", cid); } catch (x) { /* storage off */ }
    S.inviteMsg = "You've joined the team.";
  } catch (x) { S.inviteMsg = friendly(x); S.inviteBad = true; }
}

/* ---------- shell ---------- */
function shell() {
  var n = needsYou().length + depsWaiting().length + emptyRoles().length + doubleBooked().length + paperIssues().length + S.apps.filter(function (x) { return x.status === "new"; }).length + (bizOn() ? S.enquiries.filter(function (e) { return e.status === "new"; }).length : 0);
  var NAV = (CR.on() ? CR.NAV : NAV0).map(function (x) { return x[0] === "jobs" ? ["jobs", WD().Jobs] : x; });
  var nav = NAV.map(function (x) { return '<button data-go="' + x[0] + '" aria-current="' + (V.view === x[0] || (x[0] === "jobs" && V.view === "job")) + '">' + ICON[x[0]] + esc(x[1]) + (x[0] === "today" && n ? '<span class="count">' + n + "</span>" : "") + "</button>"; }).join("");
  var who = (S.member && S.member.name) || S.user.email;
  var navTop = NAV.map(function (x) { return '<button data-go="' + x[0] + '" aria-current="' + (V.view === x[0] || (x[0] === "jobs" && V.view === "job")) + '">' + esc(x[1]) + (x[0] === "today" && n ? '<span class="count">' + n + "</span>" : "") + "</button>"; }).join("");
  app.innerHTML = '<header class="hdr"><div class="hwrap"><button class="brand" data-go="today" aria-label="Holdsy home"><i></i>holdsy</button>' +
    '<nav class="tnav" aria-label="Main">' + navTop + '</nav>' +
    '<details class="acct"><summary aria-label="Account"><span class="av">' + esc(initials(who)) + '</span><span class="acct-n">' + esc(S.company ? S.company.name : "") + '</span></summary><div class="acct-m">' +
    '<div class="acct-who"><b>' + esc(who) + '</b><span>' + esc(S.user.email) + '</span></div>' +
    (S.companies.length > 1 ? '<label>Company<select id="cosel">' + S.companies.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === S.cid ? " selected" : "") + ">" + esc(c.name) + "</option>"; }).join("") + "</select></label>" : "") +
    '<button data-go="settings">Settings</button><button data-go="team">Team</button>' + (S.admin ? '<button data-go="admin">Holdsy admin</button>' : "") + '<a href="/help.html" target="_blank" rel="noopener">Help centre</a><button data-act="signout">Sign out</button></div></details></div></header>' +
    '<main><div class="top"><h1 id="title"></h1><span class="sp"></span><div id="topacts" class="toolbar" style="margin:0"></div></div><div id="page"></div></main>' +
    '<nav class="bnav">' + NAV.filter(function (x) { return x[0] !== "team" && x[0] !== "settings" && (!CR.on() || ["today", "jobs", "content", "calendar", "brands"].indexOf(x[0]) > -1); }).map(function (x) { return '<button data-go="' + x[0] + '" aria-current="' + (V.view === x[0] || (x[0] === "jobs" && V.view === "job")) + '">' + ICON[x[0]] + esc(x[1]) + (x[0] === "today" && n ? '<span class="count">' + n + "</span>" : "") + "</button>"; }).join("") + "</nav>";
  var cs = $("#cosel"); if (cs) cs.addEventListener("change", function () { S.cid = cs.value; try { localStorage.setItem("holdsy-company", S.cid); } catch (e) { /* storage off */ } refresh(true); });
}
function render() {
  if (needsCard()) { cardView(); if (S.inviteMsg) { toast(S.inviteMsg, S.inviteBad); S.inviteMsg = ""; S.inviteBad = false; } return; }
  shell();
  var page = $("#page"), title = $("#title"), acts = $("#topacts");
  var views = { admin: S.admin ? viewAdmin : viewToday, invoices: viewInvoices, today: CR.on() ? CR.viewHome : viewToday, content: CR.viewContent, calendar: CR.viewCalendar, brands: CR.viewBrands, kit: CR.viewKit, campaign: function (pg, t, a) { CR.viewCampaign(pg, t, a, V.id); }, jobs: viewJobs, job: viewJob, crew: viewCrew, clients: viewClients, team: viewTeam, settings: viewSettings };
  (views[V.view] || viewToday)(page, title, acts);
  var bb = billingBanner(); if (bb) page.insertAdjacentHTML("afterbegin", bb);
  var eb = emailBanner(); if (eb) page.insertAdjacentHTML("afterbegin", eb);
  if (S.inviteMsg) { toast(S.inviteMsg, S.inviteBad); S.inviteMsg = ""; S.inviteBad = false; }
}
function go(h) { location.hash = h; }
function route() {
  var h = location.hash.replace(/^#/, ""); var p = h.split("/");
  if (p[0] === "welcome") {
    try { sessionStorage.setItem("holdsy-card-at", String(Date.now())); } catch (e) { /* storage off */ }
    S.inviteMsg = "You're in! Your 14-day free trial has started."; S.inviteBad = false;
    try { history.replaceState(null, "", "#today"); } catch (e) { /* old browser */ }
    p = ["today"];
    [2000, 5000, 10000, 20000].forEach(function (t) { setTimeout(function () { if (S.company) refresh().catch(function () { }); }, t); });
  }
  if (p[0] === "card") { S.inviteMsg = "No problem. Add a card whenever you're ready, nothing is taken today."; try { history.replaceState(null, "", "#today"); } catch (e) { /* old browser */ } p = ["today"]; }
  if (p[0] === "settings" && /^billing-/.test(p[1] || "")) {
    var ok = p[1] === "billing-done";
    S.inviteMsg = ok ? "Thank you! Your plan is being set up, this takes a few seconds." : "Checkout cancelled. Nothing was charged."; S.inviteBad = false;
    try { history.replaceState(null, "", "#settings"); } catch (e) { /* old browser */ }
    p = ["settings"];
    if (ok) [3000, 8000].forEach(function (t) { setTimeout(function () { if (S.company) refresh().catch(function () { }); }, t); });
  }
  if (p[0] === "job" && p[1]) { if (V.id !== p[1]) V.jtab = CR.on() ? "plan" : "crew"; V.view = "job"; V.id = p[1]; } else if (p[0] === "campaign" && p[1]) { V.view = "campaign"; V.id = p[1]; } else if (["today", "jobs", "crew", "invoices", "clients", "team", "settings", "admin", "content", "calendar", "brands", "kit"].indexOf(p[0]) > -1) { V.view = p[0]; V.id = ""; } else { V.view = "today"; V.id = ""; }
  if (S.company) render();
}

/* ---------- today ---------- */
function trialLine() {
  var c = S.company; if (!c) return "";
  if (viewAs()) return '<span class="pill s-asked">Previewing ' + esc(PLANS[viewAs()].name) + "</span>";
  if (c.subscription_status !== "trialing") return "";
  var d = Math.ceil((new Date(c.trial_ends_at) - Date.now()) / 864e5);
  var pick = !c.stripe_subscription_id && isOwner() ? ' <button class="btn btn-sm btn-line" data-go="settings">Pick a plan</button>' : "";
  return d > 0 ? '<span class="pill s-maybe">' + esc(PLANS[planKey()].name) + " · free trial · " + d + " day" + (d === 1 ? "" : "s") + " left</span>" + (d <= 5 ? pick : "") : '<span class="pill s-declined">Trial ended</span>' + pick;
}
/* ---------- first-run checklist (3 Dec 2026): ticks itself off from real data ---------- */
function checklistSteps() {
  var me = (S.user.email || "").toLowerCase();
  var draft = S.jobs.find(function (j) { return j.status !== "live"; }) || S.jobs[0];
  var steps = [
    { done: S.crew.length > 0, t: "Add your crew", s: "Drop in a spreadsheet, a Google Sheets export or your phone contacts. Holdsy sorts the columns out.", btn: 'data-act="import"', b: "Import crew" },
    { done: S.crew.some(function (c) { return (c.email || "").toLowerCase() === me; }), t: "Add yourself as crew", s: "Try asks, start forms and call sheets on your own phone before your crew see them.", btn: 'data-act="add-me"', b: "Add me" },
    { done: S.jobs.length > 0, t: "Add a job", s: "Dates, location and the roles you need, with day rates.", btn: 'data-act="new-job"', b: "Add a job" },
    { done: S.asks.some(function (a) { return a.status !== "queued"; }), t: "Send your first ask", s: "Put people in the order you'd ring them and press start. Holdsy asks, chases and books the first yes.", btn: draft ? 'data-go="job/' + esc(draft.id) + '"' : 'data-act="new-job"', b: "Pick who to ask" }
  ];
  if (isOwner() && PLANS[planKey()].seats !== 1) steps.push({ done: S.members.length > 1 || (S.invites || []).length > 0, t: "Invite your team", s: "Bookers share the same crew list, jobs and paperwork.", btn: 'data-go="team"', b: "Invite" });
  return steps;
}
function checklistHidden() { try { return localStorage.getItem("holdsy-checklist-" + S.cid) === "hidden"; } catch (e) { return false; } }
function checklistHTML() {
  var st = checklistSteps(), n = st.filter(function (x) { return x.done; }).length;
  if (n === st.length || checklistHidden()) return "";
  var next = st.findIndex(function (x) { return !x.done; });
  return '<section class="card" id="getgoing"><div class="card-h"><h2>Get Holdsy working for you</h2><span class="small muted">' + n + " of " + st.length + ' done</span></div><div class="card-b"><div class="bar" style="margin:0 0 12px"><i style="width:' + Math.round(n / st.length * 100) + '%"></i></div><ul class="rows">' +
    st.map(function (x, i) { return '<li><span class="av" style="' + (x.done ? "background:#E9FFF4;color:#0B6B43" : "") + '">' + (x.done ? "✓" : i + 1) + '</span><div class="grow"><div class="t"' + (x.done ? ' style="text-decoration:line-through;color:var(--mut)"' : "") + ">" + esc(x.t) + "</div>" + (x.done ? "" : '<div class="small muted">' + esc(x.s) + "</div>") + "</div>" + (x.done ? "" : '<button class="btn btn-sm' + (i === next ? "" : " btn-line") + '" ' + x.btn + ">" + esc(x.b) + "</button>") + "</li>"; }).join("") +
    '</ul><p class="small" style="margin:10px 0 0"><button class="link" data-act="hide-checklist">Hide this</button></p></div></section>';
}
function viewToday(page, title, acts) {
  title.textContent = "Today";
  acts.innerHTML = trialLine() + '<button class="btn" data-act="new-job">+ New ' + esc(WD().job) + '</button>';
  var live = S.jobs.filter(function (j) { return j.status === "live"; });
  var dw = depsWaiting();
  var mb = needsYou(), em = emptyRoles(), dbl = doubleBooked(), pq = moneyNudges().concat(paperIssues()), newApps = S.posts.filter(function (p) { return S.apps.some(function (x) { return x.post_id === p.id && x.status === "new"; }); });
  var fresh = !S.crew.length && !S.jobs.length;
  var booked = S.asks.filter(function (a) { return a.status === "confirmed" && (byId(S.jobs, a.job_id) || {}).status === "live"; }).length;
  var waiting = S.asks.filter(function (a) { return a.status === "asked"; }).length;
  page.innerHTML = dashSwitch() + checklistHTML() + dashHTML() +
    '<div class="stats"><div class="stat hl"><b>' + (mb.length + dw.length + em.length + newApps.length + dbl.length + pq.length) + '</b><span>Need you</span></div><div class="stat"><b>' + live.length + '</b><span>' + esc(WD().Jobs) + ' asking</span></div><div class="stat"><b>' + waiting + '</b><span>Waiting on replies</span></div><div class="stat"><b>' + booked + "</b><span>Booked on live jobs</span></div></div>" +
    '<div class="cols"><div>' +
    '<section class="card"><div class="card-h"><h2>Needs you</h2></div><div class="card-b">' +
    (mb.length || dw.length || em.length || newApps.length || dbl.length || pq.length ? '<ul class="rows">' + dw.map(depRow).join("") + pq.map(function (x) { return '<li><span class="av" style="background:#FFF1D6">!</span><div class="grow"><div class="t">' + esc(x.t) + '</div><div class="small muted">' + esc(x.s) + '</div></div><button class="btn btn-sm" ' + x.btn + ">" + esc(x.b) + "</button></li>"; }).join("") + dbl.map(function (d) { var c = byId(S.crew, d.ask.crew_id) || {}; var r = byId(S.roles, d.ask.role_id) || {}; return '<li><span class="av" style="background:#FDE7E2;color:#9B2A0E">!</span><div class="grow"><div class="t">' + esc(c.name || "Someone") + " is double-booked</div><div class=\"small muted\">" + esc(r.title || "") + " on " + esc(d.job.title) + " and on " + esc(d.other.title) + " · " + esc(dates(d.job.start_date, d.job.end_date)) + '</div></div><button class="btn btn-sm" data-go="job/' + esc(d.job.id) + '">Sort it</button></li>'; }).join("") + newApps.map(function (p) { var n2 = S.apps.filter(function (x) { return x.post_id === p.id && x.status === "new"; }).length; return '<li><span class="av" style="background:#E9FFF4">📣</span><div class="grow"><div class="t">' + n2 + " new application" + (n2 === 1 ? "" : "s") + '</div><div class="small muted">' + esc(p.title) + (p.production ? " · " + esc(p.production) : "") + '</div></div><button class="btn btn-sm" data-act="open-post" data-id="' + esc(p.id) + '">Review</button></li>'; }).join("") + mb.map(maybeRow).join("") + em.map(function (r) { var j = byId(S.jobs, r.job_id) || {}; return '<li>' + '<span class="av" style="background:#FFF1D6">!</span><div class="grow"><div class="t">' + esc(r.title) + " list has run out</div><div class=\"small muted\">" + esc(j.title) + '</div></div><button class="btn btn-sm" data-go="job/' + esc(j.id) + '">Add crew</button></li>'; }).join("") + "</ul>"
      : '<div class="empty"><div class="big">✓</div>Nothing waiting on you. Holdsy is doing the asking.</div>') + "</div></section>" +
    weekCallsHTML() +
    '<section class="card"><div class="card-h"><h2>' + esc(WD().Jobs) + ' asking now</h2></div><div class="card-b">' +
    (live.length ? '<ul class="rows">' + live.map(function (j) { var st = jobStats(j); return '<li style="cursor:pointer" data-go="job/' + esc(j.id) + '"><div class="grow"><div class="t">' + esc(j.title) + '</div><div class="small muted">' + esc(dates(j.start_date, j.end_date)) + (j.location ? " · " + esc(j.location) : "") + '</div><div class="bar" style="margin-top:6px"><i style="width:' + st.pct + '%"></i></div></div><span class="small muted">' + st.booked + "/" + st.need + " booked</span></li>"; }).join("") + "</ul>"
      : '<div class="empty">No ' + esc(WD().jobs) + ' asking crew right now. <button class="link" data-act="new-job">Add a ' + esc(WD().job) + '</button></div>') + "</div></section></div>" +
    '<section class="card"><div class="card-h"><h2>What Holdsy\'s done</h2></div><div class="card-b">' + activityHTML(S.activity.slice(0, 25)) + "</div></section></div>" +
    overviewHTML();
}

/* ---------- live business dashboard (top of Today) ---------- */
function dashNumbers(now) {
  now = now || new Date();
  var mk = ymd(now).slice(0, 7), today = ymd(now);
  var inv = (S.cinv || []).filter(function (x) { return x.status !== "void" && x.status !== "draft"; });
  var paidM = inv.filter(function (x) { return x.status === "paid" && monthKey(x.paid_at) === mk; }).reduce(function (n, x) { return n + +x.total; }, 0);
  var open = inv.filter(function (x) { return x.status === "sent" || x.status === "viewed"; });
  var owed = open.reduce(function (n, x) { return n + +x.total; }, 0);
  var late = open.filter(function (x) { return x.due_date && x.due_date < today; });
  var lateAmt = late.reduce(function (n, x) { return n + +x.total; }, 0);
  var oq = (S.quotes || []).filter(function (x) { return x.status === "sent" || x.status === "viewed"; });
  var pipe = oq.reduce(function (n, x) { return n + +x.total; }, 0);
  var newEnq = (S.enquiries || []).filter(function (e) { return e.status === "new" || e.status === "contacted"; }).length;
  var jm = S.jobs.filter(function (j) { return j.status !== "cancelled" && monthKey(j.start_date) === mk; });
  var conf = S.asks.filter(function (a) { return a.status === "confirmed"; });
  var days = 0, spend = 0;
  conf.forEach(function (a) { var j = byId(S.jobs, a.job_id); if (!j || j.status === "cancelled" || monthKey(j.start_date) !== mk) return; var d = jobDays(j); days += d; spend += askRate(a) * d; });
  var months = [];
  for (var i = 5; i >= 0; i--) { var d = new Date(now.getFullYear(), now.getMonth() - i, 1), k = ymd(d).slice(0, 7); months.push({ key: k, label: MON[d.getMonth()], now: i === 0,
    billed: inv.filter(function (x) { return monthKey(x.issue_date) === k; }).reduce(function (n, x) { return n + +x.total; }, 0),
    paid: inv.filter(function (x) { return x.status === "paid" && monthKey(x.paid_at) === k; }).reduce(function (n, x) { return n + +x.total; }, 0) }); }
  return { paidM: paidM, owed: owed, openN: open.length, lateN: late.length, lateAmt: lateAmt, pipe: pipe, quotesN: oq.length, newEnq: newEnq, jobsM: jm.length, days: days, spend: spend, months: months };
}
function pairBarsSVG(months, colA, colB) {
  var W = 560, H = 220, top = 24, bot = 26, n = months.length, bw = (W - 8) / n, ph = H - top - bot;
  var max = Math.max.apply(null, months.map(function (m) { return Math.max(m.billed, m.paid); }).concat([1]));
  var p = Math.pow(10, Math.floor(Math.log10(max))), f = max / p, cap = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  var grid = [0.5, 1].map(function (g) { var y = top + ph - ph * g; return '<line x1="4" x2="' + (W - 4) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" class="gl"/>'; }).join("");
  function bar(x, w, v, c, lbl, op) { if (!v) return ""; var h = Math.max(3, ph * v / cap), y = top + ph - h, r = Math.min(4, h / 2, w / 2);
    return '<path d="M' + x.toFixed(1) + "," + (top + ph) + "V" + (y + r).toFixed(1) + "q0,-" + r + " " + r + ",-" + r + "H" + (x + w - r).toFixed(1) + "q" + r + ",0 " + r + "," + r + "V" + (top + ph) + 'Z" fill="' + c + '"' + (op ? ' fill-opacity=".6"' : "") + "><title>" + esc(lbl + ": " + money(v, cur())) + "</title></path>"; }
  return '<svg viewBox="0 0 ' + W + " " + H + '" class="bars" role="img" aria-label="Invoiced and paid by month">' + grid + months.map(function (m, i) {
    var w = Math.min(22, bw * 0.3), gap = 4, x0 = 4 + i * bw + (bw - (2 * w + gap)) / 2;
    return "<g>" + bar(x0, w, m.billed, colA, m.label + " invoiced", !m.now) + bar(x0 + w + gap, w, m.paid, colB, m.label + " paid", !m.now) +
      (m.paid ? '<text x="' + (x0 + w + gap + w / 2).toFixed(1) + '" y="' + (top + ph - Math.max(3, ph * m.paid / cap) - 6).toFixed(1) + '" text-anchor="middle" class="bv">' + esc(shortMoney(m.paid)) + "</text>" : "") +
      '<text x="' + (x0 + w + gap / 2).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" class="bl' + (m.now ? " now" : "") + '">' + m.label + "</text></g>";
  }).join("") + '<line x1="4" x2="' + (W - 4) + '" y1="' + (top + ph) + '" y2="' + (top + ph) + '" stroke="#D9D9D2"/></svg>';
}
function dashHTML() {
  if (!S.jobs.length && !S.crew.length && !(S.cinv || []).length) return "";
  var d = dashNumbers(), mon = MON[new Date().getMonth()];
  var live = '<span class="live-dot" title="Updates every few seconds"><i></i>Live</span>';
  if (!bizOn()) {
    return '<section class="dash"><div class="dash-h"><h2>' + esc(mon) + " so far</h2>" + live + '</div><div class="dash-t">' +
      '<div class="dt"><span>Jobs</span><b>' + d.jobsM + "</b></div>" +
      '<div class="dt"><span>Crew days booked</span><b>' + d.days + "</b></div>" +
      '<div class="dt"><span>Crew spend</span><b>' + esc(shortMoney(d.spend)) + "</b></div>" +
      '<div class="dt"><span>Waiting on replies</span><b>' + S.asks.filter(function (a) { return a.status === "asked"; }).length + "</b></div></div></section>";
  }
  var hasMoney = d.months.some(function (m) { return m.billed || m.paid; });
  return '<section class="dash"><div class="dash-h"><h2>Your business in ' + esc(mon) + "</h2>" + live + '</div><div class="dash-t">' +
    '<div class="dt good"><span>Paid this month</span><b>' + esc(shortMoney(d.paidM)) + "</b></div>" +
    '<div class="dt' + (d.lateN ? " warn" : "") + '" data-go="clients" data-ctab="cinv"><span>Owed to you</span><b>' + esc(shortMoney(d.owed)) + "</b><em>" + (d.lateN ? d.lateN + " overdue · " + esc(shortMoney(d.lateAmt)) : d.openN ? d.openN + " invoice" + (d.openN === 1 ? "" : "s") + " out" : "Nothing outstanding") + "</em></div>" +
    '<div class="dt" data-go="clients" data-ctab="pipeline"><span>In the pipeline</span><b>' + esc(shortMoney(d.pipe)) + "</b><em>" + d.quotesN + " quote" + (d.quotesN === 1 ? "" : "s") + " out · " + d.newEnq + " enquir" + (d.newEnq === 1 ? "y" : "ies") + "</em></div>" +
    '<div class="dt"><span>Crew days booked</span><b>' + d.days + "</b><em>" + d.jobsM + " job" + (d.jobsM === 1 ? "" : "s") + " · " + esc(shortMoney(d.spend)) + " crew cost</em></div></div>" +
    '<div class="dash-c"><div class="dash-lg"><span><i style="background:' + CH.blue + '"></i>Invoiced</span><span><i style="background:' + CH.green + '"></i>Paid</span><span class="muted">Last 6 months</span></div>' +
    (hasMoney ? pairBarsSVG(d.months, CH.blue, CH.green) : '<p class="small muted" style="margin:8px 0 4px">Send your first client invoice and you\'ll see money in and out here, month by month. <button class="link" data-act="new-cinv">Create an invoice</button></p>') + "</div></section>";
}

/* ---------- at a glance: charts ---------- */
var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function ymd(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function monthKey(s) { return s ? String(s).slice(0, 7) : ""; }
function periodRange() {
  var n = new Date(), y = n.getFullYear(), m = n.getMonth();
  if (V.period === "year") return { from: y + "-01-01", to: y + "-12-31", label: "this year" };
  if (V.period === "3m") return { from: ymd(new Date(y, m - 2, 1)), to: ymd(new Date(y, m + 1, 0)), label: "in the last 3 months" };
  return { from: ymd(new Date(y, m, 1)), to: ymd(new Date(y, m + 1, 0)), label: "this month" };
}
function barMonths() {
  var n = new Date(), out = [], start, count;
  if (V.period === "year") { start = new Date(n.getFullYear(), 0, 1); count = 12; } else { start = new Date(n.getFullYear(), n.getMonth() - 2, 1); count = 6; }
  for (var i = 0; i < count; i++) { var d = new Date(start.getFullYear(), start.getMonth() + i, 1); out.push({ key: ymd(d).slice(0, 7), label: MON[d.getMonth()], now: d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear() }); }
  return out;
}
function jobDays(j) { if (!j.start_date) return 1; var a = new Date(j.start_date), b = new Date(j.end_date || j.start_date); return Math.max(1, Math.round((b - a) / 864e5) + 1); }
function askRate(a) { var r = byId(S.roles, a.role_id) || {}; return a.agreed_rate != null ? +a.agreed_rate : (r.day_rate != null ? +r.day_rate : 0); }
function inRange(s, rg) { return s && s >= rg.from && s <= rg.to; }
function dur(ms) { var h = ms / 36e5; return h < 1 ? Math.max(1, Math.round(ms / 6e4)) + " min" : h < 48 ? Math.round(h) + " hr" + (Math.round(h) === 1 ? "" : "s") : (h / 24).toFixed(1).replace(/\.0$/, "") + " days"; }
// Chart colours: validated for colour-blind separation (dataviz checks). Legends always show labels and numbers.
var CH = { blue: "#257DE0", orange: "#F47230", aqua: "#00B894", yellow: "#F2A600", pink: "#EE7FAC", green: "#1F9D63", violet: "#6A4CE2", red: "#EC4647", grey: "#C9C9C2", grey2: "#9C9C95" };
function donutSVG(parts, centre, sub) {
  var tot = parts.reduce(function (n, p) { return n + p.v; }, 0), R = 78, SW = 30, C = 2 * Math.PI * R, off = 0, live = parts.filter(function (p) { return p.v; });
  var gap = live.length > 1 ? 3 : 0;
  var arcs = tot ? live.map(function (p) {
    var len = p.v / tot * C, d = Math.max(len - gap, 0.5);
    var el = '<circle class="seg" r="' + R + '" cx="100" cy="100" fill="none" stroke="' + p.c + '" stroke-width="' + SW + '" stroke-dasharray="' + d.toFixed(2) + " " + (C - d).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 100 100)"><title>' + esc(p.l) + ": " + p.v + " (" + Math.round(p.v / tot * 100) + "%)</title></circle>";
    off += len; return el;
  }).join("") : '<circle r="' + R + '" cx="100" cy="100" fill="none" stroke="#EFEFEA" stroke-width="' + SW + '"/>';
  return '<svg viewBox="0 0 200 200" class="donut" role="img" aria-label="' + esc(sub + ": " + parts.map(function (p) { return p.l + " " + p.v; }).join(", ")) + '">' + arcs + '<text x="100" y="98" text-anchor="middle" class="dn-n">' + esc(centre) + '</text><text x="100" y="122" text-anchor="middle" class="dn-s">' + esc(sub) + "</text></svg>";
}
function legendHTML(parts) {
  var tot = parts.reduce(function (n, p) { return n + p.v; }, 0);
  return '<ul class="legend">' + parts.map(function (p) { return '<li' + (p.v ? "" : ' class="zero"') + '><i style="background:' + p.c + '"></i><span class="grow">' + esc(p.l) + "</span><b>" + p.v + '</b><span class="pc">' + (tot ? Math.round(p.v / tot * 100) + "%" : "") + "</span></li>"; }).join("") + "</ul>";
}
function barsSVG(months, vals, fmt, colour) {
  var W = 560, H = 240, top = 26, bot = 28, n = months.length, bw = (W - 8) / n, max = Math.max.apply(null, vals.concat([1])), ph = H - top - bot;
  var nice = function (m) { var p = Math.pow(10, Math.floor(Math.log10(m))), f = m / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }, cap = nice(max);
  var grid = [0.5, 1].map(function (f) { var y = top + ph - ph * f; return '<line x1="4" x2="' + (W - 4) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" class="gl"/>'; }).join("");
  return '<svg viewBox="0 0 ' + W + " " + H + '" class="bars" role="img">' + grid + months.map(function (m, i) {
    var v = vals[i], h = v ? Math.max(4, ph * v / cap) : 0, w = Math.min(46, bw * 0.62), x = 4 + i * bw + (bw - w) / 2, y = top + ph - h, r = Math.min(6, h / 2, w / 2);
    var bar = v ? '<path d="M' + x.toFixed(1) + "," + (top + ph) + "V" + (y + r).toFixed(1) + "q0,-" + r + " " + r + ",-" + r + "H" + (x + w - r).toFixed(1) + "q" + r + ",0 " + r + "," + r + "V" + (top + ph) + 'Z" fill="' + colour + '"' + (m.now ? "" : ' fill-opacity=".55"') + "><title>" + m.label + ": " + esc(fmt(v)) + "</title></path>" : "";
    return '<g class="bg"><rect x="' + (4 + i * bw).toFixed(1) + '" y="' + top + '" width="' + bw.toFixed(1) + '" height="' + ph + '" fill="transparent"><title>' + m.label + ": " + esc(fmt(v)) + "</title></rect>" + bar +
      (v ? '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (y - 7).toFixed(1) + '" text-anchor="middle" class="bv">' + esc(fmt(v)) + "</text>" : "") +
      '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" class="bl' + (m.now ? " now" : "") + '">' + m.label + "</text></g>";
  }).join("") + '<line x1="4" x2="' + (W - 4) + '" y1="' + (top + ph) + '" y2="' + (top + ph) + '" stroke="#D9D9D2"/></svg>';
}
function shortMoney(n) { var c = SYM[cur()] || "£"; return n >= 10000 ? c + Math.round(n / 1000) + "k" : n >= 1000 ? c + (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : c + Math.round(n); }
function overviewHTML() {
  var today = ymd(new Date()), rg = periodRange();
  var active = S.jobs.filter(function (j) { return j.status !== "cancelled"; });
  // donut: where crew stand on upcoming jobs
  var up = active.filter(function (j) { return j.status !== "done" && (!j.start_date || (j.end_date || j.start_date) >= today); });
  var D = { booked: 0, waiting: 0, maybe: 0, toask: 0, none: 0 };
  up.forEach(function (j) { S.roles.filter(function (r) { return r.job_id === j.id; }).forEach(function (r) {
    var st = roleStats(r), need = r.positions, b = Math.min(st.booked, need), left = need - b, w = Math.min(st.asked, left); left -= w; var m = Math.min(st.maybe, left); left -= m; var qd = Math.min(st.queued, left); left -= qd;
    D.booked += b; D.waiting += w; D.maybe += m; D.toask += qd; D.none += left; }); });
  var parts = [{ l: "Booked", v: D.booked, c: CH.green }, { l: "Waiting on a reply", v: D.waiting, c: CH.yellow }, { l: "Said maybe", v: D.maybe, c: CH.violet }, { l: "Still to ask", v: D.toask, c: CH.grey }, { l: "Nobody left to ask", v: D.none, c: CH.red }];
  var totSlots = parts.reduce(function (n, p) { return n + p.v; }, 0);
  // monthly bars
  var months = barMonths(), jobsPer = months.map(function (m) { return active.filter(function (j) { return monthKey(j.start_date) === m.key; }).length; });
  var conf = S.asks.filter(function (a) { return a.status === "confirmed"; });
  var spendPer = months.map(function (m) { return conf.reduce(function (n, a) { var j = byId(S.jobs, a.job_id); return j && j.status !== "cancelled" && monthKey(j.start_date) === m.key ? n + askRate(a) * jobDays(j) : n; }, 0); });
  // period numbers
  var pj = active.filter(function (j) { return inRange(j.start_date, rg); }), pjIds = pj.map(function (j) { return j.id; });
  var pRoles = S.roles.filter(function (r) { return pjIds.indexOf(r.job_id) > -1; });
  var need = pRoles.reduce(function (n, r) { return n + r.positions; }, 0), got = pRoles.reduce(function (n, r) { return n + Math.min(r.positions, roleStats(r).booked); }, 0);
  var pAsks = S.asks.filter(function (a) { return pjIds.indexOf(a.job_id) > -1; });
  var askedEver = pAsks.filter(function (a) { return a.asked_at; }), replied = askedEver.filter(function (a) { return ["confirmed", "declined", "maybe"].indexOf(a.status) > -1 || (a.status === "released" && a.replied_at); });
  var yesT = pAsks.filter(function (a) { return a.status === "confirmed" && a.asked_at && a.replied_at; }).map(function (a) { return new Date(a.replied_at) - new Date(a.asked_at); }).sort(function (a, b) { return a - b; });
  var med = yesT.length ? yesT[Math.floor(yesT.length / 2)] : null;
  var spend = pAsks.filter(function (a) { return a.status === "confirmed"; }).reduce(function (n, a) { return n + askRate(a) * jobDays(byId(S.jobs, a.job_id) || {}); }, 0);
  // top crew + hardest roles
  var tc = {}; pAsks.filter(function (a) { return a.status === "confirmed"; }).forEach(function (a) { tc[a.crew_id] = (tc[a.crew_id] || 0) + 1; });
  var top = Object.keys(tc).map(function (k) { return { c: byId(S.crew, k) || { name: "Removed crew" }, n: tc[k] }; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 5);
  var hr = {}; pAsks.forEach(function (a) { var r = byId(S.roles, a.role_id); if (!r) return; var k = r.title.trim().toLowerCase(); hr[k] = hr[k] || { t: r.title, no: 0, asked: 0 }; if (a.asked_at) hr[k].asked++; if (a.status === "declined" || a.status === "no_reply") hr[k].no++; });
  var hard = Object.keys(hr).map(function (k) { return hr[k]; }).filter(function (x) { return x.no; }).sort(function (a, b) { return b.no - a.no || b.asked - a.asked; }).slice(0, 4);
  var period = '<div class="tabs" style="margin:0;border:0">' + [["month", "This month"], ["3m", "3 months"], ["year", "This year"]].map(function (p) { return '<button data-act="ov-period" data-p="' + p[0] + '" aria-selected="' + (V.period === p[0]) + '">' + p[1] + "</button>"; }).join("") + "</div>";
  var maxTop = top.length ? top[0].n : 1;
  return '<div class="ov-head"><h2>At a glance</h2>' + period + "</div>" +
    '<div class="stats ov-stats"><div class="stat"><b>' + pj.length + "</b><span>Jobs " + esc(rg.label) + '</span></div><div class="stat"><b>' + (need ? Math.round(got / need * 100) + "%" : "–") + "</b><span>Roles filled (" + got + " of " + need + ')</span></div><div class="stat"><b>' + (med != null ? dur(med) : "–") + '</b><span>Typical time to a yes</span></div><div class="stat"><b>' + (askedEver.length ? Math.round(replied.length / askedEver.length * 100) + "%" : "–") + '</b><span>Crew who replied</span></div><div class="stat"><b>' + esc(shortMoney(spend)) + "</b><span>Crew booked " + esc(rg.label) + "</span></div></div>" +
    '<div class="ov-grid">' +
    '<section class="card"><div class="card-h"><h2>Crew on upcoming jobs</h2></div><div class="card-b ov-donut">' + donutSVG(parts, totSlots ? Math.round(D.booked / totSlots * 100) + "%" : "–", totSlots ? "booked" : "no jobs yet") + legendHTML(parts) + "</div></section>" +
    '<section class="card"><div class="card-h"><h2>Jobs by month</h2></div><div class="card-b">' + barsSVG(months, jobsPer, function (v) { return String(v); }, CH.blue) + (jobsPer.some(Boolean) ? "" : '<p class="small muted" style="margin:6px 0 0">Your jobs will show here by month. <button class="link" data-act="new-job">Add a job</button></p>') + "</div></section>" +
    '<section class="card"><div class="card-h"><h2>Crew spend by month</h2></div><div class="card-b">' + barsSVG(months, spendPer, shortMoney, CH.aqua) + '<p class="small muted" style="margin:6px 0 0">' + (spendPer.some(Boolean) ? "Booked day rates × days on each job." : "What you spend on crew, once people are booked through Holdsy.") + '</p></div></section>' +
    '<section class="card"><div class="card-h"><h2>Most booked</h2></div><div class="card-b">' + (top.length ? '<ul class="hbars">' + top.map(function (t) { return '<li><span class="grow">' + esc(t.c.name) + '<span class="small muted"> ' + esc(t.c.role || "") + '</span></span><span class="hb"><i style="width:' + Math.round(t.n / maxTop * 100) + '%"></i></span><b>' + t.n + "</b></li>"; }).join("") + "</ul>" : '<p class="small muted">No bookings ' + esc(rg.label) + " yet.</p>") +
      '<div style="font-weight:700;margin:14px 0 6px">Hardest to fill</div>' + (hard.length ? '<ul class="rows">' + hard.map(function (h) { return '<li style="padding:6px 0"><span class="grow">' + esc(h.t) + '</span><span class="small muted">' + h.no + " of " + h.asked + " asked said no or didn't reply</span></li>"; }).join("") + "</ul>" : '<p class="small muted">Nothing tricky ' + esc(rg.label) + ".</p>") + "</div></section>" +
    "</div>";
}
function maybeRow(a) {
  var c = byId(S.crew, a.crew_id) || {}, r = byId(S.roles, a.role_id) || {}, j = byId(S.jobs, a.job_id) || {};
  return "<li style=\"align-items:flex-start\">" + av(c.name) + '<div class="grow"><div class="t">' + esc(c.name) + ' said maybe</div><div class="small muted">' + esc(r.title) + " · " + esc(j.title) + (a.counter_rate != null ? " · asked for <b>" + esc(money(a.counter_rate, cur())) + "/day</b> (you offered " + esc(money(r.day_rate, cur()) || "no rate") + ")" : "") + "</div>" + (a.reply_note ? '<div class="note">“' + esc(a.reply_note) + '”</div>' : "") +
    '<div class="toolbar" style="margin:8px 0 0"><button class="btn btn-sm" data-act="decide" data-id="' + esc(a.id) + '" data-ok="1">Book them' + (a.counter_rate != null ? " at " + esc(money(a.counter_rate, cur())) : "") + '</button><button class="btn btn-sm btn-line" data-act="decide" data-id="' + esc(a.id) + '" data-ok="0">Pass</button></div></div></li>';
}
function activityHTML(list) {
  if (!list.length) return '<div class="empty">Nothing yet. Everything Holdsy does shows up here.</div>';
  return '<ul class="rows">' + list.map(function (x) { return '<li style="padding:8px 0"><div class="grow small">' + esc(x.message) + '</div><span class="small muted" style="white-space:nowrap">' + esc(ago(x.created_at)) + "</span></li>"; }).join("") + "</ul>";
}

/* ---------- jobs ---------- */
function viewJobs(page, title, acts) {
  title.textContent = WD().Jobs;
  acts.innerHTML = '<button class="btn btn-line" data-act="new-post">Post a job role</button><button class="btn" data-act="new-job">+ New ' + esc(WD().job) + '</button>';
  if (V.jobsF === "posts") { acts.innerHTML = '<button class="btn" data-act="new-post">+ Post a job role</button>'; page.innerHTML = jobsTabs() + postsList(); return; }
  var F = { active: ["draft", "live"], done: ["done"], all: ["draft", "live", "done", "cancelled"] };
  var js = S.jobs.filter(function (j) { return F[V.jobsF].indexOf(j.status) > -1; });
  page.innerHTML = jobsTabs() +
    (js.length ? '<div class="jobs">' + js.map(function (j) { var st = jobStats(j); return '<div class="job" data-go="job/' + esc(j.id) + '"><div style="display:flex;gap:8px;align-items:center"><h3 class="d up grow">' + esc(j.title) + "</h3>" + pill(j.status, JOB_LABEL[j.status]) + '</div>' + (jobClashCount(j) ? '<div class="chips"><span class="chip bad">' + jobClashCount(j) + " double-booked</span></div>" : "") + '<div class="small muted">' + esc(dates(j.start_date, j.end_date)) + (j.location ? " · " + esc(j.location) : "") + '</div>' + (jobCalls(j).length ? '<div class="small muted">' + esc(kindsSummary(jobCalls(j))) + (jobStops(j).length ? " · " + jobStops(j).length + " venues" : "") + "</div>" : "") + '<div class="bar"><i style="width:' + st.pct + '%"></i></div><div class="small">' + st.booked + " of " + st.need + " booked · " + st.roles + " role" + (st.roles === 1 ? "" : "s") + "</div>" + miniTaskBar(j) + "</div>"; }).join("") + "</div>"
      : '<div class="card empty"><div class="big">' + IND().emptyIcon + '</div><p>' + (S.jobs.length ? "Nothing here." : esc(IND().emptyJobs)) + '</p><button class="btn" data-act="new-job">+ New ' + esc(WD().job) + '</button></div>') +
    (S.company && S.company.cal_token ? '<p class="small muted" style="margin:16px 0 0">&#128197; See every job, with who\'s booked and pencilled, in Google, Outlook or Apple Calendar. <button type="button" class="link" data-go="settings">Add Holdsy to your calendar</button></p>' : "");
}
function jobForm(j) {
  j = j || {};
  var rs = j.id ? S.roles.filter(function (r) { return r.job_id === j.id; }) : [];
  openDrawer(j.id ? "Edit " + WD().job : "New " + WD().job,
    '<form id="jf" novalidate><div class="f">' + (!j.id && (S.templates || []).some(function (t) { return t.kind === "job"; }) ? '<label class="full">Start from a template<select id="jtpl"><option value="">No template</option>' + S.templates.filter(function (t) { return t.kind === "job"; }).map(function (t) { return '<option value="' + esc(t.id) + '">' + esc(t.name) + "</option>"; }).join("") + "</select></label>" : "") + '<label class="full">' + esc(WD().Job) + ' name<input name="title" required maxlength="160" value="' + esc(j.title) + '" placeholder="' + esc(IND().examples.jobName) + '"></label>' +
    '<label>Starts<input name="start" type="date" value="' + esc(j.start_date) + '"></label><label>Ends<input name="end" type="date" value="' + esc(j.end_date) + '"></label>' +
    (IND().kinds ? '<label class="full">Type of job<select name="kind"><option value="">Pick one</option>' + IND().kinds.map(function (x) { return '<option value="' + x[0] + '"' + (j.kind === x[0] ? " selected" : "") + ">" + esc(x[1]) + "</option>"; }).join("") + '</select><span class="small muted">Sets the starting tasks for the job, e.g. usage rights for UGC, studio hire for a studio shoot.</span></label>' : "") +
    '<label class="full">' + (WD().venue === "venue" ? "Venue" : "Location") + '<input name="location" value="' + esc(j.location) + '" placeholder="' + esc(IND().examples.location) + '"></label>' +
    (IND().tools.calls && !j.id ? '<p class="small muted full" style="margin:-6px 0 10px">Rough dates are fine. You\'ll build the schedule, from get-in to get-out, on the next screen.</p>' : "") +
    jobClientField(j) +
    '<label class="full">Notes for crew<textarea name="notes" placeholder="Call time, parking, kit, anything crew should know before saying yes">' + esc(j.notes) + "</textarea></label></div>" +
    (j.id || IND().tools.calls ? "" : '<div style="margin:4px 0 8px;font-weight:800">Roles you need</div><div id="jroles"></div><button type="button" class="btn btn-sm btn-line" id="jaddrole">+ Add a role</button><p class="small muted">You\'ll choose who to ask for each role next.</p>') +
    '<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:800">How Holdsy asks</summary><div class="f" style="margin-top:10px"><label>Chase after (hours)<input name="chase" type="number" min="1" max="168" value="' + esc(j.chase_after_hours || 24) + '"></label><label>Move on after (hours)<input name="giveup" type="number" min="2" max="336" value="' + esc(j.give_up_after_hours || 48) + '"></label>' +
    '<label class="inline full"><input type="checkbox" name="auto"' + (j.auto_next === false ? "" : " checked") + "> Ask the next person automatically when someone says no or doesn't reply</label>" +
    '<label class="inline full"><input type="checkbox" name="release"' + (j.release_when_full === false ? "" : " checked") + "> When a role is full, let everyone else know they're free</label></div></details><p class=\"err\"></p></form>",
    (j.id ? '<button class="btn btn-ghost danger" data-act="del-job" data-id="' + esc(j.id) + '">Delete</button>' : "") + '<button class="btn btn-line" data-close>Cancel</button><button class="btn" type="submit" form="jf">' + (j.id ? "Save" : "Create " + WD().job) + "</button>");
  var roles = [{ title: "", positions: 1, day_rate: "" }];
  function drawRoles() {
    var box = $("#jroles"); if (!box) return;
    box.innerHTML = roles.map(function (r, i) { return '<div class="f" style="grid-template-columns:2fr 1fr 1fr auto;align-items:end"><label>Role<input data-ri="' + i + '" data-k="title" list="rolelist" value="' + esc(r.title) + '" placeholder="e.g. Gaffer"></label><label>How many<input data-ri="' + i + '" data-k="positions" type="number" min="1" max="50" value="' + esc(r.positions) + '"></label><label>Day rate<input data-ri="' + i + '" data-k="day_rate" type="number" min="0" step="1" value="' + esc(r.day_rate) + '"></label><button type="button" class="btn btn-ghost btn-sm" data-rdel="' + i + '" style="margin-bottom:12px" aria-label="Remove">✕</button></div>'; }).join("") + roleList();
  }
  drawRoles();
  var jt = $("#jtpl"), tplCreator = null;
  if (jt) jt.addEventListener("change", function () {
    var t = (S.templates || []).find(function (x) { return x.id === jt.value; }); if (!t) return;
    var el = $("#jf").elements, d = t.data || {};
    tplCreator = d.creator || null; if (tplCreator && tplCreator.kind && el.kind) el.kind.value = tplCreator.kind;
    if (!el.title.value.trim()) el.title.value = t.name;
    el.location.value = d.location || ""; el.notes.value = d.notes || "";
    if (d.chase) el.chase.value = d.chase; if (d.giveup) el.giveup.value = d.giveup;
    if (d.auto != null) el.auto.checked = !!d.auto; if (d.release != null) el.release.checked = !!d.release;
    roles = (d.roles || []).map(function (r) { return { title: r.title || "", positions: r.positions || 1, day_rate: r.day_rate == null ? "" : r.day_rate }; });
    if (!roles.length) roles = [{ title: "", positions: 1, day_rate: "" }];
    drawRoles();
  });
  var jr = $("#jroles");
  if (jr) {
    jr.addEventListener("input", function (e) { var t = e.target; if (t.dataset.ri != null) roles[+t.dataset.ri][t.dataset.k] = t.value; });
    jr.addEventListener("click", function (e) { var b = e.target.closest("[data-rdel]"); if (b) { roles.splice(+b.dataset.rdel, 1); drawRoles(); } });
    $("#jaddrole").addEventListener("click", function () { roles.push({ title: "", positions: 1, day_rate: "" }); drawRoles(); });
  }
  $("#jf").addEventListener("submit", async function (e) {
    e.preventDefault(); var el = e.target.elements, err = e.target.querySelector(".err"); err.textContent = "";
    if (!el.title.value.trim()) { err.textContent = "Give the " + WD().job + " a name."; return; }
    if (el.start.value && el.end.value && el.end.value < el.start.value) { err.textContent = "The end date is before the start date."; return; }
    var data = { title: el.title.value.trim(), start_date: el.start.value || null, end_date: el.end.value || el.start.value || null, location: el.location.value.trim() || null, notes: el.notes.value.trim() || null, chase_after_hours: Math.min(168, Math.max(1, +el.chase.value || 24)), give_up_after_hours: Math.min(336, Math.max(2, +el.giveup.value || 48)), auto_next: el.auto.checked, release_when_full: el.release.checked };
    if (el.client) data.client_id = el.client.value || null;
    if (el.kind) data.kind = el.kind.value || null;
    if (!j.id && CR.on() && V.view === "campaign" && V.id) data.campaign_id = V.id;
    if (data.give_up_after_hours <= data.chase_after_hours) { err.textContent = "\"Move on after\" needs to be longer than \"Chase after\"."; return; }
    await run(async function () {
      if (j.id) { q(await sb.from("jobs").update(data).eq("id", j.id)); toast("Job saved"); closeDrawer(); await refresh(); return; }
      var nj = q(await sb.from("jobs").insert(Object.assign({ company_id: S.cid }, data)).select().single());
      var rr = roles.filter(function (r) { return String(r.title).trim(); }).map(function (r) { return { job_id: nj.id, title: String(r.title).trim(), positions: Math.max(1, Math.min(50, +r.positions || 1)), day_rate: r.day_rate === "" ? null : Number(r.day_rate) }; });
      if (rr.length) q(await sb.from("job_roles").insert(rr));
      if (CR.on()) await CR.seedShoot(nj, tplCreator);
      if (j._quote) await sb.from("quotes").update({ job_id: nj.id }).eq("id", j._quote);
      closeDrawer(); await refresh();
      if (IND().tools.calls) { V.id = nj.id; V.jtab = "schedule"; go("job/" + nj.id); schedForm(nj.id); return; }
      go("job/" + nj.id); toast("Job created. Now pick who to ask for each role.");
    }, e.target.querySelector("[type=submit]") || document.querySelector('[form="jf"]')).catch(function () { });
  });
}
// Role list, wording and examples come from the company's industry (js/industry.js).
function IND() { return industry(dashKey()); }
function roleList() { return '<datalist id="rolelist">' + IND().roles.map(function (r) { return "<option>" + esc(r) + "</option>"; }).join("") + "</datalist>"; }

/* ---------- one job ---------- */
function viewJob(page, title, acts) {
  var j = byId(S.jobs, V.id);
  if (!j) { title.textContent = WD().Job; page.innerHTML = '<div class="card empty">That job isn\'t here. <button class="link" data-go="jobs">Back to jobs</button></div>'; return; }
  var kindName = j.kind && IND().kinds ? (IND().kinds.find(function (x) { return x[0] === j.kind; }) || [])[1] : "";
  title.innerHTML = esc(j.title) + " " + pill(j.status, JOB_LABEL[j.status]) + (kindName ? ' <span class="pill s-queued">' + esc(kindName) + "</span>" : "");
  var rs = S.roles.filter(function (r) { return r.job_id === j.id; });
  var hasAsks = S.asks.some(function (a) { return a.job_id === j.id; });
  acts.innerHTML = '<button class="btn btn-ghost" data-act="save-tpl" data-id="' + esc(j.id) + '">Save as template</button><button class="btn btn-line" data-act="edit-job" data-id="' + esc(j.id) + '">Edit</button>' +
    (j.status === "draft" ? '<button class="btn btn-ora" data-act="start-job" data-id="' + esc(j.id) + '"' + (hasAsks ? "" : " disabled title=\"Add crew to a role first\"") + ">" + (CR.on() ? "Ask collaborators" : "Start asking crew") + "</button>" : "") +
    (j.status === "live" ? '<button class="btn btn-line" data-act="pause-job" data-id="' + esc(j.id) + '">Pause</button>' : "") +
    (j.status === "done" || j.status === "cancelled" ? '<button class="btn btn-line" data-act="reopen-job" data-id="' + esc(j.id) + '">Reopen</button>' : "");
  var jact = S.activity.filter(function (x) { return x.job_id === j.id; });
  var jc = jobCalls(j);
  if ((V.jtab === "schedule" || V.jtab === "tour") && !IND().tools.calls && !jc.length) V.jtab = "crew";
  if (V.jtab === "shots" && !IND().tools.shots && !jobShots(j).length) V.jtab = "crew";
  page.innerHTML = '<p class="muted" style="margin-top:-8px">' + esc(dates(j.start_date, j.end_date)) + (j.location ? " · " + esc(j.location) : "") + (jc.length ? " · " + jc.length + " call" + (jc.length === 1 ? "" : "s") : "") + " · chases after " + j.chase_after_hours + "h, moves on after " + j.give_up_after_hours + "h" + (j.auto_next ? "" : " · asks one at a time only when you say") + "</p>" + jobBizCard(j) + taskBarCard(j) +
    (j.status === "draft" ? '<div class="card" style="background:var(--lil3);border-color:var(--lil2)"><div class="card-b"><b>Next:</b> add people to each role in the order you\'d like them asked, then press <b>Start asking crew</b>. Holdsy emails the first person, chases, and moves down the list until each role is full.</div></div>' : "") +
    jobTabs(j) + (V.jtab === "schedule" ? scheduleHTML(j) : V.jtab === "tour" ? tourHTML(j) : V.jtab === "post" && bizOn() ? postHTML(j) : V.jtab === "client" && bizOn() ? clientViewHTML(j) : V.jtab === "shots" ? shotsHTML(j) : V.jtab === "plan" && CR.on() ? CR.planTab(j) : V.jtab === "tasks" && S.tasksOn ? tasksHTML(j) : V.jtab === "callsheet" ? callsheetHTML(j) : V.jtab === "paperwork" ? paperworkHTML(j) :
    '<div class="cols"><div>' + (rs.length ? rs.map(function (r) { return roleCard(j, r); }).join("") : '<div class="card empty">No roles yet.</div>') +
    '<button class="btn btn-line" data-act="add-role" data-id="' + esc(j.id) + '">+ Add a role</button></div>' +
    '<section class="card"><div class="card-h"><h2>Activity</h2></div><div class="card-b">' + activityHTML(jact) + "</div>" + (j.notes ? '<div class="card-b" style="border-top:1px solid var(--line)"><div class="small muted" style="font-weight:800">Notes for crew</div><div style="white-space:pre-wrap">' + esc(j.notes) + "</div></div>" : "") + "</section></div>");
  if (V.jtab === "callsheet") bindCallsheet(j);
  if (V.jtab === "shots") bindShots(j);
  if (V.jtab === "tasks") bindTasks(j);
  if (V.jtab === "plan" && CR.on()) CR.bindPlan(j);
  if (V.jtab === "post") bindPost(j);
  if (V.jtab === "client") bindClientView(j);
}
function roleCard(j, r) {
  var st = roleStats(r);
  var as = S.asks.filter(function (a) { return a.role_id === r.id; }).sort(function (a, b) { return a.rank - b.rank || (a.created_at < b.created_at ? -1 : 1); });
  return '<div class="role card"><div class="role-h"><h3>' + esc(r.title) + (r.urgent ? ' <span class="chip warn">Urgent</span>' : "") + "</h3>" + pill(r.status, r.status === "filled" ? "Full" : st.booked + "/" + r.positions + " booked") + '<span class="small muted">' + (r.day_rate != null ? esc(money(r.day_rate, cur())) + "/" + esc(rateWord(j)) : "No rate set") + (r.positions > 1 ? " · needs " + r.positions : "") + '</span><button class="btn btn-sm btn-ghost" data-act="edit-role" data-id="' + esc(r.id) + '">Edit</button></div>' +
    (jobCalls(j).length ? '<div class="small muted" style="margin:-4px 0 6px">' + ((r.call_ids || []).length ? "Calls: " + esc(callsSummary(roleCalls(r))) : "Every call: " + esc(kindsSummary(jobCalls(j)))) + "</div>" : "") +
    (as.length ? '<ul class="rows">' + as.map(function (a, i) {
      var c = byId(S.crew, a.crew_id) || {};
      var when = a.status === "asked" ? "asked " + ago(a.asked_at) + (a.chased_at ? ", chased" : "") : a.replied_at ? "replied " + ago(a.replied_at) : "";
      var btns = "";
      if (a.status === "queued") btns = '<div class="mini"><button data-act="rank" data-id="' + esc(a.id) + '" data-d="-1" title="Move up"' + (i ? "" : " disabled") + '>↑</button><button data-act="rank" data-id="' + esc(a.id) + '" data-d="1" title="Move down">↓</button></div>' + (j.status === "live" ? '<button class="btn btn-sm btn-line" data-act="ask-now" data-id="' + esc(a.id) + '">Ask now</button>' : "") + '<button class="btn btn-sm btn-ghost" data-act="del-ask" data-id="' + esc(a.id) + '" aria-label="Remove">✕</button>';
      else if (a.status === "maybe") btns = '<button class="btn btn-sm" data-act="decide" data-id="' + esc(a.id) + '" data-ok="1">Book</button><button class="btn btn-sm btn-line" data-act="decide" data-id="' + esc(a.id) + '" data-ok="0">Pass</button>';
      else if (a.status === "no_reply" && j.status === "live") btns = '<button class="btn btn-sm btn-line" data-act="ask-now" data-id="' + esc(a.id) + '">Ask again</button>';
      else if (a.status === "confirmed" && roleCalls(r).some(function (c) { return c.day >= todayStr(); })) btns = '<button class="btn btn-sm btn-ghost" data-act="dep-new" data-id="' + esc(a.id) + '" title="Someone else covers one of their calls">Dep</button>';
      return '<li style="align-items:flex-start"><span class="rank">' + (i + 1) + "</span>" + av(c.name) + '<div class="grow"><div class="t">' + esc(c.name || "Removed crew") + ' <span class="small muted" style="font-weight:400">' + esc(c.role || "") + "</span></div><div class=\"small muted\">" + esc(when) + (a.agreed_rate != null && a.status === "confirmed" ? " · " + esc(money(a.agreed_rate, cur())) + "/" + esc(rateWord(j)) : "") + (a.counter_rate != null && a.status === "maybe" ? " · asked for " + esc(money(a.counter_rate, cur())) + "/" + esc(rateWord(j)) : "") + "</div>" + (a.reply_note ? '<div class="note">“' + esc(a.reply_note) + '”</div>' : "") + (["queued", "asked", "maybe", "confirmed", "no_reply"].indexOf(a.status) > -1 ? clashNote(a, j) : "") + (a.status === "confirmed" ? depChips(a) : "") + (IND().tools.calls ? '<div class="chips">' + certChips(a.crew_id, 4) + "</div>" : "") + "</div>" + pill(a.status, ASK_LABEL[a.status]) + '<div class="acts">' + btns + "</div></li>";
    }).join("") + "</ul>" : '<p class="muted small" style="margin:6px 0">Nobody on the list yet.</p>') +
    '<div class="toolbar" style="margin:8px 0 0"><button class="btn btn-sm btn-line" data-act="add-ask" data-id="' + esc(r.id) + '">+ Add people to ask</button>' + (callOutOn() && r.status !== "filled" && j.status !== "done" && j.status !== "cancelled" ? '<button class="btn btn-sm btn-line" data-act="urgent" data-id="' + esc(r.id) + '">Urgent call-out</button>' : "") + rolePostBtn(r) + "</div></div>";
}
function roleForm(jobId, r, presetCalls) {
  r = r || {};
  var rj = byId(S.jobs, jobId) || {};
  openDrawer(r.id ? "Edit role" : presetCalls ? "Book local crew" : "Add a role", '<form id="rf2" novalidate><label>Role<input name="title" list="rolelist" required value="' + esc(r.title) + '"></label><div class="f"><label>How many<input name="positions" type="number" min="1" max="50" value="' + esc(r.positions || 1) + '"></label><label>Rate per ' + esc(rateWord(rj)) + '<input name="rate" type="number" min="0" value="' + esc(r.day_rate) + '"></label></div>' + roleList() + callsPicker(rj, r, presetCalls) + '<p class="err"></p></form>',
    (r.id ? '<button class="btn btn-ghost danger" data-act="del-role" data-id="' + esc(r.id) + '">Delete role</button>' : "") + '<button class="btn btn-line" data-close>Cancel</button><button class="btn" type="submit" form="rf2">Save</button>');
  wireCallsPicker($("#rf2"));
  $("#rf2").addEventListener("submit", async function (e) {
    e.preventDefault(); var el = e.target.elements; if (!el.title.value.trim()) return;
    var data = { title: el.title.value.trim(), positions: Math.max(1, Math.min(50, +el.positions.value || 1)), day_rate: el.rate.value === "" ? null : Number(el.rate.value) };
    if (jobCalls(rj).length) { data.call_ids = pickedCalls(e.target); if (e.target.querySelector("[name=cmode]:checked").value === "some" && !data.call_ids.length) { e.target.querySelector(".err").textContent = "Pick at least one call, or choose every call."; return; } }
    await run(async function () { if (r.id) q(await sb.from("job_roles").update(data).eq("id", r.id)); else q(await sb.from("job_roles").insert(Object.assign({ job_id: jobId }, data))); closeDrawer(); await refresh(); }, document.querySelector('[form="rf2"]')).catch(function () { });
  });
}
function addAskForm(r) {
  var on = S.asks.filter(function (a) { return a.role_id === r.id; }).map(function (a) { return a.crew_id; });
  var norm = function (s) { return String(s || "").toLowerCase(); };
  var fits = function (c) { var x = norm(c.role).trim(), t = norm(r.title).trim(); return !!x && !!t && (x.indexOf(t) > -1 || t.indexOf(x) > -1); };
  var job = byId(S.jobs, r.job_id) || {};
  var busy = function (c) { var cl = clashes(c.id, job); var b = cl.filter(function (o) { return o.ask.status === "confirmed"; }); var aw = awayOn(c.id, job); return b.length ? { cls: "warn", t: "Booked on " + b[0].job.title } : aw ? { cls: "warn", t: "Away " + dates(aw) } : cl.length ? { cls: "ok", t: "Pencilled on " + cl[0].job.title + " (you'd be " + ordinal(cl.length + 1) + " hold)" } : null; };
  var list = S.crew.filter(function (c) { return on.indexOf(c.id) < 0; }).sort(function (a, b) { var ba = busy(a), bb = busy(b); return ((ba && ba.cls === "warn") - (bb && bb.cls === "warn")) || (fits(b) - fits(a)) || String(a.name).localeCompare(b.name); });
  var picked = [];
  openDrawer("Who to ask: " + r.title, (list.length ? '<p class="muted" style="margin-top:0">Tick people in the order you\'d like them asked. People who do this role are at the top. Anyone booked elsewhere or away those dates is at the bottom, and Holdsy won\'t ask them automatically.</p><input id="aq" class="search" placeholder="Search your crew" style="margin-bottom:10px"><ul class="rows" id="alist">' + list.map(function (c) { return '<li data-cid="' + esc(c.id) + '" data-s="' + esc(norm(c.name + " " + c.role + " " + c.town)) + '"><label class="inline grow" style="margin:0;cursor:pointer"><input type="checkbox" value="' + esc(c.id) + '">' + av(c.name) + '<span class="grow"><b>' + esc(c.name) + '</b><br><span class="small muted">' + esc([c.role, c.town, c.day_rate != null ? money(c.day_rate, cur()) + "/day" : ""].filter(Boolean).join(" · ")) + "</span>" + (busy(c) ? '<span class="chips"><span class="chip ' + busy(c).cls + '">' + esc(busy(c).t) + "</span></span>" : "") + (crewCerts(c.id).length ? '<span class="chips">' + certChips(c.id, 4) + "</span>" : "") + '</span></label><span class="rank small" data-order></span></li>'; }).join("") + "</ul>" : '<div class="empty">Everyone on your crew list is already on this role.</div>') + '<p><button class="link" data-act="add-crew">+ Add someone new to your crew</button></p><p class="err"></p>',
    '<button class="btn btn-line" data-close>Cancel</button><button class="btn" id="aadd" disabled>Add to list</button>');
  var ul = $("#alist"); if (!ul) return;
  $("#aq").addEventListener("input", function (e) { var v = norm(e.target.value); ul.querySelectorAll("li").forEach(function (li) { li.style.display = li.dataset.s.indexOf(v) > -1 ? "" : "none"; }); });
  ul.addEventListener("change", function (e) {
    var id = e.target.value; if (e.target.checked) picked.push(id); else picked = picked.filter(function (x) { return x !== id; });
    ul.querySelectorAll("[data-order]").forEach(function (s) { var i = picked.indexOf(s.closest("li").dataset.cid); s.textContent = i > -1 ? "#" + (i + 1) : ""; });
    $("#aadd").disabled = !picked.length; $("#aadd").textContent = picked.length ? "Add " + picked.length + " to list" : "Add to list";
  });
  $("#aadd").addEventListener("click", async function (e) {
    var max = S.asks.filter(function (a) { return a.role_id === r.id; }).reduce(function (m, a) { return Math.max(m, a.rank); }, 0);
    await run(async function () { q(await sb.from("asks").insert(picked.map(function (cid, i) { return { role_id: r.id, crew_id: cid, rank: max + i + 1 }; }))); closeDrawer(); await refresh(); toast(picked.length + " added"); }, e.target).catch(function () { });
  });
}
async function moveRank(a, d) {
  var list = S.asks.filter(function (x) { return x.role_id === a.role_id && x.status === "queued"; }).sort(function (x, y) { return x.rank - y.rank || (x.created_at < y.created_at ? -1 : 1); });
  var i = list.findIndex(function (x) { return x.id === a.id; }), k = i + d; if (k < 0 || k >= list.length) return;
  var other = list[k], ra = a.rank, rb = other.rank; if (ra === rb) rb = ra + d;
  q(await sb.from("asks").update({ rank: rb }).eq("id", a.id)); q(await sb.from("asks").update({ rank: ra }).eq("id", other.id));
  await refresh();
}

/* ---------- crew ---------- */
function viewCrew(page, title, acts) {
  title.textContent = CR.on() ? "Collaborators" : "Crew";
  acts.innerHTML = (S.crew.length ? '<button class="btn btn-line" data-act="avail-all">Ask for availability</button>' : "") + '<button class="btn btn-line" data-act="import">Import from Excel</button><button class="btn" data-act="add-crew">+ Add crew</button>';
  var v = V.crewQ.toLowerCase(), kinds = [], showCerts = IND().tools.calls || (S.certs || []).length > 0;
  (S.certs || []).forEach(function (x) { if (kinds.indexOf(x.kind) < 0) kinds.push(x.kind); }); kinds.sort();
  if (V.certF && kinds.indexOf(V.certF) < 0) V.certF = "";
  var rtwOn = !isUS(), rtwN = { ok: 0, need: 0, booked: 0 }, rtwBad = {};
  if (rtwOn) { rtwIssues().forEach(function (x) { var m = /data-id="([^"]+)"/.exec(x.btn); if (m) rtwBad[m[1]] = 1; }); S.crew.forEach(function (c) { var st = rtwStatus(c.id).s; if (st === "ok") rtwN.ok++; else rtwN.need++; }); rtwN.booked = Object.keys(rtwBad).length; }
  var rtwPass = function (c) { if (!rtwOn || !V.rtwF) return true; var st = rtwStatus(c.id).s; return V.rtwF === "booked" ? !!rtwBad[c.id] : V.rtwF === "ok" ? st === "ok" : st !== "ok"; };
  var cs = S.crew.filter(function (c) { return (!v || [c.name, c.role, c.town, c.email].join(" ").toLowerCase().indexOf(v) > -1) && (!V.certF || crewCerts(c.id).some(function (x) { return x.kind === V.certF && certValid(x); })) && rtwPass(c); });
  page.innerHTML = '<div class="toolbar"><input id="cq" class="search" placeholder="Search name, role, town" value="' + esc(V.crewQ) + '">' + (kinds.length ? '<select id="certf" class="mini-sel" aria-label="Filter by certificate" style="min-height:40px"><option value="">Any certificate</option>' + kinds.map(function (k) { return '<option' + (V.certF === k ? " selected" : "") + ">" + esc(k) + "</option>"; }).join("") + "</select>" : "") +
    (rtwOn && S.crew.length ? '<select id="rtwflt" class="mini-sel" aria-label="Filter by right to work" style="min-height:40px"><option value="">Right to work: everyone</option><option value="booked"' + (V.rtwF === "booked" ? " selected" : "") + ">Booked soon, not covered (" + rtwN.booked + ')</option><option value="need"' + (V.rtwF === "need" ? " selected" : "") + ">Needs a check (" + rtwN.need + ')</option><option value="ok"' + (V.rtwF === "ok" ? " selected" : "") + ">Checked (" + rtwN.ok + ")</option></select>" : "") +
    '<span class="sp"></span><span class="small muted">' + S.crew.length + (crewCap() ? " of " + crewCap() : "") + " on your list</span></div>" +
    (crewCap() && S.crew.length >= crewCap() ? '<div class="note" style="margin:0 0 12px">' + esc(PLANS[planKey()].name) + " has room for " + crewCap() + (CR.on() ? " collaborators. " : " crew. ") + (isOwner() && !viewAs() ? 'To bring in more people, switch to <b>Solo PM</b> for unlimited crew. <button class="link" data-go="settings">See plans</button>' : "Ask your account owner about switching to Solo PM.") + "</div>" : "") +
    (S.crew.length ? '<section class="card"><div class="card-b" style="padding-top:6px"><table class="tbl"><thead><tr><th>Name</th><th>Role</th><th class="hide-m">Town</th><th class="hide-m">Day rate</th><th class="hide-m">Booked</th><th class="hide-m">Availability</th><th class="hide-m">Paperwork</th>' + (showCerts ? '<th class="hide-m">Certificates</th>' : "") + '</tr></thead><tbody>' +
      cs.map(function (c) { var n = S.asks.filter(function (a) { return a.crew_id === c.id && a.status === "confirmed"; }).length; return '<tr data-act="edit-crew" data-id="' + esc(c.id) + '"><td><b>' + esc(c.name) + '</b><div class="small muted">' + esc(c.email) + "</div></td><td>" + esc(c.role) + '</td><td class="hide-m">' + esc(c.town) + '</td><td class="hide-m">' + esc(money(c.day_rate, cur())) + '</td><td class="hide-m">' + (n ? n + " job" + (n === 1 ? "" : "s") : "") + '</td><td class="hide-m small">' + availSummary(c) + '</td><td class="hide-m"><div class="pw">' + paperChips(c.id) + "</div></td>" + (showCerts ? '<td class="hide-m"><div class="pw">' + certChips(c.id, 3) + "</div></td>" : "") + "</tr>"; }).join("") + "</tbody></table>" + (cs.length ? "" : '<div class="empty">No matches.</div>') + "</div></section>"
      : '<div class="card empty"><div class="big">👥</div><p>Your crew list is empty. Add the people you book, or import a spreadsheet.</p><div class="toolbar" style="justify-content:center"><button class="btn" data-act="add-crew">+ Add crew</button><button class="btn btn-line" data-act="import">Import a list</button></div></div>');
  var cf = $("#certf"); if (cf) cf.addEventListener("change", function () { V.certF = cf.value; render(); });
  var rf = $("#rtwflt"); if (rf) rf.addEventListener("change", function () { V.rtwF = rf.value; render(); });
  var cq = $("#cq"); if (cq) cq.addEventListener("input", function () { V.crewQ = cq.value; var p = cq.selectionStart; render(); var n = $("#cq"); n.focus(); n.setSelectionRange(p, p); });
}
function availSummary(c) {
  var d = offDays(c.id);
  if (!c.avail_updated_at) return d.length ? '<span class="chip off">Away ' + esc(dayRanges(d, 2)) + "</span>" : '<span class="muted">Not shared</span>';
  return d.length ? '<span class="chip off">Away ' + esc(dayRanges(d, 2)) + "</span>" : '<span class="muted">Free · updated ' + esc(ago(c.avail_updated_at)) + "</span>";
}
function availBlock(c) {
  var d = offDays(c.id);
  return '<div class="card" style="margin:0 0 16px"><div class="card-b" style="padding:14px 16px"><div style="display:flex;align-items:center;gap:8px"><b class="grow">Availability</b><span class="small muted">' + (c.avail_updated_at ? "Updated " + esc(ago(c.avail_updated_at)) : "Not shared yet") + "</span></div>" +
    '<p class="small" style="margin:6px 0 10px">' + (d.length ? "Away: " + esc(dayRanges(d, 6)) : "No days marked away.") + "</p>" +
    '<p class="small muted" style="margin:0 0 10px">' + esc(first(c.name) || "They") + "'s private link lets them mark days they can't work. Holdsy won't ask them about those dates. Their emails from Holdsy include it too.</p>" +
    (c.cal_token ? '<p class="small muted" style="margin:0 0 10px">Their link also lets them add their bookings with you to their phone calendar. <button type="button" class="link" data-act="copy" data-text="' + esc(calUrl("k", c.cal_token)) + '">Copy their calendar link</button></p>' : "") + '<div class="toolbar" style="margin:0"><button type="button" class="btn btn-sm" data-act="avail-send" data-id="' + esc(c.id) + '">Email them the link</button><button type="button" class="btn btn-sm btn-line" data-act="avail-copy" data-id="' + esc(c.id) + '">Copy link</button><a class="btn btn-sm btn-ghost" href="' + esc(availLink(c)) + '" target="_blank" rel="noopener">Open calendar</a></div></div></div>';
}
// People worth asking: have an email and haven't updated in the last 30 days. These start ticked.
function availStale(c) { return !c.avail_updated_at || new Date(c.avail_updated_at).getTime() < Date.now() - 30 * 864e5; }
function availAllForm() {
  var norm = function (s) { return String(s || "").toLowerCase(); };
  var list = S.crew.filter(function (c) { return c.email; }).sort(function (a, b) { return (availStale(b) - availStale(a)) || String(a.name).localeCompare(b.name); });
  var noEmail = S.crew.length - list.length;
  if (!list.length) { openDrawer("Ask crew for their availability", '<div class="empty">None of your crew have an email address yet. Add one to their profile and you can send them their link.</div>', '<button class="btn btn-line" data-close>Close</button>'); return; }
  openDrawer("Ask crew for their availability", '<p style="margin-top:0">Tick who to email. Each person gets their private link to mark the days they can\'t work. Anyone who hasn\'t updated in the last 30 days is ticked to start with.</p>' +
    (list.length > 8 ? '<input id="avq" class="search" placeholder="Search your crew" style="margin-bottom:10px">' : "") +
    '<div class="toolbar" style="margin:0 0 8px"><label class="inline" style="margin:0;cursor:pointer"><input type="checkbox" id="avall"> <b>Select all</b></label><span class="sp"></span><button type="button" class="link small" id="avnone">Clear</button></div>' +
    '<ul class="rows" id="avlist">' + list.map(function (c) { return '<li data-s="' + esc(norm(c.name + " " + c.role + " " + c.town)) + '"><label class="inline grow" style="margin:0;cursor:pointer"><input type="checkbox" class="avsel" value="' + esc(c.id) + '"' + (availStale(c) ? " checked" : "") + ">" + av(c.name) + '<span class="grow"><b>' + esc(c.name) + '</b><br><span class="small muted">' + esc([c.role, c.avail_updated_at ? "Updated " + ago(c.avail_updated_at) : "Never shared"].filter(Boolean).join(" · ")) + "</span></span></label></li>"; }).join("") + "</ul>" +
    (noEmail ? '<p class="small muted">' + noEmail + (noEmail === 1 ? " person isn't" : " people aren't") + " shown because they have no email address.</p>" : "") + '<p class="err"></p>',
    '<button class="btn btn-line" data-close>Cancel</button><button class="btn" data-act="avail-all-go" id="avgo">Send</button>');
  var ul = $("#avlist"), all = $("#avall"), go = $("#avgo");
  var shown = function () { return Array.prototype.filter.call(ul.querySelectorAll(".avsel"), function (x) { return x.closest("li").style.display !== "none"; }); };
  var sync = function () {
    var n = ul.querySelectorAll(".avsel:checked").length, v = shown(), on = v.filter(function (x) { return x.checked; }).length;
    all.checked = v.length > 0 && on === v.length; all.indeterminate = on > 0 && on < v.length;
    go.disabled = !n; go.textContent = n ? "Send " + n + " link" + (n === 1 ? "" : "s") : "Tick someone to send";
  };
  all.addEventListener("change", function () { shown().forEach(function (x) { x.checked = all.checked; }); sync(); });
  $("#avnone").addEventListener("click", function () { ul.querySelectorAll(".avsel").forEach(function (x) { x.checked = false; }); sync(); });
  ul.addEventListener("change", sync);
  var sq = $("#avq"); if (sq) sq.addEventListener("input", function () { var v = norm(sq.value); ul.querySelectorAll("li").forEach(function (li) { li.style.display = li.dataset.s.indexOf(v) > -1 ? "" : "none"; }); sync(); });
  sync();
}
// Fill the open crew form from a CV. Only empty fields are filled; nothing is saved until they press Save.
async function fillFromCv(file) {
  if (!/\.(pdf|docx)$/i.test(file.name)) return null;
  var p = parseCv(await cvToText(file).catch(function () { return ""; }), IND().roles); if (!p) return [];
  var f = $("#cf"); if (!f) return [];
  var el = f.elements, done = [];
  function put(name, val, label) { if (val == null || val === "" || !el[name] || String(el[name].value).trim()) return; el[name].value = val; el[name].classList.add("cv-fill"); done.push(label); }
  put("name", p.name, "name"); put("email", p.email, "email"); put("phone", p.phone, "mobile"); put("role", p.role, "role"); put("town", p.town, "town"); put("rate", p.day_rate, "day rate");
  var note = cvNote(p);
  if (note && el.notes && el.notes.value.indexOf("From CV:") < 0) { el.notes.value = (el.notes.value.trim() ? el.notes.value.trim() + "\n" : "") + note; el.notes.classList.add("cv-fill"); done.push("kit and experience"); }
  return done;
}
function cvToast(done) {
  if (done === null) return;
  if (!done.length) toast("Couldn't pick anything new out of that CV. Fill in the details yourself.");
  else toast("Filled in " + done.join(", ") + " from the CV. Check it, then press Save.");
}
function crewForm(c, then) {
  c = c || {};
  openDrawer(c.id ? c.name : "Add crew", (c.id ? paperBlock(c) + availBlock(c) + '<div style="font-weight:800;margin:4px 0 8px">Details</div>' : '<label class="drop drop-sm" id="cdrop"><input type="file" id="cfile" accept=".xlsx,.xlsm,.xls,.ods,.numbers,.csv,.tsv,.txt,.vcf,text/csv,text/vcard"><b>Got a list? Drop your spreadsheet here</b><span class="small muted">Excel, Google Sheets, CSV or phone contacts. Holdsy adds everyone for you.</span></label><div class="or"><span>or add one person</span></div><label class="drop drop-sm" id="cvdrop"><input type="file" id="cvfile" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"><b>Got their CV? Drop it here</b><span class="small muted" id="cvmsg">PDF or Word. Holdsy fills in their details and keeps the CV on file.</span></label>') + '<form id="cf" novalidate><div class="f"><label class="full">Name<input name="name" required maxlength="120" value="' + esc(c.name) + '"></label><label>Email<input name="email" type="email" required value="' + esc(c.email) + '"></label><label>' + w("Mobile", "Cell") + '<input name="phone" type="tel" value="' + esc(c.phone) + '"></label><label>Role<input name="role" list="rolelist" value="' + esc(c.role) + '"></label><label>Town<input name="town" value="' + esc(c.town) + '"></label><label>Day rate<input name="rate" type="number" min="0" value="' + esc(c.day_rate) + '"></label><label class="full">Notes<textarea name="notes" placeholder="Kit, credits, anything to remember">' + esc(c.notes) + "</textarea></label></div>" + roleList() + '<p class="small muted">Holdsy emails crew to ask if they\'re free, so an email address is needed.</p><p class="err"></p></form>',
    (c.id ? '<button class="btn btn-ghost danger" data-act="del-crew" data-id="' + esc(c.id) + '">Delete</button>' : "") + '<button class="btn btn-line" data-close>Cancel</button><button class="btn" type="submit" form="cf">Save</button>');
  wireCerts();
  var upi = $("#dbody [data-up]");
  if (upi) upi.addEventListener("change", async function () {
    var f = upi.files[0]; if (!f) return;
    var kind = ($("#upkind") || {}).value || "other";
    await run(async function () {
      await uploadFile(f, c.id, kind); await refresh(); crewForm(byId(S.crew, c.id));
      if (kind === "cv" && /\.(pdf|docx)$/i.test(f.name)) { toast("Uploaded. Reading the CV…"); cvToast(await fillFromCv(f)); } else toast("Uploaded");
    }).catch(function () { });
  });
  var upm = $("#dbody [data-upmemo]");
  if (upm) upm.addEventListener("change", async function () {
    var f = upm.files[0]; if (!f) return;
    await run(async function () { await uploadFile(f, c.id, "deal_memo"); await refresh(); crewForm(byId(S.crew, c.id)); toast("Deal memo uploaded"); }).catch(function () { });
  });
  var pendingCv = null, cvd = $("#cvdrop");
  if (cvd) {
    var takeCv = async function (f) {
      if (!f) return;
      if (!/\.(pdf|docx)$/i.test(f.name)) { toast("Drop the CV as a PDF or Word (.docx) file.", true); return; }
      if (f.size > 10 * 1024 * 1024) { toast("That file is over 10MB.", true); return; }
      pendingCv = f; $("#cvmsg").textContent = "Reading " + f.name + "…";
      var done = await fillFromCv(f); cvToast(done);
      $("#cvmsg").textContent = f.name + " will be saved to their files.";
    };
    $("#cvfile").addEventListener("change", function (e) { takeCv(e.target.files[0]); });
    ["dragenter", "dragover"].forEach(function (ev) { cvd.addEventListener(ev, function (e) { e.preventDefault(); cvd.classList.add("on"); }); });
    ["dragleave", "drop"].forEach(function (ev) { cvd.addEventListener(ev, function (e) { e.preventDefault(); cvd.classList.remove("on"); }); });
    cvd.addEventListener("drop", function (e) { takeCv(e.dataTransfer && e.dataTransfer.files[0]); });
  }
  var cd = $("#cdrop");
  if (cd) {
    $("#cfile").addEventListener("change", function (e) { if (e.target.files[0]) importForm(e.target.files[0]); });
    ["dragenter", "dragover"].forEach(function (ev) { cd.addEventListener(ev, function (e) { e.preventDefault(); cd.classList.add("on"); }); });
    ["dragleave", "drop"].forEach(function (ev) { cd.addEventListener(ev, function (e) { e.preventDefault(); cd.classList.remove("on"); }); });
    cd.addEventListener("drop", function (e) { var f = e.dataTransfer && e.dataTransfer.files[0]; if (f) importForm(f); });
  }
  $("#cf").addEventListener("submit", async function (e) {
    e.preventDefault(); var el = e.target.elements, err = e.target.querySelector(".err");
    if (!el.name.value.trim() || !el.email.value.trim()) { err.textContent = "Add a name and email."; return; }
    var data = { name: el.name.value.trim(), email: el.email.value.trim().toLowerCase(), phone: el.phone.value.trim() || null, role: el.role.value.trim() || null, town: el.town.value.trim() || null, day_rate: el.rate.value === "" ? null : Number(el.rate.value), notes: el.notes.value.trim() || null };
    await run(async function () {
      if (c.id) q(await sb.from("crew").update(data).eq("id", c.id));
      else { var nc = q(await sb.from("crew").insert(Object.assign({ company_id: S.cid }, data)).select().single()); if (pendingCv && nc) { try { await uploadFile(pendingCv, nc.id, "cv"); } catch (x) { console.warn(x); toast(data.name + " added, but the CV didn't upload. Add it from their profile.", true); closeDrawer(); await refresh(); if (then) then(); return; } } }
      closeDrawer(); await refresh(); toast(c.id ? "Saved" : data.name + " added" + (pendingCv ? " with their CV" : "")); if (then) then();
    }, document.querySelector('[form="cf"]')).catch(function () { });
  });
}
// ---- crew import: Excel, CSV, Google Sheets/Numbers exports, phone contacts (.vcf) or pasted text ----
var XLSX_URL = "https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs";
function splitLine(l, sep) {
  var out = [], c = "", qq = false;
  for (var i = 0; i < l.length; i++) { var ch = l[i]; if (ch === '"') { if (qq && l[i + 1] === '"') { c += '"'; i++; } else qq = !qq; } else if (ch === sep && !qq) { out.push(c); c = ""; } else c += ch; }
  out.push(c); return out;
}
export function textToRows(text) {
  var lines = String(text || "").replace(/^﻿/, "").replace(/\r/g, "").split("\n").filter(function (l) { return l.trim(); });
  if (!lines.length) return [];
  var first = lines.slice(0, 5).join("\n");
  var sep = first.indexOf("\t") > -1 ? "\t" : (first.split(";").length > first.split(",").length ? ";" : ",");
  return lines.map(function (l) { return splitLine(l, sep); });
}
var HEAD = [
  ["email", /e-?mail/], ["phone", /phone|mobile|\bmob\b|\btel|cell|whatsapp/], ["rate", /rate|£|\$|€|\bday\b|fee|price/],
  ["first", /^(first|fore|given)\s*name|^first$/], ["last", /^(last|sur|family)\s*name|^surname$|^last$/],
  ["role", /role|job|position|dept|department|grade|title|discipline|skill|trade/], ["town", /town|city|location|based|base|area|region|postcode|home/],
  ["notes", /notes?|comment|kit|credits?|info/], ["name", /name|crew|person|contact|who/]
];
function headKey(h) { h = String(h || "").toLowerCase().trim(); if (!h) return ""; for (var i = 0; i < HEAD.length; i++) if (HEAD[i][1].test(h)) return HEAD[i][0]; return ""; }
var EMAIL_RE = /[^\s,;<>"'()]+@[^\s,;<>"'()]+\.[a-z]{2,}/i;
export function rowsToCrew(rows) {
  rows = (rows || []).map(function (r) { return (r || []).map(function (c) { return c == null ? "" : String(c).trim(); }); }).filter(function (r) { return r.some(Boolean); });
  if (!rows.length) return [];
  // find the header row in the first 10 rows (sheets often start with a title)
  var hi = -1, best = 1;
  for (var i = 0; i < Math.min(10, rows.length); i++) {
    var keys = rows[i].map(headKey).filter(Boolean), uniq = keys.filter(function (k, j) { return keys.indexOf(k) === j; });
    if (uniq.length > best && !rows[i].some(function (c) { return EMAIL_RE.test(c); })) { best = uniq.length; hi = i; }
  }
  var idx = {};
  if (hi > -1) { rows[hi].forEach(function (h, j) { var k = headKey(h); if (k && idx[k] == null) idx[k] = j; }); rows = rows.slice(hi + 1); }
  else {
    // no headers: work columns out from what's in them
    var w = Math.max.apply(null, rows.map(function (r) { return r.length; })), score = function (fn) { var b = -1, bs = 0; for (var j = 0; j < w; j++) { var s = rows.filter(function (r) { return fn(r[j] || ""); }).length; if (s > bs && Object.keys(idx).map(function (k) { return idx[k]; }).indexOf(j) < 0) { bs = s; b = j; } } return bs ? b : -1; };
    var e = score(function (c) { return EMAIL_RE.test(c); }); if (e > -1) idx.email = e;
    var ph = score(function (c) { return /^[+0(][\d\s()-]{8,}$/.test(c); }); if (ph > -1) idx.phone = ph;
    var rt = score(function (c) { return /^[£$€]?\s?\d{2,4}(\.\d+)?$/.test(c); }); if (rt > -1) idx.rate = rt;
    var nm = score(function (c) { return /^[A-Za-zÀ-ÿ'’.-]+(\s+[A-Za-zÀ-ÿ'’.-]+)+$/.test(c); }); if (nm > -1) idx.name = nm;
    var rl = score(function (c) { return /^[A-Za-z][A-Za-z &/.-]{1,30}$/.test(c); }); if (rl > -1) idx.role = rl;
    var tw = score(function (c) { return /^[A-Za-z][A-Za-z .'-]{1,30}$/.test(c); }); if (tw > -1) idx.town = tw;
  }
  return rows.map(function (c) {
    var g = function (k) { return idx[k] != null ? (c[idx[k]] || "").trim() : ""; };
    var name = [g("first"), g("last")].filter(Boolean).join(" ") || g("name");
    var email = (g("email").match(EMAIL_RE) || [""])[0]; if (!email) { var m = c.join(" ").match(EMAIL_RE); email = m ? m[0] : ""; }
    if (!name && email) name = email.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, function (x) { return x.toUpperCase(); });
    var rate = g("rate").replace(/[^0-9.]/g, "");
    return { name: name, email: email.toLowerCase(), phone: g("phone") || null, role: g("role") || null, town: g("town") || null, day_rate: rate && isFinite(+rate) ? Math.round(+rate) : null, notes: g("notes") || null };
  }).filter(function (r) { return (r.name || r.email) && !(!r.email && /^(total|sum|count|subtotal)\b/i.test(r.name)); });
}
export function vcfToCrew(text) {
  return String(text || "").split(/BEGIN:VCARD/i).slice(1).map(function (card) {
    var un = card.replace(/\r?\n[ \t]/g, ""), get = function (re) { var m = un.match(re); return m ? m[1].trim() : ""; };
    var name = get(/^FN[^:]*:(.+)$/im) || get(/^N[^:]*:(.+)$/im).split(";").slice(0, 2).reverse().join(" ").trim();
    return { name: name.replace(/\\,/g, ","), email: get(/^EMAIL[^:]*:(.+)$/im).toLowerCase(), phone: get(/^TEL[^:]*:(.+)$/im) || null, role: get(/^TITLE[^:]*:(.+)$/im) || null, town: get(/^ADR[^:]*:(?:[^;]*;){3}([^;]*)/im) || null, day_rate: null, notes: get(/^NOTE[^:]*:(.+)$/im) || null };
  }).filter(function (r) { return r.name || r.email; });
}
export function parseCrew(text) { return rowsToCrew(textToRows(text)); }
async function readCrewFile(f) {
  var n = (f.name || "").toLowerCase();
  if (/\.(xlsx|xlsm|xls|ods|numbers)$/.test(n)) {
    var X = await import(XLSX_URL), wb = X.read(new Uint8Array(await f.arrayBuffer()), { type: "array" });
    var best = [];
    wb.SheetNames.forEach(function (sn) { var rows = X.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: false, defval: "" }); var crew = rowsToCrew(rows); if (crew.length > best.length) best = crew; });
    return best;
  }
  var t = await f.text();
  if (/\.vcf$/.test(n) || /BEGIN:VCARD/i.test(t.slice(0, 200))) return vcfToCrew(t);
  return parseCrew(t);
}
// ---- client import: same files as crew import ----
var CHEAD = [
  ["email", /e-?mail/], ["phone", /phone|mobile|\bmob\b|\btel|cell|whatsapp/],
  ["name", /company|organi[sz]ation|business|client|account|brand|agency|^org/],
  ["contact", /contact|person|first\s*name|^name$|full\s*name|producer|who/],
  ["source", /source|found|referr|lead\s*from|how/], ["notes", /notes?|comment|info|address|details/]
];
function cheadKey(h) { h = String(h || "").toLowerCase().trim(); if (!h) return ""; for (var i = 0; i < CHEAD.length; i++) if (CHEAD[i][1].test(h)) return CHEAD[i][0]; return ""; }
export function rowsToClients(rows) {
  rows = (rows || []).map(function (r) { return (r || []).map(function (c) { return c == null ? "" : String(c).trim(); }); }).filter(function (r) { return r.some(Boolean); });
  if (!rows.length) return [];
  var hi = -1, best = 0;
  for (var i = 0; i < Math.min(10, rows.length); i++) {
    var keys = rows[i].map(cheadKey).filter(Boolean), uniq = keys.filter(function (k, j) { return keys.indexOf(k) === j; });
    if (uniq.length > best && !rows[i].some(function (c) { return EMAIL_RE.test(c); })) { best = uniq.length; hi = i; }
  }
  var idx = {};
  if (hi > -1) { rows[hi].forEach(function (h, j) { var k = cheadKey(h); if (k && idx[k] == null) idx[k] = j; }); rows = rows.slice(hi + 1); }
  else { idx.name = 0; }
  return rows.map(function (c) {
    var g = function (k) { return idx[k] != null ? (c[idx[k]] || "").trim() : ""; };
    var email = (g("email").match(EMAIL_RE) || [""])[0]; if (!email) { var m = c.join(" ").match(EMAIL_RE); email = m ? m[0] : ""; }
    var phone = g("phone"); if (!phone && hi < 0) { var pm = c.find(function (x) { return /^[+0(][\d\s()-]{8,}$/.test(x); }); phone = pm || ""; }
    var name = g("name") || g("contact") || (email ? email.split("@")[1].split(".")[0].replace(/\b\w/g, function (x) { return x.toUpperCase(); }) : "");
    return { name: name.slice(0, 160), contact_name: g("name") && g("contact") ? g("contact") : null, email: email ? email.toLowerCase() : null, phone: phone || null, source: g("source") || null, notes: g("notes") || null };
  }).filter(function (r) { return r.name && !/^(total|sum|count|subtotal)\b/i.test(r.name); });
}
async function readClientFile(f) {
  var n = (f.name || "").toLowerCase();
  if (/\.(xlsx|xlsm|xls|ods|numbers)$/.test(n)) {
    var X = await import(XLSX_URL), wb = X.read(new Uint8Array(await f.arrayBuffer()), { type: "array" }), best = [];
    wb.SheetNames.forEach(function (sn) { var r = rowsToClients(X.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: false, defval: "" })); if (r.length > best.length) best = r; });
    return best;
  }
  var t = await f.text();
  if (/\.vcf$/.test(n) || /BEGIN:VCARD/i.test(t.slice(0, 200))) return vcfToCrew(t).map(function (r) { return { name: r.name, contact_name: null, email: r.email || null, phone: r.phone, source: null, notes: r.notes }; }).filter(function (r) { return r.name; });
  return rowsToClients(textToRows(t));
}
function clientImportForm() {
  openDrawer("Import clients",
    '<p class="muted" style="margin-top:0">Bring your client list over from your old system or spreadsheet. Excel, Google Sheets or Numbers (download as .xlsx or .csv), CSV, or phone contacts (.vcf). Holdsy looks for columns like Company, Contact, Email and Phone.</p>' +
    '<label class="drop" id="cidrop"><input type="file" id="cifile" accept=".xlsx,.xlsm,.xls,.ods,.numbers,.csv,.tsv,.txt,.vcf,text/csv,text/vcard"><b>Drop your file here</b><span class="small muted">or tap to choose one</span></label>' +
    '<details style="margin:12px 0 10px"><summary class="small" style="cursor:pointer;font-weight:700">Or paste from a spreadsheet</summary><textarea id="cipaste" style="min-height:120px;margin-top:8px" placeholder="Company, Contact, Email, Phone&#10;Northlight Films, Jo Bell, jo@northlight.co.uk, 07700 900123"></textarea></details>' +
    '<div id="ciprev" class="small"></div><p class="small muted">Moving from other software and stuck? Email your export to <a href="mailto:hello@holdsy.app">hello@holdsy.app</a> and we\'ll set it up for you, free.</p><p class="err"></p>',
    '<button class="btn btn-line" data-close>Cancel</button><button class="btn" id="cigo" disabled>Import</button>');
  var rows = [];
  function show(list, src) {
    var have = {}; S.clients.forEach(function (c) { have["n:" + c.name.trim().toLowerCase()] = 1; if (c.email) have["e:" + c.email.toLowerCase()] = 1; });
    var add = [], dup = [];
    list.forEach(function (r) { var kn = "n:" + r.name.trim().toLowerCase(), ke = r.email ? "e:" + r.email : ""; if (have[kn] || (ke && have[ke])) { dup.push(r.name); return; } have[kn] = 1; if (ke) have[ke] = 1; add.push(r); });
    rows = add;
    var box = $("#ciprev");
    if (!list.length) { box.innerHTML = src ? '<p class="err" style="font-weight:400">Couldn\'t find any clients in ' + esc(src) + '. Check it has a column of company or client names.</p>' : ""; $("#cigo").disabled = true; $("#cigo").textContent = "Import"; return; }
    box.innerHTML = '<p style="margin:8px 0"><b>' + add.length + " ready to add</b>" + (src ? " from " + esc(src) : "") + "</p>" +
      (add.length ? '<table class="tbl"><thead><tr><th>Client</th><th class="hide-m">Contact</th><th class="hide-m">Email</th></tr></thead><tbody>' + add.slice(0, 8).map(function (r) { return "<tr><td><b>" + esc(r.name) + '</b></td><td class="hide-m">' + esc(r.contact_name || "") + '</td><td class="hide-m">' + esc(r.email || "") + "</td></tr>"; }).join("") + "</tbody></table>" + (add.length > 8 ? '<p class="small muted">…and ' + (add.length - 8) + " more</p>" : "") : "") +
      (dup.length ? '<p class="small muted">' + dup.length + " already on your list (skipped): " + esc(dup.slice(0, 5).join(", ")) + (dup.length > 5 ? "…" : "") + "</p>" : "");
    $("#cigo").disabled = !add.length; $("#cigo").textContent = add.length ? "Add " + add.length + " client" + (add.length === 1 ? "" : "s") : "Import";
  }
  async function take(f) {
    if (!f) return; $("#ciprev").innerHTML = '<p><span class="spin"></span> Reading ' + esc(f.name) + "…</p>";
    try { show(await readClientFile(f), f.name); } catch (x) { console.warn(x); $("#ciprev").innerHTML = '<p class="err" style="font-weight:400">Couldn\'t read ' + esc(f.name) + ". Try saving it as .xlsx or .csv and dropping it again.</p>"; }
  }
  $("#cifile").addEventListener("change", function (e) { take(e.target.files[0]); });
  var d = $("#cidrop");
  ["dragenter", "dragover"].forEach(function (ev) { d.addEventListener(ev, function (e) { e.preventDefault(); d.classList.add("on"); }); });
  ["dragleave", "drop"].forEach(function (ev) { d.addEventListener(ev, function (e) { e.preventDefault(); d.classList.remove("on"); }); });
  d.addEventListener("drop", function (e) { take(e.dataTransfer && e.dataTransfer.files[0]); });
  $("#cipaste").addEventListener("input", function () { show(rowsToClients(textToRows($("#cipaste").value)), ""); });
  $("#cigo").addEventListener("click", async function (e) {
    await run(async function () {
      for (var i = 0; i < rows.length; i += 200) q(await sb.from("clients").insert(rows.slice(i, i + 200).map(function (r) { return Object.assign({ company_id: S.cid }, r); })));
      closeDrawer(); await refresh(); toast(rows.length + " client" + (rows.length === 1 ? "" : "s") + " added");
    }, e.target).catch(function () { });
  });
}
function importForm(file) {
  openDrawer("Import crew",
    '<p class="muted" style="margin-top:0">Drop in the crew list you already use and Holdsy will add everyone for you. Excel, Google Sheets or Numbers (download as .xlsx or .csv), CSV, or contacts exported from your phone (.vcf).</p>' +
    '<label class="drop" id="idrop"><input type="file" id="ifile" accept=".xlsx,.xlsm,.xls,.ods,.numbers,.csv,.tsv,.txt,.vcf,text/csv,text/vcard"><b>Drop your file here</b><span class="small muted">or tap to choose one</span></label>' +
    '<div class="or"><span>or type them in</span></div><div id="igrid" class="igrid"></div><button type="button" class="btn btn-sm btn-line" id="iaddrow">+ Add another person</button>' +
    '<details style="margin:12px 0 10px"><summary class="small" style="cursor:pointer;font-weight:700">Or paste from a spreadsheet</summary><textarea id="ipaste" style="min-height:120px;margin-top:8px" placeholder="Name, Email, Phone, Role, Town, Day rate&#10;Jess Hartley, jess@example.com, 07700 900123, DoP, Leeds, 650"></textarea></details>' +
    '<div id="iprev" class="small"></div><p class="small muted">Moving from other software and stuck? Email your export to <a href="mailto:hello@holdsy.app">hello@holdsy.app</a> and we\'ll set it up for you, free.</p><p class="err"></p>',
    '<button class="btn btn-line" data-close>Cancel</button><button class="btn" id="igo" disabled>Import</button>');
  var rows = [];
  function show(list, src) {
    var have = {}; S.crew.forEach(function (c) { have[c.email] = 1; });
    var seen = {}, add = [], dup = [], noEmail = [];
    list.forEach(function (r) {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r.email)) { noEmail.push(r.name || "(no name)"); return; }
      if (have[r.email] || seen[r.email]) { dup.push(r.name || r.email); return; }
      seen[r.email] = 1; add.push(r);
    });
    rows = add;
    var box = $("#iprev");
    if (!list.length) { box.innerHTML = src ? '<p class="err" style="font-weight:400">Couldn\'t find any crew in ' + esc(src) + '. Check it has a column of names or email addresses.</p>' : ""; $("#igo").disabled = true; $("#igo").textContent = "Import"; return; }
    box.innerHTML = "<p style=\"margin:8px 0\"><b>" + add.length + " ready to add</b>" + (src ? " from " + esc(src) : "") + "</p>" +
      (add.length ? '<table class="tbl"><thead><tr><th>Name</th><th>Role</th><th class="hide-m">Town</th><th class="hide-m">Rate</th></tr></thead><tbody>' + add.slice(0, 8).map(function (r) { return "<tr><td><b>" + esc(r.name) + '</b><div class="small muted">' + esc(r.email) + "</div></td><td>" + esc(r.role || "") + '</td><td class="hide-m">' + esc(r.town || "") + '</td><td class="hide-m">' + esc(r.day_rate != null ? money(r.day_rate, cur()) : "") + "</td></tr>"; }).join("") + "</tbody></table>" + (add.length > 8 ? '<p class="small muted">…and ' + (add.length - 8) + " more.</p>" : "") : "") +
      (dup.length ? '<p class="small muted">' + dup.length + " already on your list (skipped): " + esc(dup.slice(0, 5).join(", ")) + (dup.length > 5 ? "…" : "") + "</p>" : "") +
      (noEmail.length ? '<p class="small" style="color:var(--warn)">' + noEmail.length + " without an email address, so Holdsy can't ask them yet (skipped): " + esc(noEmail.slice(0, 6).join(", ")) + (noEmail.length > 6 ? "…" : "") + ". Add their emails to the file and import again, or add them one by one.</p>" : "");
    $("#igo").disabled = !add.length; $("#igo").textContent = add.length ? "Add " + add.length + " crew" : "Import";
  }
  async function take(f) {
    if (!f) return; $("#iprev").innerHTML = '<p><span class="spin"></span> Reading ' + esc(f.name) + "…</p>";
    try { show(await readCrewFile(f), f.name); } catch (x) { console.warn(x); $("#iprev").innerHTML = '<p class="err" style="font-weight:400">Couldn\'t read ' + esc(f.name) + ". If it's a spreadsheet, try saving it as .xlsx or .csv and dropping it again.</p>"; $("#igo").disabled = true; }
  }
  $("#ifile").addEventListener("change", function (e) { take(e.target.files[0]); });
  var d = $("#idrop");
  ["dragenter", "dragover"].forEach(function (ev) { d.addEventListener(ev, function (e) { e.preventDefault(); d.classList.add("on"); }); });
  ["dragleave", "drop"].forEach(function (ev) { d.addEventListener(ev, function (e) { e.preventDefault(); d.classList.remove("on"); }); });
  d.addEventListener("drop", function (e) { take(e.dataTransfer && e.dataTransfer.files[0]); });
  $("#ipaste").addEventListener("input", function () { show(parseCrew($("#ipaste").value), ""); });
  // typed-in rows
  var typed = [{}, {}, {}];
  function drawGrid() {
    $("#igrid").innerHTML = '<div class="ig-h"><span>Name</span><span>Email</span><span>Role</span><span>Day rate</span><span></span></div>' + typed.map(function (t, i) {
      return '<div class="ig-r"><input data-ti="' + i + '" data-k="name" placeholder="Name" value="' + esc(t.name) + '" aria-label="Name"><input data-ti="' + i + '" data-k="email" type="email" placeholder="Email" value="' + esc(t.email) + '" aria-label="Email"><input data-ti="' + i + '" data-k="role" list="rolelist" placeholder="Role" value="' + esc(t.role) + '" aria-label="Role"><input data-ti="' + i + '" data-k="rate" type="number" min="0" placeholder="' + SYM[cur()] + '" value="' + esc(t.rate) + '" aria-label="Day rate"><button type="button" class="btn btn-ghost btn-sm" data-tdel="' + i + '" aria-label="Remove">✕</button></div>';
    }).join("") + roleList();
  }
  function fromTyped() {
    return typed.filter(function (t) { return (t.name || "").trim() || (t.email || "").trim(); }).map(function (t) {
      return { name: (t.name || "").trim() || (t.email || "").split("@")[0], email: (t.email || "").trim().toLowerCase(), phone: null, role: (t.role || "").trim() || null, town: null, day_rate: t.rate === "" || t.rate == null ? null : Math.round(+t.rate), notes: null };
    });
  }
  drawGrid();
  $("#igrid").addEventListener("input", function (e) { var t = e.target; if (t.dataset.ti == null) return; typed[+t.dataset.ti][t.dataset.k] = t.value; show(fromTyped(), ""); });
  $("#igrid").addEventListener("click", function (e) { var b = e.target.closest("[data-tdel]"); if (!b) return; typed.splice(+b.dataset.tdel, 1); if (!typed.length) typed.push({}); drawGrid(); show(fromTyped(), ""); });
  $("#iaddrow").addEventListener("click", function () { typed.push({}); drawGrid(); var ins = document.querySelectorAll('#igrid [data-k="name"]'); ins[ins.length - 1].focus(); });
  if (file) take(file);
  $("#igo").addEventListener("click", async function (e) {
    await run(async function () {
      for (var i = 0; i < rows.length; i += 200) q(await sb.from("crew").insert(rows.slice(i, i + 200).map(function (r) { return Object.assign({ company_id: S.cid }, r); })));
      closeDrawer(); await refresh(); toast(rows.length + " crew added");
    }, e.target).catch(function () { });
  });
}



/* ---------- job posts (crew calls) ---------- */
var APP_ST = { new: "New", shortlisted: "Shortlisted", added: "Added to crew", declined: "Not this time" };
var APP_PILL = { new: "maybe", shortlisted: "asked", added: "confirmed", declined: "cancelled" };
function jobsTabs() {
  var nApps = S.apps.filter(function (x) { return x.status === "new"; }).length;
  return '<div class="toolbar"><div class="tabs" style="margin:0;border:0">' + [["active", "Active"], ["done", "Done"], ["all", "All"], ["posts", "Job posts" + (nApps ? " (" + nApps + " new)" : "")]].map(function (f) { return '<button data-act="jobs-f" data-f="' + f[0] + '" aria-selected="' + (V.jobsF === f[0]) + '">' + esc(f[1]) + "</button>"; }).join("") + "</div></div>";
}
function postUrl(p) { return location.origin + "/job.html?p=" + p.token; }
function boardUrl() { return location.origin + "/jobs.html?c=" + S.company.enquiry_key; }
function postOpen(p) { return p.status === "open" && (!p.closes_on || p.closes_on >= ymd(new Date())); }
function rolePostBtn(r) {
  var p = S.posts.find(function (x) { return x.role_id === r.id && x.status !== "closed"; });
  if (!p) return '<button class="btn btn-sm btn-ghost" data-act="new-post" data-role="' + esc(r.id) + '">Post this role</button>';
  var n = S.apps.filter(function (x) { return x.post_id === p.id; }).length, nn = S.apps.filter(function (x) { return x.post_id === p.id && x.status === "new"; }).length;
  return '<button class="btn btn-sm btn-ghost" data-act="open-post" data-id="' + esc(p.id) + '">Posted · ' + n + " applicant" + (n === 1 ? "" : "s") + (nn ? " (" + nn + " new)" : "") + "</button>";
}
function postsList() {
  if (!S.posts.length) return '<div class="card empty"><div class="big">📣</div><p>Need someone new? Post a role and share it on your socials and website. Crew apply in a minute, and you can add them to your crew and ask them in one tap.</p><button class="btn" data-act="new-post">+ Post a job role</button></div>';
  return '<p class="small muted" style="margin:0 0 10px">All your open roles are on your jobs board: <button class="link" data-act="copy" data-text="' + esc(boardUrl()) + '">copy jobs board link</button></p><div class="jobs">' + S.posts.map(function (p) {
    var a = S.apps.filter(function (x) { return x.post_id === p.id; }), nn = a.filter(function (x) { return x.status === "new"; }).length, open = postOpen(p);
    return '<div class="job" data-act="open-post" data-id="' + esc(p.id) + '"><div style="display:flex;gap:8px;align-items:center"><h3 class="grow">' + esc(p.title) + "</h3>" + pill(open ? "live" : p.status === "draft" ? "draft" : "done", open ? "Open" : p.status === "draft" ? "Draft" : "Closed") + '</div><div class="small muted">' + esc([p.production, dates(p.start_date, p.end_date), p.remote ? "Remote" : p.location].filter(Boolean).join(" · ")) + '</div><div class="small" style="margin-top:6px"><b>' + a.length + "</b> applicant" + (a.length === 1 ? "" : "s") + (nn ? ' · <b style="color:var(--warn)">' + nn + " new</b>" : "") + " · " + p.views + " view" + (p.views === 1 ? "" : "s") + (p.closes_on ? " · closes " + esc(dates(p.closes_on)) : "") + "</div></div>";
  }).join("") + "</div>";
}
function starterDesc(o) {
  var when = o.start ? dates(o.start, o.end) : "", where = o.remote ? "remotely" : (o.location ? "in " + o.location : "");
  return "We're looking for a " + (o.title || "[role]") + " to join us" + (o.production ? " on " + o.production : "") + (where ? " " + where : "") + (when ? ", " + when : "") + ".\n\n" +
    "What you'll be doing: [a line or two about the shoot and the role]\n\n" +
    "Tell us a bit about you and share a link to your work when you apply. We'll be in touch if it's a fit.";
}
function postForm(p, roleId) {
  p = p || {};
  var r = roleId ? byId(S.roles, roleId) : null, j = r ? byId(S.jobs, r.job_id) : (p.job_id ? byId(S.jobs, p.job_id) : null);
  var d = { title: p.title || (r ? r.title : ""), production: p.id ? p.production : (j ? j.title : ""), location: p.location || (j ? j.location : ""), start: p.start_date || (j ? j.start_date : ""), end: p.end_date || (j ? j.end_date : ""), rate: p.day_rate != null ? p.day_rate : (r && r.day_rate != null ? r.day_rate : ""), remote: !!p.remote };
  var close = p.closes_on || (d.start ? ymd(new Date(Math.max(Date.now() + 864e5, new Date(d.start).getTime() - 3 * 864e5))) : ymd(new Date(Date.now() + 14 * 864e5)));
  openDrawer(p.id ? "Edit job post" : "Post a job role", (r && !p.id ? '<p class="small muted" style="margin-top:0">For <b>' + esc(r.title) + "</b> on " + esc(j ? j.title : "") + ". Anyone who applies can go straight onto this role's list.</p>" : "") +
    '<form id="pf" novalidate><div class="f"><label>Role<input name="title" list="rolelist" required maxlength="160" value="' + esc(d.title) + '" placeholder="e.g. Gaffer"></label><label>Production <span class="muted" style="font-weight:400">(optional)</span><input name="production" maxlength="160" value="' + esc(d.production) + '" placeholder="Leave blank to keep it private"></label>' +
    '<label>Starts<input name="start" type="date" value="' + esc(d.start) + '"></label><label>Ends<input name="end" type="date" value="' + esc(d.end) + '"></label>' +
    '<label>Location<input name="location" value="' + esc(d.location) + '" placeholder="e.g. Leeds"></label><label class="inline" style="margin-top:22px"><input type="checkbox" name="remote"' + (d.remote ? " checked" : "") + "> Remote</label>" +
    '<label>Day rate<input name="rate" type="number" min="0" value="' + esc(d.rate) + '" placeholder="' + SYM[cur()] + '"></label><label>Rate note <span class="muted" style="font-weight:400">(optional)</span><input name="rate_note" maxlength="80" value="' + esc(p.rate_note || "") + '" placeholder="e.g. + kit hire, 10-hour day"></label>' +
    '<label class="inline full"><input type="checkbox" name="show_rate"' + (p.id && !p.show_rate ? "" : " checked") + "> Show the rate on the post</label>" +
    '<label class="full">Job description<textarea name="description" style="min-height:150px">' + esc(p.id ? p.description || "" : starterDesc(d)) + "</textarea></label>" +
    '<label class="full">What they need <span class="muted" style="font-weight:400">(optional)</span><textarea name="requirements" placeholder="e.g. 3+ years on commercials, own lighting kit, full driving licence">' + esc(p.requirements || "") + "</textarea></label>" +
    '<label>Applications close<input name="closes" type="date" value="' + esc(close) + '"></label></div>' + roleList() + '<p class="small muted">Your company name is shown on the post. Crew apply with their email, so you can reply to them directly.</p><p class="err"></p></form>',
    (p.id ? '<button class="btn btn-ghost danger" data-act="del-post" data-id="' + esc(p.id) + '">Delete</button>' : "") + '<button class="btn btn-line" type="submit" form="pf" data-pub="0">Save draft</button><button class="btn" type="submit" form="pf" data-pub="1">' + (p.id && p.status === "open" ? "Save" : "Publish") + "</button>");
  var pub = "1"; document.querySelectorAll('[form="pf"]').forEach(function (b) { b.addEventListener("click", function () { pub = b.getAttribute("data-pub"); }); });
  $("#pf").addEventListener("submit", async function (e) {
    e.preventDefault(); var el = e.target.elements, err = e.target.querySelector(".err");
    if (!el.title.value.trim()) { err.textContent = "Add the role."; return; }
    if (el.start.value && el.end.value && el.end.value < el.start.value) { err.textContent = "The end date is before the start date."; return; }
    if (pub === "1" && !el.description.value.trim()) { err.textContent = "Add a short job description."; return; }
    var data = { title: el.title.value.trim(), production: el.production.value.trim() || null, start_date: el.start.value || null, end_date: el.end.value || el.start.value || null, location: el.location.value.trim() || null, remote: el.remote.checked, day_rate: el.rate.value === "" ? null : Number(el.rate.value), rate_note: el.rate_note.value.trim() || null, show_rate: el.show_rate.checked, description: el.description.value.trim() || null, requirements: el.requirements.value.trim() || null, closes_on: el.closes.value || null, status: pub === "1" ? "open" : (p.status === "open" ? "open" : "draft") };
    await run(async function () {
      var row = p.id ? q(await sb.from("job_posts").update(data).eq("id", p.id).select().single()) : q(await sb.from("job_posts").insert(Object.assign({ company_id: S.cid, role_id: roleId || null, job_id: !roleId && j ? j.id : null }, data)).select().single());
      await refresh();
      if (row.status === "open") sharePost(byId(S.posts, row.id) || row, !p.id); else { closeDrawer(); toast("Draft saved"); }
    }, document.querySelector('[form="pf"]')).catch(function () { });
  });
}
function postCaption(p) {
  var bits = [p.production, dates(p.start_date, p.end_date), p.remote ? "Remote" : p.location].filter(Boolean);
  return "📣 Crew call: " + p.title + (bits.length ? "\n" + bits.join(" · ") : "") + (p.show_rate && p.day_rate != null ? "\n" + money(p.day_rate, cur()) + "/day" + (p.rate_note ? " " + p.rate_note : "") : "") +
    "\n\n" + (p.description ? p.description.split("\n")[0] : "") + "\n\nApply here: " + postUrl(p) + "\n\n#crewcall #freelance #filmcrew #production" + (p.location && !p.remote ? " #" + p.location.replace(/[^A-Za-z]/g, "") : "");
}
function sharePost(p, fresh) {
  var url = postUrl(p), cap = postCaption(p), short = "Crew call: " + p.title + " – " + S.company.name;
  var u = encodeURIComponent(url), t = encodeURIComponent(short);
  openDrawer(fresh ? "Your role is live" : "Share: " + p.title, '<p style="margin-top:0">Share it wherever your crew are. Applications land under <b>Jobs → Job posts</b>.</p><div class="note" style="word-break:break-all">' + esc(url) + '</div>' +
    '<div class="share"><button class="btn btn-sm" data-act="copy" data-text="' + esc(url) + '">Copy link</button><a class="btn btn-sm btn-line" target="_blank" rel="noopener" href="https://www.linkedin.com/sharing/share-offsite/?url=' + u + '">LinkedIn</a><a class="btn btn-sm btn-line" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=' + u + '">Facebook</a><a class="btn btn-sm btn-line" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=' + t + "&url=" + u + '">X</a><a class="btn btn-sm btn-line" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(short + " " + url) + '">WhatsApp</a><a class="btn btn-sm btn-ghost" target="_blank" rel="noopener" href="' + esc(url) + '">Preview</a></div>' +
    '<div style="font-weight:700;margin:16px 0 6px">Instagram</div><p class="small muted" style="margin:0 0 8px">Download the image, post it with the caption, and put the link in your bio or story.</p><div class="toolbar" style="margin:0 0 8px"><button class="btn btn-sm" data-act="ig-image" data-id="' + esc(p.id) + '">Download image</button><button class="btn btn-sm btn-line" data-act="copy" data-text="' + esc(cap) + '">Copy caption</button></div><textarea readonly style="min-height:130px;font-size:13px" onclick="this.select()">' + esc(cap) + "</textarea>" +
    '<div style="font-weight:700;margin:16px 0 6px">On your website</div><p class="small muted" style="margin:0 0 8px">Your jobs board lists every open role. Link to it from your site, or paste this button:</p><div class="toolbar" style="margin:0 0 8px"><button class="btn btn-sm btn-line" data-act="copy" data-text="' + esc(boardUrl()) + '">Copy jobs board link</button></div><textarea readonly style="font:12px monospace;min-height:70px" onclick="this.select()">&lt;a href="' + esc(boardUrl()) + '" style="display:inline-block;background:#1C3019;color:#fff;padding:12px 20px;border-radius:999px;font-weight:700;text-decoration:none"&gt;Work with us&lt;/a&gt;</textarea>',
    '<button class="btn" data-close>Done</button>');
}
async function igImage(p) {
  var W = 1080, H = 1350, cv = document.createElement("canvas"); cv.width = W; cv.height = H; var c = cv.getContext("2d");
  try { await Promise.all(["900 120px 'Inter Tight'", "800 60px 'Inter Tight'", "600 40px Inter", "500 34px Inter"].map(function (f) { return document.fonts.load(f); })); } catch (e) { /* fallback fonts */ }
  c.fillStyle = "#1C3019"; c.fillRect(0, 0, W, H);
  c.fillStyle = "#2BFF9E"; c.beginPath(); c.arc(W - 120, 150, 260, 0, Math.PI * 2); c.globalAlpha = .12; c.fill(); c.globalAlpha = 1;
  c.fillStyle = "#2BFF9E"; c.font = "800 44px 'Inter Tight', Inter, sans-serif"; c.fillText("CREW CALL", 90, 170);
  c.fillStyle = "#fff"; c.font = "600 40px Inter, sans-serif"; c.fillText(S.company.name.slice(0, 40), 90, 235);
  function wrap(text, font, max, y, lh, color, maxLines) { c.font = font; c.fillStyle = color; var words = String(text).split(/\s+/), line = "", lines = []; words.forEach(function (w) { var t = line ? line + " " + w : w; if (c.measureText(t).width > max && line) { lines.push(line); line = w; } else line = t; }); if (line) lines.push(line); lines = lines.slice(0, maxLines); lines.forEach(function (l, i) { c.fillText(l, 90, y + i * lh); }); return y + lines.length * lh; }
  var y = wrap(p.title, "900 132px 'Inter Tight', Inter, sans-serif", W - 180, 470, 132, "#fff", 3);
  y += 30;
  var rows = [[p.production ? "Production" : "", p.production], ["When", dates(p.start_date, p.end_date)], ["Where", p.remote ? "Remote" : p.location], ["Rate", p.show_rate && p.day_rate != null ? money(p.day_rate, cur()) + "/day" + (p.rate_note ? " " + p.rate_note : "") : ""]].filter(function (x) { return x[1]; });
  rows.forEach(function (rw) { c.fillStyle = "#2BFF9E"; c.font = "600 30px Inter, sans-serif"; c.fillText(rw[0].toUpperCase(), 90, y + 30); c.fillStyle = "#fff"; c.font = "500 44px Inter, sans-serif"; c.fillText(String(rw[1]).slice(0, 38), 90, y + 82); y += 120; });
  c.fillStyle = "#2BFF9E"; var bx = 90, by = H - 210, bw = 420, bh = 96; c.beginPath(); if (c.roundRect) c.roundRect(bx, by, bw, bh, 48); else c.rect(bx, by, bw, bh); c.fill();
  c.fillStyle = "#101010"; c.font = "800 42px 'Inter Tight', Inter, sans-serif"; c.fillText("Apply: link in bio", bx + 36, by + 62);
  c.fillStyle = "rgba(255,255,255,.55)"; c.font = "600 28px Inter, sans-serif"; c.fillText(p.closes_on ? "Applications close " + dates(p.closes_on) : "", 90, H - 70);
  var a = document.createElement("a"); a.download = "crew-call-" + p.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".png"; a.href = cv.toDataURL("image/png"); document.body.appendChild(a); a.click(); a.remove();
  toast("Image downloaded");
}
// "Strongest first": a transparent match score from what the company asked for. No AI, no cost.
var STOP = "a an and or the to of for in on at with your you our we us be is are will need needs needed own have has must should can able experience experienced plus etc e.g eg ideally please role job work working years year yrs least minimum good strong proven solid previous some".split(" ");
function terms(text) {
  var out = [];
  String(text || "").toLowerCase().split(/[\n,;•·\/]|\band\b|\bor\b/).forEach(function (bit) {
    var w = bit.replace(/[^a-z£ -]/g, " ").split(/\s+/).filter(function (x) { return x.length > 2 && STOP.indexOf(x) < 0; });
    if (w.length && w.length <= 5) out.push(w.join(" "));
  });
  return out.filter(function (t, i) { return out.indexOf(t) === i; }).slice(0, 12);
}
function hasTerm(hay, t) { return t.split(" ").every(function (w) { var stem = w.length > 4 ? w.slice(0, -1) : w; return hay.indexOf(stem) > -1; }); }
function scoreApp(x, p) {
  var hay = [x.role, x.town, x.message, x.availability, x.cv_text].join(" ").toLowerCase(), sc = 0, why = [], warn = [];
  var titleWords = terms(p.title).join(" ").split(" ").filter(Boolean);
  if (titleWords.length && titleWords.every(function (w) { return hay.indexOf(w.length > 4 ? w.slice(0, -1) : w) > -1; })) { sc += 20; why.push("Does this role"); }
  var req = terms(p.requirements), hit = req.filter(function (t) { return hasTerm(hay, t); });
  if (req.length) { sc += Math.round(35 * hit.length / req.length); if (hit.length) why.push("Mentions " + hit.slice(0, 3).join(", ") + (hit.length > 3 ? " +" + (hit.length - 3) : "")); var miss = req.filter(function (t) { return hit.indexOf(t) < 0; }); if (miss.length && hit.length < req.length) warn.push("No mention of " + miss.slice(0, 2).join(", ")); }
  if (!p.remote && p.location) { var loc = p.location.toLowerCase().split(/[ ,]+/)[0]; if ((x.town || "").toLowerCase().indexOf(loc) > -1) { sc += 10; why.push("Based in " + x.town); } else if (x.town) warn.push("Based in " + x.town); }
  if (p.day_rate != null && x.day_rate != null) { if (+x.day_rate <= +p.day_rate) { sc += 10; why.push("Rate within yours"); } else { sc -= +x.day_rate > p.day_rate * 1.15 ? 8 : 2; warn.push("Asks " + money(x.day_rate, cur()) + " (you offered " + money(p.day_rate, cur()) + ")"); } }
  var crew = S.crew.find(function (c) { return c.email === x.email; });
  if (crew) { var nb = S.asks.filter(function (k) { return k.crew_id === crew.id && k.status === "confirmed"; }).length; if (nb) { sc += 15; why.push("Booked by you " + nb + " time" + (nb === 1 ? "" : "s")); } else why.push("Already on your crew list"); }
  var yrs = (hay.match(/(\d{1,2})\+?\s*(?:years|yrs)/) || [])[1]; if (yrs && +yrs < 50) { sc += Math.min(10, +yrs); why.push(yrs + " years' experience"); }
  if (x.portfolio_url) { sc += 8; why.push(/showreel|vimeo|youtu/i.test(x.portfolio_url) ? "Has a showreel" : "Has a portfolio"); }
  if (x.cv_path) sc += 7; else warn.push("No CV");
  if (/not available|unavailable|can't do|cannot do|except/i.test(x.availability || "")) { sc -= 5; warn.push("Availability: " + x.availability); }
  return { score: Math.max(0, Math.min(100, sc)), why: why, warn: warn };
}
async function openCv(id) {
  var x = byId(S.apps, id); if (!x || !x.cv_path) return;
  var w = window.open("", "_blank");
  var r = await sb.storage.from("cvs").createSignedUrl(x.cv_path, 600);
  if (r.error || !r.data) { if (w) w.close(); toast("Couldn't open that CV", true); return; }
  if (w) w.location = r.data.signedUrl; else location.href = r.data.signedUrl;
}
function openPost(p) {
  var a = S.apps.filter(function (x) { return x.post_id === p.id; }), open = postOpen(p), role = p.role_id ? byId(S.roles, p.role_id) : null;
  var S2 = {}; a.forEach(function (x) { S2[x.id] = scoreApp(x, p); });
  if (V.appSort !== "newest") a = a.slice().sort(function (x, y) { return (y.status === "declined" ? -1 : S2[y.id].score) - (x.status === "declined" ? -1 : S2[x.id].score); });
  openDrawer(p.title, '<p class="small muted" style="margin-top:-4px">' + pill(open ? "live" : p.status === "draft" ? "draft" : "done", open ? "Open" : p.status === "draft" ? "Draft" : "Closed") + " " + esc([p.production, dates(p.start_date, p.end_date), p.remote ? "Remote" : p.location].filter(Boolean).join(" · ")) + " · " + p.views + " views</p>" +
    '<div class="toolbar" style="margin:0 0 12px">' + (p.status !== "draft" ? '<button class="btn btn-sm" data-act="share-post" data-id="' + esc(p.id) + '">Share</button>' : "") + '<button class="btn btn-sm btn-line" data-act="edit-post" data-id="' + esc(p.id) + '">Edit</button>' + (p.status === "open" ? '<button class="btn btn-sm btn-ghost" data-act="close-post" data-id="' + esc(p.id) + '">Close applications</button>' : p.status === "closed" ? '<button class="btn btn-sm btn-ghost" data-act="reopen-post" data-id="' + esc(p.id) + '">Reopen</button>' : "") + "</div>" +
    '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><b class="grow">Applications (' + a.length + ")</b>" + (a.length > 1 ? '<div class="tabs" style="margin:0;border:0">' + [["best", "Strongest first"], ["newest", "Newest"]].map(function (t) { return '<button data-act="app-sort" data-s="' + t[0] + '" data-id="' + esc(p.id) + '" aria-selected="' + ((V.appSort || "best") === t[0]) + '">' + t[1] + "</button>"; }).join("") + "</div>" : "") + "</div>" +
    (a.length && (V.appSort || "best") === "best" ? '<p class="small muted" style="margin:0 0 6px">Ranked by how well each person matches the role, what you asked for, your location and rate, and whether you\'ve booked them before. Always check their work yourself.</p>' : "") +
    (a.length ? '<ul class="rows">' + a.map(function (x) { var m = S2[x.id];
      var onCrew = S.crew.find(function (c) { return c.email === x.email; });
      return '<li style="align-items:flex-start">' + av(x.name) + '<div class="grow"><div class="t">' + esc(x.name) + ' <span class="small muted" style="font-weight:400">' + esc([x.role, x.town].filter(Boolean).join(" · ")) + '</span></div><div class="small muted">' + esc([x.day_rate != null ? money(x.day_rate, cur()) + "/day" : "", x.availability, x.source ? "via " + x.source : "", ago(x.created_at)].filter(Boolean).join(" · ")) + "</div>" +
        '<div class="match"><span class="mbar"><i style="width:' + m.score + '%"></i></span><b>' + m.score + '% match</b></div>' +
        (m.why.length || m.warn.length ? '<div class="chips">' + m.why.map(function (w) { return '<span class="chip ok">' + esc(w) + "</span>"; }).join("") + m.warn.map(function (w) { return '<span class="chip warn">' + esc(w) + "</span>"; }).join("") + "</div>" : "") +
        (x.message ? '<div class="note">' + esc(x.message) + "</div>" : "") +
        '<div class="small" style="margin-top:4px">' + (x.cv_path ? '<button class="link" data-act="open-cv" data-id="' + esc(x.id) + '">📄 CV</button> · ' : "") + '<a class="link" href="mailto:' + esc(x.email) + '">' + esc(x.email) + "</a>" + (x.phone ? ' · <a class="link" href="tel:' + esc(x.phone) + '">' + esc(x.phone) + "</a>" : "") + (x.portfolio_url ? ' · <a class="link" target="_blank" rel="noopener nofollow" href="' + esc(/^https?:/i.test(x.portfolio_url) ? x.portfolio_url : "https://" + x.portfolio_url) + '">Portfolio</a>' : "") + "</div>" +
        '<div class="toolbar" style="margin:8px 0 0">' + (x.status === "added" || onCrew ? '<span class="small muted">On your crew list' + (role && onCrew && S.asks.some(function (k) { return k.role_id === role.id && k.crew_id === onCrew.id; }) ? " and on the " + esc(role.title) + " list" : "") + "</span>" + (role && onCrew && !S.asks.some(function (k) { return k.role_id === role.id && k.crew_id === onCrew.id; }) ? '<button class="btn btn-sm" data-act="app-add" data-ask="1" data-id="' + esc(x.id) + '">Add to ' + esc(role.title) + " list</button>" : "") :
          (role ? '<button class="btn btn-sm" data-act="app-add" data-ask="1" data-id="' + esc(x.id) + '">Add to crew and ask</button>' : "") + '<button class="btn btn-sm' + (role ? " btn-line" : "") + '" data-act="app-add" data-id="' + esc(x.id) + '">Add to crew</button>') +
        (x.status === "new" ? '<button class="btn btn-sm btn-ghost" data-act="app-st" data-st="shortlisted" data-id="' + esc(x.id) + '">Shortlist</button>' : "") + (x.status !== "declined" && x.status !== "added" ? '<button class="btn btn-sm btn-ghost danger" data-act="app-st" data-st="declined" data-id="' + esc(x.id) + '">Not this time</button>' : "") + "</div></div>" + pill(APP_PILL[x.status], APP_ST[x.status]) + "</li>";
    }).join("") + "</ul>" : '<p class="small muted">No applications yet. Share the post to get it in front of crew.</p>'),
    '<button class="btn" data-close>Close</button>');
}
async function appAdd(x, ask) {
  var p = byId(S.posts, x.post_id), role = p && p.role_id ? byId(S.roles, p.role_id) : null;
  var c = S.crew.find(function (k) { return k.email === x.email; });
  if (!c) c = q(await sb.from("crew").insert({ company_id: S.cid, name: x.name, email: x.email, phone: x.phone || null, role: x.role || (p ? p.title : null), town: x.town || null, day_rate: x.day_rate, notes: [x.portfolio_url ? "Portfolio: " + x.portfolio_url : "", x.message ? "Applied: " + x.message : ""].filter(Boolean).join("\n") || null }).select().single());
  if (ask && role && !S.asks.some(function (k) { return k.role_id === role.id && k.crew_id === c.id; })) {
    var max = S.asks.filter(function (k) { return k.role_id === role.id; }).reduce(function (m, k) { return Math.max(m, k.rank); }, 0);
    q(await sb.from("asks").insert({ role_id: role.id, crew_id: c.id, rank: max + 1 }));
  }
  q(await sb.from("applications").update({ status: "added", crew_id: c.id }).eq("id", x.id));
  if (x.cv_path) { var kc = await sb.rpc("keep_applicant_cv", { p_app: x.id }); if (kc.error) console.warn(kc.error); }
  await refresh(); openPost(byId(S.posts, x.post_id));
  toast(ask && role ? x.name + " added to the " + role.title + " list" : x.name + " added to your crew");
}

/* ---------- clients: enquiries, clients, quotes, portal ---------- */
var SOURCES = ["Instagram", "Facebook", "TikTok", "LinkedIn", "Google", "Word of mouth", "Returning client", "Recommended by crew", "Event or festival", "Other", "Not asked"];
var SRC_COL = { Instagram: "#EE7FAC", Facebook: "#257DE0", TikTok: "#00B894", LinkedIn: "#008A17", Google: "#F2A600", "Word of mouth": "#EC4647", "Returning client": "#6A4CE2", "Recommended by crew": "#F47230", "Event or festival": "#9C9C95", Other: "#B9B9B2", "Not asked": "#DADAD3" }; // fixed order, validated for colour-blind separation
var ENQ_ST = [["new", "New"], ["contacted", "Contacted"], ["quoted", "Quoted"], ["won", "Won"], ["lost", "Lost"]];
var Q_ST = { draft: "Draft", sent: "Sent", viewed: "Viewed", accepted: "Accepted", declined: "Declined", withdrawn: "Withdrawn" };
var Q_PILL = { draft: "draft", sent: "asked", viewed: "maybe", accepted: "confirmed", declined: "declined", withdrawn: "cancelled" };
var E_PILL = { new: "maybe", contacted: "asked", quoted: "live", won: "confirmed", lost: "cancelled" };
// Enquiry to paid (quotes, pipeline, client invoices, portal, post sign-off) is on every plan since 17 Dec 2026.
function bizOn() { return !!PLANS[planKey()]; }
function portalUrl(c) { return location.origin + "/portal.html?c=" + c.portal_token; }
function quoteUrl(qq) { return location.origin + "/portal.html?q=" + qq.token; }
function enquiryUrl() { return location.origin + "/enquire.html?k=" + S.company.enquiry_key; }
async function copyText(t, msg) { try { await navigator.clipboard.writeText(t); toast(msg || "Link copied"); } catch (e) { prompt("Copy this link:", t); } }
function viewClients(page, title, acts) {
  title.textContent = "Clients";
  if (!bizOn()) {
    acts.innerHTML = "";
    page.innerHTML = '<div class="card"><div class="card-b" style="padding:28px"><h2 style="font-size:22px;margin-bottom:8px">Win the work, not just crew it</h2><p class="muted" style="max-width:560px">With <b>Production company</b> every job runs from enquiry to paid in one place: an enquiry form that tracks where each client found you, a pipeline of every job, quotes with VAT that clients accept with a signature, client invoices with your payment details, and a portal for each client.</p>' +
      (S.company.subscription_status === "trialing" && isOwner() && !viewAs() ? '<button class="btn" data-act="set-plan" data-plan="production">Try Production free</button>' : '<p class="small muted">Available on Production company and Studio. ' + (isOwner() ? 'Switch plan in Settings.' : 'Ask your account owner.') + "</p>") + "</div></div>";
    return;
  }
  acts.innerHTML = '<button class="btn btn-line" data-act="share-form">Get enquiries in</button>' + (V.ctab === "quotes" ? '<button class="btn" data-act="new-quote">+ New quote</button>' : V.ctab === "clients" ? '<button class="btn btn-line" data-act="import-clients">Import clients</button><button class="btn" data-act="new-client">+ New client</button>' : V.ctab === "cinv" ? '<button class="btn" data-act="new-cinv">+ New invoice</button>' : '<button class="btn" data-act="new-enq">+ Add enquiry</button>');
  var newCount = S.enquiries.filter(function (e) { return e.status === "new"; }).length;
  var tabs = '<div class="tabs" style="margin:0 0 16px">' + [["pipeline", "Pipeline"], ["enquiries", "Enquiries" + (newCount ? " (" + newCount + " new)" : "")], ["quotes", "Quotes"], ["cinv", "Invoicing"], ["clients", "Clients"]].map(function (t) { return '<button data-act="ctab" data-t="' + t[0] + '" aria-selected="' + (V.ctab === t[0]) + '">' + esc(t[1]) + "</button>"; }).join("") + "</div>";
  var body = V.ctab === "pipeline" ? pipelineTab() : V.ctab === "cinv" ? cinvTab() : V.ctab === "clients" ? clientsTab() : V.ctab === "quotes" ? quotesTab() : enquiriesTab();
  page.innerHTML = tabs + body;
  page.querySelectorAll("select[data-enq]").forEach(function (sel) { sel.addEventListener("change", async function () { await run(async function () { q(await sb.from("enquiries").update({ status: sel.value }).eq("id", sel.dataset.enq)); await refresh(); }); }); });
}
function enquiriesTab() {
  var cnt = {}; S.enquiries.forEach(function (e) { cnt[e.source] = (cnt[e.source] || 0) + 1; });
  var won = {}; S.enquiries.filter(function (e) { return e.status === "won"; }).forEach(function (e) { won[e.source] = (won[e.source] || 0) + 1; });
  var parts = SOURCES.filter(function (s2) { return cnt[s2]; }).map(function (s2) { return { l: s2, v: cnt[s2], c: SRC_COL[s2] }; });
  var chart = '<section class="card"><div class="card-h"><h2>Where your enquiries come from</h2></div><div class="card-b ov-donut">' + donutSVG(parts, String(S.enquiries.length), S.enquiries.length === 1 ? "enquiry" : "enquiries") +
    (parts.length ? legendHTML(parts.map(function (p2) { return { l: p2.l + (won[p2.l] ? " · " + won[p2.l] + " won" : ""), v: p2.v, c: p2.c }; })) : '<div class="small muted" style="flex:1;min-width:200px">Get enquiries in from your website, socials and inbox. Every enquiry records how they found you, and the answers build this chart.<p><button class="btn btn-sm" data-act="share-form">Get enquiries in</button></p></div>') + "</div></section>";
  var list = S.enquiries.length ? '<section class="card"><div class="card-b" style="padding-top:6px"><ul class="rows">' + S.enquiries.map(function (e) {
    var cl = e.client_id ? byId(S.clients, e.client_id) : null;
    return '<li style="align-items:flex-start">' + av(e.name) + '<div class="grow"><div class="t">' + esc(e.name) + (e.organisation ? ' <span class="small muted" style="font-weight:400">' + esc(e.organisation) + "</span>" : "") + '</div><div class="small muted">' + esc([e.project_type, e.dates, e.budget].filter(Boolean).join(" · ")) + (e.project_type || e.dates || e.budget ? " · " : "") + esc(ago(e.created_at)) + ' · <span title="How it arrived">' + ({ form: "enquiry form", website: "your website", connected: "your website form", email: "email", manual: "added by you" }[e.via] || e.via) + "</span>" + (e.tracking && (e.tracking.page || e.tracking.utm_source || e.tracking.referrer) ? '<br><span class="small muted">' + esc([e.tracking.utm_source ? "utm: " + e.tracking.utm_source + (e.tracking.utm_campaign ? " / " + e.tracking.utm_campaign : "") : "", e.tracking.referrer ? "from " + (function () { try { return new URL(e.tracking.referrer).hostname; } catch (x) { return e.tracking.referrer; } })() : "", e.tracking.page ? "on " + (function () { try { var u = new URL(e.tracking.page); return u.hostname + u.pathname; } catch (x) { return e.tracking.page; } })() : ""].filter(Boolean).join(" · ")) + "</span>" : "") + "</div>" +
      (e.message ? '<div class="note">' + esc(e.message) + "</div>" : "") +
      '<div class="small" style="margin-top:6px">' + (e.email ? '<a class="link" href="mailto:' + esc(e.email) + '">' + esc(e.email) + "</a>" : "") + (e.phone ? (e.email ? " · " : "") + '<a class="link" href="tel:' + esc(e.phone) + '">' + esc(e.phone) + "</a>" : "") + "</div>" +
      '<div class="toolbar" style="margin:8px 0 0">' + (cl ? '<span class="small muted">Client: <b>' + esc(cl.name) + "</b></span>" : '<button class="btn btn-sm btn-line" data-act="enq-client" data-id="' + esc(e.id) + '">Make client</button>') + '<button class="btn btn-sm" data-act="enq-quote" data-id="' + esc(e.id) + '">Write a quote</button><button class="btn btn-sm btn-ghost danger" data-act="del-enq" data-id="' + esc(e.id) + '">Delete</button></div></div>' +
      '<div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end"><span class="pill" style="background:' + SRC_COL[e.source] + "22;color:" + (e.source === "Not asked" ? "var(--mut)" : "var(--ink)") + '">' + esc(e.source === "Other" && e.source_other ? e.source_other : e.source) + '</span><select data-enq="' + esc(e.id) + '" class="mini-sel" aria-label="Status">' + ENQ_ST.map(function (st) { return '<option value="' + st[0] + '"' + (e.status === st[0] ? " selected" : "") + ">" + st[1] + "</option>"; }).join("") + "</select></div></li>";
  }).join("") + "</ul></div></section>" : "";
  return chart + list;
}
function clientsTab() {
  if (!S.clients.length) return '<div class="card empty"><div class="big">🤝</div><p>No clients yet. Turn an enquiry into a client, add one yourself, or bring your list over from a spreadsheet or your old system.</p><button class="btn btn-line" data-act="import-clients">Import clients</button> <button class="btn" data-act="new-client">+ New client</button></div>';
  return '<section class="card"><div class="card-b" style="padding-top:6px"><table class="tbl"><thead><tr><th>Client</th><th class="hide-m">Found you via</th><th>Quotes</th><th class="hide-m">Accepted</th><th></th></tr></thead><tbody>' + S.clients.map(function (c) {
    var qs = S.quotes.filter(function (x) { return x.client_id === c.id; }), acc = qs.filter(function (x) { return x.status === "accepted"; }).reduce(function (n, x) { return n + +x.total; }, 0);
    return '<tr data-act="edit-client" data-id="' + esc(c.id) + '"><td><b>' + esc(c.name) + '</b><div class="small muted">' + esc([c.contact_name, c.email].filter(Boolean).join(" · ")) + '</div></td><td class="hide-m">' + esc(c.source || "") + "</td><td>" + qs.length + '</td><td class="hide-m">' + (acc ? esc(money(acc, cur())) : "") + '</td><td style="text-align:right"><button class="btn btn-sm btn-line" data-act="copy-portal" data-id="' + esc(c.id) + '">Portal link</button></td></tr>';
  }).join("") + "</tbody></table></div></section>";
}
function quotesTab() {
  if (!S.quotes.length) return '<div class="card empty"><div class="big">🧾</div><p>No quotes yet. Write one, send your client their portal link, and they can accept it with a signature.</p><button class="btn" data-act="new-quote">+ New quote</button></div>';
  var tot = function (st) { return S.quotes.filter(function (x) { return st.indexOf(x.status) > -1; }).reduce(function (n, x) { return n + +x.total; }, 0); };
  return '<div class="stats"><div class="stat"><b>' + esc(shortMoney(tot(["sent", "viewed"]))) + '</b><span>Waiting on clients</span></div><div class="stat hl"><b>' + esc(shortMoney(tot(["accepted"]))) + '</b><span>Accepted</span></div><div class="stat"><b>' + S.quotes.filter(function (x) { return x.status === "accepted"; }).length + " of " + S.quotes.filter(function (x) { return x.status !== "draft" && x.status !== "withdrawn"; }).length + '</b><span>Quotes won</span></div><div class="stat"><b>' + S.quotes.filter(function (x) { return x.status === "draft"; }).length + "</b><span>Drafts</span></div></div>" +
    '<section class="card"><div class="card-b" style="padding-top:6px"><table class="tbl"><thead><tr><th>Quote</th><th class="hide-m">Client</th><th>Total</th><th>Status</th></tr></thead><tbody>' + S.quotes.map(function (x) {
      var c = byId(S.clients, x.client_id) || {}, when = x.status === "accepted" || x.status === "declined" ? ago(x.decided_at) : x.status === "viewed" ? "opened " + ago(x.viewed_at) : x.status === "sent" ? "sent " + ago(x.sent_at) : "";
      return '<tr data-act="edit-quote" data-id="' + esc(x.id) + '"><td><b>#' + x.number + " " + esc(x.title) + '</b><div class="small muted">' + esc(c.name || "") + '</div></td><td class="hide-m">' + esc(c.name || "") + "</td><td>" + esc(money(x.total, cur())) + "</td><td>" + pill(Q_PILL[x.status], Q_ST[x.status]) + '<div class="small muted">' + esc(when) + "</div></td></tr>";
    }).join("") + "</tbody></table></div></section>";
}
function clientForm(c, then) {
  c = c || {};
  var qs = c.id ? S.quotes.filter(function (x) { return x.client_id === c.id; }) : [];
  openDrawer(c.id ? c.name : "New client", '<form id="clf" novalidate><div class="f"><label class="full">Client or company name<input name="name" required maxlength="160" value="' + esc(c.name) + '"></label><label>Contact name<input name="contact" value="' + esc(c.contact_name) + '"></label><label>Email<input name="email" type="email" value="' + esc(c.email) + '"></label><label>Phone<input name="phone" type="tel" value="' + esc(c.phone) + '"></label><label>Found you via<select name="source"><option value=""></option>' + SOURCES.filter(function (x) { return x !== "Not asked"; }).map(function (x) { return "<option" + (c.source === x ? " selected" : "") + ">" + x + "</option>"; }).join("") + '</select></label><label class="full">Notes<textarea name="notes">' + esc(c.notes) + "</textarea></label></div><p class=\"err\"></p></form>" +
    (c.id ? '<div class="note" style="margin-top:6px"><b>Client portal</b><br><span class="small">Their own page with every quote you\'ve sent them. Send them this link.</span><div class="toolbar" style="margin:8px 0 0"><button type="button" class="btn btn-sm" data-act="copy-portal" data-id="' + esc(c.id) + '">Copy portal link</button><a class="btn btn-sm btn-line" target="_blank" rel="noopener" href="' + esc(portalUrl(c)) + '">Open portal</a></div></div>' +
      clientHistory(c) +
      '<div style="font-weight:700;margin:14px 0 6px">Quotes</div>' + (qs.length ? '<ul class="rows">' + qs.map(function (x) { return '<li style="cursor:pointer" data-act="edit-quote" data-id="' + esc(x.id) + '"><div class="grow">#' + x.number + " " + esc(x.title) + '</div><span class="small">' + esc(money(x.total, cur())) + "</span>" + pill(Q_PILL[x.status], Q_ST[x.status]) + "</li>"; }).join("") + "</ul>" : '<p class="small muted">None yet.</p>') + '<button type="button" class="btn btn-sm btn-line" data-act="new-quote" data-client="' + esc(c.id) + '">+ New quote for ' + esc(c.name) + "</button>" : ""),
    (c.id ? '<button class="btn btn-ghost danger" data-act="del-client" data-id="' + esc(c.id) + '">Delete</button>' : "") + '<button class="btn btn-line" data-close>Cancel</button><button class="btn" type="submit" form="clf">Save</button>');
  $("#clf").addEventListener("submit", async function (e) {
    e.preventDefault(); var el = e.target.elements;
    if (!el.name.value.trim()) { e.target.querySelector(".err").textContent = "Add a name."; return; }
    var data = { name: el.name.value.trim(), contact_name: el.contact.value.trim() || null, email: el.email.value.trim().toLowerCase() || null, phone: el.phone.value.trim() || null, source: el.source.value || null, notes: el.notes.value.trim() || null };
    await run(async function () {
      var row = c.id ? (q(await sb.from("clients").update(data).eq("id", c.id)), c) : q(await sb.from("clients").insert(Object.assign({ company_id: S.cid }, data)).select().single());
      closeDrawer(); await refresh(); toast("Client saved"); if (then) then(byId(S.clients, row.id) || row);
    }, document.querySelector('[form="clf"]')).catch(function () { });
  });
}
var UNITS = ["day", "hour", "item", "fixed"];
function quoteForm(x, preset) {
  x = x || {}; preset = preset || {};
  var locked = x.status === "accepted" || x.status === "declined";
  var items = (x.items && x.items.length ? x.items : (preset.items || [{ desc: "", qty: 1, unit: "day", rate: "" }])).map(function (i) { return { desc: i.desc || "", qty: i.qty == null ? 1 : i.qty, unit: i.unit || "day", rate: i.rate == null ? "" : i.rate }; });
  var clientId = x.client_id || preset.client_id || (S.clients[0] || {}).id || "";
  var vat = x.vat_rate != null ? +x.vat_rate : isUS() ? 0 : 20;
  var defValid = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  if (!S.clients.length && !x.id) { clientForm(null, function (c) { quoteForm(null, Object.assign({}, preset, { client_id: c.id })); }); toast("Add the client first"); return; }
  var head = x.id ? '<p class="small muted" style="margin-top:-4px">' + pill(Q_PILL[x.status], Q_ST[x.status]) + " " + esc(x.status === "viewed" ? "Opened " + ago(x.viewed_at) : x.status === "sent" ? "Sent " + ago(x.sent_at) + ", not opened yet" : locked ? (x.status === "accepted" ? "Accepted " + ago(x.decided_at) + (x.signer_name ? " · signed by " + x.signer_name : "") : "Declined " + ago(x.decided_at)) : "") + "</p>" + (x.client_note ? '<div class="note">“' + esc(x.client_note) + '”</div>' : "") : "";
  openDrawer(x.id ? "Quote #" + x.number : "New quote", head + '<form id="qf" novalidate><fieldset style="border:0;padding:0;margin:0"' + (locked ? " disabled" : "") + '><div class="f"><label class="full">Client<select name="client">' + S.clients.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === clientId ? " selected" : "") + ">" + esc(c.name) + "</option>"; }).join("") + '</select></label><label class="full">Quote title<input name="title" required maxlength="200" value="' + esc(x.title || preset.title || "") + '" placeholder="e.g. Spring campaign, 2-day shoot"></label>' +
    '<label class="full">Intro <span class="muted" style="font-weight:400">(optional)</span><textarea name="intro" placeholder="A line or two about the job">' + esc(x.intro || preset.intro || "") + '</textarea></label></div>' +
    '<div style="font-weight:700;font-size:13px;margin:4px 0 6px">Lines</div><div id="qitems" class="qgrid"></div>' + (locked ? "" : '<button type="button" class="btn btn-sm btn-line" id="qadd">+ Add a line</button>') +
    '<div class="qtot" id="qtot"></div>' +
    '<div class="f" style="margin-top:12px">' + vatField(vat) + '<label>Valid until<input name="valid" type="date" value="' + esc(x.valid_until || (x.id ? "" : defValid)) + '"></label>' +
    '<label class="full">Linked job <span class="muted" style="font-weight:400">(optional)</span><select name="job"><option value="">None</option>' + S.jobs.filter(function (j) { return j.status !== "cancelled"; }).map(function (j) { return '<option value="' + esc(j.id) + '"' + (x.job_id === j.id ? " selected" : "") + ">" + esc(j.title) + "</option>"; }).join("") + '</select></label>' +
    '<label class="full">Terms <span class="muted" style="font-weight:400">(optional)</span><textarea name="terms" placeholder="e.g. 50% on booking, balance within 30 days of the shoot. Expenses charged at cost.">' + esc(x.terms || "") + "</textarea></label></div></fieldset><p class=\"err\"></p></form>",
    (x.id && !locked ? (x.status === "draft" ? '<button class="btn btn-ghost danger" data-act="del-quote" data-id="' + esc(x.id) + '">Delete</button>' : '<button class="btn btn-ghost danger" data-act="withdraw-quote" data-id="' + esc(x.id) + '">Withdraw</button>') : "") +
    (x.id && x.status !== "draft" ? '<button class="btn btn-line" data-act="share-quote" data-id="' + esc(x.id) + '">Share link</button>' : "") +
    (locked ? '<a class="btn btn-line" target="_blank" rel="noopener" href="' + esc(x.id ? quoteUrl(x) : "#") + '">View as client</a><button class="btn" data-close>Close</button>' : '<button class="btn btn-line" type="submit" form="qf" data-send="0">Save draft</button><button class="btn" type="submit" form="qf" data-send="1">' + (x.status && x.status !== "draft" ? "Save and update" : "Save and send") + "</button>"));
  function draw() {
    $("#qitems").innerHTML = '<div class="qh"><span>Description</span><span>Qty</span><span>Unit</span><span>Rate</span><span>Amount</span><span></span></div>' + items.map(function (it, i) {
      var amt = (+it.qty || 0) * (+it.rate || 0);
      return '<div class="qr"><input data-i="' + i + '" data-k="desc" value="' + esc(it.desc) + '" placeholder="e.g. Director of Photography" aria-label="Description"><input data-i="' + i + '" data-k="qty" type="number" min="0" step="0.5" value="' + esc(it.qty) + '" aria-label="Quantity"><select data-i="' + i + '" data-k="unit" aria-label="Unit">' + UNITS.map(function (u) { return "<option" + (it.unit === u ? " selected" : "") + ">" + u + "</option>"; }).join("") + '</select><input data-i="' + i + '" data-k="rate" type="number" min="0" step="1" value="' + esc(it.rate) + '" placeholder="' + SYM[cur()] + '" aria-label="Rate"><span class="qa">' + esc(money(amt, cur())) + '</span><button type="button" class="btn btn-ghost btn-sm" data-qdel="' + i + '" aria-label="Remove">✕</button></div>';
    }).join("");
    tot();
  }
  function tot() {
    var sub = items.reduce(function (n, it) { return n + (+it.qty || 0) * (+it.rate || 0); }, 0), v = +$("#qf [name=vat]").value, va = Math.round(sub * v) / 100;
    $("#qtot").innerHTML = "<div><span>Subtotal</span><b>" + esc(money(sub, cur())) + "</b></div>" + (v ? "<div><span>" + w("VAT", "Sales tax") + " " + v + "%</span><b>" + esc(money(va, cur())) + "</b></div>" : "") + '<div class="qt"><span>Total</span><b>' + esc(money(sub + va, cur())) + "</b></div>";
    document.querySelectorAll("#qitems .qr").forEach(function (row, i) { var it = items[i]; if (it) row.querySelector(".qa").textContent = money((+it.qty || 0) * (+it.rate || 0), cur()); });
  }
  draw();
  $("#qitems").addEventListener("input", function (e) { var t = e.target; if (t.dataset.i == null) return; items[+t.dataset.i][t.dataset.k] = t.value; tot(); });
  $("#qitems").addEventListener("change", function (e) { var t = e.target; if (t.dataset.k === "unit") items[+t.dataset.i].unit = t.value; });
  $("#qitems").addEventListener("click", function (e) { var b = e.target.closest("[data-qdel]"); if (!b) return; items.splice(+b.dataset.qdel, 1); if (!items.length) items.push({ desc: "", qty: 1, unit: "day", rate: "" }); draw(); });
  if ($("#qadd")) $("#qadd").addEventListener("click", function () { items.push({ desc: "", qty: 1, unit: "day", rate: "" }); draw(); var d = document.querySelectorAll('#qitems [data-k="desc"]'); d[d.length - 1].focus(); });
  $("#qf [name=vat]").addEventListener("change", tot); if (isUS()) $("#qf [name=vat]").addEventListener("input", tot);
  var sendFlag = "0"; document.querySelectorAll('[form="qf"]').forEach(function (b) { b.addEventListener("click", function () { sendFlag = b.getAttribute("data-send"); }); });
  $("#qf").addEventListener("submit", async function (e) {
    e.preventDefault(); var el = e.target.elements, err = e.target.querySelector(".err");
    var clean = items.filter(function (it) { return String(it.desc).trim() || +it.rate; }).map(function (it) { return { desc: String(it.desc).trim(), qty: +it.qty || 0, unit: it.unit, rate: +it.rate || 0 }; });
    if (!el.title.value.trim()) { err.textContent = "Give the quote a title."; return; }
    if (!clean.length) { err.textContent = "Add at least one line."; return; }
    var send = sendFlag === "1";
    var data = { client_id: el.client.value, title: el.title.value.trim(), intro: el.intro.value.trim() || null, items: clean, vat_rate: +el.vat.value, valid_until: el.valid.value || null, job_id: el.job.value || null, terms: el.terms.value.trim() || null };
    if (send && (!x.status || x.status === "draft")) { data.status = "sent"; data.sent_at = new Date().toISOString(); }
    await run(async function () {
      var row = x.id ? q(await sb.from("quotes").update(data).eq("id", x.id).select().single()) : q(await sb.from("quotes").insert(Object.assign({ company_id: S.cid, enquiry_id: preset.enquiry_id || null }, data)).select().single());
      if (send && preset.enquiry_id) await sb.from("enquiries").update({ status: "quoted" }).eq("id", preset.enquiry_id).in("status", ["new", "contacted"]);
      await refresh();
      if (send) { var sq = byId(S.quotes, row.id) || row; shareQuote(sq); if (!x.status || x.status === "draft") mascot({ pose: "done", title: "Quote's out", msg: money(sq.total, cur()) + " to " + ((byId(S.clients, sq.client_id) || {}).name || "your client") + ". We'll let you know when they reply." }); } else { closeDrawer(); toast("Draft saved"); }
    }, e.target.querySelector("button") || document.querySelector('[form="qf"]')).catch(function () { });
  });
}
function shareQuote(x) {
  var c = byId(S.clients, x.client_id) || {}, link = quoteUrl(x), first2 = first(c.contact_name || c.name || "");
  var body = "Hi " + (first2 || "there") + ",\n\nHere's our quote for " + x.title + " (" + money(x.total, cur()) + (+x.vat ? w(" inc. VAT", " inc. tax") : "") + "):\n" + link + "\n\nYou can accept it online from that page. Any questions, just reply to this email.\n\nThanks,\n" + ((S.member && S.member.name) || "") + "\n" + S.company.name;
  openDrawer("Send quote #" + x.number, '<p style="margin-top:0">Your quote is ready. Send <b>' + esc(c.name || "your client") + '</b> this link. They can read it, accept with a signature or decline, and you\'ll see it here as soon as they do.</p><div class="note" style="word-break:break-all">' + esc(link) + '</div><div class="toolbar" style="margin:12px 0"><button class="btn" data-act="copy" data-text="' + esc(link) + '">Copy link</button>' + (c.email ? '<a class="btn btn-line" href="mailto:' + esc(c.email) + "?subject=" + encodeURIComponent("Quote: " + x.title) + "&body=" + encodeURIComponent(body) + '">Email it to ' + esc(c.email) + "</a>" : "") + '</div><p class="small muted">Their client portal (all their quotes in one place): <button class="link" data-act="copy" data-text="' + esc(portalUrl(c)) + '">copy portal link</button></p>',
    '<button class="btn" data-close>Done</button>');
}
async function enquiryToClient(e, then) {
  var existing = e.email ? S.clients.find(function (c) { return c.email && c.email === e.email; }) : null;
  var c = existing || q(await sb.from("clients").insert({ company_id: S.cid, name: e.organisation || e.name, contact_name: e.organisation ? e.name : null, email: e.email || null, phone: e.phone || null, source: e.source !== "Not asked" ? (e.source === "Other" && e.source_other ? "Other" : e.source) : null, notes: e.message || null }).select().single());
  q(await sb.from("enquiries").update({ client_id: c.id, status: e.status === "new" ? "contacted" : e.status }).eq("id", e.id));
  await refresh(); if (then) then(byId(S.clients, c.id) || c);
  return c;
}
function enquiryForm() {
  openDrawer("Add an enquiry", '<p class="muted" style="margin-top:0">For enquiries that came in by phone, email or DM, so your "where work comes from" chart stays complete.</p><form id="ef" novalidate><div class="f"><label>Name<input name="name" required></label><label>Company<input name="org"></label><label>Email<input name="email" type="email"></label><label>Phone<input name="phone" type="tel"></label><label>Found you via<select name="source">' + SOURCES.map(function (x) { return "<option" + (x === "Not asked" ? " selected" : "") + ">" + x + "</option>"; }).join("") + '</select></label><label>Type of project<input name="project" placeholder="e.g. Commercial"></label><label>Dates<input name="dates"></label><label>Budget<input name="budget"></label><label class="full">What they need<textarea name="msg"></textarea></label></div><p class="err"></p></form>',
    '<button class="btn btn-line" data-close>Cancel</button><button class="btn" type="submit" form="ef">Save</button>');
  $("#ef").addEventListener("submit", async function (e) {
    e.preventDefault(); var el = e.target.elements; if (!el.name.value.trim()) { e.target.querySelector(".err").textContent = "Add their name."; return; }
    await run(async function () { q(await sb.from("enquiries").insert({ company_id: S.cid, via: "manual", name: el.name.value.trim(), organisation: el.org.value.trim() || null, email: el.email.value.trim().toLowerCase() || null, phone: el.phone.value.trim() || null, source: el.source.value, project_type: el.project.value.trim() || null, dates: el.dates.value.trim() || null, budget: el.budget.value.trim() || null, message: el.msg.value.trim() || null })); closeDrawer(); await refresh(); toast("Enquiry added"); }, document.querySelector('[form="ef"]')).catch(function () { });
  });
}
var CONNECT_URL = "https://hiudnsbslwwesqlpmqhy.supabase.co/functions/v1/holdsy-enquiry";
function inboxAddress() { var slug = String(S.company.name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "company"; return "enquiries." + slug + "-" + S.company.inbox_code + "@holdsy.app"; }
function shareFormDrawer(tab) {
  tab = tab || V.connectTab || "link"; V.connectTab = tab;
  var key = S.company.enquiry_key, link = enquiryUrl();
  var embed = '<script src="https://holdsy.app/embed.js" data-holdsy-form="' + key + '" async><\/script>';
  var hook = CONNECT_URL + "?k=" + key, inbox = inboxAddress();
  var T = { link: "Share a link", site: "On your website", form: "Your own form", email: "By email" };
  var body = {
    link: '<p style="margin-top:0">Put this link anywhere new work might find you: your Instagram and TikTok bio, LinkedIn, Linktree, email signature and WhatsApp. Every enquiry asks how they found you.</p><div class="note" style="word-break:break-all">' + esc(link) + '</div><div class="toolbar" style="margin:12px 0"><button class="btn" data-act="copy" data-text="' + esc(link) + '">Copy link</button><a class="btn btn-line" href="' + esc(link) + '" target="_blank" rel="noopener">Preview</a></div>' +
      '<p class="small muted"><b>Tip:</b> use a different link in each place and Holdsy will fill in the source for you. For example, in your Instagram bio use:</p><div class="note small" style="word-break:break-all">' + esc(link + "&utm_source=instagram") + '</div><div class="toolbar" style="margin:8px 0 0">' + [["instagram", "Instagram"], ["tiktok", "TikTok"], ["linkedin", "LinkedIn"], ["facebook", "Facebook"]].map(function (x) { return '<button class="btn btn-sm btn-line" data-act="copy" data-text="' + esc(link + "&utm_source=" + x[0]) + '">Copy ' + x[1] + " link</button>"; }).join("") + "</div>",
    site: '<p style="margin-top:0">Paste this one line into your website and your enquiry form appears on the page. Every enquiry lands here automatically, and Holdsy notes the page they were on and where they came from (Google, Instagram, an ad).</p><textarea readonly style="font:12px monospace;min-height:70px" onclick="this.select()">' + esc(embed) + '</textarea><div class="toolbar" style="margin:8px 0 14px"><button class="btn btn-sm" data-act="copy" data-text="' + esc(embed) + '">Copy code</button></div>' +
      '<details open><summary class="small" style="cursor:pointer;font-weight:700">Where to paste it</summary><ul class="small" style="padding-left:18px;line-height:1.7"><li><b>Wix:</b> Add (+), then Embed code, then Embed HTML, and paste. Make the box full width.</li><li><b>Squarespace:</b> add a <b>Code</b> block to your contact page and paste.</li><li><b>WordPress:</b> add a <b>Custom HTML</b> block and paste.</li><li><b>Webflow:</b> drag in an <b>Embed</b> element and paste.</li><li><b>Shopify, Framer, Carrd, Showit:</b> use their "embed" or "custom code" block.</li></ul></details>' +
      '<p class="small muted">Want your open crew roles on your site too? <button class="link" data-act="copy" data-text="' + esc('<script src="https://holdsy.app/embed.js" data-holdsy-jobs="' + key + '" async><\/script>') + '">Copy the jobs board code</button></p>',
    form: '<p style="margin-top:0">Already have a contact form you like? Keep it, and send its entries to Holdsy as well. Holdsy picks out the name, email, phone, company, dates, budget, message and "how did you hear about us" by itself.</p><div style="font-weight:700;font-size:13px">Your Holdsy connection address</div><div class="note" style="word-break:break-all">' + esc(hook) + '</div><div class="toolbar" style="margin:8px 0 14px"><button class="btn btn-sm" data-act="copy" data-text="' + esc(hook) + '">Copy address</button></div>' +
      '<details open><summary class="small" style="cursor:pointer;font-weight:700">How to connect it</summary><ul class="small" style="padding-left:18px;line-height:1.7"><li><b>Wix Forms:</b> Automations, then New automation, then trigger "Form submitted", then action "Send a webhook" (or "Send HTTP request"), and paste the address.</li><li><b>Squarespace:</b> connect the form to Zapier, then add a "Webhooks by Zapier: POST" step to the address.</li><li><b>WordPress</b> (Contact Form 7, WPForms, Gravity Forms): use their webhooks add-on and paste the address.</li><li><b>Webflow, Typeform, Tally, Jotform, Google Forms:</b> add a webhook (directly or through Zapier or Make) to the address.</li><li><b>A plain HTML form:</b> set <code>action</code> to the address and <code>method="post"</code>. Visitors see a thank-you page afterwards.</li></ul></details>' +
      '<p class="small muted">Send a test enquiry once it\'s connected. It appears here within seconds.</p>',
    email: '<p style="margin-top:0">Your Holdsy enquiries address. Anything sent or forwarded here becomes an enquiry, with the client\'s name, email and message. Forward an email and Holdsy credits the original sender, not you.</p><div class="note" style="word-break:break-all;font-weight:700">' + esc(inbox) + '</div><div class="toolbar" style="margin:8px 0 14px"><button class="btn btn-sm" data-act="copy" data-text="' + esc(inbox) + '">Copy address</button></div>' +
      '<details open><summary class="small" style="cursor:pointer;font-weight:700">Forward enquiries automatically</summary><ul class="small" style="padding-left:18px;line-height:1.7"><li><b>Gmail:</b> Settings, then See all settings, then Forwarding and POP/IMAP, then Add a forwarding address, and paste this address. Gmail sends a confirmation code: it will show up in your Holdsy enquiries within a minute. Then make a filter (e.g. emails to info@ or subject contains "enquiry") and choose "Forward it to" this address.</li><li><b>Outlook / Microsoft 365:</b> Settings, then Mail, then Rules, then Add new rule, with the condition (e.g. sent to info@) and the action "Forward to" this address.</li><li><b>Any inbox:</b> just forward the odd email by hand.</li></ul></details>' +
      '<p class="small muted">Out-of-office replies and newsletters are ignored. Holdsy only keeps the enquiry itself.</p>'
  }[tab];
  openDrawer("Get enquiries into Holdsy", '<div class="tabs" style="margin:0 0 14px">' + Object.keys(T).map(function (k) { return '<button data-act="connect-tab" data-t="' + k + '" aria-selected="' + (tab === k) + '">' + T[k] + "</button>"; }).join("") + "</div>" + body, '<button class="btn" data-close>Done</button>');
}

/* ---------- team ---------- */
function viewTeam(page, title, acts) {
  title.textContent = "Team";
  var seats = PLANS[planKey()].seats, used = seatsUsed(), full = seats != null && used >= seats;
  acts.innerHTML = isOwner() && !full ? '<button class="btn" data-act="invite">+ Invite someone</button>' : "";
  var seatLine = '<p class="small muted" style="margin:0 0 8px">' + (seats == null ? "Unlimited team logins on " + esc(PLANS[planKey()].name) + "." : used + " of " + seats + " team login" + (seats === 1 ? "" : "s") + " used on " + esc(PLANS[planKey()].name) + " (invites waiting count too).") + "</p>" +
    (full && isOwner() ? '<div class="note" style="margin:0 0 10px">' + (PLANS[planKey()].seats === 1 ? esc(PLANS[planKey()].name) + " is just you. Switch to <b>Production company</b> to add up to 5 people." + (S.company.subscription_status === "trialing" ? ' <button class="link" data-act="set-plan" data-plan="production">Try Production free</button>' : "") : "All your team logins are in use. Remove someone or cancel an invite to add someone new.") + "</div>" : "");
  page.innerHTML = '<div class="cols"><section class="card"><div class="card-h"><h2>' + esc(S.company.name) + '</h2></div><div class="card-b">' + seatLine + '<ul class="rows">' +
    S.members.map(function (m) { var me = m.user_id === S.user.id; return "<li>" + av(m.name || m.email) + '<div class="grow"><div class="t">' + esc(m.name || m.email) + (me ? ' <span class="small muted">(you)</span>' : "") + '</div><div class="small muted">' + esc(m.email) + "</div></div>" + pill(m.role === "owner" ? "confirmed" : "asked", m.role === "owner" ? "Owner" : "Booker") + (isOwner() && !me ? '<button class="btn btn-sm btn-ghost danger" data-act="remove-member" data-id="' + esc(m.user_id) + '">Remove</button>' : "") + "</li>"; }).join("") + "</ul>" +
    (S.invites.length ? '<div style="font-weight:800;margin-top:14px">Invites waiting</div><ul class="rows">' + S.invites.map(function (i) { var exp = new Date(i.created_at).getTime() + 14 * 864e5 < Date.now(); return '<li><div class="grow">' + esc(i.email) + '<div class="small muted">' + (exp ? "Expired" : "Sent " + ago(i.created_at)) + '</div></div><button class="btn btn-sm btn-ghost danger" data-act="cancel-invite" data-id="' + esc(i.id) + '">Cancel</button></li>'; }).join("") + "</ul>" : "") +
    (isOwner() ? "" : '<p class="small muted">Only the owner can invite or remove people.</p>') + "</div></section>" +
    '<section class="card"><div class="card-h"><h2>How teams work</h2></div><div class="card-b small"><p style="margin-top:0">Everyone on the team works from the same crew list and jobs, and gets an email when a crew member says maybe or a list runs out.</p><p>Invites are emailed and last 14 days. The person signs up with the email you invited.</p><p>Each company\'s data is only visible to its own team.</p></div></section></div>';
}
function inviteForm() {
  openDrawer("Invite someone", '<form id="if" novalidate><label>Their email<input name="email" type="email" required></label><p class="small muted">We\'ll email them a link to join ' + esc(S.company.name) + ". They'll be able to add crew and run jobs.</p><p class=\"err\"></p></form>", '<button class="btn btn-line" data-close>Cancel</button><button class="btn" type="submit" form="if">Send invite</button>');
  $("#if").addEventListener("submit", async function (e) { e.preventDefault(); var em = e.target.elements.email.value.trim(); await run(async function () { q(await sb.rpc("invite_member", { p_company: S.cid, p_email: em })); closeDrawer(); await refresh(); toast("Invite sent to " + em); }, document.querySelector('[form="if"]')).catch(function () { }); });
}

/* ---------- settings ---------- */
function viewSettings(page, title, acts) {
  title.textContent = "Settings"; acts.innerHTML = "";
  var c = S.company, own = isOwner();
  page.innerHTML = '<div class="cols"><section class="card"><div class="card-h"><h2>Company</h2></div><div class="card-b"><form id="sf" novalidate><label>Company name<input name="name" required maxlength="120" value="' + esc(c.name) + '"' + (own ? "" : " disabled") + '></label><label>Replies go to<input name="reply" type="email" value="' + esc(c.reply_to_email) + '"' + (own ? "" : " disabled") + '></label><p class="small muted" style="margin-top:-6px">When crew reply to a Holdsy email, it goes here.</p>' +
    '<div class="f"><label>Currency<select name="cur"' + (own ? "" : " disabled") + ">" + ["GBP", "EUR", "USD"].map(function (x) { return "<option" + (c.currency === x ? " selected" : "") + ">" + x + "</option>"; }).join("") + "</select></label>" + tzField(c, own) + "</div>" +
    ("country" in c ? '<label>Country<select name="country"' + (own ? "" : " disabled") + '><option value="GB"' + (c.country !== "US" ? " selected" : "") + '>United Kingdom (or elsewhere)</option><option value="US"' + (c.country === "US" ? " selected" : "") + '>United States</option></select></label><p class="small muted" style="margin-top:-6px">Sets date format, wording and which paperwork crew are asked for.</p>' : "") +
    (isUS() || !("rtw_warnings" in c) ? "" : '<label class="inline"><input type="checkbox" name="rtww"' + (c.rtw_warnings !== false ? " checked" : "") + (own ? "" : " disabled") + '> Warn me about crew booked without a right to work check</label><p class="small muted" style="margin-top:-6px">Shows on Today and on their profile. Since Oct 2026 UK checks cover freelancers too.</p>') +
    '<label>Payment details for client invoices <span class="muted" style="font-weight:400">(' + w("bank name, account, sort code or a payment link", "bank name, routing and account number, or a payment link") + ')</span><textarea name="pay" maxlength="1000" placeholder="' + w("e.g. Mobbr Ltd · Starling · Sort code 00-00-00 · Account 12345678", "e.g. Your Company LLC · Chase · Routing 000000000 · Account 000000000") + '"' + (own ? "" : " disabled") + ">" + esc(c.payment_details || "") + "</textarea></label>" + "<p class=\"err\"></p>" + (own ? '<button class="btn">Save</button>' : '<p class="small muted">Only the owner can change these.</p>') + "</form>" + logoBlock() + brandBlock() + "</div></section>" +
    '<section class="card"><div class="card-h"><h2>Your plan</h2></div><div class="card-b">' + planCard() + '</div><div class="card-h"><h2>You</h2></div><div class="card-b small">' + esc(S.user.email) + '<p class="mkt-line">Holdsy updates by email: <b>' + (S.mkt ? "on" : "off") + '</b> <button class="link" data-act="mkt">' + (S.mkt ? "Turn off" : "Turn on") + '</button></p><p class="mkt-line">Celebrations on this device: <b>' + (mascotOn() ? "on" : "off") + '</b> <button class="link" data-act="mascot-toggle">' + (mascotOn() ? "Turn off" : "Turn on") + '</button>' + (mascotOn() ? ' · <button class="link" data-act="mascot-demo">Preview celebrations</button>' : "") + '</p><p><button class="btn btn-line btn-sm" data-act="signout">Sign out</button>' + (checklistHidden() && checklistSteps().some(function (x) { return !x.done; }) ? ' <button class="btn btn-ghost btn-sm" data-act="show-checklist">Show the getting-started list</button>' : "") + '</p></div></section></div>' +
    '<section class="card"><div class="card-h"><h2>Dashboard</h2></div><div class="card-b"><p class="small muted" style="margin-top:0">Pick what you mostly crew. It changes the role list, the wording and the tools on each ' + esc(WD().job) + ': Theatre adds the schedule of calls, tours, dep cover and certificates. ' + (isOwner() ? "This sets it for your whole team." : "Only your owner can change it for the team, so this changes your own view on this device.") + "</p>" + dashSwitch() + "</div></section>" +
    '<div class="cols">' + appCardHtml() + templatesCard() + "</div>" + '<div class="cols">' + calendarCard() + payCard() + "</div>" + '<div class="cols">' + xeroCard() + (CR.on() ? CR.settingsCard() : "") + "</div>" + '<div class="cols">' + dataCard() + "</div>";
  fillPushBox().catch(function () { });
  wireLogo(); wireBrand();
  if (own) $("#sf").addEventListener("submit", async function (e) {
    e.preventDefault(); var el = e.target.elements;
    var upd = { name: el.name.value.trim(), reply_to_email: el.reply.value.trim() || null, currency: el.cur.value, timezone: el.tz.value.trim() || "Europe/London", payment_details: el.pay.value.trim() || null };
    if (el.rtww) upd.rtw_warnings = el.rtww.checked;
    if (el.country && el.country.value !== (c.country === "US" ? "US" : "GB")) {
      upd.country = el.country.value; // only sent when it changes
      if (upd.country === "US" && !US_ZONES.some(function (z) { return z[0] === upd.timezone; })) upd.timezone = usZone(); // moving to the US: a US time zone, not London
    }
    await run(async function () { q(await sb.from("companies").update(upd).eq("id", S.cid)); await loadCompanies(); await refresh(); toast("Saved"); }, e.target.querySelector(".btn")).catch(function () { });
  });
}

/* ---------- Holdsy admin: who signed up and how far they got (platform admins only) ---------- */
var ADMIN = { data: null, at: 0, err: "" };
var STAGES = [["signed", "Signed up"], ["crew", "Added crew"], ["job", "Added a job"], ["ask", "Sent asks"], ["booked", "Booked crew"]];
function adminStage(c) { return +c.booked ? "booked" : +c.asks_sent ? "ask" : +c.jobs ? "job" : +c.crew ? "crew" : "signed"; }
function viewAdmin(page, title, acts) {
  title.textContent = "Holdsy admin"; acts.innerHTML = '<button class="btn btn-line" data-act="mkt-export">Export marketing list</button><button class="btn btn-line" data-act="give-export">Export giveaway entries</button><button class="btn btn-line" data-act="admin-reload">Refresh</button>';
  if (!ADMIN.data || Date.now() - ADMIN.at > 60000) {
    if (!ADMIN.data) page.innerHTML = '<div class="card empty">Loading sign-ups…</div>';
    sb.rpc("admin_overview").then(function (r) { ADMIN.err = r.error ? (r.error.message || "Couldn't load") : ""; if (!r.error) { ADMIN.data = r.data || []; ADMIN.at = Date.now(); } if (V.view === "admin") adminRender($("#page")); });
    if (!ADMIN.data) return;
  }
  adminRender(page);
}
/* ---------- Holdsy admin: website traffic (cookieless counts recorded by the Worker) ---------- */
var TRAFFIC = { days: 30, data: null, at: 0, err: "", busy: false };
function trafficLoad() {
  if (TRAFFIC.busy || (TRAFFIC.data && TRAFFIC.data.days === TRAFFIC.days && Date.now() - TRAFFIC.at < 60000)) return;
  TRAFFIC.busy = true;
  sb.rpc("admin_traffic", { p_days: TRAFFIC.days }).then(function (r) {
    TRAFFIC.busy = false; TRAFFIC.err = r.error ? (r.error.message || "Couldn't load traffic") : "";
    if (!r.error) { TRAFFIC.data = r.data; TRAFFIC.at = Date.now(); }
    if (V.view === "admin") adminRender($("#page"));
  });
}
var COUNTRY = { GB: "United Kingdom", IE: "Ireland", US: "United States", FR: "France", DE: "Germany", ES: "Spain", NL: "Netherlands", CA: "Canada", AU: "Australia", IN: "India" };
var PAGE_NAME = { "/": "Home page", "/app.html": "App (sign up / log in)", "/help.html": "Help centre", "/jobs.html": "Jobs board", "/privacy.html": "Privacy policy", "/terms.html": "Terms" };
function trendTxt(now, before) {
  if (!before) return now ? "new this period" : "";
  var pc = Math.round((now - before) / before * 100);
  return (pc > 0 ? "▲ " : pc < 0 ? "▼ " : "") + Math.abs(pc) + "% vs previous " + TRAFFIC.days + " days";
}
function trafficChart(series) {
  if (!series || !series.length) return "";
  var W = 720, H = 180, pad = 26, max = Math.max.apply(null, series.map(function (d) { return +d.visitors; }).concat([1]));
  var step = (W - pad) / series.length, bw = Math.max(2, Math.min(26, step - 3));
  var ticks = [0, Math.ceil(max / 2), max];
  var grid = ticks.map(function (t) { var y = H - 20 - (t / max) * (H - 34); return '<line x1="' + pad + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" stroke="#E6E6E0" stroke-width="1"/><text x="' + (pad - 6) + '" y="' + (y + 4) + '" font-size="11" text-anchor="end" fill="#55554f">' + t + "</text>"; }).join("");
  var every = Math.ceil(series.length / 8);
  var bars = series.map(function (d, i) {
    var v = +d.visitors, h = v ? Math.max(3, (v / max) * (H - 34)) : 0, x = pad + i * step + (step - bw) / 2, y = H - 20 - h;
    var dt = new Date(d.day), lab = dt.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    return '<g><rect x="' + (pad + i * step) + '" y="0" width="' + step + '" height="' + (H - 20) + '" fill="transparent"><title>' + esc(lab) + ": " + v + " visitor" + (v === 1 ? "" : "s") + ", " + d.views + " page view" + (+d.views === 1 ? "" : "s") + "</title></rect>" +
      (h ? '<rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + h + '" rx="3" fill="#1C3019" pointer-events="none"/>' : "") +
      (i % every === 0 ? '<text x="' + (x + bw / 2) + '" y="' + (H - 4) + '" font-size="11" text-anchor="middle" fill="#55554f">' + esc(lab) + "</text>" : "") + "</g>";
  }).join("");
  return '<svg viewBox="0 0 ' + W + " " + H + '" style="width:100%;height:auto;display:block" role="img" aria-label="Visitors per day">' + grid + bars + "</svg>";
}
function trafficList(title, rows, name, total) {
  rows = rows || [];
  return '<section class="card"><div class="card-h"><h2>' + esc(title) + '</h2></div><div class="card-b">' +
    (rows.length ? rows.map(function (r) { var pc = total ? Math.round(r.v / total * 100) : 0; return '<div style="margin:0 0 10px"><div class="small" style="display:flex;justify-content:space-between;gap:10px"><b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(name ? name(r.k) : r.k) + "</b><span>" + r.v + (total ? " · " + pc + "%" : "") + '</span></div><div class="bar"><i style="width:' + pc + '%"></i></div></div>'; }).join("")
      : '<p class="small muted" style="margin:0">Nothing yet.</p>') + "</div></section>";
}
// Where people drop out of sign-up: page opened → email entered → company set up → first crew added.
function funnelStats(f) {
  if (!f) return "";
  var steps = [["signup_started", "Opened sign-up"], ["email_entered", "Entered email"], ["company_created", "Set up company"], ["first_crew_added", "Added first crew"]];
  return '<div class="stat" style="grid-column:span 2"><span>Sign-up steps</span><div class="small" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">' + steps.map(function (x, i) { return (i ? '<span class="muted">→</span>' : "") + "<span><b>" + (+f[x[0]] || 0) + "</b> " + esc(x[1]) + "</span>"; }).join("") + "</div></div>";
}
function trafficHtml() {
  var t = TRAFFIC.data, sel = '<div class="toolbar" style="margin:0">' + [7, 30, 90].map(function (d) { return '<button class="btn btn-sm ' + (TRAFFIC.days === d ? "" : "btn-line") + '" data-act="traffic-days" data-days="' + d + '">' + d + " days</button>"; }).join("") + "</div>";
  var head = '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 12px"><h2 style="margin:0;font-size:20px">Website</h2>' + sel + "</div>";
  if (!t) return head + '<div class="card empty">' + esc(TRAFFIC.err || "Loading website visits…") + "</div>";
  var conv = t.visitors ? (t.trials / t.visitors * 100) : 0;
  return head +
    '<div class="stats"><div class="stat hl"><b>' + t.visitors + '</b><span>Visitors</span><div class="small muted">' + esc(trendTxt(t.visitors, t.prev_visitors)) + '</div></div>' +
    '<div class="stat"><b>' + t.views + '</b><span>Page views</span><div class="small muted">' + esc(trendTxt(t.views, t.prev_views)) + '</div></div>' +
    '<div class="stat"><b>' + t.trials + '</b><span>Trials started</span><div class="small muted">' + t.signups + " account" + (t.signups === 1 ? "" : "s") + " created</div></div>" +
    '<div class="stat"><b>' + (t.visitors ? conv.toFixed(conv < 10 ? 1 : 0) + "%" : "–") + '</b><span>Visitors → trial</span><div class="small muted">' + t.paying + " paying · " + t.updates + " joined updates</div></div></div>" +
    (t.uk_visitors != null ? '<div class="stats"><div class="stat hl"><b>' + t.likely_human + '</b><span>Visitors, likely bots left out</span><div class="small muted">Leaves out one-page visits with no referrer or UTM from outside the UK</div></div>' +
      '<div class="stat"><b>' + t.uk_visitors + '</b><span>UK visitors</span><div class="small muted">' + t.uk_app_visitors + " reached the sign-up / log-in page</div></div>" + funnelStats(t.funnel) + "</div>" : "") +
    '<section class="card"><div class="card-h"><h2>Visitors per day</h2><span class="small muted">' + t.today_visitors + " today · hover a day for details</span></div><div class=\"card-b\">" + trafficChart(t.series) +
    (t.views ? "" : '<p class="small muted" style="margin:8px 0 0">Counting started on 4 December. Visits will appear here as people land on holdsy.app.</p>') + "</div></section>" +
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:0 16px">' +
    trafficList("Where they came from", t.referrers, null, t.visitors) +
    trafficList("Top pages", t.pages, function (k) { return PAGE_NAME[k] || k; }, t.visitors) +
    (t.sources ? trafficList("Visits by utm_source", t.sources, null, t.visitors) : "") +
    (t.funnel_sources && t.funnel_sources.length ? '<section class="card"><div class="card-h"><h2>Sign-ups by utm_source</h2></div><div class="card-b">' + t.funnel_sources.map(function (r) { return '<div class="small" style="display:flex;justify-content:space-between;gap:10px;margin:0 0 8px"><b>' + esc(r.src) + "</b><span>" + r.started + " started · " + r.companies + " compan" + (r.companies === 1 ? "y" : "ies") + "</span></div>"; }).join("") + "</div></section>" : "") +
    trafficList("Campaigns (UTM links)", t.campaigns, null, t.visitors) +
    trafficList("Countries", t.countries, function (k) { return COUNTRY[k] || k; }, t.visitors) +
    trafficList("Devices", t.devices, null, t.visitors) + "</div>" +
    '<p class="small muted" style="margin:0 0 22px">Counted without cookies: no IP addresses are stored and people can\'t be tracked between days, so there\'s no consent banner needed. Bots and link previews are left out. Your own visits are included.</p>' +
    '<h2 style="margin:0 0 12px;font-size:20px">Sign-ups</h2>';
}
function adminRender(page) {
  trafficLoad();
  if (ADMIN.err && !ADMIN.data) { page.innerHTML = trafficHtml() + '<div class="card empty">' + esc(ADMIN.err) + "</div>"; return; }
  var all = ADMIN.data || [], wk = Date.now() - 7 * 864e5;
  var real = all.filter(function (c) { return c.status !== "comped"; });
  var trials = real.filter(function (c) { return c.status === "trialing"; });
  var newWk = real.filter(function (c) { return new Date(c.created_at) > wk; }).length;
  var activeWk = real.filter(function (c) { return c.last_activity && new Date(c.last_activity) > wk; }).length;
  var reached = STAGES.map(function (s, i) { return real.filter(function (c) { return STAGES.findIndex(function (x) { return x[0] === adminStage(c); }) >= i; }).length; });
  page.innerHTML = trafficHtml() + '<div class="stats"><div class="stat hl"><b>' + real.length + '</b><span>Companies</span></div><div class="stat"><b>' + trials.length + '</b><span>On a trial</span></div><div class="stat"><b>' + newWk + '</b><span>New this week</span></div><div class="stat"><b>' + activeWk + '</b><span>Active this week</span></div></div>' +
    '<section class="card"><div class="card-h"><h2>How far they get</h2><span class="small muted">Your own comped company left out</span></div><div class="card-b">' +
    STAGES.map(function (s, i) { var n = reached[i], pc = real.length ? Math.round(n / real.length * 100) : 0; return '<div style="margin:0 0 10px"><div class="small" style="display:flex;justify-content:space-between"><b>' + esc(s[1]) + "</b><span>" + n + (real.length ? " · " + pc + "%" : "") + '</span></div><div class="bar"><i style="width:' + pc + '%"></i></div></div>'; }).join("") +
    (real.length ? "" : '<p class="small muted" style="margin:0">No sign-ups yet. They\'ll show here as soon as someone starts a trial.</p>') + "</div></section>" +
    '<section class="card"><div class="card-h"><h2>Every company</h2><span class="small muted">Newest first</span></div><div class="card-b">' +
    (all.length ? '<ul class="rows">' + all.map(function (c) {
      var st = adminStage(c), stl = (STAGES.find(function (x) { return x[0] === st; }) || [])[1];
      var left = c.status === "trialing" && c.trial_ends_at ? Math.ceil((new Date(c.trial_ends_at) - Date.now()) / 864e5) : null;
      var stale = c.status === "trialing" && (!c.last_activity || new Date(c.last_activity) < Date.now() - 3 * 864e5);
      return "<li style=\"align-items:flex-start\">" + av(c.name) + '<div class="grow"><div class="t">' + esc(c.name) + ' <span class="small muted" style="font-weight:400">' + esc((PLANS[c.plan] || { name: c.plan }).name) + " · " + esc(c.status === "trialing" ? (left > 0 ? left + " day" + (left === 1 ? "" : "s") + " left" : "trial ended") : c.status) + "</span></div>" +
        '<div class="small muted">' + esc(c.owner_name || "") + (c.owner_email ? ' · <a class="link" href="mailto:' + esc(c.owner_email) + '">' + esc(c.owner_email) + "</a>" : "") + " · signed up " + esc(ago(c.created_at)) + "</div>" +
        '<div class="small">' + [c.crew + " crew", c.jobs + " job" + (+c.jobs === 1 ? "" : "s"), c.asks_sent + " asks sent", c.booked + " booked", c.invoices + " invoice" + (+c.invoices === 1 ? "" : "s"), c.members + " login" + (+c.members === 1 ? "" : "s")].join(" · ") + "</div>" +
        '<div class="small muted">Last active ' + esc(c.last_activity ? ago(c.last_activity) : "never") + ((c.emails || []).length ? " · tips sent: " + esc(c.emails.map(function (k) { return k.replace("trial_", ""); }).join(", ")) : "") + (c.tips_off ? " · tips off" : "") + "</div></div>" +
        '<div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end">' + pill(st === "booked" ? "confirmed" : st === "signed" ? "queued" : "asked", stl) + (stale ? '<span class="chip bad">Gone quiet</span>' : "") + "</div></li>";
    }).join("") + "</ul>" : '<div class="empty">No companies yet.</div>') + "</div></section>";
}
/* ---------- sign-up step 2: add a card to start the free trial ---------- */
function foundOn() { return false; } // founding offer closed 16 Dec 2026
function cardPrice(p, cur) { return foundOn(p) ? SYM[cur] + FOUND[cur] : priceOf(p, cur); }
// Sign-up choice about Holdsy updates, saved once with a timestamp as proof of consent.
async function recordSignupConsent() {
  var md = S.user.user_metadata || {}, k = "holdsy-mkt-" + S.user.id;
  if (typeof md.marketing !== "boolean") return;
  try { if (localStorage.getItem(k)) return; } catch (e) { /* storage off */ }
  try { q(await sb.rpc("set_marketing", { p_opt: md.marketing, p_source: "signup", p_only_if_new: true })); try { localStorage.setItem(k, "1"); } catch (e) { /* storage off */ } } catch (e) { /* try again next time */ }
}
function cardGrace() { try { return Date.now() - (+sessionStorage.getItem("holdsy-card-at") || 0) < 120000; } catch (e) { return false; } }
// 11 Dec 2026: the free trial no longer needs a card, so nobody is sent to the card screen. Kept for reference.
function needsCard() { return false; }
function cardView() {
  var c = S.company, cur = c.currency || "GBP", k = PLANS[c.plan] && c.plan !== "studio" ? c.plan : "production";
  var ends = c.trial_ends_at ? longDate(c.trial_ends_at) : "", owner = isOwner();
  app.innerHTML = '<div class="auth"><div class="box"><div class="brand"><i></i>holdsy</div>' +
    (owner ? '<p class="small muted" style="margin:0 0 4px">Last step</p><h2 class="d up" style="font-size:22px;margin:0 0 6px">Start your free trial</h2><p class="muted" style="margin-top:0">Add a card to unlock Holdsy for ' + esc(c.name) + '. Nothing is taken today.</p>' +
      '<div class="plans-pick" id="cvp">' + ["solo", "production"].map(function (p) { return '<label class="plan-opt"><input type="radio" name="cplan" value="' + p + '"' + (p === k ? " checked" : "") + '><span><b>' + esc(PLANS[p].name) + (p === "production" ? " <em>Most teams</em>" : "") + '</b><span class="small muted">' + esc(PLANS[p].blurb) + " " + (p === "solo" ? "Just you." : "Up to 5 people.") + (foundOn(p) ? '<span class="found-tag">Founding price for life · ' + S.foundLeft + " of 20 left</span>" : "") + '</span></span><span class="pp">' + (foundOn(p) ? "<s>" + priceOf(p, cur) + "</s> " : "") + cardPrice(p, cur) + "/mo</span></label>"; }).join("") + "</div>" +
      '<ul class="cv-steps"><li><b>Today</b><span>' + SYM[cur] + '0. Every tool switched on.</span></li><li><b>' + esc(ends || "In 14 days") + '</b><span>Your plan starts: <span id="cvprice">' + cardPrice(k, cur) + " a month" + (foundOn(k) ? ", locked in for life" : "") + '</span>.</span></li><li><b>Any time before then</b><span>Cancel in Settings and you won\'t pay a thing.</span></li></ul>' +
      '<p class="err"></p><button class="btn" style="width:100%" data-act="card-go">Add card and start free trial</button><p class="small muted" style="text-align:center;margin:8px 0 0">Secure card entry by Stripe. Holdsy never sees your card number.</p>'
    : '<h2 class="d up" style="font-size:22px;margin-bottom:6px">Nearly there</h2><p class="muted" style="margin-top:0">' + esc(c.name) + "'s free trial starts once the account owner adds a card. Ask them to sign in to Holdsy and finish setting up.</p>") +
    '<p class="small muted" style="text-align:center;margin-top:14px">Questions? <a class="link" href="mailto:hello@holdsy.app">hello@holdsy.app</a><br><button class="link" data-act="signout">Sign out</button></p></div></div>';
  var cvp = $("#cvp"); if (cvp) cvp.addEventListener("change", function () { var p = (cvp.querySelector("[name=cplan]:checked") || {}).value; $("#cvprice").textContent = cardPrice(p, cur) + " a month" + (foundOn(p) ? ", locked in for life" : ""); });
}

/* ---------- billing (Stripe) ---------- */
function hasSub(c) { return !!(c && c.stripe_subscription_id && ["active", "trialing", "past_due"].indexOf(c.subscription_status) > -1); }
// Mirrors public.company_active() in the database.
function coActive(c) {
  c = c || S.company; if (!c) return true;
  var s = c.subscription_status, now = Date.now(), pe = c.current_period_end ? new Date(c.current_period_end).getTime() : 0;
  if (s === "active" || s === "comped") return true;
  if (s === "trialing") return !!c.trial_ends_at && new Date(c.trial_ends_at).getTime() > now;
  if (s === "past_due") return !!pe && pe + 7 * 864e5 > now;
  if (s === "cancelled") return pe > now;
  return false;
}
// VAT picker (UK) or a sales tax % box (US).
function vatField(vat) {
  if (isUS()) return '<label>Sales tax %<input name="vat" type="number" min="0" max="30" step="0.001" inputmode="decimal" value="' + esc(vat || 0) + '"></label>';
  return '<label>VAT<select name="vat">' + [[20, "20% VAT"], [0, "No VAT"], [5, "5% VAT"]].map(function (v) { return '<option value="' + v[0] + '"' + (vat === v[0] ? " selected" : "") + ">" + v[1] + "</option>"; }).join("") + "</select></label>";
}
function longDate(d) { return new Date(d).toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" }); }
function billingBlock(c, cur) {
  var out = '<div class="bill">';
  if (!isOwner()) {
    out += '<p class="small muted">Only the account owner can change the plan or billing.</p>';
  } else if (hasSub(c)) {
    if (c.subscription_status === "past_due") out += '<p class="note bad">Your last payment didn\'t go through. Update your card to keep Holdsy running.</p>';
    else if (c.cancel_at_period_end && c.current_period_end) out += '<p class="small">Your plan is cancelled and ends on <b>' + longDate(c.current_period_end) + "</b>. You can restart it any time before then.</p>";
    else if (c.subscription_status === "trialing" && c.trial_ends_at) out += '<p class="small">You\'re all set. Your first payment is taken on <b>' + longDate(c.trial_ends_at) + "</b>.</p>";
    else if (c.current_period_end) out += '<p class="small">Paid ' + (c.billing_interval === "year" ? "yearly" : "monthly") + ". Next payment on <b>" + longDate(c.current_period_end) + "</b>.</p>";
    out += '<div class="toolbar" style="margin:0"><button class="btn btn-sm" data-act="billing-portal">Manage billing</button></div><p class="small muted" style="margin:6px 0 0">Change plan, update your card, download invoices or cancel.</p>';
  } else {
    var live = coActive(c), trial = c.subscription_status === "trialing" && live;
    out += '<p class="small" style="margin:10px 0 6px"><b>' + (live ? "Choose your plan" : "Choose a plan to keep going") + "</b>" + (trial && !xmasOn() ? " · you won't be charged until your trial ends" : "") + "</p>";
    var xm = xmasOn();
    if (xm) out += xmasStrip();
    // Plan cards (17 Dec 2026): monthly and yearly side by side on each plan, so paying for the year up front is obvious.
    out += '<div class="plancards">' + ["freelancer", "solo", "production"].map(function (p) {
      var cur2 = cur || "GBP", xm = xmasOn();
      return '<div class="plancard' + (p === planKey() ? " on" : "") + '"><b>' + esc(PLANS[p].name) + '</b><span class="small muted">' + esc(PLANS[p].blurb) + '</span>' +
        '<div class="pc-btns"><button class="btn btn-sm" data-act="billing-checkout" data-plan="' + p + '" data-int="month">Monthly · ' + (xm ? "<s>" + priceOf(p, cur2) + "</s> " + halfOf(p, cur2) : priceOf(p, cur2)) + '/mo</button>' +
        '<button class="btn btn-sm btn-line" data-act="billing-checkout" data-plan="' + p + '" data-int="year">Yearly · ' + (xm ? "<s>" + yearOf(p, cur2) + "</s> " + halfYearOf(p, cur2) : yearOf(p, cur2)) + '/yr<em class="pc-save">' + (xm ? (p === "freelancer" ? "Christmas price, first year" : "half your first year") : "2 months free") + '</em></button></div></div>';
    }).join("") + '<div class="plancard studio"><b>Studio</b><span class="small muted">' + esc(PLANS.studio.blurb) + '</span><a class="btn btn-sm btn-ghost" href="mailto:hello@holdsy.app?subject=Holdsy%20Studio">Talk to us</a></div></div>';
    out += '<p class="small muted" style="margin:8px 0 0">' + (xm ? "Christmas, paid today: Solo PM and Production at half price for 12 months on monthly or half your first year on yearly; Creator " + xmFl() + ". " : "") + "Yearly is paid up front for 12 months" + (trial && !xm ? "; if your trial has days left, the payment is taken when it ends" : "") + ", with a full refund if you ask within 14 days. Secure checkout by Stripe. Cancel monthly any time.</p>";
  }
  return out + "</div>";
}
function billingBanner() {
  var c = S.company; if (!c || viewAs()) return "";
  if (!coActive(c)) return '<div class="paywall"><b>' + (c.subscription_status === "cancelled" ? "Your Holdsy plan has ended." : c.subscription_status === "past_due" ? "Holdsy is paused because a payment didn't go through." : "Your free trial has ended.") + "</b> Everything you've added is safe, but Holdsy can't ask, chase or book crew until " + (isOwner() ? 'you choose a plan. <button class="btn btn-sm" data-go="settings">Choose a plan</button>' : "your account owner chooses a plan.") + "</div>";
  if (xmasOn() && isOwner() && !hasSub(c) && c.subscription_status !== "comped") return xmasStrip('<button class="btn btn-sm" data-go="settings">' + (planKey() === "freelancer" ? "Get the Christmas price" : "Get 50% off") + "</button>");
  if (c.subscription_status === "past_due" && isOwner()) return '<div class="paywall warn"><b>Your last payment didn\'t go through.</b> Update your card so Holdsy keeps running. <button class="btn btn-sm" data-act="billing-portal">Update card</button></div>';
  return "";
}
async function billingGo(action, plan, b, from) {
  await run(async function () {
    var r = await sb.functions.invoke("holdsy-billing", { body: { action: action, company_id: S.cid, plan: plan, interval: wantedInterval(), from: from || "" } });
    if (r.error) { var m = ""; try { m = (await r.error.context.json()).error; } catch (x) { /* no body */ } throw new Error(m || "Billing isn't available right now. Please try again."); }
    if (!r.data || !r.data.url) throw new Error("Billing isn't available right now. Please try again.");
    location.href = r.data.url;
  }, b);
}

function planCard() {
  var c = S.company, k = planKey(), P = PLANS[k], cur = c.currency || "GBP", seats = P.seats, out = "";
  out += '<div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap"><b style="font-size:20px">' + esc(P.name) + '</b><span class="muted">' + priceOf(k, cur) + "/month" + (k === "studio" ? " (from)" : "") + "</span></div>";
  out += '<p class="small muted" style="margin:4px 0 10px">' + esc(P.blurb) + " " + (seats == null ? "Unlimited team logins." : seats + " team login" + (seats === 1 ? "" : "s") + ", " + seatsUsed() + " in use.") + "</p>";
  if (c.subscription_status === "comped" && !viewAs()) out += '<p class="small">Complimentary account. No billing.</p>';
  if (c.subscription_status === "trialing") {
    out += '<p style="margin:0 0 8px">' + trialLine() + "</p>";
    if (isOwner() && !hasSub(c) && coActive(c)) {
      out += '<p class="small" style="margin:0 0 6px">Free to switch while you\'re trying Holdsy:</p><div class="toolbar" style="margin:0">' + ["freelancer", "solo", "production"].filter(function (o) { return o !== k; }).map(function (other) { return '<button class="btn btn-sm' + (other === "production" ? "" : " btn-line") + '" data-act="set-plan" data-plan="' + other + '">Switch to ' + esc(PLANS[other].name) + " (" + priceOf(other, cur) + '/mo)</button>'; }).join("") + '<a class="btn btn-sm btn-ghost" href="mailto:hello@holdsy.app?subject=Holdsy%20Studio">Talk to us about Studio</a></div>';
    }
    if (isOwner()) out += '<p class="small" style="margin:8px 0 0">Tips by email from Kieran during your trial: <b>' + (c.tips_off ? "off" : "on") + '</b> <button class="link" data-act="tips">' + (c.tips_off ? "Turn on" : "Turn off") + "</button></p>";
  }
  if (c.subscription_status !== "comped" && !viewAs()) out += billingBlock(c, cur);
  if (S.admin) {
    var v = viewAs();
    out += '<div style="border-top:1px solid var(--line);margin-top:14px;padding-top:12px"><div class="small" style="font-weight:700;margin-bottom:6px">Holdsy admin · preview the app as</div><div class="toolbar" style="margin:0">' +
      [["", "My real plan"], ["freelancer", "Creator"], ["solo", "Solo PM"], ["production", "Production"], ["studio", "Studio"]].map(function (x) { return '<button class="btn btn-sm' + (v === x[0] ? "" : " btn-line") + '" data-act="view-as" data-plan="' + x[0] + '">' + x[1] + "</button>"; }).join("") +
      '</div><p class="small muted" style="margin:6px 0 0">Only changes what you see. Your company stays on ' + esc(PLANS[S.company.plan] ? PLANS[S.company.plan].name : S.company.plan) + ".</p></div>";
  }
  return out;
}


/* ======================================================================
   Paperwork: files, start forms, deal memos, call sheets, templates,
   urgent call-outs, your data. (3 Dec 2026)
   ====================================================================== */
var FILE_KIND = { cv: "CV", portfolio: "Portfolio", insurance: "Insurance", rtw: "Right to work", contract: "Contract", certificate: "Certificate", w9: "W-9", deal_memo: "Deal memo", other: "File" };
var RTW_LABEL = { passport_uk_irish: "UK or Irish passport", share_code: "Share code (eVisa)", visa_permit: "Visa or residence permit", other: "Other" };
var EMP_LABEL = { sole_trader: "Self-employed", ltd: "Limited company", paye: "PAYE" };
var US_EMP_LABEL = { sole_trader: "Independent contractor (1099)", ltd: "Through my LLC or corporation", paye: "On payroll (W-2)" };
function crewFiles(id) { return (S.files || []).filter(function (f) { return f.crew_id === id; }); }
function hasW9(id) { return crewFiles(id).some(function (f) { return f.label === "w9"; }); }
function formOf(id) { return (S.forms || []).find(function (f) { return f.crew_id === id; }) || null; }
function formLink(c) { return location.origin + "/startform.html?t=" + encodeURIComponent(c.avail_token || ""); }
function daysTo(d) { if (!d) return null; var p = d.split("-"); return Math.round((new Date(+p[0], +p[1] - 1, +p[2]) - new Date(new Date().toDateString())) / 864e5); }
function expChip(label, d) {
  var n = daysTo(d); if (n == null) return "";
  if (n < 0) return '<span class="chip bad">' + esc(label) + " expired " + esc(dates(d)) + "</span>";
  if (n <= 30) return '<span class="chip warn">' + esc(label) + " expires " + esc(dates(d)) + "</span>";
  return "";
}
// Short paperwork status for a crew member: start form + expiry warnings.
function paperChips(crewId) {
  var f = formOf(crewId);
  if (!f || !f.submitted_at) return '<span class="chip warn">No start form</span>' + (!isUS() && rtwLive(crewId) ? rtwChip(crewId) : "");
  if (isUS()) return '<span class="chip ok">Start form ✓</span>' + expChip("Insurance", f.insurance_expiry) + (hasW9(crewId) ? '<span class="chip ok">W-9 ✓</span>' : '<span class="chip warn">No W-9</span>');
  return '<span class="chip ok">Start form ✓</span>' + expChip("Insurance", f.insurance_expiry) + rtwChip(crewId);
}
async function openFile(f) {
  var r = await sb.storage.from(f.bucket || "docs").createSignedUrl(f.path, 600);
  if (r.error) { toast(friendly(r.error), true); return; }
  window.open(r.data.signedUrl, "_blank", "noopener");
}
async function uploadFile(file, crewId, kind) {
  if (!/\.(pdf|docx?|jpe?g|png|heic|heif)$/i.test(file.name)) throw new Error("Upload a PDF, Word document or photo.");
  if (file.size > 10 * 1024 * 1024) throw new Error("That file is over 10MB.");
  var ext = file.name.split(".").pop().toLowerCase(), path = S.cid + "/" + crypto.randomUUID() + "." + ext;
  var up = await sb.storage.from("docs").upload(path, file, { contentType: file.type || undefined, upsert: false });
  if (up.error) throw up.error;
  // US paperwork: a W-9 is stored as kind "other" and a signed deal memo as "contract", with a label saying which.
  var row = { company_id: S.cid, crew_id: crewId || null, kind: kind || "other", name: file.name.slice(0, 200), bucket: "docs", path: path, size: file.size };
  if (kind === "w9") { row.kind = "other"; row.label = "w9"; } else if (kind === "deal_memo") { row.kind = "contract"; row.label = "deal_memo"; }
  return q(await sb.from("files").insert(row).select().single());
}

/* --- crew profile: paperwork block --- */
function paperBlock(c) {
  var f = formOf(c.id), fl = crewFiles(c.id), ms = (S.memos || []).filter(function (m) { return m.crew_id === c.id; });
  var form = f && f.submitted_at
    ? '<p class="small" style="margin:4px 0 8px">Sent ' + esc(ago(f.submitted_at)) + (f.data && f.data.employment ? " · " + esc(EMP_LABEL[f.data.employment] || "") : "") + "</p>" + '<div class="pw">' + paperChips(c.id) + "</div>"
    : '<p class="small muted" style="margin:4px 0 8px">' + (c.form_sent_at ? "Sent " + esc(ago(c.form_sent_at)) + ", not filled in yet." : "Not sent yet.") + (isUS() ? " Contact details, insurance and their W-9 in one form.</p>" : " Contact, bank, insurance and right to work in one form.</p>");
  return '<div class="card" style="margin:0 0 16px"><div class="card-b" style="padding:14px 16px">' +
    '<div style="display:flex;align-items:center;gap:8px"><b class="grow">Start form</b>' + (f && f.submitted_at ? '<button type="button" class="btn btn-sm btn-line" data-act="sf-view" data-id="' + esc(c.id) + '">View</button>' : "") + "</div>" + form +
    '<div class="toolbar" style="margin:10px 0 0"><button type="button" class="btn btn-sm" data-act="sf-send" data-id="' + esc(c.id) + '">' + (f && f.submitted_at ? "Ask them to update it" : "Email them the form") + '</button><button type="button" class="btn btn-sm btn-ghost" data-act="sf-copy" data-id="' + esc(c.id) + '">Copy link</button></div></div>' +
    (isUS() ? "" : rtwSection(c)) +
    '<div class="card-b" style="padding:14px 16px;border-top:1px solid var(--line)"><div style="display:flex;align-items:center;gap:8px"><b class="grow">CV and files</b><select class="mini-sel" id="upkind" aria-label="File type"><option value="cv">CV</option><option value="portfolio">Portfolio</option><option value="certificate">Certificate</option><option value="contract">Contract</option>' + (isUS() ? '<option value="w9">W-9</option><option value="deal_memo">Signed deal memo</option>' : "") + '<option value="other">Other</option></select><label class="btn btn-sm btn-line" style="margin:0">Upload<input type="file" data-up="' + esc(c.id) + '" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.heic" hidden></label></div>' +
    (fl.length ? '<ul class="flist">' + fl.map(function (x) { return '<li><span class="chip">' + esc(FILE_KIND[x.label || x.kind] || "File") + '</span><button type="button" class="link grow" style="text-align:left" data-act="file-open" data-id="' + esc(x.id) + '">' + esc(x.name) + '</button><span class="small muted">' + esc(ago(x.created_at)) + '</span><button type="button" class="btn btn-ghost btn-sm" data-act="file-del" data-id="' + esc(x.id) + '" aria-label="Delete ' + esc(x.name) + '">✕</button></li>'; }).join("") + "</ul>" : '<p class="small muted" style="margin:6px 0 0">No files yet. Upload their CV, showreel notes, certificates or anything else.</p>') + "</div>" +
    '<div class="card-b" style="padding:14px 16px;border-top:1px solid var(--line)"><div style="display:flex;align-items:center;gap:8px"><b class="grow">Deal memos and contracts</b>' + (isUS() ? '<label class="btn btn-sm btn-ghost" style="margin:0">Upload signed<input type="file" data-upmemo="' + esc(c.id) + '" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.heic" hidden></label>' : "") + '<button type="button" class="btn btn-sm btn-line" data-act="memo-new" data-id="' + esc(c.id) + '">+ New</button></div>' +
    (ms.length ? '<ul class="flist">' + ms.map(memoRow).join("") + "</ul>" : (isUS() && fl.some(function (x) { return x.label === "deal_memo"; }) ? "" : '<p class="small muted" style="margin:6px 0 0">Nothing sent yet.</p>')) +
    (isUS() ? (function () { var dm = fl.filter(function (x) { return x.label === "deal_memo"; }); return dm.length ? '<ul class="flist">' + dm.map(function (x) { return '<li><button type="button" class="link grow" style="text-align:left" data-act="file-open" data-id="' + esc(x.id) + '">' + esc(x.name) + '</button><span class="chip ok">Uploaded</span></li>'; }).join("") + "</ul>" : ""; })() : "") + "</div>" + certBlock(c) + "</div>";
}
var MEMO_LABEL = { draft: "Draft", sent: "Sent", viewed: "Opened", signed: "Signed", declined: "Has a question", void: "Withdrawn" };
var MEMO_CLS = { draft: "draft", sent: "asked", viewed: "asked", signed: "confirmed", declined: "declined", void: "cancelled" };
function memoRow(m) { return '<li><button type="button" class="link grow" style="text-align:left" data-act="memo-open" data-id="' + esc(m.id) + '">' + esc(m.title) + "</button>" + pill(MEMO_CLS[m.status], MEMO_LABEL[m.status]) + "</li>"; }

function formView(c) {
  var f = formOf(c.id); if (!f) return;
  var d = f.data || {}, fl = function (id) { return (S.files || []).find(function (x) { return x.id === id; }); };
  var row = function (k, v, secret) { return v ? "<dt>" + esc(k) + "</dt><dd>" + (secret ? '<span class="secret" data-reveal title="Click to show">' + esc(v) + "</span>" : esc(v)) + "</dd>" : ""; };
  var ins = fl(f.insurance_file), rtw = fl(f.rtw_file);
  if (isUS()) {
    var w9 = crewFiles(c.id).filter(function (x) { return x.label === "w9"; })[0];
    openDrawer("Start form: " + c.name,
      '<p class="small muted" style="margin-top:0">Sent ' + esc(ago(f.submitted_at)) + ".</p><dl class=\"kv\">" +
      row("Legal name", d.legal_name) + row("Cell", d.phone) + row("Email", d.email) + row("Address", [d.address, d.postcode].filter(Boolean).join(", ")) + row("Date of birth", d.dob ? dates(d.dob) : "") +
      row("Works as", US_EMP_LABEL[d.employment] || EMP_LABEL[d.employment]) + row("Company", d.company_name) +
      row("Emergency contact", [d.emergency_name, d.emergency_relation, d.emergency_phone].filter(Boolean).join(" · ")) +
      row("Insurance", [f.insurance_provider, f.insurance_policy, f.insurance_expiry ? "expires " + dates(f.insurance_expiry) : ""].filter(Boolean).join(" · ")) +
      row("Dietary", d.dietary) + row("Access", d.access) + row("Notes", d.notes) + "</dl>" +
      '<div class="pw" style="margin:12px 0">' + paperChips(c.id) + "</div>" +
      '<div class="toolbar">' + (w9 ? '<button class="btn btn-sm btn-line" data-act="file-open" data-id="' + esc(w9.id) + '">W-9</button>' : "") + (ins ? '<button class="btn btn-sm btn-line" data-act="file-open" data-id="' + esc(ins.id) + '">Insurance certificate</button>' : "") + "</div>" +
      (w9 ? "" : '<div class="note">No W-9 yet. Ask them to add it to their start form, or upload one under <b>CV and files</b>.</div>'),
      '<button class="btn btn-line" data-act="edit-crew" data-id="' + esc(c.id) + '">Back</button>');
    return;
  }
  openDrawer("Start form: " + c.name,
    '<p class="small muted" style="margin-top:0">Sent ' + esc(ago(f.submitted_at)) + '. Bank, NI and UTR details are stored encrypted and blurred until you click them.</p><dl class="kv">' +
    row("Legal name", d.legal_name) + row("Mobile", d.phone) + row("Email", d.email) + row("Address", [d.address, d.postcode].filter(Boolean).join(", ")) + row("Date of birth", d.dob ? dates(d.dob) : "") +
    row("Works as", EMP_LABEL[d.employment]) + row("UTR", d.utr, true) + row("Company", [d.company_name, d.company_number].filter(Boolean).join(" · ")) + row("VAT", d.vat_number) + row("NI number", d.ni_number, true) +
    row("Bank", d.bank_name) + row("Account name", d.account_name) + row("Sort code", d.sort_code ? d.sort_code.replace(/(\d\d)(\d\d)(\d\d)/, "$1-$2-$3") : "", true) + row("Account number", d.account_number, true) +
    row("Emergency contact", [d.emergency_name, d.emergency_relation, d.emergency_phone].filter(Boolean).join(" · ")) +
    row("Insurance", [f.insurance_provider, f.insurance_policy, f.insurance_expiry ? "expires " + dates(f.insurance_expiry) : ""].filter(Boolean).join(" · ")) +
    row("Right to work", [RTW_LABEL[f.rtw_type], f.rtw_expiry ? "expires " + dates(f.rtw_expiry) : ""].filter(Boolean).join(" · ")) +
    row("Dietary", d.dietary) + row("Access", d.access) + row("Notes", d.notes) + "</dl>" +
    '<div class="pw" style="margin:12px 0">' + paperChips(c.id) + "</div>" +
    '<div class="toolbar">' + (ins ? '<button class="btn btn-sm btn-line" data-act="file-open" data-id="' + esc(ins.id) + '">Insurance certificate</button>' : "") + (rtw ? '<button class="btn btn-sm btn-line" data-act="file-open" data-id="' + esc(rtw.id) + '">Right to work document</button>' : "") + "</div>" +
    '<div class="note">' + esc(rtwLine(c.id)) + ' <button class="link" data-act="rtw-open" data-id="' + esc(c.id) + '">Open right to work</button></div>',
    '<button class="btn btn-line" data-act="edit-crew" data-id="' + esc(c.id) + '">Back</button>');
  $("#dbody").addEventListener("click", function (e) { var s = e.target.closest("[data-reveal]"); if (s) s.classList.toggle("on"); });
}

/* --- right to work checks (UK). Holdsy keeps the record; the check itself is the Home Office online
   check, a registered digital ID provider, or seeing the original document. 14 Dec 2026 --- */
var RTW_METHOD = { online: "Home Office online check (share code)", manual: "Saw the original document", idsp: "Digital ID check (registered provider)" };
var RTW_RESULT = { unlimited: "Right to work, no time limit", time_limited: "Right to work, time-limited", no_right: "No right to work" };
var RTW_GOV = "https://www.gov.uk/view-right-to-work", RTW_GUIDE = "https://www.gov.uk/government/publications/right-to-work-checks-employers-guide";
function rtwChecks(id) { return (S.rtw || []).filter(function (k) { return k.crew_id === id; }); }
function rtwLive(id) { return rtwChecks(id).filter(function (k) { return !k.void_at; })[0] || null; }
function rtwStatus(id) {
  var k = rtwLive(id), f = formOf(id);
  if (!k) return f && f.rtw_checked_at ? { s: "legacy", t: "marked checked, no record", cls: "warn" } : { s: "none", t: "not checked", cls: "warn" };
  if (k.result === "no_right") return { s: "no", t: "no right to work", cls: "bad", k: k };
  if (k.result === "time_limited") {
    var n = daysTo(k.permission_expiry);
    if (n < 0) return { s: "expired", t: "permission ended " + dates(k.permission_expiry), cls: "bad", k: k };
    if (n <= 30) return { s: "soon", t: "recheck by " + dates(k.permission_expiry), cls: "warn", k: k };
    return { s: "ok", t: "checked, until " + dates(k.permission_expiry), cls: "ok", k: k };
  }
  return { s: "ok", t: "checked", cls: "ok", k: k };
}
// Fine for a job that ends on `end` (yyyy-mm-dd)?
function rtwOkFor(id, end) { var st = rtwStatus(id); if (st.s !== "ok" && st.s !== "soon") return false; return st.k.result === "unlimited" || !end || st.k.permission_expiry >= end; }
function rtwChip(id) { var st = rtwStatus(id); return '<span class="chip ' + st.cls + '">' + (st.s === "ok" ? "Right to work ✓" : "Right to work: " + esc(st.t)) + "</span>"; }
function rtwLine(id) {
  var st = rtwStatus(id);
  if (!st.k) return st.s === "legacy" ? "Right to work was marked as checked before Holdsy kept check records. Record the check properly so you have the evidence." : "Right to work not checked yet.";
  return RTW_RESULT[st.k.result] + ". Checked " + dates(st.k.checked_on) + " by " + (st.k.checked_by || "your team") + " (" + RTW_METHOD[st.k.method].toLowerCase() + ").";
}
function rtwSection(c) {
  return '<div class="card-b" style="padding:14px 16px;border-top:1px solid var(--line)"><div style="display:flex;align-items:center;gap:8px"><b class="grow">Right to work</b><button type="button" class="btn btn-sm btn-line" data-act="rtw-open" data-id="' + esc(c.id) + '">' + (rtwLive(c.id) ? "Open" : "Check now") + "</button></div>" +
    '<div class="pw" style="margin:6px 0 4px">' + rtwChip(c.id) + '</div><p class="small muted" style="margin:0">' + esc(rtwLine(c.id)) + "</p></div>";
}
function rtwHow(type, nm) {
  if (type === "share_code") return "Open the Home Office check, enter " + nm + "'s share code and date of birth, and make sure the photo is them. Save or print the result page as a PDF and add it below as your evidence.";
  if (type === "passport_uk_irish") return "See " + nm + "'s original passport, in person or on a video call with the passport in their hand, and check the photo is them. Keep a clear copy of the photo page and add it below. A registered digital ID provider can do this check remotely for you.";
  if (type === "visa_permit" || type === "other") return "Most people with a visa now have an eVisa, so ask " + nm + " for a share code if they can get one. Otherwise see the original document, check it's on the Home Office list, and keep a copy.";
  return nm + " hasn't said what they can show yet. Send them their start form, or do the check with them in person.";
}
function rtwView(c, code) {
  if (!c) return;
  var f = formOf(c.id) || {}, d = f.data || {}, st = rtwStatus(c.id), nm = first(c.name) || c.name, hist = rtwChecks(c.id);
  var crewDoc = f.rtw_file ? (S.files || []).find(function (x) { return x.id === f.rtw_file; }) : null;
  var newDoc = crewDoc && st.k && crewDoc.created_at > st.k.created_at;
  var evs = crewFiles(c.id).filter(function (x) { return x.bucket === "docs"; }).sort(function (a, b) { return (b.kind === "rtw") - (a.kind === "rtw"); });
  var codeRow = f.rtw_type === "share_code" || code ? "<dt>Share code</dt><dd>" + (code ? (code.share_code ? '<b style="letter-spacing:1px">' + esc(code.share_code.replace(/(...)(...)(...)/, "$1 $2 $3")) + '</b> <button type="button" class="link" data-act="copy" data-text="' + esc(code.share_code) + '">Copy</button>' + (code.given_at ? '<div class="small muted">Given ' + esc(ago(code.given_at)) + (daysTo(String(code.given_at).slice(0, 10)) < -90 ? ". Over 90 days old, so it's probably expired: ask for a new one." : ". Codes last 90 days.") + "</div>" : "") : '<span class="muted">None saved yet. Ask them to add it to their start form.</span>') : '<button type="button" class="link" data-act="rtw-code" data-id="' + esc(c.id) + '">Show share code</button>') + "</dd>" : "";
  openDrawer("Right to work: " + c.name,
    '<div class="pw" style="margin:0 0 6px">' + rtwChip(c.id) + "</div>" +
    '<p class="small" style="margin:0 0 4px">' + esc(rtwLine(c.id)) + "</p>" +
    (st.s === "no" ? '<div class="note" style="border-color:#E8A797;background:#FDE7E2"><b>Don\'t let ' + esc(nm) + " start work.</b> The last check found no right to work. If you think it's wrong, record a new check once it's sorted.</div>" : "") +
    (newDoc ? '<div class="note">' + esc(nm) + " uploaded a new document after your last check. Check whether you need to do it again.</div>" : "") +
    '<h3 style="margin:18px 0 6px;font-size:15px">1. What ' + esc(nm) + " gave you</h3>" +
    '<dl class="kv"><dt>Can show</dt><dd>' + esc(RTW_LABEL[f.rtw_type] || "Not said yet") + "</dd>" + codeRow +
    "<dt>Date of birth</dt><dd>" + (d.dob ? esc(dates(d.dob)) : (code && code.dob ? esc(dates(code.dob)) : '<span class="muted">Not given</span>')) + "</dd>" +
    (f.rtw_expiry && !st.k ? "<dt>They say it ends</dt><dd>" + esc(dates(f.rtw_expiry)) + "</dd>" : "") +
    (crewDoc ? '<dt>Their upload</dt><dd><button type="button" class="link" data-act="file-open" data-id="' + esc(crewDoc.id) + '">' + esc(crewDoc.name) + "</button></dd>" : "") + "</dl>" +
    '<p class="small" style="margin:10px 0 6px">' + esc(rtwHow(f.rtw_type, nm)) + "</p>" +
    '<div class="toolbar" style="margin:0 0 4px">' + (f.rtw_type === "share_code" ? '<a class="btn btn-sm" href="' + RTW_GOV + '" target="_blank" rel="noopener">Open the Home Office check</a>' : "") + '<a class="btn btn-sm btn-ghost" href="' + RTW_GUIDE + '" target="_blank" rel="noopener">Home Office employer guide</a>' + (f.submitted_at ? "" : '<button type="button" class="btn btn-sm btn-line" data-act="sf-send" data-id="' + esc(c.id) + '">Email them the start form</button>') + "</div>" +
    '<h3 style="margin:20px 0 6px;font-size:15px">2. Record the check</h3>' +
    '<form id="rtwf" novalidate><div class="f">' +
    '<label>How you checked<select name="method"><option value="online"' + (f.rtw_type === "share_code" ? " selected" : "") + ">" + RTW_METHOD.online + '</option><option value="manual"' + (f.rtw_type !== "share_code" ? " selected" : "") + ">" + RTW_METHOD.manual + '</option><option value="idsp">' + RTW_METHOD.idsp + "</option></select></label>" +
    '<label>Date you checked<input name="on" type="date" max="' + todayStr() + '" value="' + todayStr() + '"></label>' +
    '<label>Result<select name="result"><option value="unlimited">' + RTW_RESULT.unlimited + '</option><option value="time_limited">' + RTW_RESULT.time_limited + '</option><option value="no_right">' + RTW_RESULT.no_right + "</option></select></label>" +
    '<label class="rtw-x" hidden>Their permission ends<input name="exp" type="date"></label></div>' +
    '<div class="rtw-ev"><label>Evidence<select name="ev"><option value="">Upload a new file…</option>' + evs.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc((FILE_KIND[x.label || x.kind] || "File") + ": " + x.name) + "</option>"; }).join("") + "</select></label>" +
    '<label class="rtw-up">The online check result (PDF) or a copy of the document you saw<input name="file" type="file" accept=".pdf,.jpg,.jpeg,.png,.heic"></label></div>' +
    '<label>Notes (optional)<textarea name="notes" maxlength="1000" style="min-height:60px" placeholder="e.g. Checked on a video call, passport held to camera"></textarea></label>' +
    '<label class="inline"><input type="checkbox" name="ok"> I did this check before ' + esc(nm) + " started work, following the Home Office guide, and the person matches the document or photo.</label>" +
    '<p class="err"></p></form>' +
    (hist.length ? '<h3 style="margin:20px 0 6px;font-size:15px">History</h3><ul class="flist">' + hist.map(function (k) {
      var ev = k.evidence_file ? (S.files || []).find(function (x) { return x.id === k.evidence_file; }) : null;
      return '<li style="align-items:flex-start"><div class="grow"' + (k.void_at ? ' style="opacity:.55"' : "") + "><b>" + esc(RTW_RESULT[k.result]) + "</b>" + (k.permission_expiry ? " until " + esc(dates(k.permission_expiry)) : "") +
        '<div class="small muted">' + esc(dates(k.checked_on)) + " · " + esc(RTW_METHOD[k.method]) + " · " + esc(k.checked_by || "your team") + "</div>" + (k.notes ? '<div class="small">' + esc(k.notes) + "</div>" : "") +
        (k.void_at ? '<div class="small">Marked as a mistake by ' + esc(k.void_by || "your team") + " " + esc(ago(k.void_at)) + "</div>" : "") + "</div>" +
        (ev ? '<button type="button" class="btn btn-sm btn-line" data-act="file-open" data-id="' + esc(ev.id) + '">Evidence</button>' : "") +
        (k.void_at ? "" : '<button type="button" class="btn btn-sm btn-ghost" data-act="rtw-void" data-id="' + esc(k.id) + '" title="Recorded by mistake">Mistake</button>') + "</li>";
    }).join("") + "</ul>" : "") +
    '<p class="small muted" style="margin-top:16px">Only your team can see this. Holdsy deletes right to work documents and check records 2 years after ' + esc(nm) + "'s last job with you, as the Home Office allows. Holdsy keeps the record; it doesn't check documents itself.</p>",
    '<button class="btn btn-line" data-act="edit-crew" data-id="' + esc(c.id) + '">Back</button><button class="btn" type="submit" form="rtwf">Save check</button>');
  var fm = $("#rtwf"), el = fm.elements;
  function shape() { $(".rtw-x").hidden = el.result.value !== "time_limited"; $(".rtw-ev").hidden = el.result.value === "no_right"; $(".rtw-up").hidden = !!el.ev.value; }
  el.result.addEventListener("change", shape); el.ev.addEventListener("change", shape); shape();
  fm.addEventListener("submit", async function (e) {
    e.preventDefault(); var err = fm.querySelector(".err"); err.textContent = "";
    if (el.result.value === "time_limited" && !el.exp.value) { err.textContent = "Add the date their permission ends. Holdsy will remind you to check again before then."; return; }
    if (el.result.value !== "no_right" && !el.ev.value && !(el.file.files && el.file.files[0])) { err.textContent = "Add your evidence: the online check result, or a copy of the document you saw. It's what protects you if the Home Office asks."; return; }
    if (!el.ok.checked) { err.textContent = "Tick the box to confirm how you checked."; return; }
    if (el.result.value === "no_right" && !confirm("Record that " + nm + " has no right to work? Holdsy will flag them on every booking until a new check is recorded.")) return;
    await run(async function () {
      var fid = el.result.value === "no_right" ? null : el.ev.value || null;
      if (!fid && el.result.value !== "no_right") fid = (await uploadFile(el.file.files[0], c.id, "rtw")).id;
      q(await sb.rpc("rtw_record_check", { p_crew: c.id, p_method: el.method.value, p_checked_on: el.on.value || todayStr(), p_result: el.result.value, p_expiry: el.exp.value || null, p_file: fid, p_notes: el.notes.value, p_confirm: true }));
      await refresh(); rtwView(byId(S.crew, c.id)); toast("Check saved");
    }, document.querySelector('[form="rtwf"]')).catch(function () { });
  });
}

/* --- deal memos --- */
var MEMO_DEFAULT = "Deal memo\n\nBetween {company} and {crew_name}.\n\nRole: {role}\nJob: {job}\nDates: {dates} ({days} days)\nLocation: {location}\nRate: {day_rate} per day ({total} in total)\n\nOvertime, kit hire and expenses only if agreed in writing before the shoot.\nInvoices paid within 30 days of receipt.\nCancellation within 48 hours of the first shoot day is paid at 50%.\n\nBy signing you confirm you're available for these dates and agree to these terms.";
function memoDefault() { return isUS() ? MEMO_DEFAULT.replace("kit hire", "gear rental").replace("Invoices paid within 30 days of receipt.", "Invoices paid within 30 days of receipt. A completed W-9 is needed before the first payment.") : MEMO_DEFAULT; }
function memoFill(txt, c, job, ask) {
  var role = ask ? byId(S.roles, ask.role_id) : null, rate = ask ? askRate(ask) : null, days = job && job.start_date ? jobDays(job) : null;
  var map = { company: S.company.name, crew_name: c.name, role: role ? role.title : (c.role || ""), job: job ? job.title : "", dates: job ? dates(job.start_date, job.end_date) : "", days: days || "", location: job && job.location ? job.location : "To be confirmed", day_rate: rate != null ? money(rate, cur()) : "To be agreed", total: rate != null && days ? money(rate * days, cur()) : "To be agreed" };
  return String(txt).replace(/\{(\w+)\}/g, function (m, k) { return map[k] != null ? String(map[k]) : m; });
}
function memoForm(crewId, jobId) {
  var c = byId(S.crew, crewId); if (!c) return;
  var mine = S.asks.filter(function (a) { return a.crew_id === c.id && a.status === "confirmed"; }).map(function (a) { return { a: a, j: byId(S.jobs, a.job_id) }; }).filter(function (x) { return x.j; });
  var tpls = (S.templates || []).filter(function (t) { return t.kind === "memo"; });
  var pick = mine.find(function (x) { return x.j.id === jobId; }) || mine[0] || null;
  openDrawer("New deal memo for " + c.name,
    '<form id="mf" novalidate>' +
    '<label>Booking<select name="ask"><option value="">Not linked to a job</option>' + mine.map(function (x) { var r = byId(S.roles, x.a.role_id) || {}; return '<option value="' + esc(x.a.id) + '"' + (pick && pick.a.id === x.a.id ? " selected" : "") + ">" + esc(x.j.title + " · " + (r.title || "") + " · " + dates(x.j.start_date, x.j.end_date)) + "</option>"; }).join("") + "</select></label>" +
    '<label>Wording<select name="tpl"><option value="">Holdsy standard deal memo</option>' + tpls.map(function (t) { return '<option value="' + esc(t.id) + '">' + esc(t.name) + "</option>"; }).join("") + "</select></label>" +
    '<label>Title<input name="title" maxlength="200" value="Deal memo"></label>' +
    '<label>What they\'ll sign<textarea name="body" style="min-height:300px"></textarea></label>' +
    '<label class="drop drop-sm" id="mdrop"><input type="file" id="mfile" accept=".pdf,.doc,.docx"><b>Attach your own contract (optional)</b><span class="small muted">PDF or Word. They read it and sign the memo above to agree to it.</span></label>' +
    '<p class="small muted">It\'s your contract: Holdsy records who signed, when, and a fingerprint of exactly what they saw, but doesn\'t check the wording. Get anything important checked by a solicitor.</p><p class="err"></p></form>',
    '<button class="btn btn-line" data-close>Cancel</button><button class="btn btn-line" type="submit" form="mf" data-mode="draft">Save draft</button><button class="btn" type="submit" form="mf" data-mode="send">Send to sign</button>');
  var fm = $("#mf"), E = fm.elements, file = null;
  function fill() {
    var t = tpls.find(function (x) { return x.id === E.tpl.value; }), ask = S.asks.find(function (a) { return a.id === E.ask.value; }) || null, job = ask ? byId(S.jobs, ask.job_id) : null;
    E.body.value = memoFill(t ? t.data.body || "" : memoDefault(), c, job, ask);
    if (t && t.data.title) E.title.value = t.data.title;
  }
  fill(); E.ask.addEventListener("change", fill); E.tpl.addEventListener("change", fill);
  $("#mfile").addEventListener("change", function (e) { file = e.target.files[0] || null; $("#mdrop b").textContent = file ? file.name + " ✓" : "Attach your own contract (optional)"; });
  fm.addEventListener("submit", async function (e) {
    e.preventDefault(); var mode = (e.submitter && e.submitter.dataset.mode) || "draft", err = fm.querySelector(".err"); err.textContent = "";
    if (!E.title.value.trim() || !E.body.value.trim()) { err.textContent = "Add a title and the wording."; return; }
    var ask = S.asks.find(function (a) { return a.id === E.ask.value; }) || null;
    await run(async function () {
      var fid = null; if (file) fid = (await uploadFile(file, c.id, "contract")).id;
      var m = q(await sb.from("memos").insert({ company_id: S.cid, crew_id: c.id, job_id: ask ? ask.job_id : null, ask_id: ask ? ask.id : null, title: E.title.value.trim(), body: E.body.value.trim(), file_id: fid }).select().single());
      if (mode === "send") q(await sb.rpc("memo_send", { p_memo: m.id }));
      closeDrawer(); await refresh(); toast(mode === "send" ? "Sent to " + c.name + " to sign" : "Draft saved");
    }, e.submitter).catch(function () { });
  });
}
function memoView(m) {
  var c = byId(S.crew, m.crew_id) || {}, f = m.file_id ? (S.files || []).find(function (x) { return x.id === m.file_id; }) : null;
  var link = location.origin + "/memo.html?t=" + m.token;
  openDrawer(m.title + ": " + (c.name || ""),
    '<div class="pw" style="margin:0 0 10px">' + pill(MEMO_CLS[m.status], MEMO_LABEL[m.status]) + (m.sent_at ? '<span class="small muted" style="margin-left:6px">Sent ' + esc(ago(m.sent_at)) + "</span>" : "") + (m.viewed_at ? '<span class="small muted" style="margin-left:6px">· opened ' + esc(ago(m.viewed_at)) + "</span>" : "") + "</div>" +
    (m.status === "declined" ? '<div class="note" style="margin-bottom:10px"><b>Their question:</b> ' + esc(m.decline_note || "No message") + "</div>" : "") +
    '<div class="memo-body" style="white-space:pre-wrap">' + esc(m.body) + "</div>" +
    (f ? '<p><button class="btn btn-sm btn-line" data-act="file-open" data-id="' + esc(f.id) + '">Attached: ' + esc(f.name) + "</button></p>" : "") +
    (m.status === "signed" ? '<div class="memo-sig"><div class="small muted">Signed electronically by</div><div class="memo-name">' + esc(m.signed_name) + '</div><div class="small">' + esc(new Date(m.signed_at).toLocaleString(locale())) + '</div><div class="small muted" style="word-break:break-all;margin-top:6px">Fingerprint: ' + esc(m.sign_hash) + "</div></div>" : ""),
    (m.status === "draft" ? '<button class="btn btn-ghost danger" data-act="memo-del" data-id="' + esc(m.id) + '">Delete</button><button class="btn" data-act="memo-send" data-id="' + esc(m.id) + '">Send to sign</button>' : "") +
    (["sent", "viewed"].indexOf(m.status) > -1 ? '<button class="btn btn-ghost danger" data-act="memo-void" data-id="' + esc(m.id) + '">Withdraw</button><button class="btn btn-line" data-act="memo-send" data-id="' + esc(m.id) + '">Send a reminder</button>' : "") +
    (m.status === "signed" ? '<a class="btn btn-line" href="' + esc(link) + '" target="_blank" rel="noopener">Open signed copy</a>' : "") +
    (m.status === "declined" || m.status === "void" ? '<button class="btn btn-ghost danger" data-act="memo-del" data-id="' + esc(m.id) + '">Delete</button><button class="btn" data-act="memo-new" data-id="' + esc(m.crew_id) + '">Send a new one</button>' : ""));
}

/* --- job page tabs: call sheet + paperwork --- */
function jobTabs(j) {
  var n = (S.memos || []).filter(function (m) { return m.job_id === j.id && m.status === "declined"; }).length;
  var T = IND().tools, nc = jobCalls(j).length, dw = (S.deps || []).filter(function (d) { var a = byId(S.asks, d.ask_id); return d.status === "requested" && a && a.job_id === j.id; }).length;
  var tabs = [["crew", (CR.on() ? "Collaborators" : "Crew") + (dw ? " (" + dw + ")" : "")]];
  if (CR.on()) tabs.unshift(["plan", "Shoot plan"]);
  if (S.tasksOn) { var tl = jobTasks(j); tabs.push(["tasks", "Tasks" + (tl.length ? " (" + tl.filter(function (x) { return x.done; }).length + "/" + tl.length + ")" : "")]); }
  if (T.calls || nc) tabs.push(["schedule", "Schedule" + (nc ? " (" + nc + ")" : "")]);
  if (T.tour || jobStops(j).length) tabs.push(["tour", "Tour" + (jobStops(j).length ? " (" + jobStops(j).length + ")" : "")]);
  if (T.shots || jobShots(j).length) tabs.push(["shots", "Shot list" + shotCount(j)]);
  if (T.callsheet) tabs.push(["callsheet", "Call sheet"]);
  tabs.push(["paperwork", "Paperwork" + (n ? " (" + n + ")" : "")]);
  return '<div class="tabs jtabs">' + tabs.concat(bizOn() && !T.calls ? [["post", "Post" + (j.post_stage ? " · " + POST_LABEL[j.post_stage] : "")], ["client", "Client view" + (j.share_progress ? " ✓" : "")]] : []).map(function (t) { return '<button data-act="jtab" data-p="' + t[0] + '" aria-selected="' + ((V.jtab || "crew") === t[0]) + '">' + esc(t[1]) + "</button>"; }).join("") + "</div>";
}
function bookedOn(j) {
  var seen = {}; return S.asks.filter(function (a) { return a.job_id === j.id && a.status === "confirmed"; }).filter(function (a) { if (seen[a.crew_id]) return false; seen[a.crew_id] = 1; return true; });
}
function paperworkHTML(j) {
  var bk = bookedOn(j);
  if (!bk.length) return '<div class="card empty">Nobody\'s booked on this job yet. Once crew say yes, their start forms and deal memos show here.</div>';
  var missing = bk.filter(function (a) { var f = formOf(a.crew_id); return !f || !f.submitted_at; }).length;
  return '<section class="card"><div class="card-h"><h2>Booked crew</h2>' + (missing ? '<button class="btn btn-sm btn-line" data-act="sf-send-job" data-id="' + esc(j.id) + '">Send start form to ' + missing + " without one</button>" : "") + (bk.some(function (a) { return !invOf(a.crew_id, j.id); }) ? '<button class="btn btn-sm btn-line" data-act="inv-req" data-id="' + esc(j.id) + '">Ask for invoices</button>' : "") + '</div><div class="card-b"><ul class="rows">' +
    bk.map(function (a) {
      var c = byId(S.crew, a.crew_id) || {}, r = byId(S.roles, a.role_id) || {}, ms = (S.memos || []).filter(function (m) { return m.crew_id === c.id && m.job_id === j.id && m.status !== "void"; });
      var m = ms[0];
      return '<li style="align-items:flex-start">' + av(c.name) + '<div class="grow"><div class="t">' + esc(c.name) + ' <span class="small muted" style="font-weight:400">' + esc(r.title || "") + '</span></div><div class="pw">' + paperChips(c.id) + (m ? pill(MEMO_CLS[m.status], "Memo: " + MEMO_LABEL[m.status]) : '<span class="chip">No deal memo</span>') + (invOf(c.id, j.id) ? '<button class="pill s-' + INV_CLS[invOf(c.id, j.id).status] + '" style="border:0;cursor:pointer" data-act="inv-open" data-id="' + esc(invOf(c.id, j.id).id) + '">Invoice: ' + esc(INV_LABEL[invOf(c.id, j.id).status]) + " · " + esc(money(invOf(c.id, j.id).total, cur())) + "</button>" : '<span class="chip">No invoice yet</span>') + "</div></div>" +
        '<div class="acts">' + (m ? '<button class="btn btn-sm btn-line" data-act="memo-open" data-id="' + esc(m.id) + '">Memo</button>' : '<button class="btn btn-sm" data-act="memo-new" data-id="' + esc(c.id) + '" data-job="' + esc(j.id) + '">Send deal memo</button>') + '<button class="btn btn-sm btn-ghost" data-act="edit-crew" data-id="' + esc(c.id) + '">Profile</button></div></li>';
    }).join("") + "</ul></div></section>";
}
var CS_FIELDS = [["shoot_date", "Shoot date", "date"], ["call_time", "Unit call", "text", "e.g. 07:30"], ["location", "Location", "text"], ["address", "Address", "text"], ["parking", "Parking", "textarea"], ["hospital", "Nearest A&E", "textarea"], ["weather", "Weather", "text"], ["contacts", "Contacts on the day", "textarea", "e.g. Producer: Sam 07700 900123"], ["schedule", "Schedule", "textarea", "e.g. 07:30 Crew call\n08:30 First shot\n13:00 Lunch\n18:00 Wrap"], ["notes", "Notes", "textarea", "Kit, dress, safety, anything else"]];
/* ---------- task bar: per-job tasks in four stages (prep → shoot → post → wrap) ---------- */
var TSTAGES = ["prep", "shoot", "post", "wrap"];
function TLABEL(st) { return IND().stages[st] || st; }
function jobTasks(j) { return (S.tasks || []).filter(function (x) { return x.job_id === j.id; }).sort(function (a, b) { return TSTAGES.indexOf(a.stage) - TSTAGES.indexOf(b.stage) || a.pos - b.pos || (a.created_at < b.created_at ? -1 : 1); }); }
function stageTasks(j, st) { return jobTasks(j).filter(function (x) { return x.stage === st; }); }
function taskStats(j) {
  var l = jobTasks(j), t = { total: l.length, done: 0, st: {}, cur: null };
  TSTAGES.forEach(function (st) { var s = l.filter(function (x) { return x.stage === st; }); t.st[st] = { n: s.length, d: s.filter(function (x) { return x.done; }).length }; t.done += t.st[st].d; if (!t.cur && t.st[st].d < t.st[st].n) t.cur = st; });
  t.pct = t.total ? Math.round(t.done / t.total * 100) : 0; t.complete = !!t.total && t.done === t.total; return t;
}
// Traffic lights per stage: green = done, amber = under way, red = behind its dates, grey = not started.
function stageLight(j, t, st) {
  var s = t.st[st], today = todayStr(), end = j.end_date || j.start_date;
  if (s.d === s.n) return "g";
  if (st === "prep" && j.start_date && today >= j.start_date) return "r";
  if (st === "shoot" && end && today > end) return "r";
  return st === t.cur || s.d ? "a" : "n";
}
var LIGHT_WORD = { g: "Done", a: "Under way", r: "Behind", n: "Not started" };
function taskLights(j, t) { var o = {}; TSTAGES.forEach(function (st) { if (t.st[st].n) o[st] = stageLight(j, t, st); }); return o; }
function taskOverall(j, t) {
  if (t.complete) return { c: "g", w: "Complete" };
  var L = taskLights(j, t), late = TSTAGES.filter(function (st) { return L[st] === "r"; });
  if (late.length) return { c: "r", w: "Behind: " + late.map(TLABEL).join(" and ") + " not finished" };
  return { c: "a", w: "On track · now " + TLABEL(t.cur) };
}
function taskSegs(j, t) {
  var L = taskLights(j, t);
  return TSTAGES.filter(function (st) { return t.st[st].n; }).map(function (st) { var s = t.st[st], p = Math.round(s.d / s.n * 100); return '<div class="tseg l-' + L[st] + (st === t.cur ? " now" : "") + '" style="flex:' + s.n + '" title="' + esc(TLABEL(st)) + ": " + LIGHT_WORD[L[st]] + " (" + s.d + "/" + s.n + ')"><i style="width:' + (L[st] === "n" ? 0 : Math.max(p, L[st] === "g" ? 0 : 6)) + '%"></i></div>'; }).join("");
}
function taskBarCard(j) {
  if (!S.tasksOn) return "";
  var t = taskStats(j);
  if (!t.total) return '<section class="card tbar-card"><div class="card-b tbar-empty"><div class="grow"><b>Task bar</b><div class="small muted">No tasks on this ' + esc(WD().job) + ' yet. Add your default list, then tick things off and watch the bar fill up.</div></div><button class="btn btn-sm" data-act="task-seed" data-id="' + esc(j.id) + '">Add the default tasks</button><button class="btn btn-sm btn-line" data-act="jtab" data-p="tasks">Add my own</button></div></section>';
  var o = taskOverall(j, t), L = taskLights(j, t);
  return '<section class="card tbar-card tl-' + o.c + (t.complete ? " complete" : "") + '"><div class="card-b"><div class="tbar-top"><b><span class="tdot l-' + o.c + '"></span>' + esc(o.w) + '</b><span class="small muted grow">' + t.done + " of " + t.total + " tasks done · " + t.pct + '%</span><button class="btn btn-sm btn-line" data-act="jtab" data-p="tasks">' + (V.jtab === "tasks" ? "Tasks" : "Open tasks") + '</button></div>' +
    '<div class="tbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + t.pct + '" aria-label="Tasks done">' + taskSegs(j, t) + "</div>" +
    '<div class="tbar-labels">' + TSTAGES.filter(function (st) { return t.st[st].n; }).map(function (st) { return '<span style="flex:' + t.st[st].n + '" class="l-' + L[st] + '">' + esc(TLABEL(st)) + ' <em>' + LIGHT_WORD[L[st]] + "</em></span>"; }).join("") + "</div></div></section>";
}
function miniTaskBar(j) {
  if (!S.tasksOn) return ""; var t = taskStats(j); if (!t.total) return "";
  var o = taskOverall(j, t);
  return '<div class="tmini"><div class="tbar mini">' + taskSegs(j, t) + '</div><div class="small"><span class="tdot l-' + o.c + '"></span>' + (t.complete ? "Tasks complete" : esc(o.w) + " · " + t.done + " of " + t.total) + "</div></div>";
}
function tasksHTML(j) {
  var all = jobTasks(j);
  var head = '<div class="toolbar" style="margin:0 0 12px"><span class="small muted">Tick tasks off as you go. The bar moves through each stage until it\'s full.</span><span class="sp"></span>' + (all.length ? "" : '<button class="btn btn-sm" data-act="task-seed" data-id="' + esc(j.id) + '">Add the default tasks</button>') + '<button class="btn btn-sm btn-line" data-act="task-defs">Edit default tasks</button></div>';
  return head + TSTAGES.map(function (st) {
    var l = stageTasks(j, st), d = l.filter(function (x) { return x.done; }).length;
    return '<section class="card tstage"><div class="card-h"><h2>' + (l.length ? '<span class="tdot l-' + stageLight(j, taskStats(j), st) + '"></span>' : "") + esc(TLABEL(st)) + '</h2><span class="small muted">' + (l.length ? (d === l.length ? "All done ✓" : d + " of " + l.length) : "") + '</span></div><div class="card-b" style="padding:6px 14px"><ul class="shots">' +
      l.map(function (x, i) {
        return '<li class="shot' + (x.done ? " done" : "") + '"><button class="shot-tick" data-act="task-tick" data-id="' + esc(x.id) + '" aria-pressed="' + !!x.done + '" aria-label="' + (x.done ? "Mark as not done" : "Mark as done") + '">' + (x.done ? "✓" : "") + "</button>" +
          '<div class="grow shot-main" data-act="task-edit" data-id="' + esc(x.id) + '"><div class="t">' + esc(x.title) + "</div>" + (x.done ? '<div class="small" style="margin-top:2px;color:#0B6B43">Done' + (x.done_by ? " · " + esc(x.done_by) : "") + (x.done_at ? " " + esc(ago(x.done_at)) : "") + "</div>" : "") + "</div>" +
          '<div class="shot-move"><button class="btn btn-sm btn-ghost" data-act="task-up" data-id="' + esc(x.id) + '" aria-label="Move up"' + (i ? "" : " disabled") + '>↑</button><button class="btn btn-sm btn-ghost" data-act="task-down" data-id="' + esc(x.id) + '" aria-label="Move down"' + (i < l.length - 1 ? "" : " disabled") + ">↓</button></div></li>";
      }).join("") + '</ul><form class="tadd" data-stage="' + st + '"><input name="t" maxlength="200" aria-label="New task for ' + esc(TLABEL(st)) + '" placeholder="Add a task to ' + esc(TLABEL(st)) + '"><button class="btn btn-sm btn-line">Add</button></form></div></section>';
  }).join("");
}
function bindTasks(j) {
  document.querySelectorAll("form.tadd").forEach(function (f) {
    f.addEventListener("submit", async function (e) {
      e.preventDefault(); var st = f.getAttribute("data-stage"), v = f.elements.t.value.trim(); if (!v) return;
      var l = stageTasks(j, st);
      await run(async function () { q(await sb.from("job_tasks").insert({ company_id: S.cid, job_id: j.id, stage: st, pos: l.length ? l[l.length - 1].pos + 1 : 1, title: v.slice(0, 200) })); await refresh(); var nf = document.querySelector('form.tadd[data-stage="' + st + '"]'); if (nf) nf.elements.t.focus(); }, e.submitter).catch(function () { });
    });
  });
}
async function taskTick(id) {
  var x = byId(S.tasks, id); if (!x) return; var j = byId(S.jobs, x.job_id), before = taskStats(j), nv = !x.done;
  x.done = nv; x.done_by = nv ? (S.member && S.member.name) || null : null; x.done_at = nv ? new Date().toISOString() : null; render();
  var r = await sb.from("job_tasks").update({ done: nv }).eq("id", id).select().single();
  if (r.error) { x.done = !nv; render(); toast("Couldn't save that tick. Check your signal and try again.", true); return; }
  Object.assign(x, r.data); render();
  var after = taskStats(j);
  if (after.complete && !before.complete) mascot({ pose: "big-win", title: WD().Job + " complete", msg: j.title + ": every task ticked off. Bar's full. Lovely work." });
  else if (nv && before.st[x.stage].d < before.st[x.stage].n && after.st[x.stage].d === after.st[x.stage].n) toast(TLABEL(x.stage) + " done ✓" + (after.cur ? " On to " + TLABEL(after.cur) + "." : ""));
}
function taskForm(x) {
  openDrawer("Edit task", '<form id="tkf" novalidate><label>Task<input name="title" required maxlength="200" value="' + esc(x.title) + '"></label><label>Stage<select name="stage">' + TSTAGES.map(function (st) { return '<option value="' + st + '"' + (x.stage === st ? " selected" : "") + ">" + esc(TLABEL(st)) + "</option>"; }).join("") + '</select></label><p class="err"></p></form>',
    '<button class="btn btn-ghost danger" data-act="task-del" data-id="' + esc(x.id) + '">Delete</button><button class="btn btn-line" data-close>Cancel</button><button class="btn" type="submit" form="tkf">Save</button>');
  $("#tkf").addEventListener("submit", async function (e) {
    e.preventDefault(); var el = e.target.elements, t = el.title.value.trim(); if (!t) { $("#tkf .err").textContent = "Give the task a name."; return; }
    var data = { title: t }; if (el.stage.value !== x.stage) { var l = stageTasks(byId(S.jobs, x.job_id), el.stage.value); data.stage = el.stage.value; data.pos = l.length ? l[l.length - 1].pos + 1 : 1; }
    await run(async function () { q(await sb.from("job_tasks").update(data).eq("id", x.id)); closeDrawer(); await refresh(); }, e.submitter).catch(function () { });
  });
}
async function taskDefsForm() {
  var mine = (S.taskDefs || []).length, list = S.taskDefs || [];
  if (!mine) { var r = await sb.rpc("task_defaults_builtin"); list = r.data || []; }
  var by = function (st) { return list.filter(function (x) { return x.stage === st; }).sort(function (a, b) { return a.pos - b.pos; }).map(function (x) { return x.title; }).join("\n"); };
  openDrawer("Default tasks", '<p class="muted" style="margin-top:0">Every new ' + esc(WD().job) + ' starts with these tasks. One task per line. Changes apply to new ' + esc(WD().jobs) + '; ones you already have keep their own list, which you can change on the ' + esc(WD().job) + "." + (mine ? "" : " This is Holdsy's starter list until you save your own.") + '</p><form id="tdf" novalidate>' +
    TSTAGES.map(function (st) { return "<label>" + esc(TLABEL(st)) + '<textarea name="' + st + '" rows="5">' + esc(by(st)) + "</textarea></label>"; }).join("") + '<p class="err"></p></form>',
    (mine ? '<button class="btn btn-ghost" data-act="task-defs-reset">Use Holdsy\'s list</button>' : "") + '<button class="btn btn-line" data-close>Cancel</button><button class="btn" type="submit" form="tdf">Save defaults</button>');
  $("#tdf").addEventListener("submit", async function (e) {
    e.preventDefault(); var el = e.target.elements, rows = [];
    TSTAGES.forEach(function (st) { el[st].value.split(/\r?\n/).map(function (s) { return s.trim().slice(0, 200); }).filter(Boolean).slice(0, 60).forEach(function (t, i) { rows.push({ company_id: S.cid, stage: st, pos: i + 1, title: t }); }); });
    if (!rows.length) { $("#tdf .err").textContent = "Add at least one task, or press Use Holdsy's list."; return; }
    await run(async function () { q(await sb.from("task_defaults").delete().eq("company_id", S.cid)); q(await sb.from("task_defaults").insert(rows)); closeDrawer(); await refresh(); toast("Default tasks saved. New " + WD().jobs + " start with these."); }, e.submitter).catch(function () { });
  });
}
/* ---------- post production + client view ---------- */
var POST_STAGES = ["ingest", "assembly", "rough", "fine", "grade", "mix", "lock", "delivered"];
var POST_LABEL = { ingest: "Ingest", assembly: "Assembly", rough: "Rough cut", fine: "Fine cut", grade: "Grade", mix: "Sound mix", lock: "Picture lock", delivered: "Delivered" };
var VER_ST = { review: "With the client", approved: "Approved", changes: "Changes asked for" };
var VER_PILL = { review: "asked", approved: "confirmed", changes: "declined" };
function jobVersions(j) { return (S.versions || []).filter(function (v) { return v.job_id === j.id; }); }
function postLink(j) { return location.origin + "/post.html?t=" + j.post_token; }
function nextVersionLabel(j) {
  var base = POST_LABEL[j.post_stage] && ["rough", "fine", "assembly"].indexOf(j.post_stage) > -1 ? POST_LABEL[j.post_stage] : "Cut";
  var n = jobVersions(j).filter(function (v) { return v.label.toLowerCase().indexOf(base.toLowerCase()) === 0; }).length;
  return base + " v" + (n + 1);
}
function verRow(v, canEdit) {
  return '<li class="ver"><div class="grow"><div class="t"><b>' + esc(v.label) + '</b> ' + pill(VER_PILL[v.status], VER_ST[v.status]) + '</div>' +
    '<div class="small muted">' + esc(v.added_by ? v.added_by + " · " : "") + esc(ago(v.created_at)) + ' · <a class="link" href="' + esc(v.url) + '" target="_blank" rel="noopener">Watch</a></div>' +
    (v.note ? '<div class="small" style="margin-top:4px">' + esc(v.note) + "</div>" : "") +
    (v.status !== "review" ? '<div class="ver-fb ' + v.status + '"><b>' + esc(v.decided_by || "Client") + "</b> " + (v.status === "approved" ? "approved this" : "asked for changes") + (v.decided_at ? " · " + esc(ago(v.decided_at)) : "") + (v.client_note ? '<div style="margin-top:4px;white-space:pre-wrap">' + esc(v.client_note) + "</div>" : "") + "</div>" : "") + "</div>" +
    (canEdit ? '<div class="ver-act">' + (v.status === "review" ? '<button class="btn btn-sm btn-ghost" data-act="ver-status" data-id="' + esc(v.id) + '" data-p="approved" title="If they approved it by email or phone">Mark approved</button>' : '<button class="btn btn-sm btn-ghost" data-act="ver-status" data-id="' + esc(v.id) + '" data-p="review">Back to client</button>') + '<button class="btn btn-sm btn-ghost danger" data-act="ver-del" data-id="' + esc(v.id) + '" aria-label="Delete version">Delete</button></div>' : "") + "</li>";
}
function postHTML(j) {
  var at = POST_STAGES.indexOf(j.post_stage), vs = jobVersions(j), c = j.client_id ? byId(S.clients, j.client_id) : null;
  var steps = '<div class="pstages">' + POST_STAGES.map(function (st, i) { return '<button class="pst' + (i < at ? " done" : i === at ? " now" : "") + '" data-act="post-stage" data-id="' + esc(j.id) + '" data-p="' + st + '" aria-pressed="' + (i === at) + '">' + (i < at ? "✓ " : "") + esc(POST_LABEL[st]) + "</button>"; }).join("") + "</div>";
  return '<section class="card"><div class="card-b"><div class="toolbar" style="margin:0 0 10px"><b style="font-size:17px">Where post is up to</b><span class="sp"></span>' + (at > -1 ? '<button class="btn btn-sm btn-ghost" data-act="post-stage" data-id="' + esc(j.id) + '" data-p="">Not started</button>' : '<span class="small muted">Not started</span>') + "</div>" + steps +
    '<div class="f" style="margin-top:14px"><label>Next deadline<input type="date" id="postdue" value="' + esc(j.post_due || "") + '"></label><label>Note for the client<input id="postnote" maxlength="500" placeholder="e.g. Grade booked for Tuesday" value="' + esc(j.post_note || "") + '"></label></div></div></section>' +
    '<section class="card"><div class="card-b"><div class="toolbar" style="margin:0"><b style="font-size:17px">Versions</b><span class="sp"></span><button class="btn btn-sm" data-act="ver-add" data-id="' + esc(j.id) + '">+ Add a version</button></div>' +
    (vs.length ? '<ul class="vers">' + vs.map(function (v) { return verRow(v, true); }).join("") + "</ul>" : '<p class="small muted" style="margin:10px 0 0">Post a link to each cut (Frame.io, Vimeo, Dropbox, Google Drive, anything with a link). ' + (j.share_progress && c ? "Your client gets an email and can approve it or ask for changes." : "Turn on the Client view so your client can watch it and sign it off.") + "</p>") + "</div></section>" +
    '<section class="card"><div class="card-b"><b>Your editor\'s link</b><p class="small muted" style="margin:6px 0 10px">Send this to your editor, colourist or sound mixer. They can move the stage on and post new versions without logging in. ' + (j.share_progress && c ? "Your client is emailed when a new version goes up." : "") + '</p><div class="toolbar" style="margin:0"><button class="btn btn-sm btn-line" data-act="post-copy" data-id="' + esc(j.id) + '">Copy editor link</button>' + (isOwner() ? '<button class="btn btn-sm btn-ghost" data-act="post-reset" data-id="' + esc(j.id) + '">Make a new link</button>' : "") + "</div></div></section>";
}
function bindPost(j) {
  var due = $("#postdue"), note = $("#postnote");
  async function save() { await run(async function () { q(await sb.from("jobs").update({ post_due: due.value || null, post_note: note.value.trim() || null }).eq("id", j.id)); j.post_due = due.value || null; j.post_note = note.value.trim() || null; toast("Saved"); }); }
  if (due) due.addEventListener("change", save);
  if (note) note.addEventListener("change", save);
}
function versionForm(j) {
  var c = j.client_id ? byId(S.clients, j.client_id) : null, canMail = j.share_progress && c && c.email;
  openDrawer("Add a version", '<form id="verf" novalidate><label>Name<input name="label" required maxlength="80" value="' + esc(nextVersionLabel(j)) + '"></label>' +
    '<label>Link to watch it<input name="url" type="url" required maxlength="1000" placeholder="https://frame.io/… or https://vimeo.com/…"></label>' +
    '<label>Note (optional)<textarea name="note" maxlength="1000" placeholder="What\'s changed since last time, what you\'d like feedback on"></textarea></label>' +
    (canMail ? '<label class="chk"><input type="checkbox" name="mail" checked> Email ' + esc(c.contact_name || c.name) + " so they can watch it and give feedback</label>" : '<p class="small muted">' + (c ? (j.share_progress ? "Add an email address to " + esc(c.name) + " to email them new versions." : "Turn on the Client view on this job to let " + esc(c.name) + " watch it and sign it off.") : "Link a client to this job to let them watch versions and sign them off.") + "</p>") +
    '<p class="err"></p></form>', '<button class="btn btn-line" data-close>Cancel</button><button class="btn" type="submit" form="verf">Add version</button>');
  $("#verf").addEventListener("submit", async function (e) {
    e.preventDefault(); var el = e.target.elements, url = el.url.value.trim();
    if (!el.label.value.trim()) { $("#verf .err").textContent = "Give it a name, like Rough cut v1."; return; }
    if (!/^https:\/\/\S{4,}$/i.test(url)) { $("#verf .err").textContent = "Paste the full link, starting https://"; return; }
    await run(async function () {
      var r = await sb.from("post_versions").insert({ company_id: S.cid, job_id: j.id, label: el.label.value.trim(), url: url, note: el.note.value.trim() || null, added_by: (S.member && S.member.name) || null }).select().single(); q(r);
      var mailed = false; if (el.mail && el.mail.checked) { var m = await sb.rpc("version_share_client", { p_version: r.data.id }); mailed = !m.error && m.data && m.data.ok; }
      closeDrawer(); await refresh(); toast(mailed ? "Version added. " + (c.contact_name || c.name) + " has been emailed." : "Version added");
    }, e.submitter).catch(function () { });
  });
}
function clientViewHTML(j) {
  var c = j.client_id ? byId(S.clients, j.client_id) : null;
  if (!c) return '<div class="card empty"><div class="big">👀</div><p>Link a client to this job and they can follow it from their own page: pre-production, the shoot and post, and sign off each cut.</p><button class="btn" data-act="edit-job" data-id="' + esc(j.id) + '">Link a client</button></div>';
  var on = j.share_progress;
  return '<section class="card"><div class="card-b"><label class="chk big-chk"><input type="checkbox" id="shr-on"' + (on ? " checked" : "") + '> <span><b>Let ' + esc(c.name) + ' follow this job</b><span class="small muted" style="display:block">They see it on their client page, next to their quotes and invoices.</span></span></label>' +
    (on ? '<div style="margin:14px 0 0 30px"><label class="chk"><input type="checkbox" id="shr-shots"' + (j.share_shots ? " checked" : "") + "> Show the shot list (they always see how many are done)</label>" +
      '<label class="chk"><input type="checkbox" id="shr-names"' + (j.share_crew_names ? " checked" : "") + "> Show crew names (otherwise just the roles and how many are booked)</label>" +
      '<div class="toolbar" style="margin:12px 0 0"><button class="btn btn-sm" data-act="client-link" data-id="' + esc(c.id) + '">Copy ' + esc(c.contact_name ? c.contact_name.split(" ")[0] + "'s" : "their") + ' link</button><a class="btn btn-sm btn-line" href="' + esc(portalUrl(c)) + '" target="_blank" rel="noopener">See what they see</a></div></div>' : "") + "</div></section>" +
    '<section class="card"><div class="card-b"><b>What they see</b><ul class="small" style="margin:8px 0 0;padding-left:18px;line-height:1.7"><li>Where the job is up to: prep, shoot, post, delivered</li><li>Dates, location and the pre-production checklist: crew booked, call sheet out, shot list ready</li><li>Shot list progress on the shoot days</li><li>Post stage, the next deadline and every version, with Approve and Ask for changes buttons</li></ul>' +
    '<p class="small muted" style="margin:10px 0 0"><b>Never shown:</b> crew phone numbers, emails, day rates, costs, your notes or paperwork.</p></div></section>';
}
function bindClientView(j) {
  function tog(id, col) { var el = $(id); if (!el) return; el.addEventListener("change", async function () { var u = {}; u[col] = el.checked; await run(async function () { q(await sb.from("jobs").update(u).eq("id", j.id)); j[col] = el.checked; render(); toast(col === "share_progress" ? (el.checked ? "Your client can now follow this job" : "Hidden from your client") : "Saved"); }).catch(function () { el.checked = !el.checked; }); }); }
  tog("#shr-on", "share_progress"); tog("#shr-shots", "share_shots"); tog("#shr-names", "share_crew_names");
}

/* ---------- shot list ---------- */
var SHOT_SIZES = ["EWS", "WS", "MWS", "MS", "MCU", "CU", "ECU", "Insert", "Two-shot", "OTS", "POV", "Cutaway"];
var SHOT_ANGLES = ["Eye level", "High", "Low", "Overhead", "Dutch", "Shoulder", "Ground"];
var SHOT_MOVES = ["Static", "Pan", "Tilt", "Push in", "Pull out", "Dolly", "Track", "Handheld", "Gimbal", "Steadicam", "Slider", "Crane / jib", "Drone", "Zoom", "Whip pan"];
var SHOT_LENSES = ["14mm", "18mm", "21mm", "24mm", "25mm", "28mm", "32mm", "35mm", "40mm", "50mm", "65mm", "75mm", "85mm", "100mm", "100mm macro", "135mm", "24-70mm", "70-200mm"];
var SHOT_FIELDS = [["shot", "Shot no."], ["scene", "Scene"], ["size", "Size"], ["angle", "Angle"], ["movement", "Movement"], ["lens", "Lens"], ["camera", "Camera"], ["fps", "Frame rate"], ["est_mins", "Mins"]];
function jobShots(j) { return (S.shots || []).filter(function (x) { return x.job_id === j.id; }).sort(function (a, b) { return a.pos - b.pos || (a.created_at < b.created_at ? -1 : 1); }); }
function shotCount(j) { var l = jobShots(j); return l.length ? " (" + l.filter(function (x) { return x.done; }).length + "/" + l.length + ")" : ""; }
function jobDayList(j) { var out = []; if (!j.start_date) return out; var d = new Date(j.start_date + "T12:00:00"), e = new Date((j.end_date || j.start_date) + "T12:00:00"); for (var i = 0; d <= e && i < 60; i++) { out.push(ymd(d)); d.setDate(d.getDate() + 1); } return out; }
function dayLabel(d) { var x = new Date(d + "T12:00:00"); return x.toLocaleDateString(locale(), { weekday: "short", day: "numeric", month: "short" }); }
function shotSpecs(x) { return [x.size, x.angle, x.movement, x.lens, x.camera ? x.camera + " cam" : "", x.fps ? x.fps + " fps" : "", x.est_mins ? x.est_mins + " min" : ""].filter(Boolean); }
function shotsHTML(j) {
  var all = jobShots(j), days = jobDayList(j), day = V.shotDay && (V.shotDay === "all" || days.indexOf(V.shotDay) > -1) ? V.shotDay : "all";
  var list = day === "all" ? all : all.filter(function (x) { return !x.shoot_day || x.shoot_day === day; });
  var done = list.filter(function (x) { return x.done; }).length, mins = list.filter(function (x) { return !x.done; }).reduce(function (n, x) { return n + (+x.est_mins || 0); }, 0);
  var head = '<div class="toolbar" style="margin:0 0 12px">' + (days.length > 1 ? '<select id="shotday" aria-label="Shoot day" style="width:auto;margin:0"><option value="all"' + (day === "all" ? " selected" : "") + ">All days</option>" + days.map(function (d, i) { return '<option value="' + d + '"' + (day === d ? " selected" : "") + ">Day " + (i + 1) + " · " + esc(dayLabel(d)) + "</option>"; }).join("") + "</select>" : "") +
    '<span class="sp"></span>' + (all.length ? '<button class="btn btn-sm btn-ghost" data-act="shot-print" data-id="' + esc(j.id) + '">Print</button>' : "") + '<button class="btn btn-sm btn-line" data-act="shot-paste" data-id="' + esc(j.id) + '">Paste a shot list</button><button class="btn btn-sm" data-act="shot-add" data-id="' + esc(j.id) + '">+ Add shot</button></div>';
  if (!all.length) return head + '<div class="card empty"><div class="big">🎬</div><p>No shots yet. Add them one by one, or paste in the shot list you already have from a spreadsheet.</p><p class="small muted">Booked crew see the day\'s shots on their call sheet link, and can tick them off on set.</p></div>';
  var prog = '<div class="card" style="margin-bottom:12px"><div class="card-b" style="padding:14px 18px"><div style="display:flex;justify-content:space-between;font-weight:700;margin-bottom:8px"><span>' + (done === list.length && list.length ? "All shot ✓" : done + " of " + list.length + " shot") + '</span><span class="small muted" style="font-weight:500">' + (mins ? "About " + (mins >= 60 ? Math.floor(mins / 60) + "h " : "") + (mins % 60 ? (mins % 60) + "m" : "") + " left" : "") + '</span></div><div class="bar"><i style="width:' + (list.length ? Math.round(done / list.length * 100) : 0) + '%"></i></div></div></div>';
  var rows = list.map(function (x, i) {
    var sp = shotSpecs(x);
    return '<li class="shot' + (x.done ? " done" : "") + '"><button class="shot-tick" data-act="shot-tick" data-id="' + esc(x.id) + '" aria-pressed="' + !!x.done + '" aria-label="' + (x.done ? "Mark as not shot" : "Mark as shot") + '">' + (x.done ? "✓" : "") + "</button>" +
      '<div class="grow shot-main" data-act="shot-edit" data-id="' + esc(x.id) + '"><div class="t">' + (x.shot ? '<span class="shot-no">' + esc(x.shot) + "</span>" : "") + (x.scene ? '<span class="small muted">Sc ' + esc(x.scene) + "</span> " : "") + esc(x.description) + "</div>" +
      (sp.length ? '<div class="shot-specs">' + sp.map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") + "</div>" : "") +
      (x.notes ? '<div class="small muted" style="margin-top:4px">' + esc(x.notes) + "</div>" : "") +
      (x.done ? '<div class="small" style="margin-top:4px;color:#0B6B43">Shot' + (x.done_by ? " · ticked by " + esc(x.done_by) : "") + (x.done_at ? " " + esc(ago(x.done_at)) : "") + "</div>" : "") +
      (day === "all" && x.shoot_day && days.length > 1 ? '<div class="small muted" style="margin-top:2px">' + esc(dayLabel(x.shoot_day)) + "</div>" : "") + "</div>" +
      '<div class="shot-move"><button class="btn btn-sm btn-ghost" data-act="shot-up" data-id="' + esc(x.id) + '" aria-label="Move up"' + (i ? "" : " disabled") + '>↑</button><button class="btn btn-sm btn-ghost" data-act="shot-down" data-id="' + esc(x.id) + '" aria-label="Move down"' + (i < list.length - 1 ? "" : " disabled") + ">↓</button></div></li>";
  }).join("");
  return head + prog + '<section class="card"><div class="card-b" style="padding:6px 14px"><ul class="shots">' + (rows || '<li class="small muted" style="padding:14px 0">No shots for this day.</li>') + "</ul></div></section>" +
    '<p class="small muted">Booked crew see the day\'s shots on their call sheet link and can tick them off as you go. Their ticks show up here within half a minute.</p>';
}
function bindShots(j) { var sel = $("#shotday"); if (sel) sel.addEventListener("change", function () { V.shotDay = sel.value; render(); }); }
function dlist(id, arr) { return '<datalist id="' + id + '">' + arr.map(function (v) { return '<option value="' + esc(v) + '">'; }).join("") + "</datalist>"; }
function shotForm(j, x) {
  x = x || {}; var days = jobDayList(j);
  var def = x.id ? x : { shoot_day: V.shotDay && V.shotDay !== "all" ? V.shotDay : null };
  openDrawer(x.id ? "Edit shot" : "Add a shot",
    '<form id="shf" novalidate><label>What\'s the shot?<textarea name="description" required maxlength="500" placeholder="e.g. Wide of the mill as the sun comes up">' + esc(def.description) + "</textarea></label>" +
    '<div class="f"><label>Shot no.<input name="shot" maxlength="20" placeholder="1A" value="' + esc(def.shot) + '"></label><label>Scene<input name="scene" maxlength="40" placeholder="1" value="' + esc(def.scene) + '"></label></div>' +
    '<div class="f"><label>Size<input name="size" list="dl-size" maxlength="40" placeholder="WS" value="' + esc(def.size) + '"></label><label>Lens<input name="lens" list="dl-lens" maxlength="40" placeholder="35mm" value="' + esc(def.lens) + '"></label></div>' +
    '<div class="f"><label>Angle<input name="angle" list="dl-angle" maxlength="40" placeholder="Eye level" value="' + esc(def.angle) + '"></label><label>Movement<input name="movement" list="dl-move" maxlength="40" placeholder="Static" value="' + esc(def.movement) + '"></label></div>' +
    '<div class="f"><label>Camera<input name="camera" maxlength="40" placeholder="A" value="' + esc(def.camera) + '"></label><label>Frame rate<input name="fps" maxlength="20" placeholder="25" value="' + esc(def.fps) + '"></label><label>Mins to shoot<input name="est_mins" type="number" min="0" max="1440" value="' + esc(def.est_mins) + '"></label></div>' +
    (days.length > 1 ? '<label>Shoot day<select name="shoot_day"><option value="">Any day</option>' + days.map(function (d, i) { return '<option value="' + d + '"' + (def.shoot_day === d ? " selected" : "") + ">Day " + (i + 1) + " · " + esc(dayLabel(d)) + "</option>"; }).join("") + "</select></label>" : "") +
    '<label>Notes<textarea name="notes" maxlength="1000" placeholder="Kit, VFX, sound, anything the crew should know">' + esc(def.notes) + "</textarea></label>" +
    dlist("dl-size", SHOT_SIZES) + dlist("dl-lens", SHOT_LENSES) + dlist("dl-angle", SHOT_ANGLES) + dlist("dl-move", SHOT_MOVES) + '<p class="err"></p></form>',
    (x.id ? '<button class="btn btn-ghost danger" data-act="shot-del" data-id="' + esc(x.id) + '">Delete</button>' : "") + '<button class="btn btn-line" data-close>Cancel</button>' + (x.id ? "" : '<button class="btn btn-line" type="submit" form="shf" data-more="1">Save and add another</button>') + '<button class="btn" type="submit" form="shf">Save</button>');
  $("#shf").addEventListener("submit", async function (e) {
    e.preventDefault(); var el = e.target.elements, more = e.submitter && e.submitter.dataset.more;
    if (!el.description.value.trim()) { $("#shf .err").textContent = "Describe the shot."; return; }
    var data = { description: el.description.value.trim() };
    ["shot", "scene", "size", "lens", "angle", "movement", "camera", "fps", "notes"].forEach(function (k) { data[k] = el[k].value.trim() || null; });
    data.est_mins = el.est_mins.value === "" ? null : Math.max(0, Math.min(1440, Math.round(+el.est_mins.value)));
    if (el.shoot_day) data.shoot_day = el.shoot_day.value || null;
    await run(async function () {
      if (x.id) q(await sb.from("shots").update(data).eq("id", x.id));
      else { var l = jobShots(j); q(await sb.from("shots").insert(Object.assign({ company_id: S.cid, job_id: j.id, pos: l.length ? l[l.length - 1].pos + 1 : 1 }, data))); }
      await refresh(); if (more) { shotForm(j, {}); var f = $("#shf"); if (f) { f.elements.size.value = data.size || ""; f.elements.lens.value = data.lens || ""; f.elements.scene.value = data.scene || ""; f.elements.camera.value = data.camera || ""; f.elements.fps.value = data.fps || ""; if (f.elements.shoot_day) f.elements.shoot_day.value = data.shoot_day || ""; f.elements.description.focus(); } toast("Shot added"); } else closeDrawer();
    }, e.submitter).catch(function () { });
  });
}
var SHEAD = [["shot", /^shot|^no\.?$|^#|^number/], ["scene", /scene|^sc\b/], ["size", /size|framing|type/], ["angle", /angle/], ["movement", /move|movement|motion|rig/], ["lens", /lens|focal/], ["camera", /camera|cam\b/], ["fps", /fps|frame ?rate/], ["est_mins", /min|time|dur/], ["notes", /note|comment|kit|vfx/], ["description", /desc|action|what|shot detail|content|subject/]];
export function rowsToShots(rows) {
  rows = (rows || []).map(function (r) { return (r || []).map(function (c) { return c == null ? "" : String(c).trim(); }); }).filter(function (r) { return r.some(Boolean); });
  if (!rows.length) return [];
  var idx = {}, key = function (h) { h = h.toLowerCase(); for (var i = 0; i < SHEAD.length; i++) if (SHEAD[i][1].test(h)) return SHEAD[i][0]; return ""; };
  var hk = rows[0].map(key), hits = hk.filter(Boolean).length;
  if (hits >= 2 || (hits === 1 && hk.indexOf("description") > -1)) { hk.forEach(function (k, i) { if (k && idx[k] == null) idx[k] = i; }); rows = rows.slice(1); if (idx.description == null) { var free = rows[0] ? rows[0].map(function (_, i) { return i; }).filter(function (i) { return Object.keys(idx).every(function (k) { return idx[k] !== i; }); }) : []; if (free.length) idx.description = free[0]; } }
  else if (rows[0].length === 1) idx.description = 0;
  else { idx.shot = 0; idx.description = 1; }
  return rows.map(function (c) {
    var g = function (k) { return idx[k] != null ? (c[idx[k]] || "").trim() : ""; };
    var m = g("est_mins").match(/\d+/);
    return { shot: g("shot").slice(0, 20) || null, scene: g("scene").slice(0, 40) || null, description: g("description").slice(0, 500), size: g("size").slice(0, 40) || null, angle: g("angle").slice(0, 40) || null, movement: g("movement").slice(0, 40) || null, lens: g("lens").slice(0, 40) || null, camera: g("camera").slice(0, 40) || null, fps: g("fps").slice(0, 20) || null, est_mins: m ? Math.min(1440, +m[0]) : null, notes: g("notes").slice(0, 1000) || null };
  }).filter(function (r) { return r.description; });
}
function shotPasteForm(j) {
  openDrawer("Paste a shot list", '<p class="muted" style="margin-top:0">Copy the rows from your spreadsheet (with the header row) and paste them here. Holdsy looks for columns like Shot, Scene, Description, Size, Angle, Movement, Lens, Camera and Frame rate. A plain list of shots, one per line, works too.</p>' +
    '<textarea id="shpaste" style="min-height:180px" placeholder="Shot&#9;Description&#9;Size&#9;Lens&#10;1A&#9;Wide of the mill at dawn&#9;WS&#9;24mm&#10;1B&#9;Hands on the loom&#9;CU&#9;85mm"></textarea><div id="shprev" class="small" style="margin-top:10px"></div><p class="err"></p>',
    '<button class="btn btn-line" data-close>Cancel</button><button class="btn" id="shgo" disabled>Add shots</button>');
  var rows = [];
  $("#shpaste").addEventListener("input", function () {
    rows = rowsToShots(textToRows($("#shpaste").value));
    $("#shprev").innerHTML = rows.length ? "<b>" + rows.length + " shot" + (rows.length === 1 ? "" : "s") + " ready</b><ul class=\"rows\">" + rows.slice(0, 6).map(function (r) { return '<li style="padding:6px 0"><div class="grow"><b>' + esc(r.shot || "") + "</b> " + esc(r.description) + '<div class="muted">' + esc(shotSpecs(r).join(" · ")) + "</div></div></li>"; }).join("") + "</ul>" + (rows.length > 6 ? '<p class="muted">…and ' + (rows.length - 6) + " more</p>" : "") : "";
    $("#shgo").disabled = !rows.length; $("#shgo").textContent = rows.length ? "Add " + rows.length + " shot" + (rows.length === 1 ? "" : "s") : "Add shots";
  });
  $("#shgo").addEventListener("click", async function (e) {
    var l = jobShots(j), start = l.length ? l[l.length - 1].pos + 1 : 1, day = V.shotDay && V.shotDay !== "all" ? V.shotDay : null;
    await run(async function () { q(await sb.from("shots").insert(rows.map(function (r, i) { return Object.assign({ company_id: S.cid, job_id: j.id, pos: start + i, shoot_day: day }, r); }))); closeDrawer(); await refresh(); toast(rows.length + " shots added"); }, e.target).catch(function () { });
  });
}
function printShots(j) {
  var days = jobDayList(j), day = V.shotDay && V.shotDay !== "all" ? V.shotDay : null, list = jobShots(j).filter(function (x) { return !day || !x.shoot_day || x.shoot_day === day; });
  var cols = [["", ""], ["shot", "Shot"], ["scene", "Sc"], ["description", "Description"], ["size", "Size"], ["angle", "Angle"], ["movement", "Move"], ["lens", "Lens"], ["camera", "Cam"], ["fps", "FPS"], ["est_mins", "Mins"]];
  var html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(j.title) + ' shot list</title><style>body{font:12px/1.4 Inter,Arial,sans-serif;margin:24px;color:#101010}h1{font-size:20px;margin:0}p{margin:2px 0 14px;color:#555}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #ddd;padding:6px 5px;text-align:left;vertical-align:top}th{font-size:10px;text-transform:uppercase;color:#555}td.b{width:16px}td.b i{display:inline-block;width:13px;height:13px;border:1.5px solid #101010;border-radius:3px;text-align:center;line-height:12px;font-style:normal}.n{color:#555;font-size:11px}</style></head><body>' +
    "<h1>" + esc(j.title) + " · shot list</h1><p>" + esc(day ? dayLabel(day) : dates(j.start_date, j.end_date)) + (j.location ? " · " + esc(j.location) : "") + " · " + list.length + " shots</p><table><thead><tr>" + cols.map(function (c) { return "<th>" + c[1] + "</th>"; }).join("") + "</tr></thead><tbody>" +
    list.map(function (x) { return '<tr><td class="b"><i>' + (x.done ? "✓" : "") + "</i></td>" + cols.slice(1).map(function (c) { return "<td>" + esc(x[c[0]] == null ? "" : x[c[0]]) + (c[0] === "description" && x.notes ? '<div class="n">' + esc(x.notes) + "</div>" : "") + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></body></html>";
  var w = window.open("", "_blank"); if (!w) { toast("Allow pop-ups to print the shot list", true); return; }
  w.document.write(html); w.document.close(); setTimeout(function () { w.focus(); w.print(); }, 300);
}

function callsheetHTML(j) {
  var s = (S.sheets || []).find(function (x) { return x.job_id === j.id; }), bk = bookedOn(j);
  var def = s || Object.assign({ shoot_date: j.start_date, location: j.location }, (((S.templates || []).find(function (t) { return t.kind === "callsheet"; }) || {}).data) || {});
  var rec = s ? (S.recips || []).filter(function (x) { return x.sheet_id === s.id; }) : [];
  var status = function (cid) {
    var x = rec.find(function (r) { return r.crew_id === cid; });
    if (!x || !x.sent_at) return pill("queued", "Not sent");
    if ((x.confirmed_version || 0) >= s.version) return pill("confirmed", "Confirmed ✓");
    if (x.viewed_at) return pill("maybe", "Opened");
    return pill("asked", "Sent");
  };
  var conf = s ? bk.filter(function (a) { var x = rec.find(function (r) { return r.crew_id === a.crew_id; }); return x && (x.confirmed_version || 0) >= s.version; }).length : 0;
  return '<div class="cols"><section class="card"><div class="card-h"><h2>Call sheet</h2>' + (s && s.version ? '<span class="small muted">Version ' + s.version + ", sent " + esc(ago(s.sent_at)) + "</span>" : "") + '</div><div class="card-b"><form id="csf" novalidate><div class="f">' +
    CS_FIELDS.map(function (f) { var val = def[f[0]] || ""; return '<label class="' + (f[2] === "textarea" || f[0] === "address" ? "full" : "") + '">' + esc(f[1]) + (f[2] === "textarea" ? '<textarea name="' + f[0] + '" placeholder="' + esc(f[3] || "") + '">' + esc(val) + "</textarea>" : '<input name="' + f[0] + '" type="' + f[2] + '" value="' + esc(val) + '" placeholder="' + esc(f[3] || "") + '">') + "</label>"; }).join("") +
    '</div><p class="err"></p><div class="toolbar" style="margin:0"><button class="btn btn-line" data-mode="save">Save</button><button class="btn" data-mode="send"' + (bk.length ? "" : " disabled") + ">" + (s && s.version ? "Save and send update" : "Save and send to " + bk.length + " booked") + '</button><button type="button" class="btn btn-ghost btn-sm" data-act="cs-tpl">Save as my default</button></div></form></div></section>' +
    '<section class="card"><div class="card-h"><h2>Who\'s got it</h2>' + (s && s.version ? '<span class="small muted">' + conf + " of " + bk.length + " confirmed</span>" : "") + '</div><div class="card-b">' +
    (bk.length ? '<ul class="rows">' + bk.map(function (a) { var c = byId(S.crew, a.crew_id) || {}, r = byId(S.roles, a.role_id) || {}, x = rec.find(function (z) { return z.crew_id === a.crew_id; }); return "<li>" + av(c.name) + '<div class="grow"><div class="t">' + esc(c.name) + '</div><div class="small muted">' + esc(r.title || "") + "</div></div>" + (x ? '<input class="mini-sel" style="width:76px" data-ct="' + esc(x.id) + '" value="' + esc(x.call_time || "") + '" placeholder="Call" aria-label="Call time for ' + esc(c.name) + '">' : "") + status(a.crew_id) + "</li>"; }).join("") + "</ul>" : '<p class="small muted">Nobody\'s booked yet. Only booked crew get the call sheet.</p>') +
    (s && s.version && conf < bk.length ? '<p><button class="btn btn-sm btn-line" data-act="cs-remind" data-id="' + esc(s.id) + '">Remind people who haven\'t confirmed</button></p>' : "") +
    (s && s.version ? '<p class="small muted">Set someone\'s own call time in the box next to their name, then send an update.</p>' : "") + "</div></section></div>";
}
function bindCallsheet(j) {
  var fm = $("#csf"); if (!fm) return;
  fm.addEventListener("submit", async function (e) {
    e.preventDefault(); var mode = (e.submitter && e.submitter.dataset.mode) || "save";
    var data = {}; CS_FIELDS.forEach(function (f) { var v = fm.elements[f[0]].value.trim(); data[f[0]] = v || null; });
    data.updated_at = new Date().toISOString();
    var s = (S.sheets || []).find(function (x) { return x.job_id === j.id; });
    await run(async function () {
      var sid = s ? s.id : null;
      if (s) q(await sb.from("call_sheets").update(data).eq("id", s.id));
      else sid = q(await sb.from("call_sheets").insert(Object.assign({ company_id: S.cid, job_id: j.id }, data)).select().single()).id;
      var n = mode === "send" ? q(await sb.rpc("callsheet_send", { p_sheet: sid, p_only_unconfirmed: false })) : null;
      await refresh(); toast(mode === "send" ? "Call sheet sent to " + n + (n === 1 ? " person" : " people") : "Saved");
    }, e.submitter).catch(function () { });
  });
  $("#page").querySelectorAll("[data-ct]").forEach(function (inp) {
    inp.addEventListener("change", async function () { await run(async function () { q(await sb.from("call_sheet_recipients").update({ call_time: inp.value.trim() || null }).eq("id", inp.dataset.ct)); toast("Call time saved. Send an update to let them know"); }).catch(function () { }); });
  });
}

/* --- urgent call-out --- */
function urgentForm(r) {
  var job = byId(S.jobs, r.job_id) || {}, norm = function (s) { return String(s || "").toLowerCase().trim(); };
  var fits = function (c) { var x = norm(c.role), t = norm(r.title); return !!x && !!t && (x.indexOf(t) > -1 || t.indexOf(x) > -1); };
  var asked = S.asks.filter(function (a) { return a.role_id === r.id && ["asked", "maybe", "confirmed", "declined"].indexOf(a.status) > -1; }).map(function (a) { return a.crew_id; });
  var onJob = S.asks.filter(function (a) { return a.job_id === job.id && a.status === "confirmed"; }).map(function (a) { return a.crew_id; });
  var ok = S.crew.filter(function (c) { return asked.indexOf(c.id) < 0 && onJob.indexOf(c.id) < 0 && !awayOn(c.id, job) && !clashes(c.id, job).some(function (o) { return o.ask.status === "confirmed"; }); })
    .sort(function (a, b) { return (fits(b) - fits(a)) || String(a.name).localeCompare(b.name); });
  openDrawer("Urgent call-out: " + r.title,
    '<p style="margin-top:0">Holdsy emails everyone you tick <b>at the same time</b>. The first to say yes gets it and everyone else is told it\'s filled.</p>' +
    (ok.length ? '<p><button type="button" class="link" id="uall">Tick everyone who does this role</button></p><ul class="rows" id="ulist">' + ok.map(function (c) { return '<li><label class="inline grow" style="margin:0;cursor:pointer"><input type="checkbox" value="' + esc(c.id) + '"' + (fits(c) ? ' data-fit="1"' : "") + ">" + av(c.name) + '<span class="grow"><b>' + esc(c.name) + '</b><br><span class="small muted">' + esc([c.role, c.town, c.day_rate != null ? money(c.day_rate, cur()) + "/day" : ""].filter(Boolean).join(" · ")) + "</span></span></label></li>"; }).join("") + "</ul>" : '<div class="empty">Everyone free on these dates has already been asked.</div>') +
    '<p class="small muted">People booked elsewhere or away those dates aren\'t shown.</p><p class="err"></p>',
    '<button class="btn btn-line" data-close>Cancel</button><button class="btn btn-ora" id="ugo" disabled>Ask now</button>');
  var ul = $("#ulist"), go2 = $("#ugo"); if (!ul) return;
  var upd = function () { var n = ul.querySelectorAll("input:checked").length; go2.disabled = !n; go2.textContent = n ? "Ask " + n + " now" : "Ask now"; };
  ul.addEventListener("change", upd);
  $("#uall").addEventListener("click", function () { ul.querySelectorAll("input[data-fit]").forEach(function (i) { i.checked = true; }); upd(); });
  go2.addEventListener("click", async function () {
    var ids = Array.prototype.map.call(ul.querySelectorAll("input:checked"), function (i) { return i.value; });
    await run(async function () { var n = q(await sb.rpc("urgent_callout", { p_role: r.id, p_crew: ids })); closeDrawer(); await refresh(); toast("Asked " + n + " at once. First yes gets it"); }, go2).catch(function () { });
  });
}

/* --- templates --- */
function saveJobTemplate(j) {
  var rs = S.roles.filter(function (r) { return r.job_id === j.id; });
  openDrawer("Save as a template", '<form id="tf" novalidate><label>Template name<input name="name" maxlength="120" value="' + esc(j.title) + '"></label><p class="small muted">Saves the location, notes, how Holdsy asks, and these roles: ' + esc(rs.map(function (r) { return r.title; }).join(", ") || "none yet") + ". Dates and crew aren't saved.</p><p class=\"err\"></p></form>",
    '<button class="btn btn-line" data-close>Cancel</button><button class="btn" type="submit" form="tf">Save template</button>');
  $("#tf").addEventListener("submit", async function (e) {
    e.preventDefault(); var nm = e.target.elements.name.value.trim(); if (!nm) return;
    await run(async function () { q(await sb.from("templates").insert({ company_id: S.cid, kind: "job", name: nm, data: { location: j.location, notes: j.notes, chase: j.chase_after_hours, giveup: j.give_up_after_hours, auto: j.auto_next, release: j.release_when_full, roles: rs.map(function (r) { return { title: r.title, positions: r.positions, day_rate: r.day_rate }; }), creator: CR.on() ? CR.templateExtras(j) : undefined } })); closeDrawer(); await refresh(); toast("Template saved. Use it from + New job"); }, document.querySelector('[form="tf"]')).catch(function () { });
  });
}
function memoTemplateForm(t) {
  t = t || { data: {} };
  openDrawer(t.id ? "Edit deal memo wording" : "New deal memo wording",
    '<form id="mtf" novalidate><label>Name<input name="name" maxlength="120" value="' + esc(t.name || "") + '" placeholder="e.g. Commercial crew deal memo"></label><label>Title they see<input name="title" maxlength="200" value="' + esc(t.data.title || "Deal memo") + '"></label>' +
    '<label>Wording<textarea name="body" style="min-height:320px">' + esc(t.data.body || memoDefault()) + "</textarea></label>" +
    '<p class="small muted">These fill in automatically: {crew_name} {role} {job} {dates} {days} {location} {day_rate} {total} {company}</p><p class="err"></p></form>',
    (t.id ? '<button class="btn btn-ghost danger" data-act="tpl-del" data-id="' + esc(t.id) + '">Delete</button>' : "") + '<button class="btn btn-line" data-close>Cancel</button><button class="btn" type="submit" form="mtf">Save</button>');
  $("#mtf").addEventListener("submit", async function (e) {
    e.preventDefault(); var el = e.target.elements; if (!el.name.value.trim() || !el.body.value.trim()) { e.target.querySelector(".err").textContent = "Add a name and the wording."; return; }
    var row = { name: el.name.value.trim(), data: { title: el.title.value.trim() || "Deal memo", body: el.body.value }, updated_at: new Date().toISOString() };
    await run(async function () { if (t.id) q(await sb.from("templates").update(row).eq("id", t.id)); else q(await sb.from("templates").insert(Object.assign({ company_id: S.cid, kind: "memo" }, row))); closeDrawer(); await refresh(); toast("Saved"); }, document.querySelector('[form="mtf"]')).catch(function () { });
  });
}
function templatesCard() {
  var ts = S.templates || [], jt = ts.filter(function (t) { return t.kind === "job"; }), mt = ts.filter(function (t) { return t.kind === "memo"; }), ct = ts.find(function (t) { return t.kind === "callsheet"; });
  return '<section class="card"><div class="card-h"><h2>Templates</h2></div><div class="card-b">' +
    '<b class="small">Job templates</b>' + (jt.length ? '<ul class="flist">' + jt.map(function (t) { return '<li><span class="grow">' + esc(t.name) + ' <span class="small muted">' + ((t.data.roles || []).length) + " roles</span></span><button class=\"btn btn-ghost btn-sm\" data-act=\"tpl-del\" data-id=\"" + esc(t.id) + '" aria-label="Delete ' + esc(t.name) + '">✕</button></li>'; }).join("") + "</ul>" : '<p class="small muted" style="margin:4px 0 12px">Open a job and press <b>Save as template</b> to reuse its roles and settings.</p>') +
    '<b class="small" style="display:block;margin-top:12px">Deal memo wording</b>' + (mt.length ? '<ul class="flist">' + mt.map(function (t) { return '<li><button class="link grow" style="text-align:left" data-act="tpl-memo" data-id="' + esc(t.id) + '">' + esc(t.name) + "</button></li>"; }).join("") + "</ul>" : '<p class="small muted" style="margin:4px 0 6px">Holdsy\'s standard deal memo is used until you add your own.</p>') + '<button class="btn btn-sm btn-line" data-act="tpl-memo">+ Add deal memo wording</button>' +
    '<b class="small" style="display:block;margin-top:16px">Call sheet defaults</b><p class="small muted" style="margin:4px 0 0">' + (ct ? "Saved. New call sheets start with your usual parking, contacts and notes." : "On a job's call sheet, press <b>Save as my default</b> to reuse your usual details.") + (ct ? ' <button class="link" data-act="tpl-del" data-id="' + esc(ct.id) + '">Clear</button>' : "") + "</p></div></section>";
}

/* --- your data --- */
function dataCard() {
  var own = isOwner();
  return '<section class="card"><div class="card-h"><h2>Your data</h2></div><div class="card-b">' +
    '<p class="small" style="margin-top:0">' + (own ? "Download everything Holdsy holds for " + esc(S.company.name) + ": crew, jobs, bookings, start forms, enquiries, quotes and more." : "Download what Holdsy holds about you.") + "</p>" +
    '<div class="toolbar" style="margin:0 0 16px"><button class="btn btn-sm btn-line" data-act="export-json">Download all data (JSON)</button>' + (own ? '<button class="btn btn-sm btn-line" data-act="export-crew">Crew list (CSV)</button>' : "") + "</div>" +
    (own ? '<p class="small muted" style="margin:0 0 6px">Deleting the company removes all its crew, jobs, files and history for everyone on the team. It can\'t be undone.</p><button class="btn btn-sm btn-ghost danger" data-act="del-company">Delete ' + esc(S.company.name) + "</button>" : "") +
    '<p class="small muted" style="margin:14px 0 6px">Deleting your account removes your login. Companies where you\'re the only person are deleted too.</p><button class="btn btn-sm btn-ghost danger" data-act="del-account">Delete my account</button></div></section>';
}
function download(name, text, type) {
  var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function csvCell(v) { v = v == null ? "" : String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
function exportJSON() {
  var stamp = new Date().toISOString().slice(0, 10), slug = String(S.company.name).toLowerCase().replace(/[^a-z0-9]+/g, "-");
  var out = isOwner() ? { exported_at: new Date().toISOString(), company: S.company, team: S.members, crew: S.crew, availability: S.off, start_forms: S.forms, files: (S.files || []).map(function (f) { return { name: f.name, kind: f.kind, crew_id: f.crew_id, created_at: f.created_at }; }), jobs: S.jobs, roles: S.roles, bookings_and_asks: S.asks, call_sheets: S.sheets, call_sheet_recipients: S.recips, shot_lists: S.shots, deal_memos: S.memos, crew_invoices: S.invoices, templates: S.templates, clients: S.clients, enquiries: S.enquiries, quotes: S.quotes, job_posts: S.posts, applications: (S.apps || []).map(function (x) { var y = Object.assign({}, x); delete y.cv_text; return y; }), activity: S.activity }
    : { exported_at: new Date().toISOString(), you: { email: S.user.email, name: S.member && S.member.name, role: S.member && S.member.role, joined: S.member && S.member.created_at }, company: { name: S.company.name } };
  download("holdsy-" + slug + "-" + stamp + ".json", JSON.stringify(out, null, 2), "application/json");
}
function exportCrewCSV() {
  var cols = ["name", "email", "phone", "role", "town", "day_rate", "notes", "created_at"];
  var rows = [cols.join(",")].concat(S.crew.map(function (c) { return cols.map(function (k) { return csvCell(c[k]); }).join(","); }));
  download("holdsy-crew-" + new Date().toISOString().slice(0, 10) + ".csv", rows.join("\n"), "text/csv");
}
async function clearCompanyStorage(cid) {
  var p = q(await sb.rpc("company_storage_paths", { p_company: cid })) || { docs: [], cvs: [] };
  for (var i = 0; i < p.docs.length; i += 100) await sb.storage.from("docs").remove(p.docs.slice(i, i + 100));
  for (var k = 0; k < p.cvs.length; k += 100) await sb.storage.from("cvs").remove(p.cvs.slice(k, k + 100));
}
function deleteCompanyForm() {
  openDrawer("Delete " + S.company.name, '<p style="margin-top:0">This deletes <b>' + esc(S.company.name) + "</b> for everyone on the team: " + S.crew.length + " crew, " + S.jobs.length + " jobs, all files, start forms, deal memos, enquiries and quotes. It can't be undone.</p><p>Download your data first if you might need it.</p>" +
    '<form id="dcf" novalidate><label>Type the company name to confirm<input name="c" autocomplete="off" placeholder="' + esc(S.company.name) + '"></label><p class="err"></p></form>',
    '<button class="btn btn-line" data-close>Cancel</button><button class="btn" style="background:var(--warn);border-color:var(--warn)" type="submit" form="dcf">Delete for good</button>');
  $("#dcf").addEventListener("submit", async function (e) {
    e.preventDefault(); var v = e.target.elements.c.value, err = e.target.querySelector(".err");
    if (v.trim().toLowerCase() !== String(S.company.name).trim().toLowerCase()) { err.textContent = "That doesn't match the company name."; return; }
    await run(async function () { await clearCompanyStorage(S.cid); q(await sb.rpc("delete_company", { p_company: S.cid, p_confirm: v })); try { localStorage.removeItem("holdsy-company"); } catch (x) { /* storage off */ } closeDrawer(); location.href = "/app.html"; }, document.querySelector('[form="dcf"]')).catch(function () { });
  });
}
function deleteAccountForm() {
  openDrawer("Delete my account", '<p style="margin-top:0">This deletes your login (' + esc(S.user.email) + "). Any company where you're the only person is deleted with everything in it. Companies with other people stay, but you'll be removed.</p><p>If you're the only owner of a company with other people in it, remove them or delete that company first.</p>" +
    '<form id="daf" novalidate><label>Type DELETE to confirm<input name="c" autocomplete="off"></label><p class="err"></p></form>',
    '<button class="btn btn-line" data-close>Cancel</button><button class="btn" style="background:var(--warn);border-color:var(--warn)" type="submit" form="daf">Delete my account</button>');
  $("#daf").addEventListener("submit", async function (e) {
    e.preventDefault(); var v = e.target.elements.c.value, err = e.target.querySelector(".err");
    if (v.trim().toUpperCase() !== "DELETE") { err.textContent = "Type DELETE to confirm."; return; }
    await run(async function () {
      var mine = S.companies.filter(function (c) { return c.role === "owner"; });
      for (var i = 0; i < mine.length; i++) { var mem = q(await sb.from("company_members").select("user_id").eq("company_id", mine[i].id)); if (mem.length === 1) await clearCompanyStorage(mine[i].id); }
      q(await sb.rpc("delete_my_account", { p_confirm: v }));
      try { localStorage.clear(); } catch (x) { /* storage off */ }
      await sb.auth.signOut(); location.href = "/?deleted=1";
    }, document.querySelector('[form="daf"]')).catch(function () { });
  });
}


/* ======================================================================
   Crew invoices (3 Dec 2026)
   ====================================================================== */
var INV_LABEL = { submitted: "To check", queried: "Queried", approved: "Approved", paid: "Paid", void: "Cancelled" };
var INV_CLS = { submitted: "asked", queried: "declined", approved: "maybe", paid: "confirmed", void: "cancelled" };
function invLink(c) { return location.origin + "/invoice.html?t=" + encodeURIComponent(c.avail_token || ""); }
function invOf(crewId, jobId) { return (S.invoices || []).find(function (i) { return i.crew_id === crewId && i.job_id === jobId && i.status !== "void"; }) || null; }
function invMatch(i) {
  if (i.expected == null) return '<span class="chip">No agreed rate</span>';
  var d = Math.round((+i.subtotal - +i.expected) * 100) / 100;
  if (d === 0) return '<span class="chip ok">Matches booking</span>';
  return '<span class="chip ' + (d > 0 ? "warn" : "ok") + '">' + esc(money(Math.abs(d), cur())) + (d > 0 ? " over" : " under") + " agreed</span>";
}
function invDue(i) { var n = daysTo(i.due_date); if (n == null || i.status === "paid") return ""; return n < 0 ? '<span class="chip bad">Overdue ' + -n + "d</span>" : n <= 7 ? '<span class="chip warn">Due in ' + n + "d</span>" : '<span class="small muted">Due ' + esc(dates(i.due_date)) + "</span>"; }
function bankOf(crewId) { var f = formOf(crewId); var d = f && f.data || {}; return d.sort_code && d.account_number ? { name: d.account_name || d.legal_name || "", sort: d.sort_code, acc: d.account_number } : null; }
function viewInvoices(page, title, acts) {
  title.textContent = "Invoices";
  var all = (S.invoices || []).filter(function (i) { return i.status !== "void"; }), tab = V.itab || "submitted";
  var sum = function (st) { return all.filter(function (i) { return i.status === st; }).reduce(function (n, i) { return n + +i.total; }, 0); };
  var cnt = function (st) { return all.filter(function (i) { return i.status === st; }).length; };
  var monthStart = todayStr().slice(0, 8) + "01";
  var paidMonth = all.filter(function (i) { return i.status === "paid" && i.paid_at && i.paid_at.slice(0, 10) >= monthStart; }).reduce(function (n, i) { return n + +i.total; }, 0);
  acts.innerHTML = "";
  var rows = all.filter(function (i) { return i.status === tab; }).sort(function (a, b) { return String(a.due_date || "").localeCompare(String(b.due_date || "")); });
  page.innerHTML = '<div class="stats"><div class="stat' + (cnt("submitted") ? " hl" : "") + '"><b>' + cnt("submitted") + '</b><span>To check · ' + esc(shortMoney(sum("submitted"))) + '</span></div><div class="stat"><b>' + cnt("queried") + '</b><span>Queried, waiting on crew</span></div><div class="stat"><b>' + esc(shortMoney(sum("approved"))) + "</b><span>Approved, to pay (" + cnt("approved") + ')</span></div><div class="stat"><b>' + esc(shortMoney(paidMonth)) + "</b><span>Paid this month</span></div></div>" +
    '<div class="tabs">' + [["submitted", "To check"], ["queried", "Queried"], ["approved", "To pay"], ["paid", "Paid"]].map(function (t) { return '<button data-act="itab" data-p="' + t[0] + '" aria-selected="' + (tab === t[0]) + '">' + t[1] + (cnt(t[0]) && t[0] !== "paid" ? " (" + cnt(t[0]) + ")" : "") + "</button>"; }).join("") + "</div>" +
    (rows.length ? '<section class="card"><div class="card-b" style="padding-top:6px">' +
      (tab === "approved" ? '<div class="toolbar" style="margin:8px 0"><label class="inline" style="margin:0"><input type="checkbox" id="iall" checked> Select all</label><span class="sp"></span>' + (isUS() ? "" : '<button class="btn btn-sm btn-line" data-act="inv-export">Download payment file (CSV)</button>') + '<button class="btn btn-sm" data-act="inv-paid-sel">Mark selected as paid</button></div>' : "") +
      '<table class="tbl"><thead><tr>' + (tab === "approved" ? "<th></th>" : "") + '<th>Crew</th><th>Job</th><th class="hide-m">Invoice</th><th>Total</th><th class="hide-m">Check</th><th class="hide-m">' + (tab === "paid" ? "Paid" : "Due") + "</th></tr></thead><tbody>" +
      rows.map(function (i) { var c = byId(S.crew, i.crew_id) || {}, j = byId(S.jobs, i.job_id) || {}; return '<tr data-act="inv-open" data-id="' + esc(i.id) + '">' + (tab === "approved" ? '<td><input type="checkbox" class="isel" value="' + esc(i.id) + '" checked aria-label="Select ' + esc(c.name) + '"></td>' : "") + "<td><b>" + esc(c.name || "Removed crew") + '</b>' + (tab === "approved" && !isUS() && !bankOf(i.crew_id) ? '<div><span class="chip bad">No bank details</span></div>' : "") + "</td><td>" + esc(j.title || "") + '</td><td class="hide-m">' + esc(i.number || "") + '<div class="small muted">' + esc(dates(i.invoice_date)) + "</div></td><td><b>" + esc(money(i.total, cur())) + '</b></td><td class="hide-m">' + invMatch(i) + '</td><td class="hide-m">' + (tab === "paid" ? esc(dates(String(i.paid_at).slice(0, 10))) : invDue(i)) + "</td></tr>"; }).join("") + "</tbody></table></div></section>"
      : '<div class="card empty"><div class="big">🧾</div><p>' + (tab === "submitted" ? "No invoices waiting to be checked." : tab === "queried" ? "No queried invoices." : tab === "approved" ? "Nothing approved and waiting to be paid." : "No paid invoices yet.") + "</p>" + (all.length ? "" : '<p class="small muted">After a job, open it, go to <b>Paperwork</b> and press <b>Ask for invoices</b>. Crew send them from a link with their agreed rate and days filled in, and they land here.</p>') + "</div>");
  var ia = $("#iall"); if (ia) ia.addEventListener("change", function () { page.querySelectorAll(".isel").forEach(function (x) { x.checked = ia.checked; }); });
  page.querySelectorAll(".isel").forEach(function (x) { x.addEventListener("click", function (e) { e.stopPropagation(); }); });
}
function invoiceView(i) {
  var c = byId(S.crew, i.crew_id) || {}, j = byId(S.jobs, i.job_id) || {}, f = i.file_id ? (S.files || []).find(function (x) { return x.id === i.file_id; }) : null, bk = bankOf(i.crew_id);
  var KL = { fee: "Fee", overtime: "Overtime", kit: w("Kit hire", "Gear rental"), expenses: "Expenses", other: "Other" };
  openDrawer("Invoice from " + (c.name || "crew"),
    '<div class="pw" style="margin:0 0 10px">' + pill(INV_CLS[i.status], INV_LABEL[i.status]) + invMatch(i) + invDue(i) + "</div>" +
    '<p class="small" style="margin:0 0 10px"><b>' + esc(j.title || "") + "</b> · " + esc(dates(j.start_date, j.end_date)) + (i.number ? " · " + esc(i.number) : "") + " · dated " + esc(dates(i.invoice_date)) + "</p>" +
    '<table class="tbl qtbl"><thead><tr><th>Line</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>' + (i.lines || []).map(function (l) { return "<tr><td>" + esc(l.desc) + (l.kind !== "fee" ? ' <span class="chip warn">' + esc(KL[l.kind] || l.kind) + "</span>" : "") + '</td><td class="r">' + esc(l.qty) + '</td><td class="r">' + esc(money(l.rate, cur())) + '</td><td class="r">' + esc(money(l.amount, cur())) + "</td></tr>"; }).join("") + "</tbody></table>" +
    '<div class="qtot"><div><span>Subtotal</span><b>' + esc(money(i.subtotal, cur())) + "</b></div>" + (+i.vat ? "<div><span>" + w("VAT", "Sales tax") + " " + (+i.vat_rate) + "%</span><b>" + esc(money(i.vat, cur())) + "</b></div>" : "") + '<div class="qt"><span>Total</span><b>' + esc(money(i.total, cur())) + "</b></div>" + (i.expected != null ? '<div class="small muted"><span>Agreed for the booking</span><span>' + esc(money(i.expected, cur())) + "</span></div>" : "") + "</div>" +
    (f ? '<p><button class="btn btn-sm btn-line" data-act="file-open" data-id="' + esc(f.id) + '">Their invoice: ' + esc(f.name) + "</button></p>" : "") +
    (isUS() ? '<div class="card" style="margin:12px 0"><div class="card-b" style="padding:12px 14px"><b class="small">Paperwork</b><p class="small" style="margin:4px 0 0">' + (hasW9(c.id) ? '<span class="chip ok">W-9 on file</span>' : '<span class="chip warn">No W-9 yet</span> <button class="link" data-act="sf-send" data-id="' + esc(c.id) + '">Ask for it</button>') + "</p></div></div>" :
    '<div class="card" style="margin:12px 0"><div class="card-b" style="padding:12px 14px"><b class="small">Pay to</b>' + (bk ? '<dl class="kv" style="margin-top:6px"><dt>Name</dt><dd>' + esc(bk.name) + '</dd><dt>Sort code</dt><dd><span class="secret" data-reveal>' + esc(bk.sort.replace(/(\d\d)(\d\d)(\d\d)/, "$1-$2-$3")) + '</span></dd><dt>Account</dt><dd><span class="secret" data-reveal>' + esc(bk.acc) + "</span></dd></dl>" : '<p class="small" style="margin:4px 0 0"><span class="chip bad">No bank details</span> Ask them to fill in their start form. <button class="link" data-act="sf-send" data-id="' + esc(c.id) + '">Send it</button></p>') + "</div></div>") +
    (i.status === "queried" && i.query_note ? '<div class="note"><b>You asked:</b> ' + esc(i.query_note) + "</div>" : "") +
    (i.status === "paid" ? '<p class="small muted">Paid ' + esc(dates(String(i.paid_at).slice(0, 10))) + (i.paid_ref ? " · " + esc(i.paid_ref) : "") + "</p>" : "") +
    (i.approved_by ? '<p class="small muted">Approved by ' + esc(i.approved_by) + " " + esc(ago(i.approved_at)) + "</p>" : "") +
    (["submitted", "approved", "queried"].indexOf(i.status) > -1 ? '<form id="iqf" novalidate hidden><label>What needs changing?<textarea name="note" placeholder="' + w("e.g. Kit hire wasn\'t agreed, please take it off", "e.g. Gear rental wasn\'t agreed, please take it off") + '"></textarea></label><p class="err"></p><button class="btn btn-sm">Send question</button></form>' : "") +
    (i.status === "approved" ? '<form id="ipf" novalidate hidden><label>Payment reference (optional)<input name="ref" placeholder="' + w("e.g. BACS 4 Aug", "e.g. ACH Aug 4") + '"></label><p class="err"></p><button class="btn btn-sm">Mark as paid and tell them</button></form>' : ""),
    (i.status === "submitted" ? '<button class="btn btn-ghost danger" data-act="inv-void" data-id="' + esc(i.id) + '">Cancel invoice</button><button class="btn btn-line" data-act="inv-q" data-id="' + esc(i.id) + '">Query it</button><button class="btn" data-act="inv-set" data-s="approved" data-id="' + esc(i.id) + '">Approve</button>' : "") +
    (i.status === "approved" ? '<button class="btn btn-line" data-act="inv-q" data-id="' + esc(i.id) + '">Query it</button><button class="btn" data-act="inv-p" data-id="' + esc(i.id) + '">Mark as paid</button>' : "") +
    (i.status === "queried" ? '<button class="btn btn-line" data-act="inv-set" data-s="approved" data-id="' + esc(i.id) + '">Approve as it is</button>' : "") +
    (i.status === "paid" ? '<button class="btn btn-line" data-close>Close</button>' : "") + (i.status === "approved" || i.status === "paid" ? xeroBtn("crew", i.id) : ""));
  $("#dbody").addEventListener("click", function (e) { var s = e.target.closest("[data-reveal]"); if (s) s.classList.toggle("on"); });
  var qf = $("#iqf"); if (qf) qf.addEventListener("submit", async function (e) { e.preventDefault(); var n = qf.elements.note.value.trim(); if (n.length < 3) { qf.querySelector(".err").textContent = "Say what needs changing so they can fix it."; return; } await run(async function () { q(await sb.rpc("invoice_set_status", { p_invoice: i.id, p_status: "queried", p_note: n })); closeDrawer(); await refresh(); toast("Question sent to " + (c.name || "them")); }, qf.querySelector(".btn")).catch(function () { }); });
  var pf = $("#ipf"); if (pf) pf.addEventListener("submit", async function (e) { e.preventDefault(); await run(async function () { q(await sb.rpc("invoice_set_status", { p_invoice: i.id, p_status: "paid", p_ref: pf.elements.ref.value.trim() || null })); closeDrawer(); await refresh(); toast("Marked as paid. " + (c.name || "They") + " has been told"); }, pf.querySelector(".btn")).catch(function () { }); });
}
function exportPayments(ids) {
  var rows = [["Payee name", "Sort code", "Account number", "Amount", "Reference"]], missing = 0;
  ids.forEach(function (id) { var i = (S.invoices || []).find(function (x) { return x.id === id; }); if (!i) return; var b = bankOf(i.crew_id), c = byId(S.crew, i.crew_id) || {}; if (!b) { missing++; return; } rows.push([b.name || c.name, b.sort, b.acc, (+i.total).toFixed(2), (i.number || ("Holdsy " + String(i.id).slice(0, 8))).slice(0, 18)]); });
  download("holdsy-payments-" + todayStr() + ".csv", rows.map(function (r) { return r.map(csvCell).join(","); }).join("\n"), "text/csv");
  toast((rows.length - 1) + " payment" + (rows.length === 2 ? "" : "s") + " in the file" + (missing ? ". " + missing + " left out: no bank details" : ""), !!missing);
}

/* ---------- actions ---------- */
document.addEventListener("click", async function (e) {
  if (e.target.closest("[data-close]") || e.target.id === "scrim") { closeDrawer(); return; }
  var ac = document.querySelector("details.acct[open]"); if (ac && (!e.target.closest("details.acct") || e.target.closest(".acct-m button,.acct-m a"))) ac.removeAttribute("open");
  var g = e.target.closest("[data-go]"); if (g && !e.target.closest("button[data-act]")) { if (g.getAttribute("data-ctab")) V.ctab = g.getAttribute("data-ctab"); go(g.getAttribute("data-go")); return; }
  var au = e.target.closest("[data-auth]"); if (au) { authView(au.getAttribute("data-auth")); return; }
  var b = e.target.closest("[data-act]"); if (!b) return;
  var a = b.getAttribute("data-act"), id = b.getAttribute("data-id");
  try {
    if (await CR.act(a, id, b)) return;
    if (await theatreAct(a, id, b)) return;
    if (a === "itab") { V.itab = b.getAttribute("data-p"); render(); return; }
    if (a === "inv-open") { invoiceView((S.invoices || []).find(function (x) { return x.id === id; })); return; }
    if (a === "inv-set") { await run(async function () { q(await sb.rpc("invoice_set_status", { p_invoice: id, p_status: b.getAttribute("data-s") })); closeDrawer(); await refresh(); toast("Approved"); }, b).catch(function () { }); return; }
    if (a === "inv-void") { if (!confirm("Cancel this invoice? They can send a new one.")) return; await run(async function () { q(await sb.rpc("invoice_set_status", { p_invoice: id, p_status: "void" })); closeDrawer(); await refresh(); toast("Cancelled"); }, b).catch(function () { }); return; }
    if (a === "inv-q") { var qf0 = $("#iqf"); if (qf0) { qf0.hidden = false; qf0.elements.note.focus(); } return; }
    if (a === "inv-p") { var pf0 = $("#ipf"); if (pf0) { pf0.hidden = false; pf0.elements.ref.focus(); } return; }
    if (a === "inv-req") { await run(async function () { var n1 = q(await sb.rpc("invoice_request", { p_job: id })); await refresh(); toast(n1 ? "Asked " + n1 + " for their invoice" : "Everyone's sent one or was asked today"); }, b).catch(function () { }); return; }
    if (a === "inv-export") { var ids = Array.prototype.map.call(document.querySelectorAll(".isel:checked"), function (x) { return x.value; }); if (!ids.length) { toast("Tick the invoices to pay", true); return; } exportPayments(ids); return; }
    if (a === "inv-paid-sel") {
      var ids2 = Array.prototype.map.call(document.querySelectorAll(".isel:checked"), function (x) { return x.value; }); if (!ids2.length) { toast("Tick the invoices you've paid", true); return; }
      if (!confirm("Mark " + ids2.length + " invoice" + (ids2.length === 1 ? "" : "s") + " as paid? Crew will get an email to say so.")) return;
      var okn = 0; b.disabled = true; for (var pi = 0; pi < ids2.length; pi++) { var rp = await sb.rpc("invoice_set_status", { p_invoice: ids2[pi], p_status: "paid" }); if (!rp.error) okn++; }
      await refresh(); toast(okn + " marked as paid"); return;
    }
    if (a === "jtab") { V.jtab = b.getAttribute("data-p"); render(); return; }
    if (a === "post-stage") { var pj = byId(S.jobs, id), pv = b.getAttribute("data-p") || null; if (pj.post_stage === pv) return; await run(async function () { q(await sb.from("jobs").update({ post_stage: pv }).eq("id", pj.id)); pj.post_stage = pv; render(); toast(pv ? "Post is at " + POST_LABEL[pv] : "Post set to not started"); }, b); return; }
    if (a === "ver-add") { versionForm(byId(S.jobs, id)); return; }
    if (a === "ver-status") { var vv = byId(S.versions, id), ns = b.getAttribute("data-p"); await run(async function () { q(await sb.from("post_versions").update(ns === "review" ? { status: "review", decided_by: null, decided_at: null, client_note: null } : { status: ns, decided_by: (S.member && S.member.name ? S.member.name + " (marked in Holdsy)" : "Marked in Holdsy"), decided_at: new Date().toISOString() }).eq("id", vv.id)); await refresh(); }, b); return; }
    if (a === "ver-del") { if (!confirm("Delete this version? Your client won't see it any more.")) return; await run(async function () { q(await sb.from("post_versions").delete().eq("id", id)); await refresh(); }, b); return; }
    if (a === "post-copy") { copyText(postLink(byId(S.jobs, id)), "Editor link copied"); return; }
    if (a === "post-reset") { if (!confirm("Make a new editor link? The old one stops working.")) return; await run(async function () { q(await sb.from("jobs").update({ post_token: crypto.randomUUID() }).eq("id", id)); await refresh(); toast("New editor link made"); }, b); return; }
    if (a === "client-link") { copyText(portalUrl(byId(S.clients, id)), "Client link copied"); return; }
    if (a === "shot-add") { shotForm(byId(S.jobs, id)); return; }
    if (a === "shot-paste") { shotPasteForm(byId(S.jobs, id)); return; }
    if (a === "shot-print") { printShots(byId(S.jobs, id)); return; }
    if (a === "task-tick") { await taskTick(id); return; }
    if (a === "task-edit") { var te = byId(S.tasks, id); if (te) taskForm(te); return; }
    if (a === "task-del") { if (!confirm("Delete this task?")) return; await run(async function () { q(await sb.from("job_tasks").delete().eq("id", id)); closeDrawer(); await refresh(); }, b); return; }
    if (a === "task-up" || a === "task-down") { var tm = byId(S.tasks, id), tl2 = stageTasks(byId(S.jobs, tm.job_id), tm.stage), ti = tl2.indexOf(tm), to = tl2[a === "task-up" ? ti - 1 : ti + 1]; if (!to) return;
      var ta = tm.pos, tb = to.pos; if (ta === tb) { tb = ta + (a === "task-up" ? -1 : 1); } tm.pos = tb; to.pos = ta; render();
      await run(async function () { q(await sb.from("job_tasks").update({ pos: tb }).eq("id", tm.id)); q(await sb.from("job_tasks").update({ pos: ta }).eq("id", to.id)); }, b).catch(function () { refresh(); }); return; }
    if (a === "task-seed") { await run(async function () { var n = q(await sb.rpc("job_tasks_seed", { p_job: id })); await refresh(); toast(n ? n + " tasks added" : "This job already has tasks"); }, b).catch(function () { }); return; }
    if (a === "task-defs") { taskDefsForm(); return; }
    if (a === "task-defs-reset") { if (!confirm("Go back to Holdsy's starter list for new jobs?")) return; await run(async function () { q(await sb.from("task_defaults").delete().eq("company_id", S.cid)); closeDrawer(); await refresh(); toast("New jobs will use Holdsy's starter list"); }, b); return; }
    if (a === "shot-edit") { var se = byId(S.shots, id); if (se) shotForm(byId(S.jobs, se.job_id), se); return; }
    if (a === "shot-tick") { var st0 = byId(S.shots, id); if (!st0) return; var nv = !st0.done; st0.done = nv; st0.done_by = nv ? (S.member && S.member.name) || null : null; st0.done_at = nv ? new Date().toISOString() : null; render();
      var rt = await sb.from("shots").update({ done: nv }).eq("id", id).select().single(); if (rt.error) { st0.done = !nv; render(); toast("Couldn't save that tick. Check your signal and try again.", true); } else { Object.assign(st0, rt.data); render(); } return; }
    if (a === "shot-up" || a === "shot-down") { var sm = byId(S.shots, id), sj = byId(S.jobs, sm.job_id), sl = jobShots(sj), si = sl.indexOf(sm), so = sl[a === "shot-up" ? si - 1 : si + 1]; if (!so) return;
      var pa = sm.pos, pb = so.pos; if (pa === pb) { pb = pa + (a === "shot-up" ? -1 : 1); } sm.pos = pb; so.pos = pa; render();
      await run(async function () { q(await sb.from("shots").update({ pos: pb }).eq("id", sm.id)); q(await sb.from("shots").update({ pos: pa }).eq("id", so.id)); }, b).catch(function () { refresh(); }); return; }
    if (a === "shot-del") { if (!confirm("Delete this shot?")) return; await run(async function () { q(await sb.from("shots").delete().eq("id", id)); closeDrawer(); await refresh(); }, b); return; }
    if (a === "sf-view") { formView(byId(S.crew, id)); return; }
    if (a === "rtw-open") { rtwView(byId(S.crew, id)); return; }
    if (a === "rtw-code") { await run(async function () { rtwView(byId(S.crew, id), q(await sb.rpc("rtw_share_code", { p_crew: id }))); }, b).catch(function () { }); return; }
    if (a === "rtw-void") { var rk = byId(S.rtw || [], id); if (!rk || !confirm("Mark this check as recorded by mistake? It stays in the history, crossed out.")) return; await run(async function () { q(await sb.rpc("rtw_void_check", { p_id: id })); await refresh(); rtwView(byId(S.crew, rk.crew_id)); toast("Marked as a mistake"); }, b).catch(function () { }); return; }
    if (a === "sf-send") { await run(async function () { q(await sb.rpc("send_start_form", { p_crew: id })); await refresh(); toast("Start form sent"); }, b).catch(function () { }); return; }
    if (a === "sf-copy") { var sc = byId(S.crew, id); try { await navigator.clipboard.writeText(formLink(sc)); toast("Link copied"); } catch (x) { prompt("Copy this link", formLink(sc)); } return; }
    if ((a === "sf-send-job" || a === "avail-all-go") && S.emailOk === false) { flashEmailBanner(); toast("Confirm your email first so crew replies reach you.", true); return; }
    if (a === "verify-resend") {
      b.disabled = true;
      try { var rr = q(await sb.rpc("resend_email_check")); if (rr === "confirmed") { S.emailOk = true; render(); toast("Your email is already confirmed"); return; } toast("Sent to " + rr + ". Check your junk folder too."); }
      catch (x) { toast(friendly(x), true); }
      setTimeout(function () { b.disabled = false; }, 60000); return;
    }
    if (a === "sf-send-job") {
      var jj = byId(S.jobs, id), need = bookedOn(jj).filter(function (k) { var f = formOf(k.crew_id); return !f || !f.submitted_at; }), sent = 0, skip = 0;
      b.disabled = true;
      for (var si = 0; si < need.length; si++) { var rs0 = await sb.rpc("send_start_form", { p_crew: need[si].crew_id }); if (rs0.error) skip++; else sent++; }
      await refresh(); toast(sent + " start form" + (sent === 1 ? "" : "s") + " sent" + (skip ? ", " + skip + " already sent today" : "")); return;
    }
    if (a === "file-open") { var fo = (S.files || []).find(function (x) { return x.id === id; }); if (fo) await openFile(fo); return; }
    if (a === "file-del") {
      var fd = (S.files || []).find(function (x) { return x.id === id; }); if (!fd) return;
      if (!confirm("Delete " + fd.name + "? This can't be undone.")) return;
      await run(async function () { if (fd.bucket === "docs") await sb.storage.from("docs").remove([fd.path]); q(await sb.from("files").delete().eq("id", fd.id)); await refresh(); if (fd.crew_id) crewForm(byId(S.crew, fd.crew_id)); toast("Deleted"); }, b).catch(function () { }); return;
    }
    if (a === "memo-new") { memoForm(id, b.getAttribute("data-job") || V.id); return; }
    if (a === "memo-open") { memoView((S.memos || []).find(function (m) { return m.id === id; })); return; }
    if (a === "memo-send") { await run(async function () { q(await sb.rpc("memo_send", { p_memo: id })); closeDrawer(); await refresh(); toast("Sent"); }, b).catch(function () { }); return; }
    if (a === "memo-void") { if (!confirm("Withdraw this? They won't be able to sign it.")) return; await run(async function () { q(await sb.rpc("memo_void", { p_memo: id })); closeDrawer(); await refresh(); toast("Withdrawn"); }, b).catch(function () { }); return; }
    if (a === "memo-del") { await run(async function () { q(await sb.from("memos").delete().eq("id", id)); closeDrawer(); await refresh(); toast("Deleted"); }, b).catch(function () { }); return; }
    if (a === "rtw-check") { await run(async function () { q(await sb.rpc("mark_rtw_checked", { p_crew: id, p_checked: b.getAttribute("data-v") === "1" })); await refresh(); formView(byId(S.crew, id)); }, b).catch(function () { }); return; }
    if (a === "cs-remind") { await run(async function () { var n0 = q(await sb.rpc("callsheet_send", { p_sheet: id, p_only_unconfirmed: true })); await refresh(); toast("Reminded " + n0); }, b).catch(function () { }); return; }
    if (a === "cs-tpl") {
      var fm0 = $("#csf"), dd = {}; ["call_time", "address", "parking", "hospital", "contacts", "notes"].forEach(function (k) { var v0 = fm0.elements[k].value.trim(); if (v0) dd[k] = v0; });
      var ex = (S.templates || []).find(function (t) { return t.kind === "callsheet"; });
      await run(async function () { if (ex) q(await sb.from("templates").update({ data: dd, updated_at: new Date().toISOString() }).eq("id", ex.id)); else q(await sb.from("templates").insert({ company_id: S.cid, kind: "callsheet", name: "Default", data: dd })); await refresh(); toast("Saved as your call sheet default"); }, b).catch(function () { }); return;
    }
    if (a === "urgent") { urgentForm(byId(S.roles, id)); return; }
    if (a === "save-tpl") { saveJobTemplate(byId(S.jobs, id)); return; }
    if (a === "tpl-del") { if (!confirm("Delete this template?")) return; await run(async function () { q(await sb.from("templates").delete().eq("id", id)); closeDrawer(); await refresh(); toast("Deleted"); }, b).catch(function () { }); return; }
    if (a === "tpl-memo") { memoTemplateForm(id ? (S.templates || []).find(function (t) { return t.id === id; }) : null); return; }
    if (a === "export-json") { exportJSON(); return; }
    if (a === "export-crew") { exportCrewCSV(); return; }
    if (a === "del-company") { deleteCompanyForm(); return; }
    if (a === "del-account") { deleteAccountForm(); return; }
    if (a === "avail-send") { await run(async function () { q(await sb.rpc("send_avail_link", { p_crew: id })); toast("Link sent"); }, b).catch(function () { }); return; }
    if (a === "avail-copy") { var cc = byId(S.crew, id); try { await navigator.clipboard.writeText(availLink(cc)); toast("Link copied"); } catch (x) { prompt("Copy this link", availLink(cc)); } return; }
    if (a === "avail-all") { availAllForm(); return; }
    if (a === "avail-all-go") {
      var list = Array.prototype.map.call(document.querySelectorAll("#avlist .avsel:checked"), function (x) { return x.value; }), ok = 0, fail = 0; if (!list.length) return; b.disabled = true; b.textContent = "Sending…";
      for (var i = 0; i < list.length; i++) { var r0 = await sb.rpc("send_avail_link", { p_crew: list[i] }); if (r0.error) fail++; else ok++; }
      closeDrawer(); toast(ok + " link" + (ok === 1 ? "" : "s") + " sent" + (fail ? ", " + fail + " skipped" : "")); return;
    }
    if (a === "pwa-install") { if (await pwaInstall()) toast("Holdsy is on your home screen"); return; }
    if (a === "mascot-demo") { mascotDemo(); return; }
    if (a === "mascot-toggle") { var mo = !mascotOn(); mascotSet(mo); render(); if (mo) mascot({ pose: "big-win", title: "Celebrations on", msg: "I'll pop up when you win work, get paid or get fully crewed." }); else toast("Celebrations off on this device"); return; }
    if (a === "push-on") { await run(async function () { await pushOn(); await fillPushBox(); toast("Notifications on"); }, b).catch(function () { }); return; }
    if (a === "push-off") { await run(async function () { await pushOff(); await fillPushBox(); toast("Notifications off on this device"); }, b).catch(function () { }); return; }
    if (a === "push-test") { await run(async function () { var r1 = await pushTest(); toast(r1 === "wait" ? "Hang on a few seconds and try again" : "Test sent. It should pop up in a moment"); }, b).catch(function () { }); return; }
    if (a === "signout") { try { await pushOff(); } catch (x) { } await sb.auth.signOut(); location.href = "/app.html"; }
    else if (a === "new-job") jobForm();
    else if (a === "edit-job") jobForm(byId(S.jobs, id));
    else if (a === "new-post") postForm(null, b.getAttribute("data-role") || "");
    else if (a === "open-post") openPost(byId(S.posts, id));
    else if (a === "edit-post") { var ep = byId(S.posts, id); postForm(ep, ep.role_id || ""); }
    else if (a === "share-post") sharePost(byId(S.posts, id));
    else if (a === "ig-image") await igImage(byId(S.posts, id));
    else if (a === "close-post" || a === "reopen-post") { await run(async function () { q(await sb.from("job_posts").update({ status: a === "close-post" ? "closed" : "open" }).eq("id", id)); await refresh(); openPost(byId(S.posts, id)); toast(a === "close-post" ? "Applications closed" : "Reopened"); }, b); }
    else if (a === "del-post") { if (!confirm("Delete this post and its applications?")) return; await run(async function () { q(await sb.from("job_posts").delete().eq("id", id)); closeDrawer(); await refresh(); toast("Post deleted"); }, b); }
    else if (a === "app-sort") { V.appSort = b.getAttribute("data-s"); openPost(byId(S.posts, id)); }
    else if (a === "open-cv") await openCv(id);
    else if (a === "app-add") { var ap = byId(S.apps, id); await run(function () { return appAdd(ap, b.getAttribute("data-ask") === "1"); }, b); }
    else if (a === "app-st") { var st = b.getAttribute("data-st"), ax = byId(S.apps, id); await run(async function () { q(await sb.from("applications").update({ status: st }).eq("id", id)); await refresh(); openPost(byId(S.posts, ax.post_id)); }, b); }
    else if (a === "cal-reset") { if (confirm("Make a new calendar link? The old one stops working, so anyone using it will need the new one.")) await run(async function () { q(await sb.from("companies").update({ cal_token: crypto.randomUUID() }).eq("id", S.cid)); await refresh(); toast("New calendar link made"); }, b); }
    else if (a === "xero-connect") await run(async function () { var r = await sb.functions.invoke("holdsy-xero", { body: { action: "connect", company_id: S.cid } }); if (r.error || !r.data || !r.data.url) throw new Error((r.data && r.data.error) || await fnError(r) || "Couldn't reach Xero. Try again in a minute."); location.href = r.data.url; }, b);
    else if (a === "xero-off") { if (confirm("Disconnect Xero? Invoices already sent to Xero stay there.")) await run(async function () { var r = await sb.functions.invoke("holdsy-xero", { body: { action: "disconnect", company_id: S.cid } }); if (r.error) throw new Error(await fnError(r) || "Couldn't disconnect. Try again."); S.xero = null; await xeroStatus(); render(); toast("Xero disconnected"); }, b); }
    else if (a === "xero-push") await run(async function () { var r = await sb.functions.invoke("holdsy-xero", { body: { action: "push", company_id: S.cid, kind: b.dataset.k, id: b.dataset.id } }); if (r.error || !r.data || r.data.error) throw new Error((r.data && r.data.error) || await fnError(r) || "Couldn't send it to Xero."); toast("Sent to Xero as a draft. Check the account codes there, then approve it."); }, b);
    else if (a === "pay-connect") await run(async function () { var r = await sb.functions.invoke("holdsy-pay", { body: { action: "connect", company_id: S.cid } }); if (r.error || !r.data || !r.data.url) throw new Error((r.data && r.data.error) || "Couldn't reach Stripe. Try again in a minute."); location.href = r.data.url; }, b);
    else if (a === "pay-check") await run(async function () { await payStatus(); await refresh(); toast(S.company.stripe_account_ready ? "You're all set to take card payments" : "Stripe still needs a few details. Press Finish setting up."); }, b);
    else if (a === "quote-job") quoteToJob(byId(S.quotes, id));
    else if (a === "chase-quote") chaseQuote(byId(S.quotes, id));
    else if (a === "job-invoice") invoiceForJob(byId(S.jobs, id));
    else if (a === "new-cinv") cinvForm(null, {});
    else if (a === "edit-cinv") cinvForm(byId(S.cinv, id));
    else if (a === "share-cinv") shareInvoice(byId(S.cinv, id));
    else if (a === "chase-cinv") shareInvoice(byId(S.cinv, id), true);
    else if (a === "paid-cinv") await setCinvStatus(id, "paid", b);
    else if (a === "unpaid-cinv") await setCinvStatus(id, "sent", b);
    else if (a === "void-cinv") { if (confirm("Cancel this invoice? It will disappear from their portal.")) await setCinvStatus(id, "void", b); }
    else if (a === "del-cinv") { if (confirm("Delete this draft invoice?")) await run(async function () { q(await sb.from("client_invoices").delete().eq("id", id)); closeDrawer(); await refresh(); toast("Deleted"); }, b); }
    else if (a === "edit-job") jobForm(byId(S.jobs, id));
    else if (a === "ctab") { V.ctab = b.getAttribute("data-t"); render(); }
    else if (a === "share-form") shareFormDrawer();
    else if (a === "connect-tab") shareFormDrawer(b.getAttribute("data-t"));
    else if (a === "copy") copyText(b.getAttribute("data-text"));
    else if (a === "new-client") clientForm(null);
    else if (a === "edit-client") clientForm(byId(S.clients, id));
    else if (a === "copy-portal") { e.stopPropagation(); copyText(portalUrl(byId(S.clients, id)), "Portal link copied"); }
    else if (a === "del-client") { var dc = byId(S.clients, id); if (!confirm("Delete " + dc.name + " and all their quotes?")) return; await run(async function () { q(await sb.from("clients").delete().eq("id", id)); closeDrawer(); await refresh(); toast("Client deleted"); }, b); }
    else if (a === "new-quote") quoteForm(null, { client_id: b.getAttribute("data-client") || "" });
    else if (a === "edit-quote") quoteForm(byId(S.quotes, id));
    else if (a === "share-quote") shareQuote(byId(S.quotes, id));
    else if (a === "del-quote") { if (!confirm("Delete this draft quote?")) return; await run(async function () { q(await sb.from("quotes").delete().eq("id", id)); closeDrawer(); await refresh(); toast("Quote deleted"); }, b); }
    else if (a === "withdraw-quote") { if (!confirm("Withdraw this quote? Your client won't be able to accept it.")) return; await run(async function () { q(await sb.from("quotes").update({ status: "withdrawn" }).eq("id", id)); closeDrawer(); await refresh(); toast("Quote withdrawn"); }, b); }
    else if (a === "new-enq") enquiryForm();
    else if (a === "del-enq") { if (!confirm("Delete this enquiry?")) return; await run(async function () { q(await sb.from("enquiries").delete().eq("id", id)); await refresh(); }, b); }
    else if (a === "enq-client") { var en = byId(S.enquiries, id); await run(function () { return enquiryToClient(en, function (c) { toast(c.name + " added as a client"); }); }, b); }
    else if (a === "enq-quote") { var eq = byId(S.enquiries, id); await run(function () { return enquiryToClient(eq, function (c) { quoteForm(null, { client_id: c.id, enquiry_id: eq.id, title: [eq.project_type, eq.dates].filter(Boolean).join(", ") }); }); }, b); }
    else if (a === "ov-period") { V.period = b.getAttribute("data-p"); render(); }
    else if (a === "jobs-f") { V.jobsF = b.getAttribute("data-f"); render(); }
    else if (a === "del-job") { var jj = byId(S.jobs, id); if (!confirm("Delete \"" + jj.title + "\" and everything on it? Crew won't be told.")) return; await run(async function () { q(await sb.from("jobs").delete().eq("id", id)); closeDrawer(); go("jobs"); await refresh(); toast("Job deleted"); }, b); }
    else if (a === "start-job") { if (!confirm("Start asking crew? Holdsy will email the first person on each role's list now.")) return; await run(async function () { q(await sb.rpc("start_job", { p_job: id })); await refresh(); toast("Live. Holdsy will start asking within a minute."); }, b); }
    else if (a === "pause-job") await run(async function () { q(await sb.from("jobs").update({ status: "draft" }).eq("id", id)); await refresh(); toast("Paused. Nobody new will be asked or chased."); }, b);
    else if (a === "reopen-job") await run(async function () { q(await sb.from("jobs").update({ status: "draft" }).eq("id", id)); await refresh(); }, b);
    else if (a === "add-role") roleForm(id);
    else if (a === "edit-role") { var rr = byId(S.roles, id); roleForm(rr.job_id, rr); }
    else if (a === "del-role") { if (!confirm("Delete this role and its list?")) return; await run(async function () { q(await sb.from("job_roles").delete().eq("id", id)); closeDrawer(); await refresh(); }, b); }
    else if (a === "add-ask") addAskForm(byId(S.roles, id));
    else if (a === "del-ask") await run(async function () { q(await sb.from("asks").delete().eq("id", id)); await refresh(); }, b);
    else if (a === "rank") await run(function () { return moveRank(byId(S.asks, id), +b.getAttribute("data-d")); }, b);
    else if (a === "ask-now") await run(async function () { q(await sb.rpc("send_ask", { p_ask: id })); await refresh(); toast("Asked. The email goes out within a minute."); }, b);
    else if (a === "decide") { var ok = b.getAttribute("data-ok") === "1"; await run(async function () { q(await sb.rpc("hirer_decide", { p_ask: id, p_accept: ok })); await refresh(); toast(ok ? "Booked. They'll get a confirmation email." : "Passed. Holdsy will ask the next person."); }, b); }
    else if (a === "add-crew") crewForm(null);
    else if (a === "edit-crew") crewForm(byId(S.crew, id));
    else if (a === "del-crew") { var cc = byId(S.crew, id); if (!confirm("Remove " + cc.name + " from your crew list? They'll also come off any job lists.")) return; await run(async function () { q(await sb.from("crew").delete().eq("id", id)); closeDrawer(); await refresh(); toast("Removed"); }, b); }
    else if (a === "import") importForm();
    else if (a === "import-clients") clientImportForm();
    else if (a === "add-me") { await run(async function () { var nm = (S.member && S.member.name) || (S.user.user_metadata && S.user.user_metadata.name) || S.user.email.split("@")[0]; q(await sb.from("crew").insert({ company_id: S.cid, name: nm, email: S.user.email, role: "Test (me)", notes: "Added to try Holdsy on myself" })); await refresh(); toast("You're on your crew list. Ask yourself for a test role."); }, b).catch(function () { }); }
    else if (a === "admin-reload") { ADMIN.at = 0; TRAFFIC.at = 0; render(); }
    else if (a === "traffic-days") { TRAFFIC.days = +b.getAttribute("data-days") || 30; TRAFFIC.data = null; TRAFFIC.at = 0; adminRender($("#page")); }
    else if (a === "hide-checklist") { try { localStorage.setItem("holdsy-checklist-" + S.cid, "hidden"); } catch (x) { /* storage off */ } render(); toast("Hidden. It's in Settings if you want it back."); }
    else if (a === "show-checklist") { try { localStorage.removeItem("holdsy-checklist-" + S.cid); } catch (x) { /* storage off */ } go("today"); }
    else if (a === "tips") { await run(async function () { q(await sb.rpc("set_tips", { p_company: S.cid, p_off: !S.company.tips_off })); await refresh(); toast(S.company.tips_off ? "Tips emails off" : "Tips emails on"); }, b).catch(function () { }); }
    else if (a === "invite") inviteForm();
    else if (a === "mkt") { await run(async function () { S.mkt = !!q(await sb.rpc("set_marketing", { p_opt: !S.mkt, p_source: "settings" })); render(); toast(S.mkt ? "You'll get the occasional Holdsy update" : "You won't get Holdsy updates"); }, b); }
    else if (a === "give-export") { await run(async function () { var rows = q(await sb.rpc("admin_giveaway_entries")) || []; if (!rows.length) { toast("No giveaway entries yet"); return; } var F = { under_20: "Under 20", "20_100": "20-100", "100_plus": "100+" }; var csv = "Entered,Name,Role,Email,Company,Website,Creators a year,Books crew by,Other,Most annoying part,Mobbr listing,Holdsy updates,Status\n" + rows.map(function (r) { return [r.created_at ? r.created_at.slice(0, 16).replace("T", " ") : "", r.name, r.role, r.email, r.company_name, r.website, F[r.freelancers_per_year] || r.freelancers_per_year, (r.booking_methods || []).join("; "), r.booking_other, r.pain_point, r.list_on_crewandco ? "Yes" : "No", r.marketing_opt_in ? "Yes" : "No", r.status].map(csvCell).join(","); }).join("\n"); var a2 = document.createElement("a"); a2.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a2.download = "holdsy-giveaway-entries.csv"; a2.click(); toast(rows.length + " entr" + (rows.length === 1 ? "y" : "ies") + " exported"); }, b); }
    else if (a === "mkt-export") { await run(async function () { var rows = q(await sb.rpc("admin_marketing_list")) || []; if (!rows.length) { toast("Nobody has signed up for updates yet"); return; } var csv = "Email,Name,Company,Source,Agreed on\n" + rows.map(function (r) { return [r.email, r.name, r.company_name, r.source, r.consent_at ? r.consent_at.slice(0, 10) : ""].map(csvCell).join(","); }).join("\n"); var a2 = document.createElement("a"); a2.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a2.download = "holdsy-marketing-list.csv"; a2.click(); toast(rows.length + " contact" + (rows.length === 1 ? "" : "s") + " exported"); }, b); }
    else if (a === "card-go") { var cp = (document.querySelector("[name=cplan]:checked") || {}).value || "production"; try { await billingGo("checkout", cp, b, "signup"); } catch (x) { var er = document.querySelector(".box .err"); if (er) er.textContent = friendly(x); } }
    else if (a === "bill-int") { setWantedInterval(b.getAttribute("data-int")); render(); }
    else if (a === "billing-checkout" && b.getAttribute("data-int")) { setWantedInterval(b.getAttribute("data-int")); await billingGo("checkout", b.getAttribute("data-plan"), b); }
    else if (a === "billing-checkout" || a === "billing-portal") { await billingGo(a === "billing-portal" ? "portal" : "checkout", b.getAttribute("data-plan"), b); }
    else if (a === "set-plan") { var np = b.getAttribute("data-plan"); if (!confirm("Switch to " + PLANS[np].name + "?")) return; await run(async function () { q(await sb.rpc("set_plan", { p_company: S.cid, p_plan: np })); await refresh(); toast("You're now trying " + PLANS[np].name); }, b); }
    else if (a === "view-as") { try { var vv = b.getAttribute("data-plan"); if (vv) localStorage.setItem("holdsy-view-as", vv); else localStorage.removeItem("holdsy-view-as"); } catch (x) { /* storage off */ } render(); toast(b.getAttribute("data-plan") ? "Previewing " + PLANS[b.getAttribute("data-plan")].name : "Back to your real plan"); }
    else if (a === "cancel-invite") await run(async function () { q(await sb.from("invites").delete().eq("id", id)); await refresh(); }, b);
    else if (a === "remove-member") { var m = S.members.find(function (x) { return x.user_id === id; }); if (!confirm("Remove " + (m.name || m.email) + " from the team?")) return; await run(async function () { q(await sb.from("company_members").delete().eq("company_id", S.cid).eq("user_id", id)); await refresh(); toast("Removed"); }, b); }
  } catch (x) { /* shown by run() */ }
});
document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeDrawer(); });

/* ---------- help centre ---------- */
// Searchable articles + "Message us". (An AI assistant is deployed as the holdsy-support function and
// can be switched back on later by adding an ANTHROPIC_API_KEY and restoring the chat panel.)
var H = { view: "home", q: "", id: "", cat: "" };
function helpMount() {
  if (document.getElementById("helpbtn")) return;
  var b = document.createElement("button"); b.id = "helpbtn"; b.type = "button"; b.setAttribute("aria-label", "Help"); b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 014.8.8c0 1.7-2.3 2.2-2.3 3.7M12 17h.01"/></svg><span>Help</span>';
  var p = document.createElement("section"); p.id = "helppanel"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "Holdsy help");
  p.innerHTML = '<div class="hp-h"><button type="button" class="btn btn-ghost btn-sm" data-help="back" id="hpback" aria-label="Back">←</button><span class="brand" style="padding:0;font-size:16px"><i style="width:24px;height:24px"></i>holdsy help</span><span class="sp"></span><button type="button" class="btn btn-ghost btn-sm" data-help="close" aria-label="Close">✕</button></div>' +
    '<div class="hp-s"><input id="hpq" type="search" placeholder="Search help, e.g. import from Excel" aria-label="Search help" autocomplete="off"></div>' +
    '<div class="hp-b" id="hpbody"></div>' +
    '<div class="hp-x"><span class="small muted">Still stuck?</span><button type="button" class="link" data-help="contact">Message us</button></div>';
  document.body.appendChild(b); document.body.appendChild(p);
  b.addEventListener("click", function () { helpToggle(true); });
  p.addEventListener("click", function (e) {
    var a = e.target.closest("[data-help]"); if (!a) return; var k = a.getAttribute("data-help");
    if (k === "close") helpToggle(false);
    else if (k === "back") { H.view = H.view === "article" && H.q ? "search" : "home"; if (H.view === "home") { H.q = ""; $("#hpq").value = ""; } helpDraw(); }
    else if (k === "open") { H.view = "article"; H.id = a.getAttribute("data-id"); helpDraw(); }
    else if (k === "contact") { H.view = "contact"; helpDraw(); }
  });
  $("#hpq").addEventListener("input", function (e) { H.q = e.target.value; H.view = H.q.trim() ? "search" : "home"; helpDraw(); });
  helpDraw();
}
function helpToggle(on) {
  var p = document.getElementById("helppanel"); if (!p) return;
  p.classList.toggle("on", on); document.getElementById("helpbtn").classList.toggle("hide", on);
  if (on) { helpDraw(); setTimeout(function () { var i = document.getElementById("hpq"); if (i && window.innerWidth > 820 && H.view !== "contact") i.focus(); }, 50); }
}
function helpLink(a) { return '<button type="button" class="hp-l" data-help="open" data-id="' + a.id + '">' + esc(a.t) + "<span>›</span></button>"; }
function helpDraw() {
  var box = document.getElementById("hpbody"); if (!box) return;
  document.getElementById("hpback").style.visibility = H.view === "home" ? "hidden" : "visible";
  document.querySelector("#helppanel .hp-s").style.display = H.view === "contact" ? "none" : "";
  if (H.view === "article") {
    var a = ARTICLES.find(function (x) { return x.id === H.id; }) || ARTICLES[0];
    var rel = ARTICLES.filter(function (x) { return x.cat === a.cat && x.id !== a.id; }).slice(0, 3);
    box.innerHTML = '<p class="small muted" style="margin:0 0 4px">' + esc(a.cat) + '</p><h3 class="hp-t">' + esc(a.t) + '</h3><div class="hp-a">' + helpMd(a.b) + "</div>" +
      (rel.length ? '<p class="small" style="font-weight:700;margin:18px 0 6px">Related</p>' + rel.map(helpLink).join("") : "");
  } else if (H.view === "search") {
    var res = searchHelp(H.q);
    box.innerHTML = res.length ? res.map(helpLink).join("") : '<div class="empty" style="padding:24px 8px">Nothing matched “' + esc(H.q) + '”.<br>Try other words, or <button class="link" data-help="contact">message us</button>.</div>';
  } else if (H.view === "contact") {
    box.innerHTML = '<h3 class="hp-t">Message the Holdsy team</h3><p class="small muted" style="margin-top:0">We\'ll reply to <b>' + esc(S.user ? S.user.email : "your email") + '</b>, usually within a working day.</p>' +
      '<form id="hpcf"><label>What do you need help with?<textarea name="m" required maxlength="2000" style="min-height:140px" placeholder="Tell us what you were trying to do and what happened."></textarea></label><p class="err"></p><button class="btn" style="width:100%">Send message</button></form>';
    $("#hpcf").addEventListener("submit", async function (e) {
      e.preventDefault(); var m = e.target.elements.m.value.trim(), btn = e.target.querySelector(".btn"); if (!m) return; btn.disabled = true;
      try {
        var r = await sb.functions.invoke("holdsy-support", { body: { action: "escalate", page: V.view, company_id: S.cid || null, note: m, messages: [] } });
        if (r.error) throw r.error;
        box.innerHTML = '<div class="empty" style="padding:30px 10px"><div class="big">✓</div><b>Thanks, we\'ve got your message.</b><br>We\'ll reply to ' + esc(S.user.email) + ".</div>";
      } catch (x) { e.target.querySelector(".err").innerHTML = 'That didn\'t send. Please email <a class="link" href="mailto:hello@holdsy.app">hello@holdsy.app</a>.'; btn.disabled = false; }
    });
    setTimeout(function () { var t = box.querySelector("textarea"); if (t) t.focus(); }, 50);
  } else {
    var tips = { clients: ["enqauto", "quotes", "portal"], today: ["glance", "maybe", "runout"], jobs: ["newjob", "posts", "applicants"], job: ["order", "posts", "maybe"], crew: ["import", "addcrew", "noemail"], team: ["team", "plans"], settings: ["settings", "plans", "privacy"] }[V.view] || ["start", "import", "howasks"];
    box.innerHTML = '<p class="small" style="font-weight:700;margin:0 0 6px">Popular on this page</p>' + tips.map(function (id) { return helpLink(ARTICLES.find(function (x) { return x.id === id; })); }).join("") +
      HELP_CATS.map(function (c) { return '<p class="small" style="font-weight:700;margin:16px 0 6px">' + esc(c) + "</p>" + ARTICLES.filter(function (a) { return a.cat === c; }).map(helpLink).join(""); }).join("");
  }
  box.scrollTop = 0;
}

/* ---------- boot + live refresh ---------- */
// The mascot pops up for wins (new enquiry, quote accepted, paid, fully crewed...). It must never break the app.
function watch() { try { mascotWatch(S, { jobStage: jobStage, cur: cur, daysSince: daysSince }); } catch (e) { console.warn(e); } }
var busy = false;
async function refresh(full) {
  if (busy) return; busy = true;
  try { if (full) await loadCompanies(); if (S.emailOk === false) await loadEmailOk(); await loadAll(); render(); watch(); }
  catch (e) { if (/JWT|session/i.test(String(e && e.message))) location.reload(); else console.warn(e); }
  finally { busy = false; }
}
// The link in Holdsy's own "Confirm your Holdsy email" message: app.html#verify=<token>. Works signed in or out.
async function checkVerifyLink(signedIn) {
  var m = ARRIVED.match(/^#verify=([0-9a-f-]{36})$/i); if (!m) return false;
  ARRIVED = ""; try { history.replaceState(null, "", "/app.html"); } catch (e) { /* old browser */ }
  var res = ""; try { res = q(await sb.rpc("confirm_email_check", { p_token: m[1] })); } catch (e) { res = "error"; }
  var ok = res === "ok", msg = ok ? "Email confirmed. Thanks!" : "That link didn't work. Sign in and use Resend email on the banner.";
  if (signedIn) { S.inviteMsg = msg; S.inviteBad = !ok; S.emailOk = ok || S.emailOk; return false; }
  authView("in", ok ? "Email confirmed. Sign in to carry on." : msg, ok); return true;
}
async function loadEmailOk() {
  try { var r = await sb.rpc("my_email_ok"); S.emailOk = r.error ? true : r.data !== false; } catch (e) { S.emailOk = true; } // not set up yet = don't block anyone
}
function emailBanner() {
  if (S.emailOk !== false || !S.user || viewAs()) return "";
  return '<div class="paywall verify" id="verify-bar"><b>Confirm your email so crew replies reach you.</b> <span class="small">We sent a link to ' + esc(S.user.email) + '. Can\'t see it? Check your junk folder.</span><button class="btn btn-sm" data-act="verify-resend">Resend email</button></div>';
}
function flashEmailBanner() {
  var bar = $("#verify-bar"); if (!bar) { var pg = $("#page"); if (pg) { pg.insertAdjacentHTML("afterbegin", emailBanner()); bar = $("#verify-bar"); } }
  if (!bar) return; closeDrawer(); window.scrollTo({ top: 0, behavior: "smooth" });
  bar.classList.remove("flash"); void bar.offsetWidth; bar.classList.add("flash");
}
async function boot() {
  var s = (await sb.auth.getSession()).data.session;
  if (await checkVerifyLink(!!s)) return;
  if (location.hash === "#reset" && s) { resetView(); return; }
  var su = /^#signup/.test(location.hash); if (su) wantedPlan();
  if (!s) {
    // Came from a confirmation email but no session: link expired, already used, or opened in a different app.
    if (/error_code=|error=/.test(ARRIVED)) { history.replaceState(null, "", "/app.html"); authView("in", /otp_expired|expired/.test(ARRIVED) ? "That link has expired or was already used. If you've confirmed your email, just sign in." : "That link didn't work. If you've confirmed your email, just sign in."); return; }
    if (/type=(signup|email)/.test(ARRIVED)) { history.replaceState(null, "", "/app.html"); authView("in", "Email confirmed. Sign in to carry on.", true); return; }
    authView(pendingInvite() || su ? "up" : "in"); return;
  }
  if (/type=(signup|email)/.test(ARRIVED)) { S.inviteMsg = "Email confirmed. Welcome to Holdsy!"; ARRIVED = ""; }
  if (su) history.replaceState(null, "", "/app.html");
  S.user = s.user;
  await handleInvite();
  await loadCompanies();
  await recordSignupConsent();
  await loadEmailOk();
  if (!S.cid) { onboardView(); return; }
  try { S.mkt = !!q(await sb.rpc("my_marketing")); } catch (x) { S.mkt = false; }
  try { S.foundLeft = +q(await sb.rpc("founding_left")) || 0; } catch (x) { S.foundLeft = 0; }
  await loadAll();
  route();
  helpMount();
  watch();
}
window.addEventListener("hashchange", route);
pwaInit(function () { if (V.view === "settings" && S.company) render(); });
setInterval(function () { if (document.visibilityState === "visible" && S.company && !$("#drawer.on")) refresh(); }, 20000);
document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible" && S.company) refresh(); });
sb.auth.onAuthStateChange(function (ev) { if (ev === "PASSWORD_RECOVERY") resetView(); if (ev === "SIGNED_OUT") { S.company = null; } });
boot().catch(function (e) { app.innerHTML = '<div class="loading">Couldn\'t load Holdsy. ' + esc(friendly(e)) + ' <button class="link" onclick="location.reload()">Try again</button></div>'; });

/* ---------- job journey: enquiry → quote → job → client invoice → paid (5 Dec 2026) ---------- */
var CI_ST = { draft: "Draft", sent: "Sent", viewed: "Viewed", paid: "Paid", void: "Cancelled" };
var CI_PILL = { draft: "draft", sent: "asked", viewed: "maybe", paid: "confirmed", void: "cancelled" };
var JSTAGES = [
  ["enquiry", "New enquiries", "Reply with a quote"],
  ["quoted", "Quoted", "Waiting on the client"],
  ["confirmed", "Confirmed", "Accepted, set up the job"],
  ["crewing", "Crewing", "Booking your crew"],
  ["crewed", "Crewed", "Everyone's booked"],
  ["wrapped", "Wrapped", "Ready to invoice"],
  ["invoiced", "Invoiced", "Waiting to be paid"],
  ["paid", "Paid", "Last 90 days"]
];
function invoiceUrl(x) { return location.origin + "/portal.html?i=" + x.token; }
function daysSince(t) { return t ? Math.floor((Date.now() - new Date(t).getTime()) / 864e5) : 0; }
function jobInvoices(jid) { return (S.cinv || []).filter(function (i) { return i.job_id === jid && i.status !== "void"; }); }
function jobQuotes(jid) { return S.quotes.filter(function (x) { return x.job_id === jid; }); }
function jobValue(j) {
  var acc = jobQuotes(j.id).filter(function (x) { return x.status === "accepted"; });
  if (acc.length) return acc.reduce(function (n, x) { return n + +x.total; }, 0);
  return jobInvoices(j.id).reduce(function (n, x) { return n + +x.total; }, 0);
}
function jobEndDay(j) { return j.end_date || j.start_date || ""; }
function jobEnded(j) { return j.status === "done" || (!!jobEndDay(j) && jobEndDay(j) < todayStr()); }
function rolesFull(j) {
  var rs = S.roles.filter(function (r) { return r.job_id === j.id; }); if (!rs.length) return false;
  return rs.every(function (r) { return r.status === "filled" || S.asks.filter(function (a) { return a.role_id === r.id && a.status === "confirmed"; }).length >= (r.positions || 1); });
}
function jobStage(j) {
  if (j.status === "cancelled") return "cancelled";
  var inv = jobInvoices(j.id);
  if (inv.length && inv.every(function (i) { return i.status === "paid"; })) return "paid";
  if (inv.some(function (i) { return i.status === "sent" || i.status === "viewed"; })) return "invoiced";
  if (jobEnded(j)) return "wrapped";
  return rolesFull(j) ? "crewed" : "crewing";
}
var STAGE_LABEL = {}; JSTAGES.forEach(function (s) { STAGE_LABEL[s[0]] = s[1]; });
function pipelineItems() {
  var out = [], cutoff = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
  S.enquiries.filter(function (e) { return (e.status === "new" || e.status === "contacted") && !S.quotes.some(function (x) { return x.enquiry_id === e.id && x.status !== "draft"; }); }).forEach(function (e) {
    out.push({ stage: "enquiry", t: e.organisation || e.name, s: [e.project_type, e.dates, e.budget].filter(Boolean).join(" · ") || "Came in " + ago(e.created_at), btn: 'data-act="enq-quote" data-id="' + esc(e.id) + '"', b: "Write a quote", warn: daysSince(e.created_at) >= 2 && e.status === "new" ? "Waiting " + daysSince(e.created_at) + " days for a reply" : "" });
  });
  S.quotes.forEach(function (x) {
    var c = byId(S.clients, x.client_id) || {};
    if (x.status === "sent" || x.status === "viewed") {
      var d = daysSince(x.viewed_at || x.sent_at);
      out.push({ stage: "quoted", t: x.title, s: (c.name || "") + " · " + (x.status === "viewed" ? "opened " + ago(x.viewed_at) : "sent " + ago(x.sent_at)), v: +x.total, btn: 'data-act="edit-quote" data-id="' + esc(x.id) + '"', b: d >= 5 ? "Chase" : "Open", warn: d >= 5 ? "No answer for " + d + " days" : "" });
    }
    if (x.status === "accepted" && !x.job_id) out.push({ stage: "confirmed", t: x.title, s: (c.name || "") + " · accepted " + ago(x.decided_at), v: +x.total, btn: 'data-act="quote-job" data-id="' + esc(x.id) + '"', b: "Set up the job" });
  });
  S.jobs.forEach(function (j) {
    var st = jobStage(j); if (st === "cancelled") return;
    if ((st === "wrapped" || st === "paid") && jobEndDay(j) && jobEndDay(j) < cutoff && !jobInvoices(j.id).length) return; // older jobs from before invoicing
    if (st === "paid" && !jobInvoices(j.id).some(function (i) { return (i.paid_at || "") >= cutoff; })) return;
    var c = j.client_id ? byId(S.clients, j.client_id) : null, inv = jobInvoices(j.id).filter(function (i) { return i.status === "sent" || i.status === "viewed"; })[0];
    var it = { stage: st, t: j.title, s: [c ? c.name : "", dates(j.start_date, j.end_date)].filter(Boolean).join(" · "), v: jobValue(j) || null, btn: 'data-go="job/' + esc(j.id) + '"', b: "Open" };
    if (st === "wrapped") { it.btn = 'data-act="job-invoice" data-id="' + esc(j.id) + '"'; it.b = "Invoice client"; }
    if (st === "invoiced" && inv) { it.btn = 'data-act="edit-cinv" data-id="' + esc(inv.id) + '"'; it.b = "Open invoice"; if (inv.due_date && inv.due_date < todayStr()) it.warn = "Overdue since " + dates(inv.due_date); }
    out.push(it);
  });
  return out;
}
function pipelineTab() {
  var items = pipelineItems(), sum = function (st) { return items.filter(function (i) { return st.indexOf(i.stage) > -1; }).reduce(function (n, i) { return n + (+i.v || 0); }, 0); };
  var unpaid = (S.cinv || []).filter(function (i) { return i.status === "sent" || i.status === "viewed"; }).reduce(function (n, i) { return n + +i.total; }, 0);
  var cut = new Date(Date.now() - 90 * 864e5).toISOString(), paid = (S.cinv || []).filter(function (i) { return i.status === "paid" && (i.paid_at || "") >= cut; }).reduce(function (n, i) { return n + +i.total; }, 0);
  var stats = '<div class="stats"><div class="stat"><b>' + esc(shortMoney(sum(["quoted"]))) + '</b><span>Out on quotes</span></div><div class="stat"><b>' + esc(shortMoney(sum(["confirmed", "crewing", "crewed", "wrapped"]))) + '</b><span>Confirmed work</span></div><div class="stat hl"><b>' + esc(shortMoney(unpaid)) + '</b><span>Waiting to be paid</span></div><div class="stat"><b>' + esc(shortMoney(paid)) + "</b><span>Paid, last 90 days</span></div></div>";
  if (!items.length) return stats + '<div class="card empty"><div class="big">🧭</div><p>Every job, from first enquiry to getting paid, shows up here. Get enquiries in, send a quote, and Holdsy moves it along as things happen.</p><div class="toolbar" style="justify-content:center"><button class="btn" data-act="share-form">Get enquiries in</button><button class="btn btn-line" data-act="new-quote">+ New quote</button></div></div>';
  return stats + '<div class="pipe">' + JSTAGES.map(function (s) {
    var its = items.filter(function (i) { return i.stage === s[0]; });
    return '<section class="pcol' + (its.length ? "" : " pcol-empty") + '"><div class="pcol-h"><b>' + esc(s[1]) + '</b><span class="pcount">' + its.length + '</span></div><div class="small muted pcol-s">' + esc(s[2]) + "</div>" +
      its.map(function (i) { return '<div class="pcard' + (i.warn ? " pwarn" : "") + '"><div class="t">' + esc(i.t) + '</div><div class="small muted">' + esc(i.s) + "</div>" + (i.warn ? '<div class="small pw">' + esc(i.warn) + "</div>" : "") + '<div class="pcard-f">' + (i.v ? "<b>" + esc(money(i.v, cur())) + "</b>" : "<span></span>") + '<button class="btn btn-sm' + (i.warn || s[0] === "wrapped" || s[0] === "confirmed" ? "" : " btn-line") + '" ' + i.btn + ">" + esc(i.b) + "</button></div></div>"; }).join("") + "</section>";
  }).join("") + "</div>";
}
// Nudges for Today: quotes with no answer, accepted quotes with no job, wrapped jobs to invoice, overdue invoices.
function moneyNudges() {
  if (!bizOn()) return [];
  var out = [];
  S.quotes.filter(function (x) { return (x.status === "sent" || x.status === "viewed") && daysSince(x.viewed_at || x.sent_at) >= 5; }).slice(0, 3).forEach(function (x) { var c = byId(S.clients, x.client_id) || {}; out.push({ t: "Chase " + (c.name || "your client") + " about " + x.title, s: "Quote #" + x.number + " · " + (x.status === "viewed" ? "opened" : "sent") + " " + daysSince(x.viewed_at || x.sent_at) + " days ago, no answer", b: "Chase", btn: 'data-act="chase-quote" data-id="' + esc(x.id) + '"' }); });
  S.quotes.filter(function (x) { return x.status === "accepted" && !x.job_id; }).slice(0, 3).forEach(function (x) { out.push({ t: x.title + " is confirmed", s: "Quote accepted " + ago(x.decided_at) + ". Set up the job to start booking crew.", b: "Set up the job", btn: 'data-act="quote-job" data-id="' + esc(x.id) + '"' }); });
  var cut = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  S.jobs.filter(function (j) { return jobStage(j) === "wrapped" && j.client_id && jobEndDay(j) >= cut; }).slice(0, 3).forEach(function (j) { out.push({ t: "Invoice " + ((byId(S.clients, j.client_id) || {}).name || "the client") + " for " + j.title, s: "Wrapped " + dates(jobEndDay(j)), b: "Invoice client", btn: 'data-act="job-invoice" data-id="' + esc(j.id) + '"' }); });
  (S.cinv || []).filter(function (i) { return (i.status === "sent" || i.status === "viewed") && i.due_date && i.due_date < todayStr(); }).slice(0, 3).forEach(function (i) { var c = byId(S.clients, i.client_id) || {}; out.push({ t: (c.name || "A client") + " hasn't paid invoice #" + i.number, s: money(i.total, cur()) + " · due " + dates(i.due_date), b: "Chase", btn: 'data-act="chase-cinv" data-id="' + esc(i.id) + '"' }); });
  return out;
}
function mailtoClient(c, subject, body) { return c && c.email ? "mailto:" + c.email + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body) : ""; }
function chaseQuote(x) {
  var c = byId(S.clients, x.client_id) || {}, link = quoteUrl(x), nm = first(c.contact_name || c.name || "") || "there";
  var body = "Hi " + nm + ",\n\nJust checking you got our quote for " + x.title + ". It's here if you need it again:\n" + link + "\n\nHappy to tweak anything, dates, crew or budget. Just reply and let me know.\n\nThanks,\n" + ((S.member && S.member.name) || "") + "\n" + S.company.name;
  var mt = mailtoClient(c, "Re: Quote for " + x.title, body);
  openDrawer("Chase quote #" + x.number, '<p style="margin-top:0">' + esc(c.name || "Your client") + " " + (x.status === "viewed" ? "opened it " + esc(ago(x.viewed_at)) : "hasn't opened it yet") + ". A friendly nudge usually does it.</p><div class=\"note\" style=\"white-space:pre-wrap\">" + esc(body) + '</div><div class="toolbar" style="margin:12px 0 0">' + (mt ? '<a class="btn" href="' + esc(mt) + '">Email ' + esc(c.email) + "</a>" : '<span class="small muted">Add an email for ' + esc(c.name || "this client") + " to send it from here.</span>") + '<button class="btn btn-line" data-act="copy" data-text="' + esc(body) + '">Copy message</button></div>', '<button class="btn" data-close>Done</button>');
}
// Accepted quote → job, with the client, dates from the quote title left to you.
function quoteToJob(x) {
  jobForm({ title: x.title, client_id: x.client_id, _quote: x.id, notes: "" });
}
function jobClientField(j) {
  if (!bizOn() || !S.clients.length) return "";
  return '<label class="full">Client <span class="muted" style="font-weight:400">(optional)</span><select name="client"><option value="">None</option>' + S.clients.map(function (c) { return '<option value="' + esc(c.id) + '"' + (j.client_id === c.id ? " selected" : "") + ">" + esc(c.name) + "</option>"; }).join("") + "</select></label>";
}
// On a job: where it's got to, the client, quotes and invoices.
function jobBizCard(j) {
  if (!bizOn()) return "";
  var c = j.client_id ? byId(S.clients, j.client_id) : null, qs = jobQuotes(j.id), inv = jobInvoices(j.id), st = jobStage(j);
  var steps = ["confirmed", "crewing", "crewed", "wrapped", "invoiced", "paid"], at = steps.indexOf(st);
  var bar = '<ol class="jsteps">' + steps.map(function (s, i) { return '<li class="' + (i < at ? "done" : i === at ? "now" : "") + '">' + esc(STAGE_LABEL[s]) + "</li>"; }).join("") + "</ol>";
  return '<section class="card jbiz"><div class="card-b" style="padding:14px 16px">' + (st !== "cancelled" ? bar : "") +
    '<div class="jbiz-row"><div class="grow small">' + (c ? 'Client: <button class="link" data-act="edit-client" data-id="' + esc(c.id) + '"><b>' + esc(c.name) + "</b></button>" : '<span class="muted">No client linked.</span> <button class="link" data-act="edit-job" data-id="' + esc(j.id) + '">Add one</button>') +
    (qs.length ? " · " + qs.map(function (x) { return '<button class="link" data-act="edit-quote" data-id="' + esc(x.id) + '">Quote #' + x.number + "</button> " + pill(Q_PILL[x.status], Q_ST[x.status]); }).join(" ") : "") +
    (inv.length ? " · " + inv.map(function (i) { return '<button class="link" data-act="edit-cinv" data-id="' + esc(i.id) + '">Invoice #' + i.number + "</button> " + pill(CI_PILL[i.status], CI_ST[i.status]); }).join(" ") : "") + "</div>" +
    (st === "wrapped" || (!inv.length && jobEnded(j)) ? '<button class="btn btn-sm" data-act="job-invoice" data-id="' + esc(j.id) + '">Invoice client</button>' : !inv.length && st !== "cancelled" ? '<button class="btn btn-sm btn-line" data-act="job-invoice" data-id="' + esc(j.id) + '">Invoice client</button>' : "") + "</div></div></section>";
}
function cinvTab() {
  var list = (S.cinv || []);
  if (!list.length) return '<div class="card empty"><div class="big">💷</div><p>No client invoices yet. When a job wraps, invoice the client from the job or the pipeline. They get a link to view it, with your payment details, in their client portal.</p>' + (S.company.payment_details ? "" : '<p class="small muted">Add your payment details in Settings first, so they know how to pay you.</p>') + '<button class="btn" data-act="new-cinv">+ New invoice</button></div>';
  var t = function (st) { return list.filter(function (i) { return st.indexOf(i.status) > -1; }).reduce(function (n, i) { return n + +i.total; }, 0); };
  var over = list.filter(function (i) { return (i.status === "sent" || i.status === "viewed") && i.due_date && i.due_date < todayStr(); });
  return '<div class="stats"><div class="stat hl"><b>' + esc(shortMoney(t(["sent", "viewed"]))) + '</b><span>Waiting to be paid</span></div><div class="stat"><b>' + esc(shortMoney(over.reduce(function (n, i) { return n + +i.total; }, 0))) + '</b><span>Overdue</span></div><div class="stat"><b>' + esc(shortMoney(t(["paid"]))) + '</b><span>Paid</span></div><div class="stat"><b>' + list.filter(function (i) { return i.status === "draft"; }).length + "</b><span>Drafts</span></div></div>" +
    '<section class="card"><div class="card-b" style="padding-top:6px"><table class="tbl"><thead><tr><th>Invoice</th><th class="hide-m">Due</th><th>Total</th><th>Status</th></tr></thead><tbody>' + list.map(function (i) {
      var c = byId(S.clients, i.client_id) || {}, od = (i.status === "sent" || i.status === "viewed") && i.due_date && i.due_date < todayStr();
      return '<tr data-act="edit-cinv" data-id="' + esc(i.id) + '"><td><b>#' + i.number + " " + esc(i.title) + '</b><div class="small muted">' + esc(c.name || "") + '</div></td><td class="hide-m">' + esc(i.due_date ? dates(i.due_date) : "") + "</td><td>" + esc(money(i.total, cur())) + "</td><td>" + (od ? pill("declined", "Overdue") : pill(CI_PILL[i.status], CI_ST[i.status])) + '<div class="small muted">' + esc(i.status === "paid" ? "paid " + ago(i.paid_at) : i.status === "viewed" ? "opened " + ago(i.viewed_at) : i.status === "sent" ? "sent " + ago(i.sent_at) : "") + "</div></td></tr>";
    }).join("") + "</tbody></table></div></section>";
}
// Invoice the client for a job: lines come from the accepted quote if there is one.
function invoiceForJob(j) {
  var acc = jobQuotes(j.id).filter(function (x) { return x.status === "accepted"; })[0];
  cinvForm(null, { client_id: j.client_id || (acc && acc.client_id) || "", job_id: j.id, quote_id: acc ? acc.id : null, title: j.title, items: acc ? acc.items : null, vat_rate: acc ? +acc.vat_rate : null, terms: acc ? acc.terms : null });
}
function cinvForm(x, preset) {
  x = x || {}; preset = preset || {};
  if (!S.clients.length && !x.id) { clientForm(null, function (c) { cinvForm(null, Object.assign({}, preset, { client_id: c.id })); }); toast("Add the client first"); return; }
  var locked = x.status === "paid" || x.status === "void", sentAlready = x.status === "sent" || x.status === "viewed";
  var items = (x.items && x.items.length ? x.items : (preset.items && preset.items.length ? preset.items : [{ desc: "", qty: 1, unit: "day", rate: "" }])).map(function (i) { return { desc: i.desc || "", qty: i.qty == null ? 1 : i.qty, unit: i.unit || "day", rate: i.rate == null ? "" : i.rate }; });
  var clientId = x.client_id || preset.client_id || (S.clients[0] || {}).id || "", vat = x.vat_rate != null ? +x.vat_rate : preset.vat_rate != null ? preset.vat_rate : isUS() ? 0 : 20;
  var due = x.due_date || new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10), jobId = x.job_id || preset.job_id || "";
  var head = x.id ? '<p class="small muted" style="margin-top:-4px">' + pill(CI_PILL[x.status], CI_ST[x.status]) + " " + esc(x.status === "viewed" ? "Opened " + ago(x.viewed_at) : x.status === "sent" ? "Sent " + ago(x.sent_at) + ", not opened yet" : x.status === "paid" ? "Paid " + ago(x.paid_at) : "") + "</p>" : "";
  var payNote = S.company.payment_details ? '<div class="note small" style="white-space:pre-wrap"><b>How they pay you</b> (from Settings)<br>' + esc(S.company.payment_details) + "</div>" : '<div class="note small">Add your bank or payment details in <button type="button" class="link" data-go="settings">Settings</button> so they show on the invoice.</div>';
  openDrawer(x.id ? "Invoice #" + x.number : "New invoice", head + '<form id="cif" novalidate><fieldset style="border:0;padding:0;margin:0"' + (locked ? " disabled" : "") + '><div class="f"><label class="full">Client<select name="client">' + S.clients.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === clientId ? " selected" : "") + ">" + esc(c.name) + "</option>"; }).join("") + '</select></label><label class="full">Invoice title<input name="title" required maxlength="200" value="' + esc(x.title || preset.title || "") + '" placeholder="e.g. Spring campaign, 2-day shoot"></label></div>' +
    '<div style="font-weight:700;font-size:13px;margin:4px 0 6px">Lines</div><div id="ciitems" class="qgrid"></div>' + (locked ? "" : '<button type="button" class="btn btn-sm btn-line" id="ciadd">+ Add a line</button>') + '<div class="qtot" id="citot"></div>' +
    '<div class="f" style="margin-top:12px">' + vatField(vat) + '<label>Payment due<input name="due" type="date" value="' + esc(due) + '"></label>' +
    '<label class="full">Job <span class="muted" style="font-weight:400">(optional)</span><select name="job"><option value="">None</option>' + S.jobs.filter(function (j) { return j.status !== "cancelled" || j.id === jobId; }).map(function (j) { return '<option value="' + esc(j.id) + '"' + (j.id === jobId ? " selected" : "") + ">" + esc(j.title) + "</option>"; }).join("") + "</select></label>" +
    '<label class="full">Notes and terms <span class="muted" style="font-weight:400">(optional)</span><textarea name="terms" placeholder="e.g. Payment within 30 days. Please quote the invoice number.">' + esc(x.terms || preset.terms || "") + "</textarea></label></div></fieldset>" + payNote + '<p class="err"></p></form>',
    (x.id && x.status === "draft" ? '<button class="btn btn-ghost danger" data-act="del-cinv" data-id="' + esc(x.id) + '">Delete</button>' : "") +
    (x.id ? xeroBtn("client", x.id) : "") + (sentAlready ? '<button class="btn btn-ghost danger" data-act="void-cinv" data-id="' + esc(x.id) + '">Cancel invoice</button><button class="btn btn-line" data-act="share-cinv" data-id="' + esc(x.id) + '">Share link</button><button class="btn btn-line" type="submit" form="cif" data-send="0">Save</button><button class="btn" data-act="paid-cinv" data-id="' + esc(x.id) + '">Mark paid</button>' :
      locked ? (x.status === "paid" ? '<button class="btn btn-ghost" data-act="unpaid-cinv" data-id="' + esc(x.id) + '">Mark unpaid</button>' : "") + '<a class="btn btn-line" target="_blank" rel="noopener" href="' + esc(x.id ? invoiceUrl(x) : "#") + '">View as client</a><button class="btn" data-close>Close</button>' :
      '<button class="btn btn-line" type="submit" form="cif" data-send="0">Save draft</button><button class="btn" type="submit" form="cif" data-send="1">Save and send</button>'));
  function draw() {
    $("#ciitems").innerHTML = '<div class="qh"><span>Description</span><span>Qty</span><span>Unit</span><span>Rate</span><span>Amount</span><span></span></div>' + items.map(function (it, i) {
      return '<div class="qr"><input data-i="' + i + '" data-k="desc" value="' + esc(it.desc) + '" placeholder="e.g. Director of Photography" aria-label="Description"><input data-i="' + i + '" data-k="qty" type="number" min="0" step="0.5" value="' + esc(it.qty) + '" aria-label="Quantity"><select data-i="' + i + '" data-k="unit" aria-label="Unit">' + UNITS.map(function (u) { return "<option" + (it.unit === u ? " selected" : "") + ">" + u + "</option>"; }).join("") + '</select><input data-i="' + i + '" data-k="rate" type="number" min="0" step="1" value="' + esc(it.rate) + '" placeholder="' + SYM[cur()] + '" aria-label="Rate"><span class="qa"></span><button type="button" class="btn btn-ghost btn-sm" data-qdel="' + i + '" aria-label="Remove">✕</button></div>';
    }).join("");
    tot();
  }
  function tot() {
    var sub = items.reduce(function (n, it) { return n + (+it.qty || 0) * (+it.rate || 0); }, 0), v = +$("#cif [name=vat]").value, va = Math.round(sub * v) / 100;
    $("#citot").innerHTML = "<div><span>Subtotal</span><b>" + esc(money(sub, cur())) + "</b></div>" + (v ? "<div><span>" + w("VAT", "Sales tax") + " " + v + "%</span><b>" + esc(money(va, cur())) + "</b></div>" : "") + '<div class="qt"><span>Total</span><b>' + esc(money(sub + va, cur())) + "</b></div>";
    document.querySelectorAll("#ciitems .qr").forEach(function (row, i) { var it = items[i]; if (it) row.querySelector(".qa").textContent = money((+it.qty || 0) * (+it.rate || 0), cur()); });
  }
  draw();
  $("#ciitems").addEventListener("input", function (e) { var t = e.target; if (t.dataset.i == null) return; items[+t.dataset.i][t.dataset.k] = t.value; tot(); });
  $("#ciitems").addEventListener("change", function (e) { var t = e.target; if (t.dataset.k === "unit") items[+t.dataset.i].unit = t.value; });
  $("#ciitems").addEventListener("click", function (e) { var b = e.target.closest("[data-qdel]"); if (!b) return; items.splice(+b.dataset.qdel, 1); if (!items.length) items.push({ desc: "", qty: 1, unit: "day", rate: "" }); draw(); });
  if ($("#ciadd")) $("#ciadd").addEventListener("click", function () { items.push({ desc: "", qty: 1, unit: "day", rate: "" }); draw(); });
  $("#cif [name=vat]").addEventListener("change", tot); if (isUS()) $("#cif [name=vat]").addEventListener("input", tot);
  var sendFlag = "0"; document.querySelectorAll('[form="cif"]').forEach(function (b) { b.addEventListener("click", function () { sendFlag = b.getAttribute("data-send"); }); });
  $("#cif").addEventListener("submit", async function (e) {
    e.preventDefault(); var el = e.target.elements, err = e.target.querySelector(".err");
    var clean = items.filter(function (it) { return String(it.desc).trim() || +it.rate; }).map(function (it) { return { desc: String(it.desc).trim(), qty: +it.qty || 0, unit: it.unit, rate: +it.rate || 0 }; });
    if (!el.title.value.trim()) { err.textContent = "Give the invoice a title."; return; }
    if (!clean.length) { err.textContent = "Add at least one line."; return; }
    var send = sendFlag === "1";
    var data = { client_id: el.client.value, title: el.title.value.trim(), items: clean, vat_rate: +el.vat.value, due_date: el.due.value || null, job_id: el.job.value || null, terms: el.terms.value.trim() || null };
    if (!x.id && preset.quote_id) data.quote_id = preset.quote_id;
    if (send && (!x.status || x.status === "draft")) { data.status = "sent"; data.sent_at = new Date().toISOString(); data.issue_date = todayStr(); }
    await run(async function () {
      var row = x.id ? q(await sb.from("client_invoices").update(data).eq("id", x.id).select().single()) : q(await sb.from("client_invoices").insert(Object.assign({ company_id: S.cid }, data)).select().single());
      if (data.job_id && !(byId(S.jobs, data.job_id) || {}).client_id) await sb.from("jobs").update({ client_id: data.client_id }).eq("id", data.job_id);
      await refresh();
      if (send) { var si2 = byId(S.cinv, row.id) || row; shareInvoice(si2); if (!x.status || x.status === "draft") mascot({ pose: "sorted", title: "Invoice sent", msg: money(si2.total, cur()) + " to " + ((byId(S.clients, si2.client_id) || {}).name || "your client") + (si2.due_date ? ", due " + dates(si2.due_date) : "") + ". Now we wait, professionally." }); } else { closeDrawer(); toast(x.id ? "Saved" : "Draft saved"); }
    }, e.target.querySelector("button") || document.querySelector('[form="cif"]')).catch(function () { });
  });
}
function invoiceEmail(x, chase) {
  var c = byId(S.clients, x.client_id) || {}, nm = first(c.contact_name || c.name || "") || "there", link = invoiceUrl(x);
  var body = chase
    ? "Hi " + nm + ",\n\nA quick reminder that invoice #" + x.number + " for " + x.title + " (" + money(x.total, cur()) + ") was due on " + dates(x.due_date) + ". You can see it and our payment details here:\n" + link + "\n\nIf it's already on its way, thank you and please ignore this.\n\nThanks,\n" + ((S.member && S.member.name) || "") + "\n" + S.company.name
    : "Hi " + nm + ",\n\nThanks for working with us on " + x.title + ". Here's invoice #" + x.number + " for " + money(x.total, cur()) + (+x.vat ? w(" inc. VAT", " inc. tax") : "") + (x.due_date ? ", due " + dates(x.due_date) : "") + ":\n" + link + "\n\nOur payment details are on that page. Any questions, just reply.\n\nThanks,\n" + ((S.member && S.member.name) || "") + "\n" + S.company.name;
  return { c: c, body: body, link: link, mt: mailtoClient(c, (chase ? "Reminder: invoice #" : "Invoice #") + x.number + ", " + x.title, body) };
}
function shareInvoice(x, chase) {
  var m = invoiceEmail(x, chase);
  openDrawer((chase ? "Chase invoice #" : "Send invoice #") + x.number, '<p style="margin-top:0">' + (chase ? esc(m.c.name || "Your client") + " hasn't paid yet. A friendly reminder:" : "Your invoice is ready. Send <b>" + esc(m.c.name || "your client") + "</b> this link. It also shows in their client portal, and you'll see here when they open it.") + '</p><div class="note" style="word-break:break-all">' + esc(m.link) + '</div><div class="toolbar" style="margin:12px 0">' + (m.mt ? '<a class="btn" href="' + esc(m.mt) + '">Email it to ' + esc(m.c.email) + "</a>" : "") + '<button class="btn btn-line" data-act="copy" data-text="' + esc(m.link) + '">Copy link</button></div><p class="small muted">When the money lands, open the invoice and press <b>Mark paid</b>.</p>', '<button class="btn" data-close>Done</button>');
}
async function setCinvStatus(id, st, b) {
  await run(async function () { q(await sb.from("client_invoices").update(st === "paid" ? { status: st, paid_via: "manual" } : st === "sent" ? { status: st, paid_via: null } : { status: st }).eq("id", id)); closeDrawer(); await refresh(); toast(st === "paid" ? "Marked paid. Nice one." : st === "void" ? "Invoice cancelled" : "Marked unpaid"); }, b);
}

function clientHistory(c) {
  var js = S.jobs.filter(function (j) { return j.client_id === c.id; }), inv = (S.cinv || []).filter(function (i) { return i.client_id === c.id && i.status !== "void"; });
  var paid = inv.filter(function (i) { return i.status === "paid"; }).reduce(function (n, i) { return n + +i.total; }, 0), owed = inv.filter(function (i) { return i.status === "sent" || i.status === "viewed"; }).reduce(function (n, i) { return n + +i.total; }, 0);
  var enq = S.enquiries.filter(function (e) { return e.client_id === c.id; }).length;
  return '<div class="stats" style="margin:14px 0 4px"><div class="stat"><b>' + js.length + '</b><span>Jobs</span></div><div class="stat hl"><b>' + esc(shortMoney(paid)) + '</b><span>Paid you</span></div><div class="stat"><b>' + esc(shortMoney(owed)) + '</b><span>Owes you</span></div><div class="stat"><b>' + enq + "</b><span>Enquiries</span></div></div>" +
    '<div style="font-weight:700;margin:14px 0 6px">Jobs</div>' + (js.length ? '<ul class="rows">' + js.map(function (j) { var st = jobStage(j); return '<li style="cursor:pointer" data-go="job/' + esc(j.id) + '"><div class="grow">' + esc(j.title) + '<div class="small muted">' + esc(dates(j.start_date, j.end_date)) + "</div></div>" + pill(st === "paid" ? "confirmed" : st === "invoiced" ? "maybe" : st === "cancelled" ? "cancelled" : "asked", st === "cancelled" ? "Cancelled" : STAGE_LABEL[st]) + "</li>"; }).join("") + "</ul>" : '<p class="small muted">None linked yet.</p>') +
    '<div style="font-weight:700;margin:14px 0 6px">Invoices</div>' + (inv.length ? '<ul class="rows">' + inv.map(function (i) { return '<li style="cursor:pointer" data-act="edit-cinv" data-id="' + esc(i.id) + '"><div class="grow">#' + i.number + " " + esc(i.title) + '</div><span class="small">' + esc(money(i.total, cur())) + "</span>" + pill(CI_PILL[i.status], CI_ST[i.status]) + "</li>"; }).join("") + "</ul>" : '<p class="small muted">None yet.</p>');
}

/* ---------- company logo: shown on quotes, invoices, the client portal and job board ---------- */
var LOGO_PREFIX = "/storage/v1/object/public/logos/";
function logoBlock() {
  var c = S.company, own = isOwner();
  return '<div class="logo-set"><div style="font-weight:700;margin-bottom:6px">Logo</div>' +
    '<div class="logo-row"><div class="logo-prev">' + (c.logo_url ? '<img src="' + esc(c.logo_url) + '" alt="Your logo">' : '<span class="small muted">No logo yet</span>') + "</div>" +
    (own ? '<div class="toolbar" style="margin:0"><label class="btn btn-sm btn-line" style="margin:0">' + (c.logo_url ? "Change" : "Upload logo") + '<input type="file" id="logofile" accept="image/png,image/jpeg,image/webp" hidden></label>' + (c.logo_url ? '<button type="button" class="btn btn-sm btn-ghost danger" id="logodel">Remove</button>' : "") + "</div>" : "") +
    '</div><p class="small muted" style="margin:6px 0 0">Shows on your quotes, client invoices, client portal and job board. PNG with a see-through background looks best.</p></div>';
}
/* ---------- brand colour (17 Dec 2026): buttons and header line on quotes, invoices, the client portal and enquiry form ---------- */
var BRAND_SWATCHES = ["#101010", "#1C3019", "#0B5FFF", "#6C2BD9", "#D7261E", "#E8590C", "#0E8A6A", "#C2185B"];
function brandBlock() {
  var c = S.company, own = isOwner(), v = c.brand_color || "";
  if (!("brand_color" in c)) return "";
  return '<div class="brand-set"><div style="font-weight:700;margin-bottom:6px">Brand colour</div>' +
    (own ? '<div class="brand-row"><input type="color" id="brandpick" value="' + esc(v || "#101010") + '" aria-label="Pick your brand colour"><input type="text" id="brandhex" maxlength="7" value="' + esc(v) + '" placeholder="#101010" aria-label="Brand colour as a hex code">' +
      BRAND_SWATCHES.map(function (x) { return '<button type="button" class="swatch" data-sw="' + x + '" aria-label="Use ' + x + '" style="width:24px;height:24px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px var(--line);background:' + x + ';cursor:pointer;padding:0"></button>'; }).join("") + "</div>" : '<p class="small">' + (v ? "<b>" + esc(v) + "</b>" : "Holdsy's standard colours") + "</p>") +
    '<div class="brand-prev" id="brandprev"><span class="small muted">Preview</span><span class="btn btn-sm">Accept quote</span><span class="btn btn-sm btn-line">Download</span></div>' +
    (own ? '<div class="toolbar" style="margin:10px 0 0"><button type="button" class="btn btn-sm" id="brandsave">Save colour</button>' + (v ? '<button type="button" class="btn btn-sm btn-ghost" id="brandreset">Use Holdsy\'s colours</button>' : "") + "</div>" : "") +
    '<p class="small muted" style="margin:6px 0 0">Used for the buttons and header line on your quotes, client invoices, client portal and enquiry form. Text on the buttons switches to black or white so it stays readable.</p></div>';
}
function wireBrand() {
  var pick = $("#brandpick"), hex = $("#brandhex"), prev = $("#brandprev"), save = $("#brandsave"), reset = $("#brandreset");
  if (prev) setBrand(S.company.brand_color || "", prev);
  if (!pick) return;
  function show(v) { if (/^#[0-9a-f]{6}$/i.test(v)) { pick.value = v.toLowerCase(); setBrand(v.toLowerCase(), prev); } }
  pick.addEventListener("input", function () { hex.value = pick.value; show(pick.value); });
  hex.addEventListener("input", function () { var v = hex.value.trim(); if (v && v[0] !== "#") v = "#" + v; show(v); });
  document.querySelectorAll("[data-sw]").forEach(function (b) { b.addEventListener("click", function () { hex.value = b.getAttribute("data-sw"); show(hex.value); }); });
  save.addEventListener("click", async function () {
    var v = hex.value.trim().toLowerCase(); if (v && v[0] !== "#") v = "#" + v;
    if (!/^#[0-9a-f]{6}$/.test(v)) { toast("Pick a colour, or type a code like #1C3019.", true); return; }
    await run(async function () { q(await sb.from("companies").update({ brand_color: v }).eq("id", S.cid)); await refresh(); toast("Brand colour saved. Your quotes and invoices now use it."); }, save).catch(function () { });
  });
  if (reset) reset.addEventListener("click", async function () {
    await run(async function () { q(await sb.from("companies").update({ brand_color: null }).eq("id", S.cid)); await refresh(); toast("Back to Holdsy's colours"); }, reset).catch(function () { });
  });
}
function logoPath(url) { var i = (url || "").indexOf(LOGO_PREFIX); return i > -1 ? url.slice(i + LOGO_PREFIX.length).split("?")[0] : ""; }
// Shrink to fit 800×400 and re-save as PNG: keeps transparency, drops photo metadata, keeps the file small.
async function shrinkLogo(file) {
  var bmp = await createImageBitmap(file), k = Math.min(1, 800 / bmp.width, 400 / bmp.height);
  var cv = document.createElement("canvas"); cv.width = Math.max(1, Math.round(bmp.width * k)); cv.height = Math.max(1, Math.round(bmp.height * k));
  cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
  return await new Promise(function (ok, no) { cv.toBlob(function (b) { b ? ok(b) : no(new Error("Couldn't read that image")); }, "image/png"); });
}
function wireLogo() {
  var f = $("#logofile"), del = $("#logodel");
  if (f) f.addEventListener("change", async function () {
    var file = f.files[0]; if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { toast("Upload a PNG, JPG or WebP image.", true); return; }
    if (file.size > 8 * 1024 * 1024) { toast("That image is over 8MB.", true); return; }
    await run(async function () {
      var blob = await shrinkLogo(file);
      if (blob.size > 1024 * 1024) throw new Error("That logo is still too big after shrinking. Try a simpler image.");
      var path = S.cid + "/logo-" + Math.random().toString(36).slice(2, 12) + ".png", old = logoPath(S.company.logo_url);
      var up = await sb.storage.from("logos").upload(path, blob, { contentType: "image/png", upsert: false }); if (up.error) throw up.error;
      var url = sb.storage.from("logos").getPublicUrl(path).data.publicUrl;
      q(await sb.from("companies").update({ logo_url: url }).eq("id", S.cid));
      if (old) await sb.storage.from("logos").remove([old]);
      await refresh(); toast("Logo saved. It now shows on your quotes and invoices.");
    }).catch(function () { });
  });
  if (del) del.addEventListener("click", async function () {
    if (!confirm("Remove your logo?")) return;
    await run(async function () { var old = logoPath(S.company.logo_url); q(await sb.from("companies").update({ logo_url: null }).eq("id", S.cid)); if (old) await sb.storage.from("logos").remove([old]); await refresh(); toast("Logo removed"); }, del).catch(function () { });
  });
}

/* ---------- calendar feeds (iCal): company and each crew member ---------- */
function calUrl(kind, tok) { return "https://holdsy.app/cal/" + kind + "/" + tok + ".ics"; }
function calButtons(kind, tok) {
  var web = calUrl(kind, tok).replace(/^https:/, "webcal:");
  return '<div class="toolbar" style="margin:8px 0 0"><a class="btn btn-sm" href="' + esc(web) + '">iPhone, Mac or Outlook</a><a class="btn btn-sm btn-line" target="_blank" rel="noopener" href="https://calendar.google.com/calendar/r?cid=' + encodeURIComponent(web) + '">Google Calendar</a><button type="button" class="btn btn-sm btn-ghost" data-act="copy" data-text="' + esc(calUrl(kind, tok)) + '">Copy link</button></div>';
}
function calendarCard() {
  var c = S.company; if (!c || !c.cal_token) return "";
  return '<section class="card"><div class="card-h"><h2>Your calendar</h2></div><div class="card-b"><p class="small" style="margin-top:0">Every job, with who\'s booked and pencilled, in the calendar you already use. It updates on its own every hour or so.</p>' + calButtons("c", c.cal_token) +
    '<p class="small muted" style="margin:10px 0 0">Anyone with this link can see your jobs, so share it only with your team.' + (isOwner() ? ' <button type="button" class="link" data-act="cal-reset">Make a new link</button> if it gets out.' : "") + "</p></div></section>";
}

/* ---------- Xero (17 Dec 2026): connect in Settings, send invoices as drafts ---------- */
// S.xero: null = not checked, { off: true } = not switched on by Holdsy yet, { connected, org }
async function fnError(r) { try { if (r && r.error && r.error.context && r.error.context.json) { var j = await r.error.context.json(); return j && j.error; } } catch (e) { /* no body */ } return ""; }
async function xeroStatus() {
  try { var r = await sb.functions.invoke("holdsy-xero", { body: { action: "status", company_id: S.cid } }); S.xero = r.error ? { off: true } : r.data; } catch (e) { S.xero = { off: true }; }
}
function xeroBtn(kind, id) { return S.xero && S.xero.connected ? '<button class="btn btn-line" data-act="xero-push" data-k="' + kind + '" data-id="' + esc(id) + '">Send to Xero</button>' : ""; }
function xeroCard() {
  if (!S.xero) { xeroStatus().then(function () { if (V.view === "settings") render(); }); return '<section class="card"><div class="card-h"><h2>Xero</h2></div><div class="card-b"><p class="small muted" style="margin:0">Checking…</p></div></section>'; }
  var x = S.xero, own = isOwner(), body;
  if (x.off) body = '<p class="small" style="margin-top:0">Send your client invoices and crew bills to Xero as drafts, ready for your bookkeeper. <b>Coming very soon:</b> we\'re finishing the connection with Xero.</p>';
  else if (x.connected) body = '<p style="margin-top:0"><span class="pill s-confirmed">Connected to ' + esc(x.org || "Xero") + '</span></p><p class="small">Open any client invoice or approved crew invoice and press <b>Send to Xero</b>. It arrives as a draft so your bookkeeper can check the account codes.</p>' + (own ? '<button class="btn btn-sm btn-ghost danger" data-act="xero-off">Disconnect</button>' : "");
  else body = '<p class="small" style="margin-top:0">Send your client invoices and crew bills to Xero as drafts, ready for your bookkeeper. Nothing is approved in Xero without you.</p>' + (own ? '<button class="btn btn-sm" data-act="xero-connect">Connect Xero</button>' : '<p class="small muted">Ask your account owner to connect Xero.</p>');
  return '<section class="card"><div class="card-h"><h2>Xero</h2></div><div class="card-b">' + body + "</div></section>";
}
// Back from Xero sign-in
(function () {
  var m = new URLSearchParams(location.search).get("xero"); if (!m) return;
  history.replaceState(null, "", "/app.html" + location.hash);
  var msg = { done: "Xero connected. Send invoices from the invoice page.", cancelled: "Xero wasn't connected.", expired: "That took too long. Try connecting Xero again.", "no-org": "No Xero organisation found on that login.", failed: "Couldn't connect Xero. Try again." }[m] || "";
  var tries = 0, t = setInterval(async function () { if (!S.cid) { if (++tries > 40) clearInterval(t); return; } clearInterval(t); S.xero = null; await xeroStatus(); render(); if (msg) toast(msg, m !== "done"); }, 500);
})();

/* ---------- card payments on client invoices (Stripe Connect) ---------- */
function payCard() {
  if (!bizOn()) return "";
  var c = S.company, own = isOwner();
  var body = c.stripe_account_ready
    ? '<p style="margin-top:0"><span class="pill s-confirmed">Taking card payments</span></p><p class="small">Your client invoices have a <b>Pay by card</b> button. The money goes straight to your Stripe account, and the invoice marks itself paid. Stripe\'s fee is about 1.5% + 20p on UK cards. Holdsy takes nothing.</p>'
    : c.stripe_account
      ? '<p class="small" style="margin-top:0">Stripe still needs a few details before you can take payments.</p>' + (own ? '<div class="toolbar" style="margin:0"><button class="btn btn-sm" data-act="pay-connect">Finish setting up</button><button class="btn btn-sm btn-line" data-act="pay-check">Check again</button></div>' : "")
      : '<p class="small" style="margin-top:0">Let clients pay invoices by card. The money goes straight to your own Stripe account, and invoices mark themselves paid. Stripe charges about 1.5% + 20p on UK cards. Holdsy takes nothing.</p>' + (own ? '<button class="btn btn-sm" data-act="pay-connect">Connect Stripe</button>' : '<p class="small muted">Ask your account owner to connect Stripe.</p>');
  return '<section class="card"><div class="card-h"><h2>Card payments</h2></div><div class="card-b">' + body + "</div></section>";
}
async function payStatus() { try { await sb.functions.invoke("holdsy-pay", { body: { action: "status", company_id: S.cid } }); } catch (e) { console.warn(e); } }
// Back from Stripe onboarding: check the account and tidy the address bar.
(function () {
  if (new URLSearchParams(location.search).get("stripe") !== "done") return;
  history.replaceState(null, "", "/app.html" + location.hash);
  var tries = 0, t = setInterval(async function () {
    if (!S.cid) { if (++tries > 40) clearInterval(t); return; }
    clearInterval(t); await payStatus(); await refresh(); toast(S.company.stripe_account_ready ? "Stripe connected. Your invoices can now be paid by card." : "Stripe saved. It may need a few more details before payments switch on.");
  }, 500);
})();

/* ---------- dashboards (TV / Film / Theatre) and theatre tools: calls, schedule, tour, deps, certificates (14 Dec 2026) ---------- */
// The dashboard decides wording, the role list and which job tabs show. Owners set it for the company; anyone else
// can switch their own view on this device without changing it for the team.
function dashKey() {
  var k = ""; try { k = localStorage.getItem("holdsy-dash-" + S.cid) || ""; } catch (e) { /* storage off */ }
  return DASHBOARDS.indexOf(k) > -1 ? k : industry(S.company).key;
}
function WD() { return IND().words; }
function dashSwitch() {
  var k = dashKey();
  return '<div class="dashsw" role="tablist" aria-label="Dashboard">' + DASHBOARDS.map(function (d) { var it = industry(d); return '<button type="button" role="tab" data-act="dash" data-k="' + d + '" aria-selected="' + (k === d) + '">' + esc(it.short) + '<span class="dsw-x"> ' + (d === "production" ? "types" : d === "freelance" ? "workspace" : "production") + "</span>" + "</button>"; }).join("") + "</div>";
}
async function setDash(k, btn) {
  if (DASHBOARDS.indexOf(k) < 0) return;
  if (isOwner()) {
    await run(async function () { q(await sb.from("companies").update({ industry: k }).eq("id", S.cid)); try { localStorage.removeItem("holdsy-dash-" + S.cid); } catch (e) { /* storage off */ } await refresh(); }, btn);
  } else {
    try { localStorage.setItem("holdsy-dash-" + S.cid, k); } catch (e) { /* storage off */ }
    render();
  }
  toast(industry(k).label + (k === "production" ? " dashboard" : " dashboard on"));
}

/* --- calls --- */
var CALL_KINDS = [["get_in", "Get-in"], ["fit_up", "Fit-up"], ["focus", "Focus"], ["rehearsal", "Rehearsal"], ["tech", "Tech"], ["dress", "Dress"], ["preview", "Preview"], ["press", "Press night"], ["show", "Show"], ["matinee", "Matinee"], ["get_out", "Get-out"], ["travel", "Travel"], ["other", "Other"]];
var CALL_LABEL = {}; CALL_KINDS.forEach(function (k) { CALL_LABEL[k[0]] = k[1]; });
var CALL_TIMES = { get_in: ["08:00", "17:00"], fit_up: ["09:00", "18:00"], focus: ["09:00", "13:00"], rehearsal: ["10:00", "18:00"], tech: ["10:00", "22:00"], dress: ["13:00", "22:00"], preview: ["18:30", "22:30"], press: ["18:00", "22:30"], show: ["18:30", "22:30"], matinee: ["13:00", "17:30"], get_out: ["22:00", "02:00"], travel: ["09:00", "17:00"], other: ["09:00", "17:00"] };
var CALL_PILL = { get_in: "asked", fit_up: "asked", focus: "asked", rehearsal: "draft", tech: "maybe", dress: "maybe", preview: "live", press: "live", show: "confirmed", matinee: "confirmed", get_out: "declined", travel: "draft", other: "draft" };
function byCall(a, b) { return a.day < b.day ? -1 : a.day > b.day ? 1 : String(a.start_time || "").localeCompare(String(b.start_time || "")); }
function jobCalls(j) { return (S.calls || []).filter(function (c) { return c.job_id === j.id; }).sort(byCall); }
function jobStops(j) { return (S.stops || []).filter(function (s) { return s.job_id === j.id; }).sort(function (a, b) { return String(a.start_date || "9").localeCompare(String(b.start_date || "9")) || (a.created_at < b.created_at ? -1 : 1); }); }
function hm(t) { return t ? String(t).slice(0, 5) : ""; }
function callName(c) { return c.label || CALL_LABEL[c.kind] || "Call"; }
function callTime(c) { return c.start_time ? hm(c.start_time) + (c.end_time ? "–" + hm(c.end_time) : "") : ""; }
function callWhen(c) { return dayLabel(c.day) + (c.start_time ? " " + callTime(c) : ""); }
function stopOf(c) { return c.stop_id ? byId(S.stops || [], c.stop_id) : null; }
// Calls a role is for: its chosen calls, or every call on the job when none are chosen.
function roleCalls(r) {
  var ids = (r && r.call_ids) || [];
  if (ids.length) return (S.calls || []).filter(function (c) { return ids.indexOf(c.id) > -1; }).sort(byCall);
  var j = r ? byId(S.jobs, r.job_id) : null; return j ? jobCalls(j) : [];
}
function kindsSummary(list) {
  var n = {}, order = [];
  list.forEach(function (c) { if (!n[c.kind]) { n[c.kind] = 0; order.push(c.kind); } n[c.kind]++; });
  return order.map(function (k) { return (CALL_LABEL[k] || k) + (n[k] > 1 ? " ×" + n[k] : ""); }).join(", ");
}
function callsSummary(list) {
  if (!list.length) return "";
  var l = list.slice().sort(byCall);
  return kindsSummary(l) + " · " + dates(l[0].day, l[l.length - 1].day);
}
// Days someone actually works on a job: the call days if it has calls, otherwise null (use the job's dates).
function workDays(j) { var d = (S.calls || []).filter(function (c) { return c.job_id === j.id; }).map(function (c) { return c.day; }); return d.length ? d : null; }
function jobSpan(j) {
  var cs = workDays(j); if (cs) { cs = cs.slice().sort(); return { from: cs[0], to: cs[cs.length - 1] }; }
  return j.start_date ? { from: j.start_date, to: j.end_date || j.start_date } : null;
}
// How many people each call needs and has: roles covering the call, booked crew on them, deps waiting.
function callCover(c) {
  var rs = S.roles.filter(function (r) { return r.job_id === c.job_id && (!(r.call_ids || []).length || r.call_ids.indexOf(c.id) > -1); });
  var need = 0, booked = 0;
  rs.forEach(function (r) { need += r.positions; booked += Math.min(r.positions, S.asks.filter(function (a) { return a.role_id === r.id && a.status === "confirmed"; }).length); });
  var deps = (S.deps || []).filter(function (d) { return d.call_id === c.id; });
  return { need: need, booked: booked, roles: rs, deps: deps };
}

/* --- schedule tab --- */
function scheduleHTML(j) {
  var cs = jobCalls(j), stops = jobStops(j);
  var head = '<div class="toolbar" style="margin:0 0 12px"><button class="btn btn-sm' + (cs.length ? " btn-line" : "") + '" data-act="sched-build" data-id="' + esc(j.id) + '">' + (cs.length ? "Add more from a template" : "Build the schedule") + '</button><button class="btn btn-sm btn-line" data-act="call-new" data-id="' + esc(j.id) + '">+ Add a call</button>' + (cs.length ? '<span class="sp"></span><span class="small muted">' + cs.length + " call" + (cs.length === 1 ? "" : "s") + " · " + esc(dates(cs[0].day, cs[cs.length - 1].day)) + "</span>" : "") + "</div>";
  if (!cs.length) return head + '<div class="card empty"><div class="big">🎭</div><p>No calls yet. Build the schedule from get-in to get-out in one go, then book crew for exactly the calls they\'re needed on.</p><button class="btn" data-act="sched-build" data-id="' + esc(j.id) + '">Build the schedule</button></div>';
  var groups = [], last = "";
  cs.forEach(function (c) { var key = c.day; if (key !== last) { groups.push({ day: c.day, calls: [] }); last = key; } groups[groups.length - 1].calls.push(c); });
  return head + '<section class="card"><div class="card-b" style="padding-top:4px"><ul class="rows calls">' + groups.map(function (g) {
    return '<li class="cday"><b>' + esc(dayLabel(g.day)) + "</b></li>" + g.calls.map(function (c) {
      var cv = callCover(c), st = stopOf(c), wait = cv.deps.filter(function (d) { return d.status === "requested"; }).length, ok = cv.deps.filter(function (d) { return d.status === "approved"; }).length;
      var cover = cv.need ? '<span class="chip ' + (cv.booked >= cv.need ? "ok" : cv.booked ? "warn" : "bad") + '">' + cv.booked + "/" + cv.need + " crew</span>" : '<span class="chip">No roles yet</span>';
      return '<li><span class="ctime">' + esc(callTime(c) || "Time TBC") + "</span>" + pill(CALL_PILL[c.kind] || "draft", callName(c)) + '<div class="grow small">' + (st ? "<b>" + esc(st.venue) + "</b>" + (st.town ? ", " + esc(st.town) : "") : "") + (c.notes ? '<div class="muted">' + esc(c.notes) + "</div>" : "") + "</div>" + cover + (wait ? '<span class="chip warn">' + wait + " dep" + (wait === 1 ? "" : "s") + " to approve</span>" : "") + (ok ? '<span class="chip ok">' + ok + " dep" + (ok === 1 ? "" : "s") + "</span>" : "") + '<button class="btn btn-sm btn-ghost" data-act="call-edit" data-id="' + esc(c.id) + '">Edit</button></li>';
    }).join("");
  }).join("") + "</ul></div></section>" +
    (stops.length ? "" : '<p class="small muted">Touring? <button class="link" data-act="jtab" data-p="tour">Add the venues</button> and give each its own calls and local crew.</p>');
}
function callForm(jobId, c, preset) {
  c = c || {}; preset = preset || {};
  var j = byId(S.jobs, jobId || c.job_id) || {}, stops = jobStops(j), kind = c.kind || preset.kind || "show";
  var t = CALL_TIMES[kind] || ["", ""];
  openDrawer(c.id ? "Edit call" : "Add a call",
    '<form id="clf" novalidate><div class="f"><label>Call<select name="kind">' + CALL_KINDS.map(function (k) { return '<option value="' + k[0] + '"' + (k[0] === kind ? " selected" : "") + ">" + esc(k[1]) + "</option>"; }).join("") + '</select></label><label>Date<input name="day" type="date" required value="' + esc(c.day || preset.day || j.start_date || "") + '"></label>' +
    '<label>Starts<input name="start" type="time" value="' + esc(c.id ? hm(c.start_time) : t[0]) + '"></label><label>Ends<input name="end" type="time" value="' + esc(c.id ? hm(c.end_time) : t[1]) + '"></label>' +
    '<label class="full">Name <span class="muted" style="font-weight:400">(optional, e.g. "Tech 2" or "Schools matinee")</span><input name="label" maxlength="120" value="' + esc(c.label) + '"></label>' +
    (stops.length ? '<label class="full">Venue<select name="stop"><option value="">' + esc(j.location || "Home venue") + "</option>" + stops.map(function (s) { return '<option value="' + esc(s.id) + '"' + ((c.stop_id || preset.stop_id) === s.id ? " selected" : "") + ">" + esc(s.venue + (s.town ? ", " + s.town : "")) + "</option>"; }).join("") + "</select></label>" : "") +
    '<label class="full">Notes for crew<textarea name="notes" maxlength="1000" placeholder="e.g. Load in via the scene dock, steel toe caps">' + esc(c.notes) + '</textarea></label></div><p class="small muted">An end time earlier than the start runs past midnight.</p><p class="err"></p></form>',
    (c.id ? '<button class="btn btn-ghost danger" data-act="call-del" data-id="' + esc(c.id) + '">Delete</button>' : "") + '<button class="btn btn-line" data-close>Cancel</button><button class="btn" type="submit" form="clf">Save</button>');
  var f = $("#clf"), touched = !!c.id;
  f.elements.start.addEventListener("input", function () { touched = true; }); f.elements.end.addEventListener("input", function () { touched = true; });
  f.elements.kind.addEventListener("change", function () { if (touched) return; var tt = CALL_TIMES[f.elements.kind.value] || ["", ""]; f.elements.start.value = tt[0]; f.elements.end.value = tt[1]; });
  f.addEventListener("submit", async function (e) {
    e.preventDefault(); var el = f.elements, err = f.querySelector(".err");
    if (!el.day.value) { err.textContent = "Pick a date."; return; }
    var data = { kind: el.kind.value, day: el.day.value, start_time: el.start.value || null, end_time: el.end.value || null, label: el.label.value.trim() || null, notes: el.notes.value.trim() || null };
    if (el.stop) data.stop_id = el.stop.value || null;
    await run(async function () {
      if (c.id) q(await sb.from("job_calls").update(data).eq("id", c.id)); else q(await sb.from("job_calls").insert(Object.assign({ job_id: j.id, company_id: S.cid }, data)));
      closeDrawer(); await refresh(); toast(c.id ? "Call saved" : "Call added");
    }, document.querySelector('[form="clf"]')).catch(function () { });
  });
}

/* --- schedule template: get-in to get-out in one go --- */
var WEEKDAYS = [["1", "Mon"], ["2", "Tue"], ["3", "Wed"], ["4", "Thu"], ["5", "Fri"], ["6", "Sat"], ["0", "Sun"]];
function addDays(s, n) { var p = s.split("-"), d = new Date(+p[0], +p[1] - 1, +p[2] + n); return ymd(d); }
function dow(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]).getDay(); }
function minus1h(t) { if (!t) return ""; var p = t.split(":"), m = (+p[0] * 60 + +p[1] - 60 + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }
function plusH(t, h) { if (!t) return ""; var p = t.split(":"), m = (+p[0] * 60 + +p[1] + h * 60) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }
// Works out the calls from the form. Pure, so it's easy to check.
function planSchedule(o) {
  var out = [], d = o.getIn;
  if (!d || !o.lastShow) return out;
  out.push({ kind: "get_in", day: d, start_time: o.getInTime || "08:00", end_time: "17:00" });
  for (var i = 0; i < o.fitUp; i++) { d = addDays(d, 1); out.push({ kind: "fit_up", day: d, start_time: "09:00", end_time: "18:00", label: o.fitUp > 1 ? "Fit-up " + (i + 1) : null }); }
  if (o.focus) { d = addDays(d, 1); out.push({ kind: "focus", day: d, start_time: "09:00", end_time: "18:00" }); }
  for (i = 0; i < o.tech; i++) { d = addDays(d, 1); out.push({ kind: "tech", day: d, start_time: "10:00", end_time: "22:00", label: o.tech > 1 ? "Tech " + (i + 1) : null }); }
  for (i = 0; i < o.dress; i++) { d = addDays(d, 1); out.push({ kind: "dress", day: d, start_time: "13:00", end_time: "22:00", label: o.dress > 1 ? "Dress " + (i + 1) : null }); }
  var evCall = minus1h(o.showTime || "19:30"), evEnd = plusH(o.showTime || "19:30", 3), matCall = minus1h(o.matTime || "14:30"), matEnd = plusH(o.matTime || "14:30", 3);
  var first = o.firstShow && o.firstShow > d ? o.firstShow : addDays(d, 1), prev = 0, guard = 0;
  for (var day = first; day <= o.lastShow && guard < 400; day = addDays(day, 1), guard++) {
    var wd = String(dow(day));
    if (o.matDays.indexOf(wd) > -1) out.push({ kind: "matinee", day: day, start_time: matCall, end_time: matEnd });
    if (o.showDays.indexOf(wd) > -1) {
      var k = day === o.press ? "press" : prev < o.previews && (!o.press || day < o.press) ? "preview" : "show";
      if (k === "preview") prev++;
      out.push({ kind: k, day: day, start_time: evCall, end_time: evEnd });
    }
  }
  if (o.getOut) out.push({ kind: "get_out", day: o.lastShow, start_time: plusH(o.showTime || "19:30", 3), end_time: "03:00" });
  return out;
}
// Usual roles for a theatre production, each on the calls it normally works.
var STD_ROLES = [
  { key: "stage", title: "Stage Crew", positions: 4, kinds: ["get_in", "fit_up", "get_out"] },
  { key: "lx", title: "Production Electrician", positions: 2, kinds: ["get_in", "fit_up", "focus", "tech"] },
  { key: "show", title: "Show Crew", positions: 2, kinds: ["tech", "dress", "preview", "press", "show", "matinee"] },
  { key: "sound", title: "Sound No.1", positions: 1, kinds: ["tech", "dress", "preview", "press", "show", "matinee"] },
  { key: "dresser", title: "Dresser", positions: 1, kinds: ["dress", "preview", "press", "show", "matinee"] }
];
function schedForm(jobId, stopId) {
  var j = byId(S.jobs, jobId) || {}, stops = jobStops(j), st = stopId ? byId(stops, stopId) : null;
  var start = (st && st.start_date) || (jobCalls(j).length ? "" : j.start_date) || "", end = (st && st.end_date) || (jobCalls(j).length ? "" : j.end_date) || "";
  var chk = function (name, list, on) { return '<div class="wk">' + list.map(function (x) { return '<label class="inline"><input type="checkbox" name="' + name + '" value="' + x[0] + '"' + (on.indexOf(x[0]) > -1 ? " checked" : "") + ">" + x[1] + "</label>"; }).join("") + "</div>"; };
  openDrawer("Build the schedule",
    '<form id="scf" novalidate><p class="muted" style="margin-top:0">Fill in the key dates and Holdsy adds every call from get-in to get-out. You can change any of them afterwards.</p><div class="f">' +
    (stops.length ? '<label class="full">Venue<select name="stop"><option value="">' + esc(j.location || "Home venue") + "</option>" + stops.map(function (s) { return '<option value="' + esc(s.id) + '"' + (stopId === s.id ? " selected" : "") + ">" + esc(s.venue + (s.town ? ", " + s.town : "")) + "</option>"; }).join("") + "</select></label>" : "") +
    '<label>Get-in<input name="getin" type="date" required value="' + esc(start) + '"></label><label>Get-in call<input name="getintime" type="time" value="08:00"></label>' +
    '<label>Fit-up days<input name="fitup" type="number" min="0" max="10" value="1"></label><label>Tech days<input name="tech" type="number" min="0" max="10" value="2"></label>' +
    '<label>Dress rehearsals<input name="dress" type="number" min="0" max="5" value="1"></label><label class="inline" style="align-self:end"><input type="checkbox" name="focus" checked> Focus day</label>' +
    '<label>First performance <span class="muted" style="font-weight:400">(optional)</span><input name="first" type="date"></label><label>Last performance<input name="last" type="date" required value="' + esc(end) + '"></label>' +
    '<label>Previews<input name="previews" type="number" min="0" max="20" value="0"></label><label>Press night <span class="muted" style="font-weight:400">(optional)</span><input name="press" type="date"></label>' +
    '<label>Evening curtain up<input name="showtime" type="time" value="19:30"></label><label>Matinee curtain up<input name="mattime" type="time" value="14:30"></label></div>' +
    '<div class="lbl">Evening shows on</div>' + chk("showdays", WEEKDAYS, ["1", "2", "3", "4", "5", "6"]) +
    '<div class="lbl">Matinees on</div>' + chk("matdays", WEEKDAYS, ["4", "6"]) +
    '<label class="inline"><input type="checkbox" name="getout" checked> Get-out after the last show</label>' +
    '<div class="lbl" style="margin-top:12px">Add the usual roles too <span class="muted" style="font-weight:400">(each booked for the calls it normally works)</span></div><div class="wk">' + STD_ROLES.map(function (r) { return '<label class="inline"><input type="checkbox" name="std" value="' + r.key + '"' + (S.roles.some(function (x) { return x.job_id === j.id && x.title === r.title; }) ? "" : " checked") + ">" + esc(r.title) + " ×" + r.positions + "</label>"; }).join("") + "</div>" +
    '<div id="scprev" class="note" style="margin-top:12px"></div><p class="small muted">Curtain-up times set the call an hour before. Crew calls are 1 hour before curtain up and finish about 3 hours later.</p><p class="err"></p></form>',
    '<button class="btn btn-line" data-close>Cancel</button><button class="btn" type="submit" form="scf">Add calls</button>');
  var f = $("#scf");
  function read() {
    var el = f.elements, vals = function (n) { return Array.prototype.filter.call(f.querySelectorAll('[name="' + n + '"]'), function (x) { return x.checked; }).map(function (x) { return x.value; }); };
    return { getIn: el.getin.value, getInTime: el.getintime.value, fitUp: Math.max(0, Math.min(10, +el.fitup.value || 0)), focus: el.focus.checked, tech: Math.max(0, Math.min(10, +el.tech.value || 0)), dress: Math.max(0, Math.min(5, +el.dress.value || 0)), firstShow: el.first.value, lastShow: el.last.value, previews: Math.max(0, Math.min(20, +el.previews.value || 0)), press: el.press.value, showTime: el.showtime.value, matTime: el.mattime.value, showDays: vals("showdays"), matDays: vals("matdays"), getOut: el.getout.checked, std: vals("std"), stop: el.stop ? el.stop.value : (stopId || "") };
  }
  function preview() {
    var o = read(), p = planSchedule(o), box = $("#scprev");
    if (!o.getIn || !o.lastShow) { box.textContent = "Add the get-in and last performance dates to see the schedule."; return; }
    if (o.lastShow < o.getIn) { box.textContent = "The last performance is before the get-in."; return; }
    var shows = p.filter(function (c) { return ["show", "matinee", "preview", "press"].indexOf(c.kind) > -1; }).length;
    box.innerHTML = "<b>" + p.length + " calls</b>, " + esc(dates(p[0].day, p[p.length - 1].day)) + ": " + esc(kindsSummary(p)) + ". " + shows + " performance" + (shows === 1 ? "" : "s") + ".";
  }
  f.addEventListener("input", preview); f.addEventListener("change", preview); preview();
  f.addEventListener("submit", async function (e) {
    e.preventDefault(); var o = read(), err = f.querySelector(".err");
    if (!o.getIn || !o.lastShow) { err.textContent = "Add the get-in and last performance dates."; return; }
    if (o.lastShow < o.getIn) { err.textContent = "The last performance is before the get-in."; return; }
    var plan = planSchedule(o); if (!plan.length) { err.textContent = "That doesn't make any calls. Check the dates and show days."; return; }
    if (plan.length > 300) { err.textContent = "That's over 300 calls. Split it into shorter runs or tour stops."; return; }
    await run(async function () {
      var rows = q(await sb.from("job_calls").insert(plan.map(function (c) { return Object.assign({ job_id: j.id, company_id: S.cid, stop_id: o.stop || null, label: null }, c); })).select());
      var std = STD_ROLES.filter(function (r) { return o.std.indexOf(r.key) > -1; });
      if (std.length) q(await sb.from("job_roles").insert(std.map(function (r) { return { job_id: j.id, title: r.title, positions: r.positions, call_ids: rows.filter(function (c) { return r.kinds.indexOf(c.kind) > -1; }).map(function (c) { return c.id; }) }; }).filter(function (r) { return r.call_ids.length; })));
      // Keep the job's own dates covering its calls, so lists, calendars and clashes stay right.
      var all = rows.concat(jobCalls(j)).map(function (c) { return c.day; }).sort();
      var upd = {}; if (!j.start_date || all[0] < j.start_date) upd.start_date = all[0]; if (!j.end_date || all[all.length - 1] > j.end_date) upd.end_date = all[all.length - 1];
      if (Object.keys(upd).length) q(await sb.from("jobs").update(upd).eq("id", j.id));
      closeDrawer(); V.jtab = o.stop && V.jtab === "tour" ? "tour" : "schedule"; await refresh(); toast(rows.length + " calls added" + (std.length ? ", with " + std.length + " roles" : "") + ". Now pick who to ask.");
    }, document.querySelector('[form="scf"]')).catch(function () { });
  });
}

/* --- tour --- */
function tourHTML(j) {
  var stops = jobStops(j);
  return '<div class="toolbar" style="margin:0 0 12px"><button class="btn btn-sm" data-act="stop-new" data-id="' + esc(j.id) + '">+ Add a venue</button><span class="sp"></span>' + (stops.length ? '<span class="small muted">' + stops.length + " venue" + (stops.length === 1 ? "" : "s") + "</span>" : "") + "</div>" +
    (stops.length ? stops.map(function (s, i) {
      var cs = jobCalls(j).filter(function (c) { return c.stop_id === s.id; }), local = S.roles.filter(function (r) { return r.job_id === j.id && (r.call_ids || []).length && cs.length && r.call_ids.every(function (id) { return cs.some(function (c) { return c.id === id; }); }); });
      return '<section class="card"><div class="card-h"><h2>' + (i + 1) + ". " + esc(s.venue) + (s.town ? '<span class="muted" style="font-weight:500">, ' + esc(s.town) + "</span>" : "") + '</h2><span class="sp"></span><button class="btn btn-sm btn-ghost" data-act="stop-edit" data-id="' + esc(s.id) + '">Edit</button></div><div class="card-b">' +
        '<div class="small muted">' + esc(dates(s.start_date, s.end_date)) + (s.per_diem != null ? " · per diem " + esc(money(s.per_diem, cur())) : "") + "</div>" + (s.digs ? '<div class="small" style="margin-top:6px"><b>Digs and travel:</b> ' + esc(s.digs) + "</div>" : "") + (s.notes ? '<div class="small" style="white-space:pre-wrap;margin-top:6px">' + esc(s.notes) + "</div>" : "") +
        '<div class="small" style="margin-top:8px">' + (cs.length ? esc(callsSummary(cs)) : '<span class="muted">No calls at this venue yet.</span>') + "</div>" +
        (local.length ? '<div class="chips">' + local.map(function (r) { var st = roleStats(r); return '<span class="chip ' + (st.booked >= r.positions ? "ok" : "warn") + '">Local: ' + esc(r.title) + " " + st.booked + "/" + r.positions + "</span>"; }).join("") + "</div>" : "") +
        '<div class="toolbar" style="margin:10px 0 0"><button class="btn btn-sm btn-line" data-act="sched-build" data-id="' + esc(j.id) + '" data-stop="' + esc(s.id) + '">Build calls here</button>' + (cs.length ? '<button class="btn btn-sm btn-line" data-act="local-crew" data-id="' + esc(s.id) + '">Book local crew</button>' : "") + "</div></div></section>";
    }).join("") : '<div class="card empty"><div class="big">🚌</div><p>Add each venue on the tour with its dates, per diem and digs. Then build calls for each one and book local crew just for those calls.</p><button class="btn" data-act="stop-new" data-id="' + esc(j.id) + '">+ Add a venue</button></div>');
}
function stopForm(jobId, s) {
  s = s || {};
  openDrawer(s.id ? "Edit venue" : "Add a venue",
    '<form id="stf" novalidate><div class="f"><label class="full">Venue<input name="venue" required maxlength="160" value="' + esc(s.venue) + '" placeholder="e.g. Theatre Royal"></label><label class="full">Town or city<input name="town" maxlength="120" value="' + esc(s.town) + '" placeholder="e.g. Newcastle"></label>' +
    '<label>From<input name="start" type="date" value="' + esc(s.start_date) + '"></label><label>To<input name="end" type="date" value="' + esc(s.end_date) + '"></label>' +
    '<label>Per diem (' + esc(SYM[cur()] || "£") + ' a day)<input name="pd" type="number" min="0" step="0.01" value="' + esc(s.per_diem) + '"></label><span></span>' +
    '<label class="full">Digs and travel<textarea name="digs" maxlength="1000" placeholder="e.g. Digs list from the company manager. Travel day Sunday, minibus from the stage door at 10:00">' + esc(s.digs) + '</textarea></label>' +
    '<label class="full">Notes<textarea name="notes" maxlength="2000" placeholder="Get-in access, parking, venue contacts, local crew chief">' + esc(s.notes) + '</textarea></label></div><p class="err"></p></form>',
    (s.id ? '<button class="btn btn-ghost danger" data-act="stop-del" data-id="' + esc(s.id) + '">Delete</button>' : "") + '<button class="btn btn-line" data-close>Cancel</button><button class="btn" type="submit" form="stf">Save</button>');
  $("#stf").addEventListener("submit", async function (e) {
    e.preventDefault(); var el = e.target.elements, err = e.target.querySelector(".err");
    if (!el.venue.value.trim()) { err.textContent = "Add the venue name."; return; }
    if (el.start.value && el.end.value && el.end.value < el.start.value) { err.textContent = "The end date is before the start date."; return; }
    var data = { venue: el.venue.value.trim(), town: el.town.value.trim() || null, start_date: el.start.value || null, end_date: el.end.value || el.start.value || null, per_diem: el.pd.value === "" ? null : Number(el.pd.value), digs: el.digs.value.trim() || null, notes: el.notes.value.trim() || null };
    await run(async function () {
      if (s.id) q(await sb.from("tour_stops").update(data).eq("id", s.id)); else q(await sb.from("tour_stops").insert(Object.assign({ job_id: jobId, company_id: S.cid }, data)));
      closeDrawer(); V.jtab = "tour"; await refresh(); toast(s.id ? "Venue saved" : "Venue added");
    }, document.querySelector('[form="stf"]')).catch(function () { });
  });
}

/* --- role form: which calls --- */
function callsPicker(j, r, preset) {
  var cs = jobCalls(j); if (!cs.length) return "";
  var ids = preset || (r && r.call_ids) || [], stops = jobStops(j), kinds = [];
  cs.forEach(function (c) { if (kinds.indexOf(c.kind) < 0) kinds.push(c.kind); });
  return '<div class="lbl" style="margin-top:6px">Which calls?</div><label class="inline"><input type="radio" name="cmode" value="all"' + (ids.length ? "" : " checked") + '> Every call on this ' + esc(WD().job) + '</label><label class="inline"><input type="radio" name="cmode" value="some"' + (ids.length ? " checked" : "") + "> Just the calls I pick</label>" +
    '<div id="cpick"' + (ids.length ? "" : " hidden") + '><div class="toolbar" style="margin:6px 0">' + kinds.map(function (k) { return '<button type="button" class="btn btn-sm btn-line" data-ck="' + k + '">All ' + esc(CALL_LABEL[k] || k) + (k === "matinee" || k === "dress" || k === "preview" ? "s" : k.slice(-1) === "s" ? "" : "s") + "</button>"; }).join("") + stops.map(function (s) { return '<button type="button" class="btn btn-sm btn-line" data-cs="' + esc(s.id) + '">' + esc(s.venue) + "</button>"; }).join("") + '<button type="button" class="btn btn-sm btn-ghost" data-cclear="1">Clear</button></div>' +
    '<ul class="rows cpick">' + cs.map(function (c) { var st = stopOf(c); return '<li><label class="inline grow" style="margin:0"><input type="checkbox" name="cid" value="' + esc(c.id) + '" data-k="' + esc(c.kind) + '" data-s="' + esc(c.stop_id || "") + '"' + (ids.indexOf(c.id) > -1 ? " checked" : "") + ">" + pill(CALL_PILL[c.kind] || "draft", callName(c)) + '<span class="small">' + esc(callWhen(c)) + (st ? " · " + esc(st.venue) : "") + "</span></label></li>"; }).join("") + '</ul><p class="small muted" id="ccount"></p></div>';
}
function wireCallsPicker(root) {
  var box = root.querySelector("#cpick"); if (!box) return;
  var count = function () { var n = box.querySelectorAll("[name=cid]:checked").length; $("#ccount").textContent = n + " call" + (n === 1 ? "" : "s") + " picked"; };
  root.querySelectorAll("[name=cmode]").forEach(function (x) { x.addEventListener("change", function () { box.hidden = root.querySelector("[name=cmode]:checked").value !== "some"; }); });
  box.addEventListener("click", function (e) {
    var k = e.target.closest("[data-ck]"), s = e.target.closest("[data-cs]"), cl = e.target.closest("[data-cclear]");
    if (k) box.querySelectorAll('[name=cid][data-k="' + k.dataset.ck + '"]').forEach(function (x) { x.checked = true; });
    if (s) box.querySelectorAll('[name=cid][data-s="' + s.dataset.cs + '"]').forEach(function (x) { x.checked = true; });
    if (cl) box.querySelectorAll("[name=cid]").forEach(function (x) { x.checked = false; });
    count();
  });
  box.addEventListener("change", count); count();
}
function pickedCalls(root) {
  var m = root.querySelector("[name=cmode]:checked"); if (!m || m.value !== "some") return [];
  return Array.prototype.filter.call(root.querySelectorAll("[name=cid]"), function (x) { return x.checked; }).map(function (x) { return x.value; });
}

/* --- deps --- */
function askDeps(a) { return (S.deps || []).filter(function (d) { return d.ask_id === a.id; }).sort(function (x, y) { var cx = byId(S.calls || [], x.call_id) || {}, cy = byId(S.calls || [], y.call_id) || {}; return byCall(cx, cy); }); }
function depName(d) { var c = d.dep_crew_id ? byId(S.crew, d.dep_crew_id) : null; return (c && c.name) || d.dep_name || "Dep"; }
function depChips(a) {
  var ds = askDeps(a).filter(function (d) { return d.status !== "declined"; }); if (!ds.length) return "";
  return '<div class="chips">' + ds.map(function (d) { var c = byId(S.calls || [], d.call_id) || {}; return '<span class="chip ' + (d.status === "approved" ? "ok" : "warn") + '">Dep: ' + esc(depName(d)) + " · " + esc(callName(c)) + " " + esc(c.day ? dayLabel(c.day) : "") + (d.status === "requested" ? " · to approve" : "") + "</span>"; }).join("") + "</div>" +
    ds.filter(function (d) { return d.status === "requested"; }).map(function (d) { return '<div class="toolbar" style="margin:4px 0 0"><button class="btn btn-sm" data-act="dep-ok" data-id="' + esc(d.id) + '">Approve ' + esc(depName(d)) + '</button><button class="btn btn-sm btn-line" data-act="dep-no" data-id="' + esc(d.id) + '">Turn down</button></div>'; }).join("");
}
function depsWaiting() { return (S.deps || []).filter(function (d) { return d.status === "requested"; }); }
function depRow(d) {
  var a = byId(S.asks, d.ask_id) || {}, reg = byId(S.crew, a.crew_id) || {}, c = byId(S.calls || [], d.call_id) || {}, j = byId(S.jobs, a.job_id) || {};
  return '<li style="align-items:flex-start">' + av(depName(d)) + '<div class="grow"><div class="t">' + esc(reg.name || "Someone") + " wants " + esc(depName(d)) + " to cover</div><div class=\"small muted\">" + esc(callName(c)) + ", " + esc(c.day ? callWhen(c) : "") + " · " + esc(j.title || "") + (d.dep_email && !d.dep_crew_id ? " · new to your list" : "") + "</div>" + (d.note ? '<div class="note">“' + esc(d.note) + '”</div>' : "") +
    '<div class="toolbar" style="margin:8px 0 0"><button class="btn btn-sm" data-act="dep-ok" data-id="' + esc(d.id) + '">Approve</button><button class="btn btn-sm btn-line" data-act="dep-no" data-id="' + esc(d.id) + '">Turn down</button></div></div></li>';
}
function depForm(a) {
  var reg = byId(S.crew, a.crew_id) || {}, r = byId(S.roles, a.role_id) || {}, today = todayStr();
  var cs = roleCalls(r).filter(function (c) { return c.day >= today && !askDeps(a).some(function (d) { return d.call_id === c.id && d.status !== "declined"; }); });
  if (!cs.length) { toast("No upcoming calls left to cover for " + (reg.name || "them") + ".", true); return; }
  var busyOn = function (crewId, c) { return S.asks.some(function (x) { if (x.crew_id !== crewId || x.status !== "confirmed") return false; var rr = byId(S.roles, x.role_id); return roleCalls(rr).some(function (y) { return y.day === c.day; }) || (!roleCalls(rr).length && (function () { var jj = byId(S.jobs, x.job_id) || {}; return jj.start_date && c.day >= jj.start_date && c.day <= (jj.end_date || jj.start_date); })()); }); };
  var people = S.crew.filter(function (c) { return c.id !== reg.id; });
  openDrawer("Dep cover for " + (reg.name || "crew"),
    '<form id="dpf" novalidate><label>Which call?<select name="call">' + cs.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(callName(c) + ", " + callWhen(c)) + "</option>"; }).join("") + '</select></label>' +
    '<label>Who covers it?<select name="dep"><option value="">Pick from your crew…</option>' + people.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.name + (c.role ? " · " + c.role : "")) + "</option>"; }).join("") + '<option value="new">Someone new…</option></select></label>' +
    '<div id="dpnew" hidden class="f"><label>Name<input name="nm" maxlength="120"></label><label>Email<input name="em" type="email" maxlength="200"></label></div><div id="dpbusy"></div>' +
    '<label>Note <span class="muted" style="font-weight:400">(optional)</span><input name="note" maxlength="1000" placeholder="e.g. Covering while Sam is on another show"></label><p class="small muted">Holdsy emails ' + esc(first(reg.name)) + " to confirm and sends the dep their call details.</p><p class=\"err\"></p></form>",
    '<button class="btn btn-line" data-close>Cancel</button><button class="btn" type="submit" form="dpf">Book the dep</button>');
  var f = $("#dpf");
  var chk = function () { var v = f.elements.dep.value, c = byId(cs, f.elements.call.value); $("#dpnew").hidden = v !== "new"; $("#dpbusy").innerHTML = v && v !== "new" && c && busyOn(v, c) ? '<div class="chips"><span class="chip warn">Already booked that day</span></div>' : ""; };
  f.elements.dep.addEventListener("change", chk); f.elements.call.addEventListener("change", chk);
  f.addEventListener("submit", async function (e) {
    e.preventDefault(); var el = f.elements, err = f.querySelector(".err"), dep = el.dep.value;
    if (!dep) { err.textContent = "Pick who covers it."; return; }
    if (dep === "new" && (!el.nm.value.trim() || !EMAIL_RE.test(el.em.value.trim()))) { err.textContent = "Add their name and email so Holdsy can send them the call."; return; }
    await run(async function () {
      if (dep === "new") { var nc = q(await sb.from("crew").insert({ company_id: S.cid, name: el.nm.value.trim(), email: el.em.value.trim().toLowerCase(), role: r.title || null }).select().single()); dep = nc.id; }
      var row = q(await sb.from("deps").insert({ company_id: S.cid, ask_id: a.id, call_id: el.call.value, dep_crew_id: dep, note: el.note.value.trim() || null, requested_by: "team" }).select().single());
      q(await sb.rpc("decide_dep", { p_dep: row.id, p_ok: true }));
      closeDrawer(); await refresh(); toast("Dep booked. They'll get the call details by email.");
    }, document.querySelector('[form="dpf"]')).catch(function () { });
  });
}
async function decideDep(id, ok, btn) {
  var d = byId(S.deps || [], id); if (!d) return;
  await run(async function () {
    // A dep the crew suggested who isn't on the list yet: add them, so they can be booked again next time.
    if (ok && !d.dep_crew_id && d.dep_email) {
      var a = byId(S.asks, d.ask_id) || {}, r = byId(S.roles, a.role_id) || {};
      var have = S.crew.find(function (c) { return (c.email || "").toLowerCase() === d.dep_email.toLowerCase(); });
      var cid = have ? have.id : q(await sb.from("crew").insert({ company_id: S.cid, name: d.dep_name || d.dep_email, email: d.dep_email, role: r.title || null }).select().single()).id;
      q(await sb.from("deps").update({ dep_crew_id: cid }).eq("id", d.id));
    }
    q(await sb.rpc("decide_dep", { p_dep: id, p_ok: ok })); await refresh(); toast(ok ? "Dep approved. Everyone's been told." : "Turned down. They've been told.");
  }, btn);
}

/* --- certificates --- */
function crewCerts(id) { return (S.certs || []).filter(function (c) { return c.crew_id === id; }).sort(function (a, b) { return String(a.kind).localeCompare(b.kind); }); }
function certValid(c, by) { return !c.expires || c.expires >= (by || todayStr()); }
function certChips(id, max) {
  var cs = crewCerts(id); if (!cs.length) return "";
  var out = cs.slice(0, max || 99).map(function (c) { var n = daysTo(c.expires); return '<span class="chip ' + (n != null && n < 0 ? "bad" : n != null && n <= 30 ? "warn" : "ok") + '" title="' + esc(c.expires ? (n < 0 ? "Expired " : "Valid until ") + dates(c.expires) : "No expiry") + '">' + esc(c.kind) + (n != null && n < 0 ? " (expired)" : "") + "</span>"; }).join("");
  return out + (cs.length > (max || 99) ? '<span class="chip">+' + (cs.length - max) + "</span>" : "");
}
function certBlock(c) {
  var cs = crewCerts(c.id), opts = allCerts(dashKey());
  return '<div class="card-b" style="padding:14px 16px;border-top:1px solid var(--line)"><b>Certificates and tickets</b>' +
    (cs.length ? '<ul class="flist">' + cs.map(function (x) { var fl = x.file_id ? (S.files || []).find(function (f) { return f.id === x.file_id; }) : null; return '<li><span class="grow"><b>' + esc(x.kind) + '</b> <span class="small muted">' + esc(x.expires ? "until " + dates(x.expires) : "no expiry") + "</span>" + (function () { var n = daysTo(x.expires); return n == null ? "" : n < 0 ? ' <span class="chip bad">Expired</span>' : n <= 30 ? ' <span class="chip warn">Expires soon</span>' : ""; })() + "</span>" + (fl ? '<button type="button" class="link small" data-act="file-open" data-id="' + esc(fl.id) + '">View</button>' : "") + '<button type="button" class="btn btn-ghost btn-sm" data-act="cert-del" data-id="' + esc(x.id) + '" aria-label="Remove ' + esc(x.kind) + '">✕</button></li>'; }).join("") + "</ul>" : '<p class="small muted" style="margin:6px 0 0">None added yet. Add tickets like IPAF, PASMA, rigging or first aid, with the expiry date, and Holdsy warns you before they run out.</p>') +
    '<div class="certadd"><select class="mini-sel" id="certkind" aria-label="Certificate">' + opts.map(function (o) { return "<option>" + esc(o) + "</option>"; }).join("") + '<option value="__other">Something else…</option></select><input id="certother" class="mini-sel" placeholder="Name" maxlength="60" hidden><input id="certexp" type="date" class="mini-sel" aria-label="Expires"><label class="btn btn-sm btn-ghost" style="margin:0">+ Copy<input type="file" id="certfile" accept=".pdf,.jpg,.jpeg,.png,.heic" hidden></label><button type="button" class="btn btn-sm btn-line" data-act="cert-add" data-id="' + esc(c.id) + '">Add</button></div></div>';
}
function wireCerts() {
  var k = $("#certkind"); if (!k) return;
  k.addEventListener("change", function () { $("#certother").hidden = k.value !== "__other"; if (k.value === "__other") $("#certother").focus(); });
  var fi = $("#certfile"); fi.addEventListener("change", function () { if (fi.files[0]) fi.parentNode.firstChild.textContent = "✓ " + fi.files[0].name.slice(0, 18); });
}
async function addCert(crewId, btn) {
  var k = $("#certkind").value === "__other" ? $("#certother").value.trim() : $("#certkind").value, exp = $("#certexp").value || null, fi = $("#certfile").files[0];
  if (!k) { toast("Name the certificate", true); return; }
  await run(async function () {
    var fileId = null; if (fi) fileId = (await uploadFile(fi, crewId, "certificate")).id;
    q(await sb.from("crew_certs").insert({ company_id: S.cid, crew_id: crewId, kind: k, expires: exp, file_id: fileId }));
    await refresh(); crewForm(byId(S.crew, crewId)); toast(k + " added");
  }, btn);
}
// Certificates that run out before a booked job ends.
function certIssues() {
  var out = [], today = todayStr(), seen = {};
  S.asks.filter(function (a) { var j = byId(S.jobs, a.job_id); return a.status === "confirmed" && j && j.status !== "done" && j.status !== "cancelled"; }).forEach(function (a) {
    var j = byId(S.jobs, a.job_id), sp = jobSpan(j), by = sp ? sp.to : today; if (by < today) return;
    crewCerts(a.crew_id).filter(function (c) { return c.expires && c.expires < by; }).forEach(function (c) {
      var key = a.crew_id + c.id; if (seen[key]) return; seen[key] = 1; var p = byId(S.crew, a.crew_id) || {};
      out.push({ t: (p.name || "Someone") + "'s " + c.kind + (c.expires < today ? " has expired" : " runs out before the " + WD().job + " ends"), s: j.title + " · " + (c.expires < today ? "expired " : "expires ") + dates(c.expires), b: "Open profile", btn: 'data-act="edit-crew" data-id="' + esc(p.id) + '"' });
    });
  });
  return out;
}

/* --- theatre Today: the next 7 days of calls --- */
function weekCallsHTML() {
  if (!IND().tools.calls) return "";
  var today = todayStr(), end = addDays(today, 6);
  var cs = (S.calls || []).filter(function (c) { var j = byId(S.jobs, c.job_id); return c.day >= today && c.day <= end && j && j.status !== "cancelled"; }).sort(byCall);
  return '<section class="card"><div class="card-h"><h2>Calls this week</h2></div><div class="card-b">' + (cs.length ? '<ul class="rows">' + cs.slice(0, 14).map(function (c) {
    var j = byId(S.jobs, c.job_id) || {}, cv = callCover(c), st = stopOf(c);
    return '<li style="cursor:pointer" data-go="job/' + esc(j.id) + '"><span class="ctime">' + esc(dayLabel(c.day)) + "<br>" + esc(hm(c.start_time)) + "</span>" + pill(CALL_PILL[c.kind] || "draft", callName(c)) + '<div class="grow small"><b>' + esc(j.title) + "</b>" + (st ? " · " + esc(st.venue) : "") + "</div>" + (cv.need ? '<span class="chip ' + (cv.booked >= cv.need ? "ok" : cv.booked ? "warn" : "bad") + '">' + cv.booked + "/" + cv.need + "</span>" : "") + "</li>";
  }).join("") + "</ul>" + (cs.length > 14 ? '<p class="small muted">+' + (cs.length - 14) + " more</p>" : "") : '<div class="empty">No calls in the next 7 days.</div>') + "</div></section>";
}

/* --- actions --- */
async function theatreAct(a, id, b) {
  if (a === "dash") { await setDash(b.getAttribute("data-k"), b); return true; }
  if (a === "sched-build") { schedForm(id, b.getAttribute("data-stop") || ""); return true; }
  if (a === "call-new") { callForm(id); return true; }
  if (a === "call-edit") { var c = byId(S.calls || [], id); if (c) callForm(c.job_id, c); return true; }
  if (a === "call-del") { if (!confirm("Delete this call? It comes off every role booked for it.")) return true; await run(async function () { q(await sb.from("job_calls").delete().eq("id", id)); closeDrawer(); await refresh(); toast("Call deleted"); }, b).catch(function () { }); return true; }
  if (a === "stop-new") { stopForm(id); return true; }
  if (a === "stop-edit") { var s = byId(S.stops || [], id); if (s) stopForm(s.job_id, s); return true; }
  if (a === "stop-del") { if (!confirm("Delete this venue? Its calls stay on the " + WD().job + ".")) return true; await run(async function () { q(await sb.from("tour_stops").delete().eq("id", id)); closeDrawer(); await refresh(); toast("Venue deleted"); }, b).catch(function () { }); return true; }
  if (a === "local-crew") { var st = byId(S.stops || [], id); if (st) roleForm(st.job_id, null, jobCalls(byId(S.jobs, st.job_id)).filter(function (x) { return x.stop_id === st.id; }).map(function (x) { return x.id; })); return true; }
  if (a === "dep-new") { depForm(byId(S.asks, id)); return true; }
  if (a === "dep-ok" || a === "dep-no") { await decideDep(id, a === "dep-ok", b).catch(function () { }); return true; }
  if (a === "cert-add") { await addCert(id, b).catch(function () { }); return true; }
  if (a === "cert-del") { var ct = byId(S.certs || [], id); if (!ct || !confirm("Remove " + ct.kind + "?")) return true; await run(async function () { q(await sb.from("crew_certs").delete().eq("id", id)); await refresh(); crewForm(byId(S.crew, ct.crew_id)); }, b).catch(function () { }); return true; }
  if (a === "cert-filter") { V.certF = b.value || ""; render(); return true; }
  return false;
}
// Theatre crew are usually paid per call; screen crew per day.
function rateWord(j) { return (j && jobCalls(j).length) || IND().tools.calls ? "call" : "day"; }
