// Crew reply page: no login. The link token in ?t= identifies one ask.
import { sb, esc, money, dates, first, friendly, countryFromToken, w, locale } from "/js/sb.js";

var box = document.getElementById("r");
var token = new URLSearchParams(location.search).get("t") || "";
var A = null;

function head(a) {
  return (a.company_logo ? '<img src="' + esc(a.company_logo) + '" alt="" style="max-height:44px;max-width:160px;margin-bottom:10px">' : "") +
    '<div class="small muted" style="font-weight:800">' + esc(a.company_name) + "</div>";
}
var KIND = { get_in: "Get-in", fit_up: "Fit-up", focus: "Focus", rehearsal: "Rehearsal", tech: "Tech", dress: "Dress", preview: "Preview", press: "Press night", show: "Show", matinee: "Matinee", get_out: "Get-out", travel: "Travel", other: "Call" };
function callName(c) { return c.label || KIND[c.kind] || "Call"; }
function callDay(d) { return new Date(d + "T12:00:00").toLocaleDateString(locale(), { weekday: "short", day: "numeric", month: "short" }); }
function callTime(c) { return c.start ? c.start + (c.end ? "–" + c.end : "") : ""; }
// Theatre jobs book crew for calls (get-in, tech, shows...). TV and film jobs have none, so nothing changes for them.
function callsList(a) {
  var cs = a.calls || []; if (!cs.length) return "";
  return '<ul class="rows" style="margin-top:8px">' + cs.map(function (c) { return '<li style="padding:6px 0"><span class="small" style="min-width:96px;font-weight:600">' + esc(callDay(c.day)) + '</span><span class="grow small"><b>' + esc(callName(c)) + "</b>" + (callTime(c) ? " · " + esc(callTime(c)) : "") + (c.venue ? " · " + esc(c.venue) : "") + "</span></li>"; }).join("") + "</ul>";
}
function details(a) {
  var perCall = (a.calls || []).length > 0;
  var rate = a.day_rate != null ? money(a.day_rate, a.currency) + (perCall ? " a call" : " a day") : "";
  return '<div class="card" style="margin:14px 0"><div class="card-b"><div class="d up" style="font-size:20px">' + esc(a.role_title) + "</div>" +
    '<div style="font-weight:800">' + esc(a.job_title) + "</div>" +
    '<div class="small muted">' + esc([dates(a.start_date, a.end_date), a.location, rate].filter(Boolean).join(" · ")) + "</div>" +
    ((a.calls || []).length ? '<div class="small" style="margin-top:8px;font-weight:700">' + a.calls.length + " call" + (a.calls.length === 1 ? "" : "s") + "</div>" + callsList(a) : "") +
    (a.job_notes ? '<div class="note" style="white-space:pre-wrap;margin-top:8px">' + esc(a.job_notes) + "</div>" : "") + "</div></div>";
}
function done(title, msg) {
  box.innerHTML = '<div class="brand"><i></i>holdsy</div>' + (A ? head(A) : "") + '<h1 class="d up" style="font-size:24px;margin:10px 0 6px">' + esc(title) + '</h1><p class="muted">' + msg + "</p>";
}
var END = {
  confirmed: ["You're booked", "Brilliant. They've been told and you'll get a confirmation email with the details."],
  maybe: ["Sent", "They've got your message and will come back to you. You'll get an email either way."],
  declined: ["No worries", "We've let them know. Thanks for replying, it helps them move on quickly."],
  filled: ["This one's been filled", "Thanks for coming back. The role's already been booked, so you're free."],
  closed: ["This job's closed", "It's no longer taking replies. Nothing more you need to do."],
  already: ["You've already replied", "We've got your answer. If something's changed, reply to the email and it'll reach them."],
  not_found: ["Link not recognised", "This link doesn't work any more. Reply to the email you were sent instead."]
};

function form() {
  var a = A;
  box.innerHTML = '<div class="brand"><i></i>holdsy</div>' + head(a) +
    '<h1 class="d up" style="font-size:24px;margin:10px 0 0">Hi ' + esc(first(a.crew_name) || "there") + ", are you free?</h1>" + details(a) +
    '<div id="pick" style="display:grid;gap:8px"><button class="btn" data-a="yes">Yes, book me</button><button class="btn btn-line" data-a="maybe">Maybe, I\'ve got a question</button><button class="btn btn-ghost" data-a="no">Sorry, I can\'t</button></div>' +
    '<form id="mf" hidden style="margin-top:12px"><label>Message for them<textarea name="note" maxlength="1000" placeholder="e.g. Free Monday to Wednesday, not Thursday"></textarea></label>' +
    '<label>Your day rate (if different)<input name="rate" type="number" min="0" step="1" inputmode="numeric"></label><p class="err"></p><button class="btn" style="width:100%">Send</button></form>' +
    '<p class="err" id="perr"></p><p class="small muted" style="margin-top:16px">Sent by Holdsy for ' + esc(a.company_name) + ". Your answer goes straight to them. <a class=\"link\" href=\"/privacy.html\">Privacy</a></p>";
  box.querySelector("#pick").addEventListener("click", function (e) {
    var b = e.target.closest("[data-a]"); if (!b) return;
    if (b.dataset.a === "maybe") { box.querySelector("#mf").hidden = false; box.querySelector("#mf textarea").focus(); return; }
    send(b.dataset.a, null, null, b);
  });
  box.querySelector("#mf").addEventListener("submit", function (e) {
    e.preventDefault(); var el = e.target.elements;
    if (!el.note.value.trim() && !el.rate.value) { e.target.querySelector(".err").textContent = "Add a message or a rate so they know what you need."; return; }
    send("maybe", el.note.value.trim() || null, el.rate.value === "" ? null : Number(el.rate.value), e.target.querySelector(".btn"));
  });
}
async function send(ans, note, rate, btn) {
  if (btn) btn.disabled = true;
  try {
    var r = await sb.rpc("reply_ask_public", { p_token: token, p_answer: ans, p_note: note, p_rate: rate });
    if (r.error) throw r.error;
    var k = (r.data && r.data.result) || "not_found"; var t = END[k] || END.not_found; done(t[0], t[1]);
  } catch (x) { var p = document.getElementById("perr"); if (p) p.textContent = friendly(x); if (btn) btn.disabled = false; }
}
async function boot() {
  if (!/^[0-9a-f-]{36}$/i.test(token)) { done.apply(null, END.not_found); return; }
  var cc = countryFromToken(token); var r = await sb.rpc("get_ask_public", { p_token: token }); await cc;
  if (r.error) throw r.error;
  A = r.data;
  if (!A) { done.apply(null, END.not_found); return; }
  if (A.job_status === "cancelled" || A.job_status === "done") { done.apply(null, END.closed); return; }
  if (A.status === "confirmed" && (A.calls || []).length) { booked(); return; }
  if (["confirmed", "declined", "maybe", "released"].indexOf(A.status) > -1) { done.apply(null, A.status === "confirmed" ? ["You're booked", "You've already said yes. See you there."] : A.status === "released" ? END.filled : END.already); return; }
  if (A.role_status === "filled") { done.apply(null, END.filled); return; }
  if (A.status === "cancelled") { done.apply(null, END.closed); return; }
  form();
}
boot().catch(function (e) { box.innerHTML = '<div class="brand"><i></i>holdsy</div><p>Something went wrong loading this. ' + esc(friendly(e)) + ' <button class="link" onclick="location.reload()">Try again</button></p>'; });

