// Holdsy app: sign in, your company, crew list, jobs, and the booking engine that asks crew for you.
// All data access goes through Supabase with row-level security; the engine runs on the server every minute.
import { sb, esc, money, dates, first, initials, ago, friendly } from "/js/sb.js";

var S = { user: null, member: null, companies: [], cid: "", company: null, crew: [], jobs: [], roles: [], asks: [], activity: [], members: [], invites: [] };
var V = { view: "today", id: "", crewQ: "", jobsF: "active", period: "3m" };
var app = document.getElementById("app");
var ICON = {
  today: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"/></svg>',
  jobs: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="6" width="18" height="14" rx="2"/><path d="M8 6V4h8v2"/></svg>',
  crew: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 010 7M21.5 20c-.4-2.4-1.7-4-3.5-4.9"/></svg>',
  team: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M19 8v6M16 11h6"/></svg>',
  settings: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>'
};
var PLANS = {
  solo: { name: "Solo PM", price: { GBP: 49, USD: 59, EUR: 55 }, seats: 1, blurb: "For one production manager or coordinator." },
  production: { name: "Production company", price: { GBP: 129, USD: 159, EUR: 149 }, seats: 5, blurb: "For a small team running several jobs at once." },
  studio: { name: "Studio", price: { GBP: 349, USD: 449, EUR: 399 }, seats: null, blurb: "For bigger teams and broadcasters." }
};
var SYM = { GBP: "£", USD: "$", EUR: "€" };
function priceOf(p, c) { return SYM[c || "GBP"] + PLANS[p].price[c || "GBP"]; }
function viewAs() { if (!S.admin) return ""; try { var v = localStorage.getItem("holdsy-view-as") || ""; return PLANS[v] ? v : ""; } catch (e) { return ""; } }
function planKey() { return viewAs() || (S.company && PLANS[S.company.plan] ? S.company.plan : "production"); }
function seatsUsed() { return S.members.length + S.invites.filter(function (i) { return new Date(i.created_at).getTime() + 14 * 864e5 > Date.now(); }).length; }
function wantedPlan() {
  var m = location.hash.match(/^#signup-(solo|production)$/);
  if (m) { try { localStorage.setItem("holdsy-plan", m[1]); } catch (e) { /* storage off */ } return m[1]; }
  try { var v = localStorage.getItem("holdsy-plan"); return v === "solo" ? "solo" : "production"; } catch (e) { return "production"; }
}
var NAV = [["today", "Today"], ["jobs", "Jobs"], ["crew", "Crew"], ["team", "Team"], ["settings", "Settings"]];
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
function toast(msg, bad) { var t = $("#toast"); t.textContent = msg; t.className = "on" + (bad ? " bad" : ""); clearTimeout(toastT); toastT = setTimeout(function () { t.className = ""; }, 3400); }
function openDrawer(title, body, foot) {
  $("#dtitle").textContent = title; $("#dbody").innerHTML = body; $("#dfoot").innerHTML = foot || "";
  $("#scrim").classList.add("on"); $("#drawer").classList.add("on");
  var f = $("#dbody input, #dbody select, #dbody textarea"); if (f && window.innerWidth > 820) setTimeout(function () { f.focus(); }, 60);
}
function closeDrawer() { $("#scrim").classList.remove("on"); $("#drawer").classList.remove("on"); }
async function run(fn, btn) {
  if (btn) btn.disabled = true;
  try { return await fn(); }
  catch (e) { var m = friendly(e); var err = $("#drawer.on .err"); if (err) err.textContent = m; else toast(m, true); throw e; }
  finally { if (btn) btn.disabled = false; }
}
function q(r) { if (r.error) throw r.error; return r.data; }

/* ---------- data ---------- */
async function loadAll() {
  if (!S.cid) return;
  var res = await Promise.all([
    sb.from("companies").select("*").eq("id", S.cid).single(),
    sb.from("crew").select("*").eq("company_id", S.cid).order("name"),
    sb.from("jobs").select("*").eq("company_id", S.cid).order("start_date", { ascending: true, nullsFirst: false }),
    sb.from("job_roles").select("*").eq("company_id", S.cid).order("created_at"),
    sb.from("asks").select("*").eq("company_id", S.cid).order("rank").order("created_at"),
    sb.from("activity").select("*").eq("company_id", S.cid).order("created_at", { ascending: false }).limit(80),
    sb.from("company_members").select("*").eq("company_id", S.cid).order("created_at")
  ]);
  S.company = q(res[0]); S.crew = q(res[1]); S.jobs = q(res[2]); S.roles = q(res[3]); S.asks = q(res[4]); S.activity = q(res[5]); S.members = q(res[6]);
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
function authView(mode, msg) {
  mode = mode || "in";
  var inv = !!pendingInvite();
  app.innerHTML = '<div class="auth"><div class="box"><div class="brand"><i></i>Holdsy</div>' +
    (inv ? '<p class="muted" style="margin-top:0">You\'ve been invited to a team on Holdsy. Sign in or create an account <b>with the email the invite went to</b>.</p>' : "") +
    '<div class="tabs" role="tablist"><button data-auth="in" aria-selected="' + (mode === "in") + '">Sign in</button><button data-auth="up" aria-selected="' + (mode === "up") + '">Create account</button></div>' +
    (mode === "reset" ? '<form id="af"><p class="muted" style="margin-top:0">We\'ll email you a link to set a new password.</p><label>Email<input name="email" type="email" required autocomplete="email"></label><p class="err"></p><button class="btn" style="width:100%">Send reset link</button><p class="small" style="text-align:center"><button type="button" class="link" data-auth="in">Back to sign in</button></p></form>'
      : '<form id="af">' + (mode === "up" ? '<label>Your name<input name="name" required autocomplete="name"></label>' : "") +
      '<label>Email<input name="email" type="email" required autocomplete="email"></label><label>Password<input name="password" type="password" required minlength="8" autocomplete="' + (mode === "up" ? "new-password" : "current-password") + '"></label>' +
      '<p class="err">' + esc(msg || "") + '</p><button class="btn" style="width:100%">' + (mode === "up" ? "Create account" : "Sign in") + "</button>" +
      (mode === "in" ? '<p class="small" style="text-align:center"><button type="button" class="link" data-auth="reset">Forgotten your password?</button></p>' : '<p class="small muted" style="text-align:center">14 days free, every tool switched on. No card needed.<br>By creating an account you agree to our <a class="link" href="/terms.html" target="_blank">terms</a> and <a class="link" href="/privacy.html" target="_blank">privacy policy</a>.</p>') + "</form>") +
    "</div></div>";
  var f = $("#af");
  f.addEventListener("submit", async function (e) {
    e.preventDefault(); var el = f.elements, err = f.querySelector(".err"), b = f.querySelector(".btn"); err.textContent = ""; b.disabled = true;
    try {
      var redirect = location.origin + "/app.html" + location.hash;
      if (mode === "reset") { q(await sb.auth.resetPasswordForEmail(el.email.value.trim(), { redirectTo: location.origin + "/app.html#reset" })); f.innerHTML = '<p>Check your inbox for a link to set a new password.</p>'; return; }
      if (mode === "up") {
        var r = await sb.auth.signUp({ email: el.email.value.trim(), password: el.password.value, options: { data: { name: el.name.value.trim() }, emailRedirectTo: redirect } });
        q(r); if (!r.data.session) { f.innerHTML = "<p><b>Check your inbox.</b> We've sent a link to " + esc(el.email.value.trim()) + " to confirm your email. Open it on this device to carry on.</p>"; return; }
      } else q(await sb.auth.signInWithPassword({ email: el.email.value.trim(), password: el.password.value }));
      await boot();
    } catch (x) { err.textContent = friendly(x); b.disabled = false; }
  });
}
function resetView() {
  app.innerHTML = '<div class="auth"><div class="box"><div class="brand"><i></i>Holdsy</div><form id="rf"><label>New password<input name="p" type="password" minlength="8" required autocomplete="new-password"></label><p class="err"></p><button class="btn" style="width:100%">Save password</button></form></div></div>';
  $("#rf").addEventListener("submit", async function (e) { e.preventDefault(); try { q(await sb.auth.updateUser({ password: e.target.elements.p.value })); history.replaceState(null, "", "/app.html"); boot(); } catch (x) { e.target.querySelector(".err").textContent = friendly(x); } });
}

/* ---------- onboarding ---------- */
function onboardView() {
  var nm = (S.user.user_metadata && S.user.user_metadata.name) || "";
  app.innerHTML = '<div class="auth"><div class="box"><div class="brand"><i></i>Holdsy</div><h2 class="d up" style="font-size:22px;margin-bottom:6px">Set up your company</h2><p class="muted" style="margin-top:0">This is the name crew see when Holdsy asks them if they\'re free.</p>' +
    '<form id="of"><label>Company name<input name="name" required maxlength="120" placeholder="e.g. Northern Lights Productions"></label><label>Your name<input name="me" required value="' + esc(nm) + '"></label>' +
    '<label>Currency<select name="cur"><option value="GBP">£ GBP</option><option value="EUR">€ EUR</option><option value="USD">$ USD</option></select></label>' +
    '<div style="font-weight:700;font-size:13px;margin:4px 0 6px">Which plan do you want to try?</div><div class="plans-pick">' + ["solo", "production"].map(function (k) { return '<label class="plan-opt"><input type="radio" name="plan" value="' + k + '"' + (wantedPlan() === k ? " checked" : "") + '><span><b>' + esc(PLANS[k].name) + (k === "production" ? ' <em>Most teams</em>' : "") + '</b><span class="small muted">' + esc(PLANS[k].blurb) + ' ' + (k === "solo" ? "Just you." : "Up to 5 people.") + '</span></span><span class="pp" data-plan="' + k + '">' + priceOf(k, "GBP") + '/mo</span></label>'; }).join("") + "</div>" +
    '<p class="small muted" style="margin:6px 0 0">14 days free, no card needed. You can switch plan any time during your trial. Bigger team? <a class="link" href="mailto:hello@mobbr.co?subject=Holdsy%20Studio">Talk to us about Studio</a>.</p><p class="err"></p><button class="btn" style="width:100%">Start my free trial</button></form>' +
    '<p class="small muted" style="text-align:center;margin-top:14px">Been invited to a team? Use the link in your invite email.<br><button class="link" data-act="signout">Sign out</button></p></div></div>';
  $("#of [name=cur]").addEventListener("change", function (e) { document.querySelectorAll("#of .pp").forEach(function (x) { x.textContent = priceOf(x.dataset.plan, e.target.value) + "/mo"; }); });
  $("#of").addEventListener("submit", async function (e) {
    e.preventDefault(); var el = e.target.elements, b = e.target.querySelector(".btn"); b.disabled = true;
    try {
      var tz = "Europe/London"; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; } catch (x) { /* default */ }
      var cid = q(await sb.rpc("create_company", { p_name: el.name.value.trim(), p_my_name: el.me.value.trim(), p_currency: el.cur.value, p_timezone: tz, p_plan: (e.target.querySelector("[name=plan]:checked") || {}).value || "production" }));
      try { localStorage.removeItem("holdsy-plan"); } catch (x) { /* storage off */ }
      try { localStorage.setItem("holdsy-company", cid); } catch (x) { /* storage off */ }
      await boot();
    } catch (x) { e.target.querySelector(".err").textContent = friendly(x); b.disabled = false; }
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
  var n = needsYou().length + emptyRoles().length;
  var nav = NAV.map(function (x) { return '<button data-go="' + x[0] + '" aria-current="' + (V.view === x[0] || (x[0] === "jobs" && V.view === "job")) + '">' + ICON[x[0]] + esc(x[1]) + (x[0] === "today" && n ? '<span class="count">' + n + "</span>" : "") + "</button>"; }).join("");
  app.innerHTML = '<div class="shell"><aside class="side"><div class="brand"><i></i>Holdsy</div>' +
    (S.companies.length > 1 ? '<select id="cosel">' + S.companies.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === S.cid ? " selected" : "") + ">" + esc(c.name) + "</option>"; }).join("") + "</select>" : "") +
    nav + '<span class="sp"></span><div class="who">' + esc((S.member && S.member.name) || S.user.email) + "<br>" + esc(S.company ? S.company.name : "") + '</div><button data-act="signout">Sign out</button></aside>' +
    '<main><div class="top"><h1 id="title"></h1><span class="sp"></span><div id="topacts" class="toolbar" style="margin:0"></div></div><div id="page"></div></main></div>' +
    '<nav class="bnav">' + nav + "</nav>";
  var cs = $("#cosel"); if (cs) cs.addEventListener("change", function () { S.cid = cs.value; try { localStorage.setItem("holdsy-company", S.cid); } catch (e) { /* storage off */ } refresh(true); });
}
function render() {
  shell();
  var page = $("#page"), title = $("#title"), acts = $("#topacts");
  var views = { today: viewToday, jobs: viewJobs, job: viewJob, crew: viewCrew, team: viewTeam, settings: viewSettings };
  (views[V.view] || viewToday)(page, title, acts);
  if (S.inviteMsg) { toast(S.inviteMsg, S.inviteBad); S.inviteMsg = ""; S.inviteBad = false; }
}
function go(h) { location.hash = h; }
function route() {
  var h = location.hash.replace(/^#/, ""); var p = h.split("/");
  if (p[0] === "job" && p[1]) { V.view = "job"; V.id = p[1]; } else if (["today", "jobs", "crew", "team", "settings"].indexOf(p[0]) > -1) { V.view = p[0]; V.id = ""; } else { V.view = "today"; V.id = ""; }
  if (S.company) render();
}

/* ---------- today ---------- */
function trialLine() {
  var c = S.company; if (!c) return "";
  if (viewAs()) return '<span class="pill s-asked">Previewing ' + esc(PLANS[viewAs()].name) + "</span>";
  if (c.subscription_status !== "trialing") return "";
  var d = Math.ceil((new Date(c.trial_ends_at) - Date.now()) / 864e5);
  return d > 0 ? '<span class="pill s-maybe">' + esc(PLANS[planKey()].name) + " · free trial · " + d + " day" + (d === 1 ? "" : "s") + " left</span>" : '<span class="pill s-declined">Trial ended</span>';
}
function viewToday(page, title, acts) {
  title.textContent = "Today";
  acts.innerHTML = trialLine() + '<button class="btn" data-act="new-job">+ New job</button>';
  var live = S.jobs.filter(function (j) { return j.status === "live"; });
  var mb = needsYou(), em = emptyRoles();
  var fresh = !S.crew.length && !S.jobs.length;
  var booked = S.asks.filter(function (a) { return a.status === "confirmed" && (byId(S.jobs, a.job_id) || {}).status === "live"; }).length;
  var waiting = S.asks.filter(function (a) { return a.status === "asked"; }).length;
  page.innerHTML = (fresh ? '<section class="card"><div class="card-b"><h2 class="d up" style="font-size:20px;margin-bottom:6px">Welcome to Holdsy</h2><p class="muted" style="margin-top:0">Three steps and Holdsy starts asking crew for you, chasing them and booking the first yes.</p><div class="toolbar" style="margin:0"><button class="btn" data-act="import">1. Import your crew list</button><button class="btn btn-line" data-act="new-job">2. Add a job</button><button class="btn btn-line" data-go="jobs">3. Pick who to ask</button></div></div></section>' : "") +
    '<div class="stats"><div class="stat hl"><b>' + (mb.length + em.length) + '</b><span>Need you</span></div><div class="stat"><b>' + live.length + '</b><span>Jobs asking</span></div><div class="stat"><b>' + waiting + '</b><span>Waiting on replies</span></div><div class="stat"><b>' + booked + "</b><span>Booked on live jobs</span></div></div>" +
    '<div class="cols"><div>' +
    '<section class="card"><div class="card-h"><h2>Needs you</h2></div><div class="card-b">' +
    (mb.length || em.length ? '<ul class="rows">' + mb.map(maybeRow).join("") + em.map(function (r) { var j = byId(S.jobs, r.job_id) || {}; return '<li>' + '<span class="av" style="background:#FFF1D6">!</span><div class="grow"><div class="t">' + esc(r.title) + " list has run out</div><div class=\"small muted\">" + esc(j.title) + '</div></div><button class="btn btn-sm" data-go="job/' + esc(j.id) + '">Add crew</button></li>'; }).join("") + "</ul>"
      : '<div class="empty"><div class="big">✓</div>Nothing waiting on you. Holdsy is doing the asking.</div>') + "</div></section>" +
    '<section class="card"><div class="card-h"><h2>Jobs asking now</h2></div><div class="card-b">' +
    (live.length ? '<ul class="rows">' + live.map(function (j) { var st = jobStats(j); return '<li style="cursor:pointer" data-go="job/' + esc(j.id) + '"><div class="grow"><div class="t">' + esc(j.title) + '</div><div class="small muted">' + esc(dates(j.start_date, j.end_date)) + (j.location ? " · " + esc(j.location) : "") + '</div><div class="bar" style="margin-top:6px"><i style="width:' + st.pct + '%"></i></div></div><span class="small muted">' + st.booked + "/" + st.need + " booked</span></li>"; }).join("") + "</ul>"
      : '<div class="empty">No jobs asking crew right now. <button class="link" data-act="new-job">Add a job</button></div>') + "</div></section></div>" +
    '<section class="card"><div class="card-h"><h2>What Holdsy\'s done</h2></div><div class="card-b">' + activityHTML(S.activity.slice(0, 25)) + "</div></section></div>" +
    overviewHTML();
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
function donutSVG(parts, centre, sub) {
  var tot = parts.reduce(function (n, p) { return n + p.v; }, 0), R = 52, C = 2 * Math.PI * R, off = 0;
  var arcs = tot ? parts.filter(function (p) { return p.v; }).map(function (p) { var len = p.v / tot * C, el = '<circle r="' + R + '" cx="70" cy="70" fill="none" stroke="' + p.c + '" stroke-width="20" stroke-dasharray="' + len.toFixed(2) + " " + (C - len).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 70 70)"><title>' + esc(p.l) + ": " + p.v + "</title></circle>"; off += len; return el; }).join("") : '<circle r="' + R + '" cx="70" cy="70" fill="none" stroke="#ECEBE6" stroke-width="20"/>';
  return '<svg viewBox="0 0 140 140" class="donut" role="img" aria-label="' + esc(sub) + '">' + arcs + '<text x="70" y="68" text-anchor="middle" class="dn-n">' + esc(centre) + '</text><text x="70" y="86" text-anchor="middle" class="dn-s">' + esc(sub) + "</text></svg>";
}
function barsSVG(months, vals, fmt, colour) {
  var W = 320, H = 150, pad = 18, n = months.length, bw = (W - 8) / n, max = Math.max.apply(null, vals.concat([1]));
  return '<svg viewBox="0 0 ' + W + " " + H + '" class="bars" role="img">' + months.map(function (m, i) {
    var v = vals[i], h = v ? Math.max(3, (H - pad * 2 - 4) * v / max) : 0, x = 4 + i * bw + bw * .18, w = bw * .64, y = H - pad - h;
    return '<g><rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="4" fill="' + (m.now ? colour : colour + "B3") + '"><title>' + m.label + ": " + esc(fmt(v)) + '</title></rect>' +
      (v ? '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (y - 4).toFixed(1) + '" text-anchor="middle" class="bv">' + esc(fmt(v)) + "</text>" : "") +
      '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 4) + '" text-anchor="middle" class="bl' + (m.now ? " now" : "") + '">' + m.label + "</text></g>";
  }).join("") + '<line x1="4" x2="' + (W - 4) + '" y1="' + (H - pad) + '" y2="' + (H - pad) + '" stroke="#E6E6E0"/></svg>';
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
  var parts = [{ l: "Booked", v: D.booked, c: "#1C3019" }, { l: "Waiting on a reply", v: D.waiting, c: "#FFB27A" }, { l: "Said maybe", v: D.maybe, c: "#2BFF9E" }, { l: "Still to ask", v: D.toask, c: "#C9C9C2" }, { l: "Nobody left to ask", v: D.none, c: "#C23A00" }];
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
    '<section class="card"><div class="card-h"><h2>Crew on upcoming jobs</h2></div><div class="card-b ov-donut">' + donutSVG(parts, totSlots ? Math.round(D.booked / totSlots * 100) + "%" : "–", totSlots ? "booked" : "no jobs yet") +
      '<ul class="legend">' + parts.map(function (p) { return '<li><i style="background:' + p.c + '"></i>' + esc(p.l) + "<b>" + p.v + "</b></li>"; }).join("") + "</ul></div></section>" +
    '<section class="card"><div class="card-h"><h2>Jobs by month</h2></div><div class="card-b">' + barsSVG(months, jobsPer, function (v) { return String(v); }, "#1C3019") + (jobsPer.some(Boolean) ? "" : '<p class="small muted" style="margin:6px 0 0">Your jobs will show here by month. <button class="link" data-act="new-job">Add a job</button></p>') + "</div></section>" +
    '<section class="card"><div class="card-h"><h2>Crew spend by month</h2></div><div class="card-b">' + barsSVG(months, spendPer, shortMoney, "#2BB673") + '<p class="small muted" style="margin:6px 0 0">' + (spendPer.some(Boolean) ? "Booked day rates × days on each job." : "What you spend on crew, once people are booked through Holdsy.") + '</p></div></section>' +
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
  title.textContent = "Jobs";
  acts.innerHTML = '<button class="btn" data-act="new-job">+ New job</button>';
  var F = { active: ["draft", "live"], done: ["done"], all: ["draft", "live", "done", "cancelled"] };
  var js = S.jobs.filter(function (j) { return F[V.jobsF].indexOf(j.status) > -1; });
  page.innerHTML = '<div class="toolbar"><div class="tabs" style="margin:0;border:0">' + [["active", "Active"], ["done", "Done"], ["all", "All"]].map(function (f) { return '<button data-act="jobs-f" data-f="' + f[0] + '" aria-selected="' + (V.jobsF === f[0]) + '">' + f[1] + "</button>"; }).join("") + "</div></div>" +
    (js.length ? '<div class="jobs">' + js.map(function (j) { var st = jobStats(j); return '<div class="job" data-go="job/' + esc(j.id) + '"><div style="display:flex;gap:8px;align-items:center"><h3 class="d up grow">' + esc(j.title) + "</h3>" + pill(j.status, JOB_LABEL[j.status]) + '</div><div class="small muted">' + esc(dates(j.start_date, j.end_date)) + (j.location ? " · " + esc(j.location) : "") + '</div><div class="bar"><i style="width:' + st.pct + '%"></i></div><div class="small">' + st.booked + " of " + st.need + " booked · " + st.roles + " role" + (st.roles === 1 ? "" : "s") + "</div></div>"; }).join("") + "</div>"
      : '<div class="card empty"><div class="big">🎬</div><p>' + (S.jobs.length ? "Nothing here." : "No jobs yet. Add your next shoot, pick the roles and who to ask, and Holdsy does the asking.") + '</p><button class="btn" data-act="new-job">+ New job</button></div>');
}
function jobForm(j) {
  j = j || {};
  var rs = j.id ? S.roles.filter(function (r) { return r.job_id === j.id; }) : [];
  openDrawer(j.id ? "Edit job" : "New job",
    '<form id="jf" novalidate><div class="f"><label class="full">Job name<input name="title" required maxlength="160" value="' + esc(j.title) + '" placeholder="e.g. Spring campaign, Leeds"></label>' +
    '<label>Starts<input name="start" type="date" value="' + esc(j.start_date) + '"></label><label>Ends<input name="end" type="date" value="' + esc(j.end_date) + '"></label>' +
    '<label class="full">Location<input name="location" value="' + esc(j.location) + '" placeholder="e.g. Leeds"></label>' +
    '<label class="full">Notes for crew<textarea name="notes" placeholder="Call time, parking, kit, anything crew should know before saying yes">' + esc(j.notes) + "</textarea></label></div>" +
    (j.id ? "" : '<div style="margin:4px 0 8px;font-weight:800">Roles you need</div><div id="jroles"></div><button type="button" class="btn btn-sm btn-line" id="jaddrole">+ Add a role</button><p class="small muted">You\'ll choose who to ask for each role next.</p>') +
    '<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:800">How Holdsy asks</summary><div class="f" style="margin-top:10px"><label>Chase after (hours)<input name="chase" type="number" min="1" max="168" value="' + esc(j.chase_after_hours || 24) + '"></label><label>Move on after (hours)<input name="giveup" type="number" min="2" max="336" value="' + esc(j.give_up_after_hours || 48) + '"></label>' +
    '<label class="inline full"><input type="checkbox" name="auto"' + (j.auto_next === false ? "" : " checked") + "> Ask the next person automatically when someone says no or doesn't reply</label>" +
    '<label class="inline full"><input type="checkbox" name="release"' + (j.release_when_full === false ? "" : " checked") + "> When a role is full, let everyone else know they're free</label></div></details><p class=\"err\"></p></form>",
    (j.id ? '<button class="btn btn-ghost danger" data-act="del-job" data-id="' + esc(j.id) + '">Delete</button>' : "") + '<button class="btn btn-line" data-close>Cancel</button><button class="btn" type="submit" form="jf">' + (j.id ? "Save" : "Create job") + "</button>");
  var roles = [{ title: "", positions: 1, day_rate: "" }];
  function drawRoles() {
    var box = $("#jroles"); if (!box) return;
    box.innerHTML = roles.map(function (r, i) { return '<div class="f" style="grid-template-columns:2fr 1fr 1fr auto;align-items:end"><label>Role<input data-ri="' + i + '" data-k="title" list="rolelist" value="' + esc(r.title) + '" placeholder="e.g. Gaffer"></label><label>How many<input data-ri="' + i + '" data-k="positions" type="number" min="1" max="50" value="' + esc(r.positions) + '"></label><label>Day rate<input data-ri="' + i + '" data-k="day_rate" type="number" min="0" step="1" value="' + esc(r.day_rate) + '"></label><button type="button" class="btn btn-ghost btn-sm" data-rdel="' + i + '" style="margin-bottom:12px" aria-label="Remove">✕</button></div>'; }).join("") + roleList();
  }
  drawRoles();
  var jr = $("#jroles");
  if (jr) {
    jr.addEventListener("input", function (e) { var t = e.target; if (t.dataset.ri != null) roles[+t.dataset.ri][t.dataset.k] = t.value; });
    jr.addEventListener("click", function (e) { var b = e.target.closest("[data-rdel]"); if (b) { roles.splice(+b.dataset.rdel, 1); drawRoles(); } });
    $("#jaddrole").addEventListener("click", function () { roles.push({ title: "", positions: 1, day_rate: "" }); drawRoles(); });
  }
  $("#jf").addEventListener("submit", async function (e) {
    e.preventDefault(); var el = e.target.elements, err = e.target.querySelector(".err"); err.textContent = "";
    if (!el.title.value.trim()) { err.textContent = "Give the job a name."; return; }
    if (el.start.value && el.end.value && el.end.value < el.start.value) { err.textContent = "The end date is before the start date."; return; }
    var data = { title: el.title.value.trim(), start_date: el.start.value || null, end_date: el.end.value || el.start.value || null, location: el.location.value.trim() || null, notes: el.notes.value.trim() || null, chase_after_hours: Math.min(168, Math.max(1, +el.chase.value || 24)), give_up_after_hours: Math.min(336, Math.max(2, +el.giveup.value || 48)), auto_next: el.auto.checked, release_when_full: el.release.checked };
    if (data.give_up_after_hours <= data.chase_after_hours) { err.textContent = "\"Move on after\" needs to be longer than \"Chase after\"."; return; }
    await run(async function () {
      if (j.id) { q(await sb.from("jobs").update(data).eq("id", j.id)); toast("Job saved"); closeDrawer(); await refresh(); return; }
      var nj = q(await sb.from("jobs").insert(Object.assign({ company_id: S.cid }, data)).select().single());
      var rr = roles.filter(function (r) { return String(r.title).trim(); }).map(function (r) { return { job_id: nj.id, title: String(r.title).trim(), positions: Math.max(1, Math.min(50, +r.positions || 1)), day_rate: r.day_rate === "" ? null : Number(r.day_rate) }; });
      if (rr.length) q(await sb.from("job_roles").insert(rr));
      closeDrawer(); await refresh(); go("job/" + nj.id); toast("Job created. Now pick who to ask for each role.");
    }, e.target.querySelector("[type=submit]") || document.querySelector('[form="jf"]')).catch(function () { });
  });
}
var ROLES = ["Producer", "Production Manager", "Production Coordinator", "Director", "1st AD", "2nd AD", "DoP", "Camera Operator", "1st AC", "2nd AC", "DIT", "Gaffer", "Best Boy", "Spark", "Grip", "Sound Recordist", "Boom Op", "Art Director", "Props", "Hair & Make-up", "Stylist", "Wardrobe", "Runner", "Driver", "Editor", "Colourist", "Photographer", "Drone Operator", "Steadicam Operator", "Location Manager"];
function roleList() { return '<datalist id="rolelist">' + ROLES.map(function (r) { return "<option>" + esc(r) + "</option>"; }).join("") + "</datalist>"; }

/* ---------- one job ---------- */
function viewJob(page, title, acts) {
  var j = byId(S.jobs, V.id);
  if (!j) { title.textContent = "Job"; page.innerHTML = '<div class="card empty">That job isn\'t here. <button class="link" data-go="jobs">Back to jobs</button></div>'; return; }
  title.innerHTML = esc(j.title) + " " + pill(j.status, JOB_LABEL[j.status]);
  var rs = S.roles.filter(function (r) { return r.job_id === j.id; });
  var hasAsks = S.asks.some(function (a) { return a.job_id === j.id; });
  acts.innerHTML = '<button class="btn btn-line" data-act="edit-job" data-id="' + esc(j.id) + '">Edit</button>' +
    (j.status === "draft" ? '<button class="btn btn-ora" data-act="start-job" data-id="' + esc(j.id) + '"' + (hasAsks ? "" : " disabled title=\"Add crew to a role first\"") + ">Start asking crew</button>" : "") +
    (j.status === "live" ? '<button class="btn btn-line" data-act="pause-job" data-id="' + esc(j.id) + '">Pause</button>' : "") +
    (j.status === "done" || j.status === "cancelled" ? '<button class="btn btn-line" data-act="reopen-job" data-id="' + esc(j.id) + '">Reopen</button>' : "");
  var jact = S.activity.filter(function (x) { return x.job_id === j.id; });
  page.innerHTML = '<p class="muted" style="margin-top:-8px">' + esc(dates(j.start_date, j.end_date)) + (j.location ? " · " + esc(j.location) : "") + " · chases after " + j.chase_after_hours + "h, moves on after " + j.give_up_after_hours + "h" + (j.auto_next ? "" : " · asks one at a time only when you say") + "</p>" +
    (j.status === "draft" ? '<div class="card" style="background:var(--lil3);border-color:var(--lil2)"><div class="card-b"><b>Next:</b> add people to each role in the order you\'d like them asked, then press <b>Start asking crew</b>. Holdsy emails the first person, chases, and moves down the list until each role is full.</div></div>' : "") +
    '<div class="cols"><div>' + (rs.length ? rs.map(function (r) { return roleCard(j, r); }).join("") : '<div class="card empty">No roles yet.</div>') +
    '<button class="btn btn-line" data-act="add-role" data-id="' + esc(j.id) + '">+ Add a role</button></div>' +
    '<section class="card"><div class="card-h"><h2>Activity</h2></div><div class="card-b">' + activityHTML(jact) + "</div>" + (j.notes ? '<div class="card-b" style="border-top:1px solid var(--line)"><div class="small muted" style="font-weight:800">Notes for crew</div><div style="white-space:pre-wrap">' + esc(j.notes) + "</div></div>" : "") + "</section></div>";
}
function roleCard(j, r) {
  var st = roleStats(r);
  var as = S.asks.filter(function (a) { return a.role_id === r.id; }).sort(function (a, b) { return a.rank - b.rank || (a.created_at < b.created_at ? -1 : 1); });
  return '<div class="role card"><div class="role-h"><h3>' + esc(r.title) + "</h3>" + pill(r.status, r.status === "filled" ? "Full" : st.booked + "/" + r.positions + " booked") + '<span class="small muted">' + (r.day_rate != null ? esc(money(r.day_rate, cur())) + "/day" : "No rate set") + (r.positions > 1 ? " · needs " + r.positions : "") + '</span><button class="btn btn-sm btn-ghost" data-act="edit-role" data-id="' + esc(r.id) + '">Edit</button></div>' +
    (as.length ? '<ul class="rows">' + as.map(function (a, i) {
      var c = byId(S.crew, a.crew_id) || {};
      var when = a.status === "asked" ? "asked " + ago(a.asked_at) + (a.chased_at ? ", chased" : "") : a.replied_at ? "replied " + ago(a.replied_at) : "";
      var btns = "";
      if (a.status === "queued") btns = '<div class="mini"><button data-act="rank" data-id="' + esc(a.id) + '" data-d="-1" title="Move up"' + (i ? "" : " disabled") + '>↑</button><button data-act="rank" data-id="' + esc(a.id) + '" data-d="1" title="Move down">↓</button></div>' + (j.status === "live" ? '<button class="btn btn-sm btn-line" data-act="ask-now" data-id="' + esc(a.id) + '">Ask now</button>' : "") + '<button class="btn btn-sm btn-ghost" data-act="del-ask" data-id="' + esc(a.id) + '" aria-label="Remove">✕</button>';
      else if (a.status === "maybe") btns = '<button class="btn btn-sm" data-act="decide" data-id="' + esc(a.id) + '" data-ok="1">Book</button><button class="btn btn-sm btn-line" data-act="decide" data-id="' + esc(a.id) + '" data-ok="0">Pass</button>';
      else if (a.status === "no_reply" && j.status === "live") btns = '<button class="btn btn-sm btn-line" data-act="ask-now" data-id="' + esc(a.id) + '">Ask again</button>';
      return '<li style="align-items:flex-start"><span class="rank">' + (i + 1) + "</span>" + av(c.name) + '<div class="grow"><div class="t">' + esc(c.name || "Removed crew") + ' <span class="small muted" style="font-weight:400">' + esc(c.role || "") + "</span></div><div class=\"small muted\">" + esc(when) + (a.agreed_rate != null && a.status === "confirmed" ? " · " + esc(money(a.agreed_rate, cur())) + "/day" : "") + (a.counter_rate != null && a.status === "maybe" ? " · asked for " + esc(money(a.counter_rate, cur())) + "/day" : "") + "</div>" + (a.reply_note ? '<div class="note">“' + esc(a.reply_note) + '”</div>' : "") + "</div>" + pill(a.status, ASK_LABEL[a.status]) + '<div class="acts">' + btns + "</div></li>";
    }).join("") + "</ul>" : '<p class="muted small" style="margin:6px 0">Nobody on the list yet.</p>') +
    '<button class="btn btn-sm btn-line" data-act="add-ask" data-id="' + esc(r.id) + '" style="margin-top:8px">+ Add people to ask</button></div>';
}
function roleForm(jobId, r) {
  r = r || {};
  openDrawer(r.id ? "Edit role" : "Add a role", '<form id="rf2" novalidate><label>Role<input name="title" list="rolelist" required value="' + esc(r.title) + '"></label><div class="f"><label>How many<input name="positions" type="number" min="1" max="50" value="' + esc(r.positions || 1) + '"></label><label>Day rate<input name="rate" type="number" min="0" value="' + esc(r.day_rate) + '"></label></div>' + roleList() + '<p class="err"></p></form>',
    (r.id ? '<button class="btn btn-ghost danger" data-act="del-role" data-id="' + esc(r.id) + '">Delete role</button>' : "") + '<button class="btn btn-line" data-close>Cancel</button><button class="btn" type="submit" form="rf2">Save</button>');
  $("#rf2").addEventListener("submit", async function (e) {
    e.preventDefault(); var el = e.target.elements; if (!el.title.value.trim()) return;
    var data = { title: el.title.value.trim(), positions: Math.max(1, Math.min(50, +el.positions.value || 1)), day_rate: el.rate.value === "" ? null : Number(el.rate.value) };
    await run(async function () { if (r.id) q(await sb.from("job_roles").update(data).eq("id", r.id)); else q(await sb.from("job_roles").insert(Object.assign({ job_id: jobId }, data))); closeDrawer(); await refresh(); }, document.querySelector('[form="rf2"]')).catch(function () { });
  });
}
function addAskForm(r) {
  var on = S.asks.filter(function (a) { return a.role_id === r.id; }).map(function (a) { return a.crew_id; });
  var norm = function (s) { return String(s || "").toLowerCase(); };
  var fits = function (c) { var x = norm(c.role).trim(), t = norm(r.title).trim(); return !!x && !!t && (x.indexOf(t) > -1 || t.indexOf(x) > -1); };
  var list = S.crew.filter(function (c) { return on.indexOf(c.id) < 0; }).sort(function (a, b) { return (fits(b) - fits(a)) || String(a.name).localeCompare(b.name); });
  var picked = [];
  openDrawer("Who to ask: " + r.title, (list.length ? '<p class="muted" style="margin-top:0">Tick people in the order you\'d like them asked. People who do this role are at the top.</p><input id="aq" class="search" placeholder="Search your crew" style="margin-bottom:10px"><ul class="rows" id="alist">' + list.map(function (c) { return '<li data-cid="' + esc(c.id) + '" data-s="' + esc(norm(c.name + " " + c.role + " " + c.town)) + '"><label class="inline grow" style="margin:0;cursor:pointer"><input type="checkbox" value="' + esc(c.id) + '">' + av(c.name) + '<span class="grow"><b>' + esc(c.name) + '</b><br><span class="small muted">' + esc([c.role, c.town, c.day_rate != null ? money(c.day_rate, cur()) + "/day" : ""].filter(Boolean).join(" · ")) + '</span></span></label><span class="rank small" data-order></span></li>'; }).join("") + "</ul>" : '<div class="empty">Everyone on your crew list is already on this role.</div>') + '<p><button class="link" data-act="add-crew">+ Add someone new to your crew</button></p><p class="err"></p>',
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
  title.textContent = "Crew";
  acts.innerHTML = '<button class="btn btn-line" data-act="import">Import from Excel</button><button class="btn" data-act="add-crew">+ Add crew</button>';
  var v = V.crewQ.toLowerCase();
  var cs = S.crew.filter(function (c) { return !v || [c.name, c.role, c.town, c.email].join(" ").toLowerCase().indexOf(v) > -1; });
  page.innerHTML = '<div class="toolbar"><input id="cq" class="search" placeholder="Search name, role, town" value="' + esc(V.crewQ) + '"><span class="sp"></span><span class="small muted">' + S.crew.length + " on your list</span></div>" +
    (S.crew.length ? '<section class="card"><div class="card-b" style="padding-top:6px"><table class="tbl"><thead><tr><th>Name</th><th>Role</th><th class="hide-m">Town</th><th class="hide-m">Day rate</th><th class="hide-m">Booked</th></tr></thead><tbody>' +
      cs.map(function (c) { var n = S.asks.filter(function (a) { return a.crew_id === c.id && a.status === "confirmed"; }).length; return '<tr data-act="edit-crew" data-id="' + esc(c.id) + '"><td><b>' + esc(c.name) + '</b><div class="small muted">' + esc(c.email) + "</div></td><td>" + esc(c.role) + '</td><td class="hide-m">' + esc(c.town) + '</td><td class="hide-m">' + esc(money(c.day_rate, cur())) + '</td><td class="hide-m">' + (n ? n + " job" + (n === 1 ? "" : "s") : "") + "</td></tr>"; }).join("") + "</tbody></table>" + (cs.length ? "" : '<div class="empty">No matches.</div>') + "</div></section>"
      : '<div class="card empty"><div class="big">👥</div><p>Your crew list is empty. Add the people you book, or import a spreadsheet.</p><div class="toolbar" style="justify-content:center"><button class="btn" data-act="add-crew">+ Add crew</button><button class="btn btn-line" data-act="import">Import a list</button></div></div>');
  var cq = $("#cq"); if (cq) cq.addEventListener("input", function () { V.crewQ = cq.value; var p = cq.selectionStart; render(); var n = $("#cq"); n.focus(); n.setSelectionRange(p, p); });
}
function crewForm(c, then) {
  c = c || {};
  openDrawer(c.id ? "Edit crew" : "Add crew", (c.id ? "" : '<label class="drop drop-sm" id="cdrop"><input type="file" id="cfile" accept=".xlsx,.xlsm,.xls,.ods,.numbers,.csv,.tsv,.txt,.vcf,text/csv,text/vcard"><b>Got a list? Drop your spreadsheet here</b><span class="small muted">Excel, Google Sheets, CSV or phone contacts. Holdsy adds everyone for you.</span></label><div class="or"><span>or add one person</span></div>') + '<form id="cf" novalidate><div class="f"><label class="full">Name<input name="name" required maxlength="120" value="' + esc(c.name) + '"></label><label>Email<input name="email" type="email" required value="' + esc(c.email) + '"></label><label>Mobile<input name="phone" type="tel" value="' + esc(c.phone) + '"></label><label>Role<input name="role" list="rolelist" value="' + esc(c.role) + '"></label><label>Town<input name="town" value="' + esc(c.town) + '"></label><label>Day rate<input name="rate" type="number" min="0" value="' + esc(c.day_rate) + '"></label><label class="full">Notes<textarea name="notes" placeholder="Kit, credits, anything to remember">' + esc(c.notes) + "</textarea></label></div>" + roleList() + '<p class="small muted">Holdsy emails crew to ask if they\'re free, so an email address is needed.</p><p class="err"></p></form>',
    (c.id ? '<button class="btn btn-ghost danger" data-act="del-crew" data-id="' + esc(c.id) + '">Delete</button>' : "") + '<button class="btn btn-line" data-close>Cancel</button><button class="btn" type="submit" form="cf">Save</button>');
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
      if (c.id) q(await sb.from("crew").update(data).eq("id", c.id)); else q(await sb.from("crew").insert(Object.assign({ company_id: S.cid }, data)));
      closeDrawer(); await refresh(); toast(c.id ? "Saved" : data.name + " added"); if (then) then();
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
function importForm(file) {
  openDrawer("Import crew",
    '<p class="muted" style="margin-top:0">Drop in the crew list you already use and Holdsy will add everyone for you. Excel, Google Sheets or Numbers (download as .xlsx or .csv), CSV, or contacts exported from your phone (.vcf).</p>' +
    '<label class="drop" id="idrop"><input type="file" id="ifile" accept=".xlsx,.xlsm,.xls,.ods,.numbers,.csv,.tsv,.txt,.vcf,text/csv,text/vcard"><b>Drop your file here</b><span class="small muted">or tap to choose one</span></label>' +
    '<div class="or"><span>or type them in</span></div><div id="igrid" class="igrid"></div><button type="button" class="btn btn-sm btn-line" id="iaddrow">+ Add another person</button>' +
    '<details style="margin:12px 0 10px"><summary class="small" style="cursor:pointer;font-weight:700">Or paste from a spreadsheet</summary><textarea id="ipaste" style="min-height:120px;margin-top:8px" placeholder="Name, Email, Phone, Role, Town, Day rate&#10;Jess Hartley, jess@example.com, 07700 900123, DoP, Leeds, 650"></textarea></details>' +
    '<div id="iprev" class="small"></div><p class="err"></p>',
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

/* ---------- team ---------- */
function viewTeam(page, title, acts) {
  title.textContent = "Team";
  var seats = PLANS[planKey()].seats, used = seatsUsed(), full = seats != null && used >= seats;
  acts.innerHTML = isOwner() && !full ? '<button class="btn" data-act="invite">+ Invite someone</button>' : "";
  var seatLine = '<p class="small muted" style="margin:0 0 8px">' + (seats == null ? "Unlimited team logins on " + esc(PLANS[planKey()].name) + "." : used + " of " + seats + " team login" + (seats === 1 ? "" : "s") + " used on " + esc(PLANS[planKey()].name) + " (invites waiting count too).") + "</p>" +
    (full && isOwner() ? '<div class="note" style="margin:0 0 10px">' + (planKey() === "solo" ? "Solo PM is just you. Switch to <b>Production company</b> to add up to 5 people." + (S.company.subscription_status === "trialing" ? ' <button class="link" data-act="set-plan" data-plan="production">Try Production free</button>' : "") : "All your team logins are in use. Remove someone or cancel an invite to add someone new.") + "</div>" : "");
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
    '<div class="f"><label>Currency<select name="cur"' + (own ? "" : " disabled") + ">" + ["GBP", "EUR", "USD"].map(function (x) { return "<option" + (c.currency === x ? " selected" : "") + ">" + x + "</option>"; }).join("") + '</select></label><label>Time zone<input name="tz" value="' + esc(c.timezone) + '"' + (own ? "" : " disabled") + "></label></div><p class=\"err\"></p>" + (own ? '<button class="btn">Save</button>' : '<p class="small muted">Only the owner can change these.</p>') + "</form></div></section>" +
    '<section class="card"><div class="card-h"><h2>Your plan</h2></div><div class="card-b">' + planCard() + '</div><div class="card-h"><h2>You</h2></div><div class="card-b small">' + esc(S.user.email) + '<p><button class="btn btn-line btn-sm" data-act="signout">Sign out</button></p></div></section></div>';
  if (own) $("#sf").addEventListener("submit", async function (e) {
    e.preventDefault(); var el = e.target.elements;
    await run(async function () { q(await sb.from("companies").update({ name: el.name.value.trim(), reply_to_email: el.reply.value.trim() || null, currency: el.cur.value, timezone: el.tz.value.trim() || "Europe/London" }).eq("id", S.cid)); await loadCompanies(); await refresh(); toast("Saved"); }, e.target.querySelector(".btn")).catch(function () { });
  });
}

function planCard() {
  var c = S.company, k = planKey(), P = PLANS[k], cur = c.currency || "GBP", seats = P.seats, out = "";
  out += '<div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap"><b style="font-size:20px">' + esc(P.name) + '</b><span class="muted">' + priceOf(k, cur) + "/month" + (k === "studio" ? " (from)" : "") + "</span></div>";
  out += '<p class="small muted" style="margin:4px 0 10px">' + esc(P.blurb) + " " + (seats == null ? "Unlimited team logins." : seats + " team login" + (seats === 1 ? "" : "s") + ", " + seatsUsed() + " in use.") + "</p>";
  if (c.subscription_status === "comped" && !viewAs()) out += '<p class="small">Complimentary account. No billing.</p>';
  if (c.subscription_status === "trialing") {
    out += '<p style="margin:0 0 8px">' + trialLine() + "</p>";
    if (isOwner()) {
      var other = k === "solo" ? "production" : "solo";
      out += '<p class="small" style="margin:0 0 6px">Free to switch while you\'re trying Holdsy:</p><div class="toolbar" style="margin:0"><button class="btn btn-sm' + (other === "production" ? "" : " btn-line") + '" data-act="set-plan" data-plan="' + other + '">Switch to ' + esc(PLANS[other].name) + " (" + priceOf(other, cur) + '/mo)</button><a class="btn btn-sm btn-ghost" href="mailto:hello@mobbr.co?subject=Holdsy%20Studio">Talk to us about Studio</a></div>';
    }
    out += '<p class="small muted">Checkout is coming soon. You won\'t be charged during your trial.</p>';
  }
  if (S.admin) {
    var v = viewAs();
    out += '<div style="border-top:1px solid var(--line);margin-top:14px;padding-top:12px"><div class="small" style="font-weight:700;margin-bottom:6px">Holdsy admin · preview the app as</div><div class="toolbar" style="margin:0">' +
      [["", "My real plan"], ["solo", "Solo PM"], ["production", "Production"], ["studio", "Studio"]].map(function (x) { return '<button class="btn btn-sm' + (v === x[0] ? "" : " btn-line") + '" data-act="view-as" data-plan="' + x[0] + '">' + x[1] + "</button>"; }).join("") +
      '</div><p class="small muted" style="margin:6px 0 0">Only changes what you see. Your company stays on ' + esc(PLANS[S.company.plan] ? PLANS[S.company.plan].name : S.company.plan) + ".</p></div>";
  }
  return out;
}

/* ---------- actions ---------- */
document.addEventListener("click", async function (e) {
  if (e.target.closest("[data-close]") || e.target.id === "scrim") { closeDrawer(); return; }
  var g = e.target.closest("[data-go]"); if (g && !e.target.closest("button[data-act]")) { go(g.getAttribute("data-go")); return; }
  var au = e.target.closest("[data-auth]"); if (au) { authView(au.getAttribute("data-auth")); return; }
  var b = e.target.closest("[data-act]"); if (!b) return;
  var a = b.getAttribute("data-act"), id = b.getAttribute("data-id");
  try {
    if (a === "signout") { await sb.auth.signOut(); location.href = "/app.html"; }
    else if (a === "new-job") jobForm();
    else if (a === "edit-job") jobForm(byId(S.jobs, id));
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
    else if (a === "invite") inviteForm();
    else if (a === "set-plan") { var np = b.getAttribute("data-plan"); if (!confirm("Switch to " + PLANS[np].name + "?")) return; await run(async function () { q(await sb.rpc("set_plan", { p_company: S.cid, p_plan: np })); await refresh(); toast("You're now trying " + PLANS[np].name); }, b); }
    else if (a === "view-as") { try { var vv = b.getAttribute("data-plan"); if (vv) localStorage.setItem("holdsy-view-as", vv); else localStorage.removeItem("holdsy-view-as"); } catch (x) { /* storage off */ } render(); toast(b.getAttribute("data-plan") ? "Previewing " + PLANS[b.getAttribute("data-plan")].name : "Back to your real plan"); }
    else if (a === "cancel-invite") await run(async function () { q(await sb.from("invites").delete().eq("id", id)); await refresh(); }, b);
    else if (a === "remove-member") { var m = S.members.find(function (x) { return x.user_id === id; }); if (!confirm("Remove " + (m.name || m.email) + " from the team?")) return; await run(async function () { q(await sb.from("company_members").delete().eq("company_id", S.cid).eq("user_id", id)); await refresh(); toast("Removed"); }, b); }
  } catch (x) { /* shown by run() */ }
});
document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeDrawer(); });

/* ---------- help assistant ---------- */
var H = { msgs: [], busy: false, open: false };
try { H.msgs = JSON.parse(sessionStorage.getItem("holdsy-help") || "[]"); } catch (e) { H.msgs = []; }
function saveHelp() { try { sessionStorage.setItem("holdsy-help", JSON.stringify(H.msgs.slice(-30))); } catch (e) { /* storage off */ } }
function mdLite(t) {
  return esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|\n)(\d+)\. /g, "$1<span class=\"hn\">$2.</span> ").replace(/(^|\n)[-•] /g, "$1• ").replace(/\n/g, "<br>");
}
var HELP_STARTERS = ["How do I import my crew list?", "How does Holdsy decide who to ask?", "A crew member says they didn't get the email", "How do I add someone to my team?"];
function helpMount() {
  if (document.getElementById("helpbtn")) return;
  var b = document.createElement("button"); b.id = "helpbtn"; b.type = "button"; b.setAttribute("aria-label", "Help"); b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z"/><path d="M9.5 9.5a2.5 2.5 0 014.8.8c0 1.7-2.3 2.2-2.3 3.7M12 17h.01"/></svg><span>Help</span>';
  var p = document.createElement("section"); p.id = "helppanel"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "Holdsy help");
  p.innerHTML = '<div class="hp-h"><span class="brand" style="padding:0;font-size:16px"><i style="width:24px;height:24px"></i>Holdsy help</span><span class="sp"></span><button type="button" class="btn btn-ghost btn-sm" data-help="new" title="Start again">New chat</button><button type="button" class="btn btn-ghost btn-sm" data-help="close" aria-label="Close">✕</button></div>' +
    '<div class="hp-b" id="hpmsgs" aria-live="polite"></div>' +
    '<form class="hp-f" id="hpform"><textarea id="hpin" rows="1" maxlength="1500" placeholder="Ask anything about using Holdsy…" aria-label="Your question"></textarea><button class="btn btn-sm" id="hpsend">Send</button></form>' +
    '<div class="hp-x"><button type="button" class="link" data-help="team">Send this to the Holdsy team</button><span class="small muted" style="margin-left:auto">AI answers can be wrong</span></div>';
  document.body.appendChild(b); document.body.appendChild(p);
  b.addEventListener("click", function () { helpToggle(true); });
  p.addEventListener("click", function (e) { var a = e.target.closest("[data-help]"); if (!a) return; var k = a.getAttribute("data-help");
    if (k === "close") helpToggle(false); else if (k === "new") { H.msgs = []; saveHelp(); helpDraw(); } else if (k === "team") helpTeam(); else if (k === "ask") helpAsk(a.textContent); });
  var inp = p.querySelector("#hpin");
  inp.addEventListener("input", function () { inp.style.height = "auto"; inp.style.height = Math.min(120, inp.scrollHeight) + "px"; });
  inp.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); p.querySelector("#hpform").requestSubmit(); } });
  p.querySelector("#hpform").addEventListener("submit", function (e) { e.preventDefault(); var v = inp.value.trim(); if (!v || H.busy) return; inp.value = ""; inp.style.height = "auto"; helpAsk(v); });
  helpDraw();
}
function helpToggle(on) {
  H.open = on; var p = document.getElementById("helppanel"); if (!p) return;
  p.classList.toggle("on", on); document.getElementById("helpbtn").classList.toggle("hide", on);
  if (on) { helpDraw(); setTimeout(function () { var i = document.getElementById("hpin"); if (i && window.innerWidth > 820) i.focus(); }, 50); }
}
function helpDraw() {
  var box = document.getElementById("hpmsgs"); if (!box) return;
  var fn = (S.member && S.member.name) ? first(S.member.name) : "";
  box.innerHTML = '<div class="hm a">Hi' + (fn ? " " + esc(fn) : "") + ", I'm the Holdsy help assistant. Ask me how to do something, or tell me what's not working.</div>" +
    (H.msgs.length ? "" : '<div class="hp-s">' + HELP_STARTERS.map(function (q) { return '<button type="button" data-help="ask">' + esc(q) + "</button>"; }).join("") + "</div>") +
    H.msgs.map(function (m) { return '<div class="hm ' + (m.role === "user" ? "u" : "a") + (m.note ? " note" : "") + '">' + (m.role === "user" ? esc(m.content).replace(/\n/g, "<br>") : mdLite(m.content)) + "</div>"; }).join("") +
    (H.busy ? '<div class="hm a typing"><i></i><i></i><i></i></div>' : "");
  box.scrollTop = box.scrollHeight;
  var s = document.getElementById("hpsend"); if (s) s.disabled = H.busy;
}
async function helpCall(body) {
  var r = await sb.functions.invoke("holdsy-support", { body: Object.assign({ page: V.view, company_id: S.cid || null }, body) });
  if (r.error) { var msg = ""; try { msg = (await r.error.context.json()).error || ""; } catch (e) { /* no body */ } throw new Error(msg || "network"); }
  return r.data || {};
}
async function helpAsk(q) {
  if (H.busy) return;
  H.msgs.push({ role: "user", content: q }); H.busy = true; helpDraw();
  try {
    var d = await helpCall({ action: "chat", messages: H.msgs.filter(function (m) { return !m.note; }).map(function (m) { return { role: m.role, content: m.content }; }) });
    H.msgs.push({ role: "assistant", content: d.reply || d.error || "Sorry, I couldn't answer that just now." });
  } catch (e) {
    H.msgs.push({ role: "assistant", content: "I couldn't connect just now. Check your internet and try again, or tap **Send this to the Holdsy team**.", note: true });
  }
  H.busy = false; saveHelp(); helpDraw();
}
async function helpTeam() {
  if (H.busy) return;
  var note = prompt("Anything to add for the Holdsy team? They'll see this conversation and reply to " + (S.user ? S.user.email : "your email") + ".", "");
  if (note === null) return;
  H.busy = true; helpDraw();
  try {
    var d = await helpCall({ action: "escalate", note: note, messages: H.msgs.filter(function (m) { return !m.note; }) });
    H.msgs.push({ role: "assistant", content: d.emailed ? "Sent. The Holdsy team has this conversation and will reply to **" + S.user.email + "**, usually within a working day." : "Saved for the Holdsy team. They'll pick it up and reply to **" + S.user.email + "**. If it's urgent, email hello@mobbr.co.", note: true });
  } catch (e) { H.msgs.push({ role: "assistant", content: "That didn't send. Please email **hello@mobbr.co** and we'll help.", note: true }); }
  H.busy = false; saveHelp(); helpDraw();
}

