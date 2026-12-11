// Crew availability page: no login. ?t= is the crew member's private availability link.
import { sb, esc, dates, first, friendly, countryFromToken, w, locale } from "/js/sb.js";

var box = document.getElementById("r");
var token = new URLSearchParams(location.search).get("t") || "";
var D = null, off = {}, work = {}, dirty = false, month = 0;
var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
var MAX_MONTHS = 12;

function ymd(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function parse(s) { var p = String(s).split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
var today = ymd(new Date());

function msg(title, text) {
  box.innerHTML = '<div class="brand"><i></i>holdsy</div><h1 class="d up" style="font-size:24px;margin:10px 0 6px">' + esc(title) + '</h1><p class="muted">' + text + "</p>";
}

function monthHTML(offset) {
  var n = new Date(), y = n.getFullYear(), m = n.getMonth() + offset;
  var firstDay = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate();
  var lead = (firstDay.getDay() + 6) % 7; // Monday first
  var cells = "";
  for (var i = 0; i < lead; i++) cells += "<span></span>";
  for (var d = 1; d <= days; d++) {
    var k = ymd(new Date(y, m, d)), past = k < today, w = work[k];
    var cls = "day" + (off[k] ? " off" : "") + (past ? " past" : "") + (k === today ? " today" : "") + (w ? " w-" + w.status : "");
    var lab = d + " " + MONTHS[firstDay.getMonth()] + (off[k] ? ", marked away" : "") + (w ? ", " + w.status + ": " + w.title : "");
    cells += '<button type="button" class="' + cls + '" data-d="' + k + '"' + (past ? " disabled" : "") + ' aria-pressed="' + !!off[k] + '" aria-label="' + esc(lab) + '">' + d + (w ? "<i></i>" : "") + "</button>";
  }
  return '<div class="cal-h"><button type="button" class="btn btn-ghost btn-sm" data-m="-1" aria-label="Previous month"' + (offset <= 0 ? " disabled" : "") + '>‹</button><b>' + MONTHS[firstDay.getMonth()] + " " + firstDay.getFullYear() + '</b><button type="button" class="btn btn-ghost btn-sm" data-m="1" aria-label="Next month"' + (offset >= MAX_MONTHS - 1 ? " disabled" : "") + '>›</button></div>' +
    '<div class="cal"><span class="dow">M</span><span class="dow">T</span><span class="dow">W</span><span class="dow">T</span><span class="dow">F</span><span class="dow">S</span><span class="dow">S</span>' + cells + "</div>";
}

function countOff() { return Object.keys(off).filter(function (k) { return off[k] && k >= today; }).length; }

function draw() {
  var wl = D.work || [];
  box.innerHTML = '<div class="brand"><i></i>holdsy</div>' +
    (D.logo ? '<img src="' + esc(D.logo) + '" alt="" style="max-height:44px;max-width:160px;margin-bottom:10px">' : "") +
    '<div class="small muted" style="font-weight:800">' + esc(D.company) + "</div>" +
    '<h1 class="d up" style="font-size:24px;margin:10px 0 6px">Hi ' + esc(first(D.name) || "there") + ", when can't you work?</h1>" +
    '<p class="muted" style="margin:0 0 14px">Tap the days you\'re away or booked elsewhere. ' + esc(D.company) + " won't ask you about those dates. Everything else counts as free.</p>" +
    '<div id="calwrap">' + monthHTML(month) + "</div>" +
    '<div class="legend-row small"><span><i class="lg off"></i>Away</span><span><i class="lg booked"></i>Booked with ' + esc(D.company) + '</span><span><i class="lg pencilled"></i>Asked or pencilled</span></div>' +
    '<details class="range"><summary>Mark a run of days</summary><div class="f" style="margin-top:10px"><label>From<input type="date" id="rf" min="' + today + '"></label><label>To<input type="date" id="rt" min="' + today + '"></label></div><div class="toolbar" style="margin:0"><button type="button" class="btn btn-line btn-sm" id="raway">Mark as away</button><button type="button" class="btn btn-ghost btn-sm" id="rfree">Mark as free</button></div></details>' +
    (wl.length ? '<div class="card" style="margin:14px 0 0"><div class="card-b" style="padding:14px 16px"><b class="small">Coming up with ' + esc(D.company) + '</b><ul class="rows">' + wl.map(function (w) { return '<li style="padding:8px 0"><div class="grow"><div class="t" style="font-size:14px">' + esc(w.role) + " · " + esc(w.title) + '</div><div class="small muted">' + esc(dates(w.start, w.end)) + "</div></div>" + '<span class="pill ' + (w.status === "booked" ? "s-confirmed" : "s-asked") + '">' + (w.status === "booked" ? "Booked" : "Asked") + "</span></li>"; }).join("") + "</ul></div></div>" : "") +
    '<div class="savebar"><span class="small muted" id="cnt"></span><button class="btn" id="save" disabled>Saved</button></div><p class="err" id="perr"></p>' +
    (D.cal_token ? '<details class="range" id="calendar"' + (location.hash === "#calendar" ? " open" : "") + '><summary>Put your bookings in your phone calendar</summary><p class="small muted" style="margin:8px 0">Jobs you\'re booked or pencilled for with ' + esc(D.company) + ' show up in your own calendar and update on their own.</p><div class="toolbar" style="margin:0"><a class="btn btn-sm" href="webcal://holdsy.app/cal/k/' + esc(D.cal_token) + '.ics">iPhone or Outlook</a><a class="btn btn-sm btn-line" target="_blank" rel="noopener" href="https://calendar.google.com/calendar/r?cid=' + encodeURIComponent("webcal://holdsy.app/cal/k/" + D.cal_token + ".ics") + '">Google Calendar</a></div></details>' : "") +
    '<p class="small muted" style="margin-top:16px">Only ' + esc(D.company) + ' can see this. Keep this link to update it any time. <a class="link" href="/privacy.html">Privacy</a></p>';
  status();
  if (location.hash === "#calendar") { var ce = document.getElementById("calendar"); if (ce) ce.scrollIntoView({ block: "center" }); }
}
function status() {
  var n = countOff(), s = document.getElementById("save");
  document.getElementById("cnt").textContent = n ? n + " day" + (n === 1 ? "" : "s") + " marked away" : "No days marked away";
  s.disabled = !dirty; s.textContent = dirty ? "Save" : "Saved";
}
function redrawCal() { document.getElementById("calwrap").innerHTML = monthHTML(month); status(); }

box.addEventListener("click", async function (e) {
  var b = e.target.closest("button"); if (!b || b.disabled) return;
  if (b.dataset.d) { var k = b.dataset.d; if (off[k]) delete off[k]; else off[k] = true; dirty = true; redrawCal(); var nb = box.querySelector('[data-d="' + k + '"]'); if (nb) nb.focus(); return; }
  if (b.dataset.m) { month = Math.max(0, Math.min(MAX_MONTHS - 1, month + +b.dataset.m)); redrawCal(); return; }
  if (b.id === "raway" || b.id === "rfree") {
    var f = document.getElementById("rf").value, t = document.getElementById("rt").value || f, err = document.getElementById("perr");
    err.textContent = "";
    if (!f) { err.textContent = "Pick a start date."; return; }
    if (t < f) { var x = f; f = t; t = x; }
    if (f < today) f = today;
    var days = 0;
    for (var d = parse(f); ymd(d) <= t && days < 370; d.setDate(d.getDate() + 1), days++) { if (b.id === "raway") off[ymd(d)] = true; else delete off[ymd(d)]; }
    dirty = true;
    var now = new Date(), fd = parse(f); month = Math.max(0, Math.min(MAX_MONTHS - 1, (fd.getFullYear() - now.getFullYear()) * 12 + fd.getMonth() - now.getMonth()));
    redrawCal(); return;
  }
  if (b.id === "save") {
    b.disabled = true; b.textContent = "Saving…";
    try {
      var r = await sb.rpc("avail_save", { p_token: token, p_days: Object.keys(off).filter(function (k) { return off[k] && k >= today; }).sort() });
      if (r.error) throw r.error;
      if (!r.data || !r.data.ok) throw new Error("This link doesn't work any more.");
      dirty = false; status(); document.getElementById("perr").textContent = "";
      var s = document.getElementById("save"); s.textContent = "Saved ✓";
    } catch (x) { document.getElementById("perr").textContent = friendly(x); b.disabled = false; b.textContent = "Save"; }
  }
});
window.addEventListener("beforeunload", function (e) { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

(async function () {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return msg("Link not recognised", "This link doesn't look right. Use the link from your email.");
  try {
    var cc = countryFromToken(token); var r = await sb.rpc("avail_get", { p_token: token }); await cc;
    if (r.error) throw r.error;
    if (!r.data || !r.data.ok) return msg("Link not recognised", "This link doesn't work any more. Ask whoever sent it for a new one.");
    D = r.data;
    (D.days || []).forEach(function (k) { off[k] = true; });
    (D.work || []).forEach(function (w) { for (var d = parse(w.start); ymd(d) <= w.end; d.setDate(d.getDate() + 1)) { var k = ymd(d); if (!work[k] || w.status === "booked") work[k] = w; } });
    draw();
  } catch (x) { msg("Something went wrong", esc(friendly(x)) + " Try again in a minute."); }
})();
