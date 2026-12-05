// Crew invoice page: no login. ?t= is the crew member's private link (same as availability and start form).
import { sb, esc, money, dates, first, friendly, countryFromToken, w, locale, isUS } from "/js/sb.js";

var box = document.getElementById("r");
var token = new URLSearchParams(location.search).get("t") || "";
var D = null, pick = null, lines = [], file = "";
var KINDS = [["fee", "Fee"], ["overtime", "Overtime"], ["kit", "Kit hire"], ["expenses", "Expenses"], ["other", "Other"]];
function kinds() { return KINDS.map(function (k) { return k[0] === "kit" ? ["kit", w("Kit hire", "Gear rental")] : k; }); }
var STATUS = { submitted: ["Sent, waiting for them to check", "s-asked"], queried: ["They have a question", "s-declined"], approved: ["Approved, waiting to be paid", "s-maybe"], paid: ["Paid", "s-confirmed"] };

function msg(title, text) {
  box.innerHTML = '<div class="brand"><i></i>holdsy</div><h1 class="d up" style="font-size:24px;margin:10px 0 6px">' + esc(title) + '</h1><p class="muted">' + text + "</p>";
}
function m(n) { return money(n, D.currency || "GBP"); }
function invFor(jobId) { return (D.invoices || []).find(function (i) { return i.job_id === jobId; }) || null; }
function head() {
  return '<div class="brand"><i></i>holdsy</div>' + (D.logo ? '<img src="' + esc(D.logo) + '" alt="" style="max-height:44px;max-width:160px;margin-bottom:10px">' : "") +
    '<div class="small muted" style="font-weight:800">' + esc(D.company) + "</div>";
}

function list() {
  var bk = D.bookings || [];
  box.innerHTML = head() + '<h1 class="d up" style="font-size:24px;margin:10px 0 6px">Hi ' + esc(first(D.name) || "there") + ", your invoices</h1>" +
    '<p class="muted" style="margin:0 0 14px">Pick a job to send or check your invoice. It goes straight to ' + esc(D.company) + ", matched to your booking.</p>" +
    (bk.length ? '<ul class="rows">' + bk.map(function (b) {
      var i = invFor(b.job_id), st = i ? STATUS[i.status] : null;
      return '<li style="align-items:flex-start"><div class="grow"><div class="t">' + esc(b.job) + '</div><div class="small muted">' + esc(b.roles) + " · " + esc(dates(b.start, b.end)) + "</div>" +
        (i ? '<div style="margin-top:6px"><span class="pill ' + st[1] + '">' + esc(st[0]) + "</span> <b class=\"small\">" + esc(m(i.total)) + "</b></div>" + (i.status === "queried" && i.query_note ? '<div class="note">“' + esc(i.query_note) + "”</div>" : "") : "") +
        '</div><button class="btn btn-sm' + (i ? " btn-line" : "") + '" data-job="' + esc(b.job_id) + '">' + (!i ? "Send invoice" : i.status === "queried" || i.status === "submitted" ? "Update" : "View") + "</button></li>";
    }).join("") + "</ul>" : '<div class="empty">You don\'t have any bookings with ' + esc(D.company) + " yet.</div>") +
    '<p class="small muted" style="margin-top:16px">Only ' + esc(D.company) + ' sees your invoices. <a class="link" href="/privacy.html">Privacy</a></p>';
}