// Booked on a job with calls: see the calls, and ask for a dep if you can't make one.
var DEP_MSG = { ok: "Sent. They'll approve it and you'll both get an email.", already: "There's already a dep asked for on that call.", need_name: "Add your dep's name.", bad_email: "That email doesn't look right.", past: "That call has already happened.", no_call: "That call isn't on your booking.", not_booked: "This booking isn't active any more." };
function booked() {
  var a = A, today = new Date().toISOString().slice(0, 10), deps = a.deps || [];
  var depOf = function (c) { return deps.find(function (d) { return d.call_id === c.id && d.status !== "declined"; }); };
  var open = (a.calls || []).filter(function (c) { return c.day >= today && !depOf(c); });
  box.innerHTML = '<div class="brand"><i></i>holdsy</div>' + head(a) + '<h1 class="d up" style="font-size:24px;margin:10px 0 0">You\'re booked</h1>' + details(a) +
    (deps.filter(function (d) { return d.status !== "declined"; }).length ? '<div class="card" style="margin:0 0 14px"><div class="card-b"><b>Deps</b><ul class="rows">' + deps.filter(function (d) { return d.status !== "declined"; }).map(function (d) { var c = (a.calls || []).find(function (x) { return x.id === d.call_id; }) || {}; return '<li style="padding:6px 0"><span class="grow small">' + esc(d.name || "Dep") + " covering " + esc(callName(c)) + ", " + esc(c.day ? callDay(c.day) : "") + '</span><span class="pill s-' + (d.status === "approved" ? "confirmed" : "asked") + '">' + (d.status === "approved" ? "Approved" : "Waiting") + "</span></li>"; }).join("") + "</ul></div></div>" : "") +
    (open.length ? '<details class="card" style="margin:0 0 14px"><summary class="card-b" style="cursor:pointer;font-weight:700">Can\'t make a call? Ask for a dep</summary><div class="card-b" style="padding-top:0"><form id="df"><label>Which call?<select name="call">' + open.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(callName(c) + ", " + callDay(c.day) + (callTime(c) ? " " + callTime(c) : "")) + "</option>"; }).join("") + '</select></label><label>Who\'ll cover it?<input name="name" maxlength="120" required placeholder="Their name"></label><label>Their email <span class="muted" style="font-weight:400">(so they get the call details)</span><input name="email" type="email" maxlength="200"></label><label>Message <span class="muted" style="font-weight:400">(optional)</span><textarea name="note" maxlength="1000" placeholder="e.g. They\'ve done the show before"></textarea></label><p class="err"></p><button class="btn" style="width:100%">Ask ' + esc(a.company_name) + "</button></form></div></details>" : "") +
    '<p class="small muted">Sent by Holdsy for ' + esc(a.company_name) + '. <a class="link" href="/privacy.html">Privacy</a></p>';
  var f = document.getElementById("df"); if (!f) return;
  f.addEventListener("submit", async function (e) {
    e.preventDefault(); var el = f.elements, err = f.querySelector(".err"), btn = f.querySelector(".btn"); err.textContent = "";
    if (!el.name.value.trim()) { err.textContent = DEP_MSG.need_name; return; }
    btn.disabled = true;
    try {
      var r = await sb.rpc("request_dep_public", { p_token: token, p_call: el.call.value, p_name: el.name.value.trim(), p_email: el.email.value.trim() || null, p_note: el.note.value.trim() || null });
      if (r.error) throw r.error;
      var k = (r.data && r.data.result) || "not_booked";
      if (k !== "ok") { err.textContent = DEP_MSG[k] || DEP_MSG.not_booked; btn.disabled = false; return; }
      var g = await sb.rpc("get_ask_public", { p_token: token }); if (!g.error && g.data) A = g.data;
      booked(); var p = document.createElement("p"); p.className = "note"; p.textContent = DEP_MSG.ok; box.insertBefore(p, box.querySelector("h1").nextSibling);
    } catch (x) { err.textContent = friendly(x); btn.disabled = false; }
  });
}
