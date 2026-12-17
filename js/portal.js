// Client portal: /portal.html?c=<client portal token> (shared job progress, quotes and invoices), ?q=<quote token> (one quote) or ?i=<invoice token> (one invoice)
import { sb, esc, money, friendly, countryFromToken, w, locale, dates } from "/js/sb.js";
import { applyBrand } from "/js/brand.js";
var box = document.getElementById("r"), P = new URLSearchParams(location.search), ctok = P.get("c") || "", qtok = P.get("q") || "", itok = P.get("i") || "";
var IST = { sent: "To pay", viewed: "To pay", paid: "Paid" }, IPILL = { sent: "maybe", viewed: "maybe", paid: "confirmed" };
var ST = { sent: "Waiting for you", viewed: "Waiting for you", accepted: "Accepted", declined: "Declined", withdrawn: "Withdrawn" };
var PILL = { sent: "maybe", viewed: "maybe", accepted: "confirmed", declined: "declined", withdrawn: "cancelled" };
var uuid = /^[0-9a-f-]{36}$/i;
function d(s) { if (!s) return ""; var x = new Date(s); return x.toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" }); }
function top(o) {
  return '<header class="ptop">' + (o.company_logo ? '<img src="' + esc(o.company_logo) + '" alt="' + esc(o.company_name) + '">' : '<span class="pco">' + esc(o.company_name) + "</span>") + '<span class="sp"></span>' + (o.company_email ? '<a class="btn btn-sm btn-line" href="mailto:' + esc(o.company_email) + '">Contact us</a>' : "") + "</header>";
}
function foot() { return '<p class="small muted pfoot">Client portal powered by <a class="link" href="https://holdsy.app" target="_blank" rel="noopener">holdsy</a> · <a class="link" href="/privacy.html" target="_blank">Privacy</a></p>'; }
function gone(msg) { box.innerHTML = '<div class="card"><div class="card-b" style="padding:28px"><h1 style="font-size:22px">' + esc(msg || "This link isn't working") + '</h1><p class="muted">It may be old or mistyped. Please ask the company that sent it for a new one.</p></div></div>' + foot(); }
var JSTAGES = [["prep", "Pre-production"], ["shooting", "Shoot"], ["post", "Post"], ["delivered", "Delivered"]];
var POSTL = { ingest: "Ingest", assembly: "Assembly", rough: "Rough cut", fine: "Fine cut", grade: "Grade", mix: "Sound mix", lock: "Picture lock", delivered: "Delivered" };
var POSTS = ["ingest", "assembly", "rough", "fine", "grade", "mix", "lock", "delivered"];
var VST = { review: "Waiting for your feedback", approved: "Approved", changes: "Changes asked for" }, VPILL = { review: "maybe", approved: "confirmed", changes: "declined" };
var O = null;
function chk(ok, label, sub) { return '<li class="pchk' + (ok ? " ok" : "") + '"><span class="pchk-b">' + (ok ? "✓" : "") + '</span><div><div>' + esc(label) + "</div>" + (sub ? '<div class="small muted">' + sub + "</div>" : "") + "</div></li>"; }
function jobCard(j) {
  var st = j.stage === "wrapped" ? "post" : j.stage, at = JSTAGES.map(function (x) { return x[0]; }).indexOf(st);
  var strip = '<ol class="jsteps">' + JSTAGES.map(function (x, i) { return '<li class="' + (i < at ? "done" : i === at ? "now" : "") + '">' + esc(x[1]) + "</li>"; }).join("") + "</ol>";
  var crewSub = (j.crew || []).map(function (r) { return esc(r.role) + " " + (r.filled >= r.needed ? "✓" : r.filled + "/" + r.needed) + (r.names && r.names.length ? " (" + esc(r.names.join(", ")) + ")" : ""); }).join(" · ");
  var pre = '<ul class="pchks">' +
    (j.quote ? chk(j.quote.status === "accepted", "Quote #" + j.quote.number + (j.quote.status === "accepted" ? " accepted" : " sent"), "") : "") +
    chk(!!j.start_date, j.start_date ? "Dates set: " + dates(j.start_date, j.end_date) : "Dates to be confirmed", j.location ? esc(j.location) : "") +
    (j.crew_needed ? chk(j.crew_filled >= j.crew_needed, "Crew booked: " + Math.min(j.crew_filled, j.crew_needed) + " of " + j.crew_needed, crewSub) : "") +
    chk(j.callsheet_sent, j.callsheet_sent ? "Call sheet sent to the crew" : "Call sheet not sent yet", "") +
    (j.shots_total ? chk(true, "Shot list ready: " + j.shots_total + " shots", "") : "") + "</ul>";
  var shoot = j.shots_total && (j.stage !== "prep" || j.shots_done) ? '<div class="psec"><b>On the shoot</b><div style="display:flex;justify-content:space-between;font-size:14px;margin:8px 0 6px"><span>' + j.shots_done + " of " + j.shots_total + " shots done</span></div><div class=\"bar\"><i style=\"width:" + Math.round(j.shots_done / j.shots_total * 100) + '%"></i></div>' +
    (j.shots && j.shots.length ? '<details style="margin-top:10px"><summary class="small" style="cursor:pointer;font-weight:700">See the shot list</summary><ul class="pshots">' + j.shots.map(function (h) { return '<li class="' + (h.done ? "done" : "") + '"><span class="pchk-b">' + (h.done ? "✓" : "") + "</span><div>" + (h.shot ? "<b>" + esc(h.shot) + "</b> " : "") + esc(h.description) + '<div class="small muted">' + esc([h.size, h.lens, h.movement].filter(Boolean).join(" · ")) + "</div></div></li>"; }).join("") + "</ul></details>" : "") + "</div>" : "";
  var pat = POSTS.indexOf(j.post_stage), vs = j.versions || [];
  var post = (pat > -1 || vs.length) ? '<div class="psec"><b>Post-production</b>' + (pat > -1 ? '<div class="pstages" style="margin-top:8px">' + POSTS.map(function (x, i) { return '<span class="pst' + (i < pat ? " done" : i === pat ? " now" : "") + '">' + (i < pat ? "✓ " : "") + esc(POSTL[x]) + "</span>"; }).join("") + "</div>" : "") +
    (j.post_due || j.post_note ? '<p class="small" style="margin:10px 0 0">' + (j.post_due ? "<b>Next deadline:</b> " + esc(dates(j.post_due)) + (j.post_note ? " · " : "") : "") + esc(j.post_note || "") + "</p>" : "") +
    (vs.length ? '<ul class="pvers">' + vs.map(function (v) {
      return '<li data-v="' + esc(v.id) + '"><div class="t"><b>' + esc(v.label) + '</b> <span class="pill s-' + VPILL[v.status] + '">' + esc(VST[v.status]) + '</span></div><div class="small muted">Posted ' + esc(d(v.created_at)) + "</div>" + (v.note ? '<p class="small" style="margin:6px 0 0;white-space:pre-wrap">' + esc(v.note) + "</p>" : "") +
        '<div class="toolbar" style="margin:10px 0 0"><a class="btn btn-sm" href="' + esc(v.url) + '" target="_blank" rel="noopener">Watch ' + esc(v.label) + "</a>" + (v.status === "review" ? '<button class="btn btn-sm btn-line" data-vd="approved">Approve</button><button class="btn btn-sm btn-line" data-vd="changes">Ask for changes</button>' : "") + "</div>" +
        (v.status !== "review" ? '<div class="ver-fb ' + v.status + '">' + (v.status === "approved" ? "Approved" : "Changes asked for") + (v.decided_by ? " by " + esc(v.decided_by) : "") + (v.decided_at ? ", " + esc(d(v.decided_at)) : "") + (v.client_note ? '<div style="margin-top:4px;white-space:pre-wrap">' + esc(v.client_note) + "</div>" : "") + "</div>" : "") + '<div class="vform"></div></li>';
    }).join("") + "</ul>" : "") + "</div>" : "";
  return '<section class="card pjob"><div class="card-b" style="padding:20px"><div class="small muted" style="font-weight:700">Your job</div><h2 style="margin:2px 0 4px;font-size:21px">' + esc(j.title) + '</h2><p class="small muted" style="margin:0 0 12px">' + esc(dates(j.start_date, j.end_date)) + (j.location ? " · " + esc(j.location) : "") + "</p>" + strip +
    '<div class="psec"><b>Pre-production</b>' + pre + "</div>" + shoot + post + "</div></section>";
}
function bindJobs() {
  box.querySelectorAll("[data-vd]").forEach(function (b) {
    b.addEventListener("click", function () {
      var li = b.closest("[data-v]"), vf = li.querySelector(".vform"), dec = b.getAttribute("data-vd");
      vf.innerHTML = '<form class="vf"><label class="small" style="font-weight:700">Your name<input name="n" maxlength="120" value="' + esc(O.contact_name || "") + '" required></label>' +
        '<label class="small" style="font-weight:700">' + (dec === "approved" ? "Anything to add? (optional)" : "What would you like changed?") + '<textarea name="t" maxlength="2000" ' + (dec === "changes" ? "required" : "") + ' placeholder="' + (dec === "approved" ? "Looks great" : "e.g. 0:42 swap the shot of the loom for a wider one") + '"></textarea></label>' +
        '<div class="toolbar" style="margin:8px 0 0"><button class="btn btn-sm" type="submit">' + (dec === "approved" ? "Approve this version" : "Send my changes") + '</button><button class="btn btn-sm btn-ghost" type="button" data-x>Cancel</button></div><p class="err"></p></form>';
      var f = vf.querySelector("form");
      f.querySelector("[data-x]").addEventListener("click", function () { vf.innerHTML = ""; });
      f.addEventListener("submit", async function (e) {
        e.preventDefault(); var sb2 = f.querySelector('[type="submit"]'), er = f.querySelector(".err");
        if (dec === "changes" && !f.t.value.trim()) { er.textContent = "Tell them what you'd like changed."; return; }
        sb2.disabled = true; sb2.textContent = "Sending…";
        try { var r = await sb.rpc("portal_version_decide", { p_token: ctok, p_version: li.getAttribute("data-v"), p_decision: dec, p_note: f.t.value, p_name: f.n.value }); if (r.error) throw r.error;
          if (!r.data || !r.data.ok) throw new Error(r.data && r.data.reason === "already" ? "Someone has already replied about this version." : "That didn't work. Please refresh the page.");
          await portal(); }
        catch (x) { er.textContent = friendly(x); sb2.disabled = false; sb2.textContent = dec === "approved" ? "Approve this version" : "Send my changes"; }
      });
    });
  });
}
async function portal() {
  var cc = countryFromToken(ctok); var r = await sb.rpc("get_portal", { p_token: ctok }); await cc; if (r.error) throw r.error; var o = r.data; if (!o) return gone(); O = o;
  document.title = o.company_name + " · Client portal";
  box.innerHTML = top(o) + '<h1 class="ph1">Hi' + (o.contact_name ? " " + esc(o.contact_name.split(/\s+/)[0]) : "") + ',</h1><p class="muted" style="margin-top:0">Here\'s everything ' + esc(o.company_name) + " has sent " + esc(o.client_name) + ".</p>" + (o.jobs || []).map(jobCard).join("") +
    '<section class="card"><div class="card-h"><h2>Quotes</h2></div><div class="card-b">' + (o.quotes.length ? '<ul class="rows">' + o.quotes.map(function (x) {
      return '<li><div class="grow"><a class="t link" style="text-decoration:none" href="/portal.html?q=' + esc(x.token) + '">#' + x.number + " " + esc(x.title) + '</a><div class="small muted">Sent ' + esc(d(x.sent_at)) + (x.valid_until && (x.status === "sent" || x.status === "viewed") ? " · valid until " + esc(d(x.valid_until)) : "") + "</div></div><b>" + esc(money(x.total, o.currency)) + '</b><span class="pill s-' + PILL[x.status] + '">' + ST[x.status] + '</span><a class="btn btn-sm" href="/portal.html?q=' + esc(x.token) + '">Open</a></li>';
    }).join("") + "</ul>" : '<p class="muted">Nothing here yet.</p>') + "</div></section>" +
    ((o.invoices || []).length ? '<section class="card"><div class="card-h"><h2>Invoices</h2></div><div class="card-b"><ul class="rows">' + o.invoices.map(function (x) {
      return '<li><div class="grow"><a class="t link" style="text-decoration:none" href="/portal.html?i=' + esc(x.token) + '">#' + x.number + " " + esc(x.title) + '</a><div class="small muted">' + esc(d(x.issue_date)) + (x.due_date && x.status !== "paid" ? " · due " + esc(d(x.due_date)) : "") + "</div></div><b>" + esc(money(x.total, o.currency)) + '</b><span class="pill s-' + (x.overdue ? "declined" : IPILL[x.status]) + '">' + (x.overdue ? "Overdue" : IST[x.status]) + '</span><a class="btn btn-sm" href="/portal.html?i=' + esc(x.token) + '">Open</a></li>';
    }).join("") + "</ul></div></section>" : "") + foot();
  bindJobs();
}
async function invoice() {
  var cc = countryFromToken(itok); var r = await sb.rpc("get_client_invoice_public", { p_token: itok }); await cc; if (r.error) throw r.error; var x = r.data; if (!x) return gone();
  document.title = "Invoice #" + x.number + " · " + x.company_name;
  var cur = x.currency;
  box.innerHTML = top(x) + '<p class="small noprint" style="margin:0 0 10px"><a class="link" href="/portal.html?c=' + esc(x.portal_token) + '">← Everything from ' + esc(x.company_name) + "</a></p>" +
    '<article class="card qdoc"><div class="card-b" style="padding:26px"><div class="qd-h"><div><div class="small muted">Invoice #' + x.number + " to " + esc(x.client_name) + '</div><h1 class="ph1" style="margin:4px 0 0">' + esc(x.title) + '</h1></div><span class="pill s-' + (x.overdue ? "declined" : IPILL[x.status]) + '">' + (x.overdue ? "Overdue" : IST[x.status]) + "</span></div>" +
    '<p class="small muted">From ' + esc(x.company_name) + " · issued " + esc(d(x.issue_date)) + (x.due_date ? " · due " + esc(d(x.due_date)) : "") + "</p>" +
    '<table class="tbl qtbl"><thead><tr><th>Description</th><th>Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>' + (x.items || []).map(function (i) {
      return "<tr><td>" + esc(i.desc) + "</td><td>" + esc(+i.qty) + " " + esc(i.unit === "fixed" ? "" : i.unit + (+i.qty === 1 ? "" : "s")) + '</td><td class="r">' + esc(money(i.rate, cur)) + '</td><td class="r">' + esc(money((+i.qty || 0) * (+i.rate || 0), cur)) + "</td></tr>";
    }).join("") + '</tbody></table><div class="qtot"><div><span>Subtotal</span><b>' + esc(money(x.subtotal, cur)) + "</b></div>" + (+x.vat ? "<div><span>" + w("VAT", "Sales tax") + " " + (+x.vat_rate) + "%</span><b>" + esc(money(x.vat, cur)) + "</b></div>" : "") + '<div class="qt"><span>Total to pay</span><b>' + esc(money(x.total, cur)) + "</b></div></div>" +
    (x.status !== "paid" && P.get("paid") === "1" ? '<div class="note" style="margin-top:18px">✓ Thanks, your card payment went through. This page will show it as paid in a moment.</div>' : "") +
    (x.can_pay ? '<div class="noprint" style="margin-top:18px"><button class="btn" id="paycard">Pay ' + esc(money(x.total, cur)) + ' by card</button><p class="err" id="payerr"></p></div>' : "") +
    (x.status === "paid" ? '<div class="note" style="margin-top:18px">✓ Paid ' + esc(d(x.paid_at)) + ". Thank you.</div>" :
      x.payment_details ? '<div class="note" style="margin-top:18px;white-space:pre-wrap"><b>How to pay</b><br>' + esc(x.payment_details) + "<br><span class=\"small muted\">Please use invoice #" + x.number + " as the reference.</span></div>" : '<div class="note" style="margin-top:18px">Please <a class="link" href="mailto:' + esc(x.company_email || "") + '">contact ' + esc(x.company_name) + "</a> for payment details.</div>") +
    (x.terms ? '<div style="margin-top:18px"><div class="small" style="font-weight:700">Notes</div><p class="small" style="white-space:pre-wrap;margin-top:4px">' + esc(x.terms) + "</p></div>" : "") +
    "</div></article>" +
    '<p class="noprint" style="margin-top:12px"><button class="btn btn-sm btn-line" onclick="window.print()">Print or save as PDF</button></p>' + foot();
  var pb = document.getElementById("paycard");
  if (pb) pb.addEventListener("click", async function () {
    pb.disabled = true; pb.textContent = "Opening secure payment…";
    try { var r = await sb.functions.invoke("holdsy-pay", { body: { action: "checkout", token: itok } }); if (r.error || !r.data || !r.data.url) throw new Error((r.data && r.data.error) || "Card payment isn't available right now. Please use the bank details."); location.href = r.data.url; }
    catch (e) { document.getElementById("payerr").textContent = friendly(e); pb.disabled = false; pb.textContent = "Pay " + money(x.total, cur) + " by card"; }
  });
  if (P.get("paid") === "1" && x.status !== "paid") setTimeout(function () { history.replaceState(null, "", "/portal.html?i=" + itok); invoice(); }, 6000);
}
async function quote() {
  var cc = countryFromToken(qtok); var r = await sb.rpc("get_quote_public", { p_token: qtok }); await cc; if (r.error) throw r.error; var x = r.data; if (!x) return gone();
  document.title = "Quote #" + x.number + " · " + x.company_name;
  var cur = x.currency, open = (x.status === "sent" || x.status === "viewed") && !x.expired;
  box.innerHTML = top(x) + '<p class="small noprint" style="margin:0 0 10px"><a class="link" href="/portal.html?c=' + esc(x.portal_token) + '">← All your quotes</a></p>' +
    '<article class="card qdoc"><div class="card-b" style="padding:26px"><div class="qd-h"><div><div class="small muted">Quote #' + x.number + " for " + esc(x.client_name) + '</div><h1 class="ph1" style="margin:4px 0 0">' + esc(x.title) + '</h1></div><span class="pill s-' + PILL[x.status] + '">' + (x.expired ? "Expired" : ST[x.status]) + "</span></div>" +
    '<p class="small muted">From ' + esc(x.company_name) + (x.sent_at ? " · " + esc(d(x.sent_at)) : "") + (x.valid_until ? " · valid until " + esc(d(x.valid_until)) : "") + "</p>" +
    (x.intro ? '<p style="white-space:pre-wrap">' + esc(x.intro) + "</p>" : "") +
    '<table class="tbl qtbl"><thead><tr><th>Description</th><th>Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>' + (x.items || []).map(function (i) {
      return "<tr><td>" + esc(i.desc) + "</td><td>" + esc(+i.qty) + " " + esc(i.unit === "fixed" ? "" : i.unit + (+i.qty === 1 ? "" : "s")) + '</td><td class="r">' + esc(money(i.rate, cur)) + '</td><td class="r">' + esc(money((+i.qty || 0) * (+i.rate || 0), cur)) + "</td></tr>";
    }).join("") + '</tbody></table><div class="qtot"><div><span>Subtotal</span><b>' + esc(money(x.subtotal, cur)) + "</b></div>" + (+x.vat ? "<div><span>" + w("VAT", "Sales tax") + " " + (+x.vat_rate) + "%</span><b>" + esc(money(x.vat, cur)) + "</b></div>" : "") + '<div class="qt"><span>Total</span><b>' + esc(money(x.total, cur)) + "</b></div></div>" +
    (x.terms ? '<div style="margin-top:18px"><div class="small" style="font-weight:700">Terms</div><p class="small" style="white-space:pre-wrap;margin-top:4px">' + esc(x.terms) + "</p></div>" : "") +
    (x.status === "accepted" ? '<div class="note" style="margin-top:18px">✓ Accepted on ' + esc(d(x.decided_at)) + (x.signer_name ? ", signed by <b>" + esc(x.signer_name) + "</b>" : "") + "</div>" : "") +
    (x.status === "declined" ? '<div class="note" style="margin-top:18px">Declined on ' + esc(d(x.decided_at)) + "</div>" : "") +
    "</div></article>" +
    (open ? '<section class="card noprint" id="act"><div class="card-b" style="padding:22px"><h2 style="font-size:18px;margin-bottom:6px">Happy to go ahead?</h2><p class="small muted" style="margin-top:0">Type your full name to accept this quote. ' + esc(x.company_name) + " will be told straight away.</p>" +
      '<form id="af"><label>Your full name<input name="nm" autocomplete="name" required></label><label>Message <span class="muted" style="font-weight:400">(optional)</span><textarea name="note" style="min-height:70px"></textarea></label><label class="inline"><input type="checkbox" name="ok" required> I accept this quote on behalf of ' + esc(x.client_name) + '</label><p class="err"></p><div class="toolbar" style="margin:0"><button class="btn" data-a="1">Accept quote</button><button class="btn btn-ghost" type="button" data-a="0">Decline</button></div></form></div></section>' :
      x.expired ? '<div class="note noprint">This quote has expired. Please <a class="link" href="mailto:' + esc(x.company_email || "") + '">contact ' + esc(x.company_name) + "</a> for an updated one.</div>" : "") +
    '<p class="noprint" style="margin-top:12px"><button class="btn btn-sm btn-line" onclick="window.print()">Print or save as PDF</button></p>' + foot();
  var f = document.getElementById("af"); if (!f) return;
  async function send(acc, b) {
    var err = f.querySelector(".err"); err.textContent = "";
    if (acc && f.elements.nm.value.trim().length < 2) { err.textContent = "Please type your full name."; return; }
    if (acc && !f.elements.ok.checked) { err.textContent = "Please tick the box to confirm."; return; }
    if (!acc && !confirm("Decline this quote?")) return;
    b.disabled = true;
    try { var res = await sb.rpc("respond_quote_public", { p_token: qtok, p_accept: acc, p_name: f.elements.nm.value, p_note: f.elements.note.value }); if (res.error) throw res.error; await quote(); window.scrollTo(0, 0); }
    catch (x2) { err.textContent = friendly(x2); b.disabled = false; }
  }
  f.addEventListener("submit", function (e) { e.preventDefault(); send(true, f.querySelector('[data-a="1"]')); });
  f.querySelector('[data-a="0"]').addEventListener("click", function (e) { send(false, e.target); });
}
if (itok && uuid.test(itok)) applyBrand("invoice", itok); else if (qtok && uuid.test(qtok)) applyBrand("quote", qtok); else if (ctok && uuid.test(ctok)) applyBrand("portal", ctok);
(itok && uuid.test(itok) ? invoice() : qtok && uuid.test(qtok) ? quote() : ctok && uuid.test(ctok) ? portal() : Promise.resolve(gone())).catch(function (e) { console.warn(e); gone("Something went wrong"); });
