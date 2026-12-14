// Crew start form: no login. ?t= is the crew member's private link (same as their availability link).
import { sb, esc, dates, first, friendly, setCountry, isUS } from "/js/sb.js";

var box = document.getElementById("r");
var token = new URLSearchParams(location.search).get("t") || "";
var D = null, R = {}, uploads = { insurance: "", rtw: "", w9: "" };
var OK_EXT = /\.(pdf|docx?|jpe?g|png|heic|heif)$/i;

function msg(title, text) {
  box.innerHTML = '<div class="brand"><i></i>holdsy</div><h1 class="d up" style="font-size:24px;margin:10px 0 6px">' + esc(title) + '</h1><p class="muted">' + text + "</p>";
}
function v(k) { return esc((D.data || {})[k] || ""); }
function inp(k, label, attrs, full) { return '<label' + (full ? ' class="full"' : "") + ">" + label + '<input name="' + k + '" value="' + v(k) + '" ' + (attrs || "") + "></label>"; }
function sel(k, label, opts, val) { return "<label>" + label + '<select name="' + k + '"><option value="">Choose…</option>' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === val ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select></label>"; }
function sec(t, sub) { return '<h2 class="sf-h">' + esc(t) + "</h2>" + (sub ? '<p class="small muted sf-sub">' + sub + "</p>" : ""); }

function form() {
  var d = D.data || {};
  var done = !!D.submitted_at;
  box.innerHTML = '<div class="brand"><i></i>holdsy</div>' +
    (D.logo ? '<img src="' + esc(D.logo) + '" alt="" style="max-height:44px;max-width:160px;margin-bottom:10px">' : "") +
    '<div class="small muted" style="font-weight:800">' + esc(D.company) + "</div>" +
    '<h1 class="d up" style="font-size:24px;margin:10px 0 6px">' + (done ? "Your start form" : "Hi " + esc(first(D.name) || "there") + ", your start form") + "</h1>" +
    '<p class="muted" style="margin:0 0 6px">' + (done ? "You sent this " + esc(dates(String(D.submitted_at).slice(0, 10))) + ". Change anything and save again." : "About 5 minutes. Only " + esc(D.company) + " can see it.") + "</p>" +
    '<form id="sf" novalidate><div class="f">' +
    sec("About you") +
    inp("legal_name", "Full legal name", 'required autocomplete="name"', true) +
    inp("phone", isUS() ? "Cell" : "Mobile", 'type="tel" autocomplete="tel"') + inp("email", "Email", 'type="email" autocomplete="email"') +
    inp("address", "Address", 'autocomplete="street-address"', true) + inp("postcode", isUS() ? "ZIP code" : "Postcode", 'autocomplete="postal-code"') + inp("dob", "Date of birth", 'type="date"') +
    (isUS() ? (
    sec("How you work", "So they can pay you the right way.") +
    sel("employment", "I work as", [["sole_trader", "Independent contractor (1099)"], ["ltd", "Through my LLC or corporation"], ["paye", "On their payroll (W-2)"]], d.employment) +
    inp("company_name", "Business name (if you have one)") +
    sec("Your W-9", "The IRS form with your taxpayer ID, so they can pay you and file a 1099. Get a blank one from <a class=\"link\" href=\"https://www.irs.gov/forms-pubs/about-form-w-9\" target=\"_blank\" rel=\"noopener\">irs.gov</a>, fill it in and sign it.") +
    '<label class="drop drop-sm sf-up full" data-k="w9"><input type="file" accept=".pdf,.jpg,.jpeg,.png,.heic"><b>' + (D.has_w9_file ? "W-9 saved ✓ · upload a new one" : "Upload your signed W-9") + '</b><span class="small muted">PDF or photo, up to 10MB. Only ' + esc(D.company) + " can see it.</span></label>"
    ) : (
    sec("How you work", "So they can pay you the right way.") +
    sel("employment", "I work as", [["sole_trader", "Self-employed (sole trader)"], ["ltd", "Through my limited company"], ["paye", "PAYE (on their payroll)"]], d.employment) +
    "<label>UTR (if self-employed)" + '<input name="utr" inputmode="numeric" autocomplete="off" placeholder="' + (d.utr_last3 ? "Saved, ends " + esc(d.utr_last3) + ". Leave blank to keep" : "10 digits") + '"></label>' +
    inp("company_name", "Company name (if Ltd)") + inp("company_number", "Company number") + inp("vat_number", "VAT number (if registered)") +
    "<label>National Insurance number" + '<input name="ni_number" autocomplete="off" placeholder="' + (d.ni_last3 ? "Saved, ends " + esc(d.ni_last3) + ". Leave blank to keep" : "e.g. QQ 12 34 56 C") + '"></label>' +
    sec("Bank details", "For paying you. These are stored encrypted. Saved details are hidden; leave them blank to keep them.") +
    inp("bank_name", "Bank") + inp("account_name", "Name on the account") +
    "<label>Sort code" + '<input name="sort_code" inputmode="numeric" autocomplete="off" placeholder="' + (d.sort_last2 ? "Saved, ends " + esc(d.sort_last2) + ". Leave blank to keep" : d.sort_code ? esc(d.sort_code.replace(/(\d\d)(\d\d)(\d\d)/, "$1-$2-$3")) : "12-34-56") + '" value=""></label>' +
    "<label>Account number" + '<input name="account_number" inputmode="numeric" autocomplete="off" placeholder="' + (d.account_last4 ? "Saved, ends " + esc(d.account_last4) + ". Leave blank to keep" : "8 digits") + '"></label>'
    )) +
    sec("Emergency contact") +
    inp("emergency_name", "Name") + inp("emergency_relation", "Relationship") + inp("emergency_phone", "Phone", 'type="tel"') +
    sec("Insurance", "Public liability or equipment insurance, if you have it.") +
    '<label>Insurer<input name="ins_provider" value="' + esc(D.insurance_provider || "") + '"></label><label>Policy number<input name="ins_policy" value="' + esc(D.insurance_policy || "") + '"></label>' +
    '<label>Expiry date<input name="ins_expiry" type="date" value="' + esc(D.insurance_expiry || "") + '"></label>' +
    '<label class="drop drop-sm sf-up" data-k="insurance"><input type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.heic"><b>' + (D.has_insurance_file ? "Certificate saved ✓ · upload a new one" : "Upload your certificate") + '</b><span class="small muted">PDF or photo, up to 10MB</span></label>' +
    (isUS() ? "" :
    sec("Right to work in the UK", "The law asks " + esc(D.company) + " to check this before you start work, including for freelancers. Pick what you have.") +
    sel("rtw_type", "I can show", [["passport_uk_irish", "UK or Irish passport"], ["share_code", "A share code (eVisa)"], ["visa_permit", "Another visa or permit document"], ["other", "Something else"]], D.rtw_type) +
    '<label class="rtw-exp">Permission ends (if it has an end date)<input name="rtw_expiry" type="date" value="' + esc(D.rtw_expiry || "") + '"></label>' +
    '<div class="full rtw-sc"><label>Share code<input name="rtw_code" autocomplete="off" autocapitalize="characters" maxlength="14" placeholder="' + (R.has_code ? "Saved, ends " + esc(R.code_last3) + ". Leave blank to keep" : "e.g. W12 3AB 45C") + '"></label>' +
    '<p class="small muted" style="margin:4px 0 0">Get one at <a class="link" href="https://www.gov.uk/prove-right-to-work" target="_blank" rel="noopener">gov.uk/prove-right-to-work</a> and choose to share it with an employer. Codes last 90 days. Add your date of birth above too: they need both to check it.</p></div>' +
    '<label class="drop drop-sm sf-up full" data-k="rtw"><input type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.heic"><b>' + (D.has_rtw_file ? "Document saved ✓ · upload a new one" : "Upload a photo of your passport or document") + '</b><span class="small muted rtw-up-note">' + esc(D.company) + " still has to see the original (or check your share code) before you start.</span></label>") +
    sec("Anything else") +
    inp("dietary", "Dietary needs") + inp("access", "Access needs") + '<label class="full">Anything they should know<textarea name="notes">' + v("notes") + "</textarea></label>" +
    '</div><label class="inline" style="margin-top:14px"><input type="checkbox" name="declared"' + (done ? " checked" : "") + "> The details above are correct and I'm happy for " + esc(D.company) + " to keep them to work with me.</label>" +
    '<p class="err" id="perr"></p><button class="btn" style="width:100%;margin-top:8px">' + (done ? "Save changes" : "Send my start form") + "</button></form>" +
    '<p class="small muted" style="margin-top:16px">Sent securely to ' + esc(D.company) + '. Holdsy doesn\'t share it with anyone else. <a class="link" href="/privacy.html">Privacy</a></p>';

  var rt = box.querySelector("[name=rtw_type]");
  function rtwShow() {
    if (!rt) return; var t = rt.value;
    box.querySelector(".rtw-sc").hidden = t !== "share_code";
    box.querySelector(".rtw-exp").hidden = t === "passport_uk_irish" || t === "";
    var up = box.querySelector('.sf-up[data-k="rtw"] b');
    if (up && !D.has_rtw_file && !uploads.rtw) up.textContent = t === "share_code" ? "Optional: upload your share code letter or eVisa screenshot" : "Upload a photo of your passport or document";
  }
  if (rt) { rt.addEventListener("change", rtwShow); rtwShow(); }

  box.querySelectorAll(".sf-up").forEach(function (lab) {
    var fi = lab.querySelector("input");
    fi.addEventListener("change", async function () {
      var f = fi.files[0], k = lab.dataset.k, b = lab.querySelector("b"), err = document.getElementById("perr");
      if (!f) return;
      err.textContent = "";
      if (!OK_EXT.test(f.name)) { err.textContent = "Please upload a PDF, Word document or photo."; return; }
      if (f.size > 10 * 1024 * 1024) { err.textContent = "That file is over 10MB. Try a smaller photo or PDF."; return; }
      b.textContent = "Uploading…";
      var ext = f.name.split(".").pop().toLowerCase(), path = "incoming/" + crypto.randomUUID() + "." + ext;
      var r = await sb.storage.from("docs").upload(path, f, { contentType: f.type || undefined, upsert: false });
      if (r.error) { b.textContent = "Upload failed, try again"; err.textContent = friendly(r.error); return; }
      uploads[k] = path; b.textContent = f.name + " ✓"; lab.classList.add("on");
    });
  });

  document.getElementById("sf").addEventListener("submit", async function (e) {
    e.preventDefault();
    var el = e.target.elements, err = document.getElementById("perr"), btn = e.target.querySelector("button.btn");
    err.textContent = "";
    if (!el.legal_name.value.trim()) { err.textContent = "Please add your full legal name."; el.legal_name.focus(); return; }
    if (!el.declared.checked) { err.textContent = "Please tick the box at the bottom to confirm."; return; }
    var keys = ["legal_name", "phone", "email", "address", "postcode", "dob", "employment", "utr", "company_name", "company_number", "vat_number", "ni_number", "bank_name", "account_name", "sort_code", "account_number", "emergency_name", "emergency_relation", "emergency_phone", "dietary", "access", "notes"];
    var data = {}; keys.forEach(function (k) { if (el[k]) data[k] = el[k].value; });
    var code = el.rtw_code && el.rtw_type.value === "share_code" ? el.rtw_code.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase() : "";
    if (code && !/^[A-Z0-9]{9}$/.test(code)) { err.textContent = "A share code is 9 letters and numbers, like W12 3AB 45C."; el.rtw_code.focus(); return; }
    if (el.rtw_type && el.rtw_type.value === "share_code" && !code && !R.has_code) { err.textContent = "Please add your share code, or choose another option under Right to work."; el.rtw_code.focus(); return; }
    if (el.rtw_type && el.rtw_type.value === "share_code" && !el.dob.value) { err.textContent = "Please add your date of birth: it's needed to check your share code."; el.dob.focus(); return; }
    btn.disabled = true; btn.textContent = "Saving…";
    try {
      if (code) { var rc = await sb.rpc("startform_rtw_code", { p_token: token, p_code: code }); if (rc.error) throw rc.error; }
      var r = await sb.rpc("startform_save", { p_token: token, p_data: data,
        p_ins: Object.assign({ provider: el.ins_provider.value, policy: el.ins_policy.value, expiry: el.ins_expiry.value, file: uploads.insurance }, isUS() ? { w9_file: uploads.w9 } : {}),
        p_rtw: isUS() ? {} : { type: el.rtw_type.value, expiry: el.rtw_expiry.value, file: uploads.rtw }, p_declared: true });
      if (r.error) throw r.error;
      if (!r.data || !r.data.ok) throw new Error("This link doesn't work any more.");
      msg("Thanks, that's sent", "Your start form is with " + esc(D.company) + ". You can come back to this link any time to update it, for example when your insurance renews.");
      window.scrollTo(0, 0);
    } catch (x) { err.textContent = friendly(x); btn.disabled = false; btn.textContent = "Try again"; }
  });
}

(async function () {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return msg("Link not recognised", "This link doesn't look right. Use the link from your email.");
  try {
    var r = await sb.rpc("startform_get", { p_token: token });
    if (r.error) throw r.error;
    if (!r.data || !r.data.ok) return msg("Link not recognised", "This link doesn't work any more. Ask whoever sent it for a new one.");
    D = r.data; D.data = D.data || {}; setCountry(D.country);
    if (!isUS()) { var rr = await sb.rpc("startform_rtw_get", { p_token: token }); R = (rr.data && rr.data.ok) ? rr.data : {}; }
    if (!D.data.legal_name && D.name) D.data.legal_name = D.name;
    if (!D.data.email && D.email) D.data.email = D.email;
    if (!D.data.phone && D.phone) D.data.phone = D.phone;
    form();
  } catch (x) { msg("Something went wrong", esc(friendly(x)) + " Try again in a minute."); }
})();