/* ---------- boot + live refresh ---------- */
var busy = false;
async function refresh(full) {
  if (busy) return; busy = true;
  try { if (full) await loadCompanies(); await loadAll(); render(); }
  catch (e) { if (/JWT|session/i.test(String(e && e.message))) location.reload(); else console.warn(e); }
  finally { busy = false; }
}
async function boot() {
  var s = (await sb.auth.getSession()).data.session;
  if (location.hash === "#reset" && s) { resetView(); return; }
  var su = /^#signup/.test(location.hash); if (su) wantedPlan();
  if (!s) { authView(pendingInvite() || su ? "up" : "in"); return; }
  if (su) history.replaceState(null, "", "/app.html");
  S.user = s.user;
  await handleInvite();
  await loadCompanies();
  if (!S.cid) { onboardView(); return; }
  await loadAll();
  route();
  helpMount();
}
window.addEventListener("hashchange", route);
setInterval(function () { if (document.visibilityState === "visible" && S.company && !$("#drawer.on")) refresh(); }, 20000);
document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible" && S.company) refresh(); });
sb.auth.onAuthStateChange(function (ev) { if (ev === "PASSWORD_RECOVERY") resetView(); if (ev === "SIGNED_OUT") { S.company = null; } });
boot().catch(function (e) { app.innerHTML = '<div class="loading">Couldn\'t load Holdsy. ' + esc(friendly(e)) + ' <button class="link" onclick="location.reload()">Try again</button></div>'; });
