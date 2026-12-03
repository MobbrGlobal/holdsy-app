// Call sheet page for one crew member: no login. ?t= is their personal call sheet link.
import { sb, esc, dates, first, friendly } from "/js/sb.js";

var box = document.getElementById("r");
var token = new URLSearchParams(location.search).get("t") || "";
var D = null;

function msg(title, text) {
  box.innerHTML = '<div class="brand"><i></i>holdsy</div><h1 class="d up" style="font-size:24px;margin:10px 0 6px">' + esc(title) + '</h1><p class="muted">' + text + "</p>";
}
function para(t) { return esc(t || "").replace(/\n/g, "<br>"); }
function row(k, val) { return val ? '<div class="cs-row"><span>' + esc(k) + "</span><div>" + para(val) + "</div></div>" : ""; }
function mapLink(a) { return a ? ' <a class="link small" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(a) + '">Map</a>' : ""; }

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
    var r = await sb.rpc("callsheet_get", { p_token: token });
    if (r.error) throw r.error;
    if (!r.data || !r.data.ok) return msg("Link not recognised", "This call sheet link doesn't work any more. Reply to the email you were sent.");
    D = r.data; document.title = "Call sheet · " + D.job; draw();
  } catch (x) { msg("Something went wrong", esc(friendly(x)) + " Try again in a minute."); }
})();
