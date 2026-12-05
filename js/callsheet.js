// Call sheet page for one crew member: no login. ?t= is their personal call sheet link.
import { sb, esc, dates, first, friendly, countryFromToken, w, locale } from "/js/sb.js";

var box = document.getElementById("r");
var token = new URLSearchParams(location.search).get("t") || "";
var D = null;

function msg(title, text) {
  box.innerHTML = '<div class="brand"><i></i>holdsy</div><h1 class="d up" style="font-size:24px;margin:10px 0 6px">' + esc(title) + '</h1><p class="muted">' + text + "</p>";
}
function para(t) { return esc(t || "").replace(/\n/g, "<br>"); }
function row(k, val) { return val ? '<div class="cs-row"><span>' + esc(k) + "</span><div>" + para(val) + "</div></div>" : ""; }
function mapLink(a) { return a ? ' <a class="link small" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(a) + '">Map</a>' : ""; }

var SH = [];
function specs(x) { return [x.size, x.angle, x.movement, x.lens, x.camera ? x.camera + " cam" : "", x.fps ? x.fps + " fps" : "", x.est_mins ? x.est_mins + " min" : ""].filter(Boolean); }
function shotsBlock() {
  if (!SH.length) return "";
  var done = SH.filter(function (x) { return x.done; }).length;
  return '<div class="card" style="margin:0 0 14px" id="shotlist"><div class="card-b"><div style="display:flex;justify-content:space-between;align-items:center"><b>Shot list</b><span class="small" style="font-weight:700">' + done + " of " + SH.length + ' shot</span></div><div class="bar" style="margin:8px 0 4px"><i style="width:' + Math.round(done / SH.length * 100) + '%"></i></div>' +
    '<p class="small muted" style="margin:6px 0 0">Tick shots off as you get them. Everyone on the job sees it.</p><ul class="shots">' + SH.map(function (x) {
      var sp = specs(x);
      return '<li class="shot' + (x.done ? " done" : "") + '"><button class="shot-tick" data-shot="' + esc(x.id) + '" aria-pressed="' + !!x.done + '" aria-label="' + (x.done ? "Mark as not shot" : "Mark as shot") + '">' + (x.done ? "✓" : "") + '</button><div class="grow" style="min-width:0"><div class="t" style="font-weight:600">' + (x.shot ? '<span class="shot-no">' + esc(x.shot) + "</span>" : "") + (x.scene ? '<span class="small muted">Sc ' + esc(x.scene) + "</span> " : "") + esc(x.description) + "</div>" +
        (sp.length ? '<div class="shot-specs">' + sp.map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") + "</div>" : "") + (x.notes ? '<div class="small muted" style="margin-top:4px">' + esc(x.notes) + "</div>" : "") +
        (x.done && x.done_by ? '<div class="small" style="margin-top:4px;color:#0B6B43">Ticked by ' + esc(x.done_by) + "</div>" : "") + "</div></li>";
    }).join("") + "</ul></div></div>";
}
async function loadShots() { try { var r = await sb.rpc("callsheet_shots", { p_token: token }); if (!r.error && Array.isArray(r.data)) SH = r.data; } catch (x) { /* shot list is optional */ } }
box.addEventListener("click", async function (e) {
  var b = e.target.closest("[data-shot]"); if (!b) return;
  var x = SH.find(function (y) { return y.id === b.dataset.shot; }); if (!x) return;
  var nv = !x.done; x.done = nv; x.done_by = nv ? (D.crew_name || null) : null; draw();
  try { var r = await sb.rpc("callsheet_shot_tick", { p_token: token, p_shot: x.id, p_done: nv }); if (r.error || !r.data || !r.data.ok) throw r.error || new Error("not saved"); x.done_by = r.data.done_by; draw(); }
  catch (er) { x.done = !nv; draw(); var pe = document.getElementById("perr"); if (pe) pe.textContent = "That tick didn't save. Check your signal and try again."; }
});
setInterval(async function () { if (D && SH.length && document.visibilityState === "visible") { await loadShots(); draw(); } }, 30000);
function draw() {
  var d = D;
  box.innerHTML = '<div class="brand"><i></i>holdsy</div>' +
    (d.logo ? '<img src="' + esc(d.logo) + '" alt="" style="max-height:44px;max-width:160px;margin-bottom:10px">' : "") +
    '<div class="small muted" style="font-weight:800">' + esc(d.company) + " · call sheet" + (d.version > 1 ? " (version " + d.version + ")" : "") + "</div>" +
    '<h1 class="d up" style="font-size:26px;margin:8px 0 2px">' + esc(d.job) + "</h1>" +
    '<p class="muted" style="margin:0 0 14px">' + esc(dates(d.shoot_date, d.end_date)) + "</p>" +
    '<div class="cs-call"><span>Your call' + (d.role ? " · " + esc(d.role) : "") + "</span><b>" + esc(d.my_call || "To be confirmed") + "</b></div>" +
    '<div class="card" style="margin:14px 0"><div class="card-b">' +
    row("Unit call", d.call_time) +
    (d.location || d.address ? '<div class="cs-row"><span>Where</span><div>' + para([d.location, d.address].filter(Boolean).join("\n")) + mapLink(d.address || d.location) + "</div></div>" : "") +
    row("Parking", d.parking) + row("Nearest A&E", d.hospital) + row("Weather", d.weather) + row("Contacts", d.contacts) +
    "</div></div>" +
    (d.schedule ? '<div class="card" style="margin:0 0 14px"><div class="card-b"><b>Schedule</b><p style="margin:8px 0 0">' + para(d.schedule) + "</p></div></div>" : "") +
    (d.crew && d.crew.length ? '<div class="card" style="margin:0 0 14px"><div class="card-b"><b>Crew</b><ul class="rows">' + d.crew.map(function (c) { return '<li style="padding:8px 0"><div class="grow"><div class="t" style="font-size:14px">' + esc(c.name) + '</div><div class="small muted">' + esc(c.role || "") + '</div></div><span class="small" style="font-weight:700">' + esc(c.call || "") + "</span></li>"; }).join("") + "</ul></div></div>" : "") +
    (d.notes ? '<div class="note" style="margin:0 0 14px">' + para(d.notes) + "</div>" : "") +
    shotsBlock() +
    '<div class="savebar">' + (d.confirmed ? '<span class="pill s-confirmed">You\'ve confirmed this version ✓</span><button class="btn btn-line btn-sm" onclick="window.print()">Print</button>' : '<span class="small muted">Let ' + esc(d.company) + " know you've got it</span><button class=\"btn\" id=\"ok\">Got it</button>") + "</div>" +
    '<p class="err" id="perr"></p><p class="small muted" style="margin-top:12px">Keep this link. If anything changes you\'ll get an email and this page will update. <a class="link" href="/privacy.html">Privacy</a></p>';
  var ok = document.getElementById("ok");
  if (ok) ok.addEventListener("click", async function () {
    ok.disabled = true; ok.textContent = "Sending…";
    try { var r = await sb.rpc("callsheet_confirm", { p_token: token }); if (r.error) throw r.error; D.confirmed = true; draw(); }
    catch (x) { document.getElementById("perr").textContent = friendly(x); ok.disabled = false; ok.textContent = "Got it"; }
  });
}

(async function () {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return msg("Link not recognised", "This link doesn't look right. Use the link from your email.");
  try {
    var cc = countryFromToken(token); var r = await sb.rpc("callsheet_get", { p_token: token }); await cc;
    if (r.error) throw r.error;
    if (!r.data || !r.data.ok) return msg("Link not recognised", "This call sheet link doesn't work any more. Reply to the email you were sent.");
    D = r.data; document.title = "Call sheet · " + D.job; await loadShots(); draw();
  } catch (x) { msg("Something went wrong", esc(friendly(x)) + " Try again in a minute."); }
})();
