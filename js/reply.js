// Crew reply page: no login. The link token in ?t= identifies one ask.
import { sb, esc, money, dates, first, friendly, countryFromToken, w, locale } from "/js/sb.js";

var box = document.getElementById("r");
var token = new URLSearchParams(location.search).get("t") || "";
var A = null;

function head(a) {
  return (a.company_logo ? '<img src="' + esc(a.company_logo) + '" alt="" style="max-height:44px;max-width:160px;margin-bottom:10px">' : "") +
    '<div class="small muted" style="font-weight:800">' + esc(a.company_name) + "</div>";
}
function details(a) {
  var rate = a.day_rate != null ? money(a.day_rate, a.currency) + " a day" : "";
  return '<div class="card" style="margin:14px 0"><div class="card-b"><div class="d up" style="font-size:20px">' + esc(a.role_title) + "</div>" +
    '<div style="font-weight:800">' + esc(a.job_title) + "</div>" +
    '<div class="small muted">' + esc([dates(a.start_date, a.end_date), a.location, rate].filter(Boolean).join(" · ")) + "</div>" +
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
  if (["confirmed", "declined", "maybe", "released"].indexOf(A.status) > -1) { done.apply(null, A.status === "confirmed" ? ["You're booked", "You've already said yes. See you there."] : A.status === "released" ? END.filled : END.already); return; }
  if (A.role_status === "filled") { done.apply(null, END.filled); return; }
  if (A.status === "cancelled") { done.apply(null, END.closed); return; }
  form();
}
boot().catch(function (e) { box.innerHTML = '<div class="brand"><i></i>holdsy</div><p>Something went wrong loading this. ' + esc(friendly(e)) + ' <button class="link" onclick="location.reload()">Try again</button></p>'; });