function lineRows() {
  return lines.map(function (l, i) {
    return '<div class="inv-l"><label>What for<input data-i="' + i + '" data-k="desc" value="' + esc(l.desc) + '"></label>' +
      '<label>Type<select data-i="' + i + '" data-k="kind">' + kinds().map(function (k) { return '<option value="' + k[0] + '"' + (l.kind === k[0] ? " selected" : "") + ">" + k[1] + "</option>"; }).join("") + "</select></label>" +
      '<label>Qty / days<input data-i="' + i + '" data-k="qty" type="number" min="0" step="0.5" inputmode="decimal" value="' + esc(l.qty) + '"></label>' +
      '<label>Rate<input data-i="' + i + '" data-k="rate" type="number" min="0" step="0.01" inputmode="decimal" value="' + esc(l.rate) + '"></label>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-del="' + i + '" aria-label="Remove line">✕</button></div>';
  }).join("");
}
function totals() {
  var vr = +(document.getElementById("vat") || { value: 0 }).value || 0;
  var sub = lines.reduce(function (n, l) { return n + Math.round((+l.qty || 0) * (+l.rate || 0) * 100) / 100; }, 0), vat = Math.round(sub * vr) / 100;
  var extras = lines.filter(function (l) { return l.kind !== "fee"; }).reduce(function (n, l) { return n + (+l.qty || 0) * (+l.rate || 0); }, 0);
  var diff = Math.round((sub - (pick.expected || 0)) * 100) / 100;
  document.getElementById("tot").innerHTML = '<div><span>Subtotal</span><b>' + esc(m(sub)) + "</b></div>" + (vr ? "<div><span>" + w("VAT", "Sales tax") + " " + vr + "%</span><b>" + esc(m(vat)) + "</b></div>" : "") + '<div class="qt"><span>Total</span><b>' + esc(m(sub + vat)) + "</b></div>";
  document.getElementById("match").innerHTML = pick.expected == null ? "" : diff === 0 ? '<span class="chip ok">Matches your booking: ' + esc(m(pick.expected)) + "</span>" :
    '<span class="chip warn">' + esc(m(Math.abs(diff))) + (diff > 0 ? " more" : " less") + " than the agreed " + esc(m(pick.expected)) + (extras && diff > 0 ? ". Make sure any extras were agreed." : "") + "</span>";
}
function form(jobId) {
  pick = (D.bookings || []).find(function (b) { return b.job_id === jobId; }); if (!pick) return list();
  var i = invFor(jobId), locked = i && (i.status === "approved" || i.status === "paid");
  lines = i && i.lines && i.lines.length ? i.lines.map(function (l) { return { desc: l.desc, kind: l.kind, qty: l.qty, rate: l.rate }; })
    : [{ desc: pick.roles + " · " + pick.job + " · " + dates(pick.start, pick.end), kind: "fee", qty: pick.days, rate: pick.rate != null ? pick.rate : "" }];
  file = "";
  var vatDefault = i ? +i.vat_rate : (D.vat_number && !isUS() ? 20 : 0);
  box.innerHTML = head() + '<p style="margin:10px 0 0"><button class="link" id="back">‹ All my invoices</button></p>' +
    '<h1 class="d up" style="font-size:24px;margin:8px 0 2px">' + esc(pick.job) + '</h1><p class="muted" style="margin:0 0 12px">' + esc(pick.roles) + " · " + esc(dates(pick.start, pick.end)) + " · " + pick.days + " day" + (pick.days === 1 ? "" : "s") + (pick.rate != null ? " at " + esc(m(pick.rate)) : "") + "</p>" +
    (i && i.status === "queried" && i.query_note ? '<div class="note" style="margin-bottom:12px"><b>' + esc(D.company) + " asked:</b> " + esc(i.query_note) + "</div>" : "") +
    (locked ? '<div class="note" style="margin-bottom:12px">' + esc(STATUS[i.status][0]) + ". It can't be changed now, so reply to their email if something's wrong.</div>" : "") +
    '<form id="inv" novalidate><div class="f"><label>Invoice number<input name="num" value="' + esc(i ? i.number || "" : "") + '" placeholder="e.g. INV-012"></label><label>Invoice date<input name="date" type="date" value="' + esc(i ? i.invoice_date : new Date().toISOString().slice(0, 10)) + '"></label></div>' +
    '<div id="lines">' + lineRows() + '</div><button type="button" class="btn btn-sm btn-line" id="addl">+ Add a line (overtime, ' + w("kit", "gear") + ', expenses)</button>' +
    (isUS() ? '<select id="vat" hidden><option value="0" selected>No tax</option></select>' :
    '<div class="f" style="margin-top:12px"><label>VAT<select id="vat"><option value="0"' + (vatDefault === 0 ? " selected" : "") + '>Not VAT registered</option><option value="20"' + (vatDefault === 20 ? " selected" : "") + '>20%</option><option value="5"' + (vatDefault === 5 ? " selected" : "") + ">5%</option></select></label></div>") +
    '<div class="qtot" id="tot"></div><div id="match" style="margin:8px 0"></div>' +
    '<label class="drop drop-sm" id="idrop"><input type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"><b>' + (i && i.has_file ? "Your invoice is attached ✓ · upload a new one" : "Attach your own invoice (optional)") + '</b><span class="small muted">PDF or photo, up to 10MB</span></label>' +
    '<p class="small muted">' + (isUS() ? "They'll pay you the way you've agreed with them. Make sure your W-9 is on your start form." : D.bank_last4 ? "They'll pay the account on your start form, ending " + esc(D.bank_last4) + "." : D.has_form ? "Your start form doesn't have bank details yet." : "They'll need your bank details on your start form.") + ' <a class="link" href="/startform.html?t=' + encodeURIComponent(token) + '">' + (isUS() ? (D.has_form ? "Open my start form" : "Fill it in") : D.has_form ? "Update them" : "Fill it in") + "</a></p>" +
    '<p class="err" id="perr"></p>' + (locked ? "" : '<button class="btn" style="width:100%">' + (i ? "Send the updated invoice" : "Send invoice") + "</button>") + "</form>";
  var fm = document.getElementById("inv");
  if (locked) fm.querySelectorAll("input,select,button").forEach(function (x) { if (x.id !== "back") x.disabled = true; });
  totals();
  document.getElementById("back").addEventListener("click", list);
  fm.addEventListener("input", function (e) { var t = e.target; if (t.dataset.i != null) { lines[+t.dataset.i][t.dataset.k] = t.value; totals(); } });
  fm.addEventListener("change", function (e) { var t = e.target; if (t.dataset.i != null) lines[+t.dataset.i][t.dataset.k] = t.value; if (t.id === "vat" || t.dataset.i != null) totals(); });
  fm.addEventListener("click", function (e) {
    var d = e.target.closest("[data-del]"); if (d) { lines.splice(+d.dataset.del, 1); if (!lines.length) lines.push({ desc: "", kind: "fee", qty: 1, rate: "" }); document.getElementById("lines").innerHTML = lineRows(); totals(); }
  });
  document.getElementById("addl").addEventListener("click", function () { lines.push({ desc: "", kind: "overtime", qty: 1, rate: "" }); document.getElementById("lines").innerHTML = lineRows(); totals(); });
  var fi = document.querySelector("#idrop input");
  fi.addEventListener("change", async function () {
    var f = fi.files[0], b = document.querySelector("#idrop b"), err = document.getElementById("perr"); if (!f) return; err.textContent = "";
    if (!/\.(pdf|docx?|jpe?g|png)$/i.test(f.name)) { err.textContent = "Please attach a PDF, Word document or photo."; return; }
    if (f.size > 10 * 1024 * 1024) { err.textContent = "That file is over 10MB."; return; }
    b.textContent = "Uploading…";
    var path = "incoming/" + crypto.randomUUID() + "." + f.name.split(".").pop().toLowerCase();
    var r = await sb.storage.from("docs").upload(path, f, { contentType: f.type || undefined, upsert: false });
    if (r.error) { b.textContent = "Upload failed, try again"; err.textContent = friendly(r.error); return; }
    file = path; b.textContent = f.name + " ✓";
  });
  fm.addEventListener("submit", async function (e) {
    e.preventDefault(); var err = document.getElementById("perr"), btn = fm.querySelector("button.btn:not(.btn-line):not(.btn-ghost)"); err.textContent = "";
    var good = lines.filter(function (l) { return (+l.qty || 0) * (+l.rate || 0) > 0; });
    if (!good.length) { err.textContent = "Add at least one line with an amount."; return; }
    btn.disabled = true; btn.textContent = "Sending…";
    try {
      var r = await sb.rpc("invoice_submit", { p_token: token, p_job: pick.job_id, p_number: fm.elements.num.value, p_date: fm.elements.date.value || null, p_lines: good, p_vat_rate: +document.getElementById("vat").value || 0, p_file: file || null });
      if (r.error) throw r.error;
      if (!r.data || !r.data.ok) throw new Error("This link doesn't work any more.");
      await load(); msg("Thanks, that's sent", "Your invoice for " + esc(pick.job) + " is with " + esc(D.company) + ". You'll get an email if they have a question, and when it's paid. <p><button class=\"btn btn-line\" id=\"again\">See all my invoices</button></p>");
      document.getElementById("again").addEventListener("click", list); window.scrollTo(0, 0);
    } catch (x) { err.textContent = friendly(x); btn.disabled = false; btn.textContent = "Try again"; }
  });
}

box.addEventListener("click", function (e) { var b = e.target.closest("[data-job]"); if (b) form(b.dataset.job); });

async function load() {
  var cc = countryFromToken(token); var r = await sb.rpc("invoice_portal_get", { p_token: token }); await cc;
  if (r.error) throw r.error;
  if (!r.data || !r.data.ok) return false;
  D = r.data; return true;
}
(async function () {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return msg("Link not recognised", "This link doesn't look right. Use the link from your email.");
  try {
    if (!(await load())) return msg("Link not recognised", "This link doesn't work any more. Ask whoever sent it for a new one.");
    var only = (D.bookings || []).filter(function (b) { var i = invFor(b.job_id); return !i || i.status === "queried"; });
    if (only.length === 1 && (D.bookings || []).length >= 1 && !invFor(only[0].job_id)) form(only[0].job_id); else list();
  } catch (x) { msg("Something went wrong", esc(friendly(x)) + " Try again in a minute."); }
})();
