// Public crew call page (/job.html?p=<post token>) and company jobs board (/jobs.html?c=<company key>).
import { sb, esc, money, dates, friendly } from "/js/sb.js";
var EMBEDJ = new URLSearchParams(location.search).get("embed") === "1";
if (EMBEDJ) { document.body.classList.add("embed"); if (window.ResizeObserver) new ResizeObserver(function () { window.parent.postMessage({ holdsy: "height", h: Math.ceil(document.body.getBoundingClientRect().height) + 12 }, "*"); }).observe(document.body); }
var box = document.getElementById("r"), Q = new URLSearchParams(location.search), ptok = Q.get("p") || "", ckey = Q.get("c") || "", uuid = /^[0-9a-f-]{36}$/i;
var SOURCES = ["Instagram", "Facebook", "LinkedIn", "TikTok", "X / Twitter", "WhatsApp group", "Their website", "Mobbr", "A friend or colleague", "Google", "Other"];
function top(o) { return '<header class="ptop">' + (o.company_logo ? '<img src="' + esc(o.company_logo) + '" alt="' + esc(o.company_name) + '">' : '<span class="pco">' + esc(o.company_name) + "</span>") + "</header>"; }
function foot() { return '<p class="small muted pfoot">Crew calls powered by <a class="link" href="https://holdsy.app" target="_blank" rel="noopener">holdsy</a> · <a class="link" href="/privacy.html" target="_blank">Privacy</a></p>'; }
function gone(t) { box.innerHTML = '<div class="card"><div class="card-b" style="padding:28px"><h1 style="font-size:22px">' + esc(t || "This role isn't available") + '</h1><p class="muted">The link may be old or the role may have been removed.</p></div></div>' + foot(); }
function meta(p) { return [p.production, dates(p.start_date, p.end_date), p.remote ? "Remote" : p.location].filter(Boolean); }
function rate(p) { return p.day_rate != null ? money(p.day_rate, p.currency) + " a day" + (p.rate_note ? " " + p.rate_note : "") : (p.rate_note || ""); }
function jsonLd(p) {
  try {
    var ld = { "@context": "https://schema.org/", "@type": "JobPosting", title: p.title, description: (p.description || p.title).replace(/\n/g, "<br>") + (p.requirements ? "<br><br>" + p.requirements.replace(/\n/g, "<br>") : ""), datePosted: String(p.created_at).slice(0, 10), employmentType: "CONTRACTOR",
      hiringOrganization: { "@type": "Organization", name: p.company_name } };
    if (p.closes_on) ld.validThrough = p.closes_on + "T23:59";
    if (p.remote) ld.jobLocationType = "TELECOMMUTE"; else if (p.location) ld.jobLocation = { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: p.location, addressCountry: p.currency === "USD" ? "US" : p.currency === "EUR" ? "IE" : "GB" } };
    if (p.remote) ld.applicantLocationRequirements = { "@type": "Country", name: p.currency === "USD" ? "US" : "GB" };
    if (p.day_rate != null) ld.baseSalary = { "@type": "MonetaryAmount", currency: p.currency, value: { "@type": "QuantitativeValue", value: +p.day_rate, unitText: "DAY" } };
    var s = document.createElement("script"); s.type = "application/ld+json"; s.textContent = JSON.stringify(ld); document.head.appendChild(s);
  } catch (e) { /* optional */ }
}
async function post() {
  var r = await sb.rpc("get_post_public", { p_token: ptok }); if (r.error) throw r.error; var p = r.data; if (!p) return gone();
  document.title = p.title + (p.location && !p.remote ? " · " + p.location : "") + " · " + p.company_name;
  var md = document.querySelector('meta[name="description"]'); if (md) md.content = (p.title + " needed by " + p.company_name + ". " + meta(p).join(" · ")).slice(0, 160);
  if (p.open) jsonLd(p);
  var m = meta(p), rt = rate(p);
  box.innerHTML = top(p) + '<p class="small noprint" style="margin:0 0 10px"><a class="link" href="/jobs.html?c=' + esc(p.company_key) + '">All roles at ' + esc(p.company_name) + "</a></p>" +
    '<article class="card"><div class="card-b" style="padding:26px"><div class="small" style="font-weight:700;color:var(--ok);letter-spacing:.06em">CREW CALL</div><h1 class="ph1" style="margin:4px 0 8px">' + esc(p.title) + "</h1>" +
    '<div class="jfacts">' + m.map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("") + (rt ? '<span class="jr">' + esc(rt) + "</span>" : "") + "</div>" +
    (p.description ? '<p style="white-space:pre-wrap;margin-top:16px">' + esc(p.description) + "</p>" : "") +
    (p.requirements ? '<div style="margin-top:14px"><b>What you\'ll need</b><p style="white-space:pre-wrap;margin-top:4px">' + esc(p.requirements) + "</p></div>" : "") +
    (p.closes_on ? '<p class="small muted">Applications close ' + esc(dates(p.closes_on)) + ".</p>" : "") + "</div></article>" +
    (p.open ? '<section class="card" id="apply"><div class="card-b" style="padding:22px"><h2 style="font-size:20px;margin-bottom:4px">Apply</h2><p class="small muted" style="margin-top:0">Takes a minute. ' + esc(p.company_name) + " will get back to you if it's a fit.</p>" +
      '<form id="af" novalidate><div class="f"><label>Your name<input name="name" required autocomplete="name"></label><label>Email<input name="email" type="email" required autocomplete="email"></label>' +
      '<label>Mobile <span class="muted" style="font-weight:400">(optional)</span><input name="phone" type="tel" autocomplete="tel"></label><label>Your role<input name="role" value="' + esc(p.title) + '"></label>' +
      '<label>Where you\'re based<input name="town" autocomplete="address-level2"></label><label>Your day rate <span class="muted" style="font-weight:400">(optional)</span><input name="rate" type="number" min="0" inputmode="numeric"></label>' +
      '<label class="full">Link to your work <span class="muted" style="font-weight:400">(showreel, portfolio, IMDb, Mobbr profile)</span><input name="portfolio" type="url" placeholder="https://"></label>' +
      '<label class="full">Your CV <span class="muted" style="font-weight:400">(PDF or Word, up to 5MB, optional but helps)</span><input name="cv" type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"></label>' +
      '<label class="full">Availability<input name="avail" placeholder="e.g. Free all dates"></label>' +
      '<label class="full">Anything else?<textarea name="msg" placeholder="Relevant credits, kit you own, why you\'d be great"></textarea></label>' +
      '<label class="full">Where did you see this role?<select name="source"><option value="">Choose…</option>' + SOURCES.map(function (x) { return "<option>" + x + "</option>"; }).join("") + "</select></label>" +
      '<label class="hp" aria-hidden="true">Leave empty<input name="website" tabindex="-1" autocomplete="off"></label></div>' +
      '<p class="small muted">By applying you agree that ' + esc(p.company_name) + ' can contact you about this and future work. <a class="link" href="/privacy.html" target="_blank">Privacy</a></p><p class="err"></p><button class="btn" style="width:100%">Send application</button></form></div></section>'
      : '<div class="note">Applications for this role have closed. <a class="link" href="/jobs.html?c=' + esc(p.company_key) + '">See other roles</a></div>') + foot();
  var f = document.getElementById("af"); if (!f) return;
  f.addEventListener("submit", async function (e) {
    e.preventDefault(); var el = f.elements, err = f.querySelector(".err"), b = f.querySelector(".btn"); err.textContent = "";
    if (!el.name.value.trim()) { err.textContent = "Please add your name."; return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(el.email.value.trim())) { err.textContent = "Please add a valid email address."; return; }
    var cv = el.cv.files && el.cv.files[0], cvPath = null, cvText = null;
    if (cv) {
      if (cv.size > 5 * 1024 * 1024) { err.textContent = "Your CV is over 5MB. Please attach a smaller file."; return; }
      if (!/\.(pdf|docx?)$/i.test(cv.name)) { err.textContent = "Please attach your CV as a PDF or Word file."; return; }
    }
    b.disabled = true;
    try {
      if (cv) {
        b.textContent = "Uploading your CV…";
        cvText = await cvToText(cv).catch(function () { return null; });
        var ext = cv.name.toLowerCase().split(".").pop(), path = "incoming/" + crypto.randomUUID() + "." + ext;
        var up = await sb.storage.from("cvs").upload(path, cv, { contentType: cv.type || (ext === "pdf" ? "application/pdf" : "application/octet-stream"), upsert: false });
        if (up.error) { console.warn(up.error); cvText = null; } else cvPath = path;
        b.textContent = "Sending…";
      }
      var res = await sb.rpc("apply_post", { p_token: ptok, p_name: el.name.value, p_email: el.email.value, p_phone: el.phone.value, p_role: el.role.value, p_town: el.town.value, p_portfolio: el.portfolio.value, p_rate: el.rate.value === "" ? null : Number(el.rate.value), p_availability: el.avail.value, p_message: el.msg.value, p_source: el.source.value, p_hp: el.website.value, p_cv_path: cvPath, p_cv_name: cv ? cv.name : null, p_cv_text: cvText ? cvText.slice(0, 30000) : null });
      if (res.error) throw res.error;
      if (!res.data.ok) { err.textContent = res.data.error || "That didn't send."; b.disabled = false; return; }
      document.getElementById("apply").innerHTML = '<div class="card-b"><div class="empty" style="padding:24px 0"><div class="big">✓</div><b>' + (res.data.already ? "You've already applied" : "Application sent") + "</b><br>" + esc(p.company_name) + " will be in touch if it's a fit. Good luck!</div></div>";
    } catch (x) { err.textContent = friendly(x); b.disabled = false; b.textContent = "Send application"; }
  });
}
// Read the text out of a CV in the browser (PDF via pdf.js, Word via mammoth), so it can be matched against the role.
function loadScript(src) { return new Promise(function (ok, no) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
async function cvToText(file) {
  var name = file.name.toLowerCase(), buf = await file.arrayBuffer();
  if (name.endsWith(".pdf")) {
    var pdfjs = await import("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.min.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs";
    var doc = await pdfjs.getDocument({ data: buf }).promise, out = [];
    for (var i = 1; i <= Math.min(doc.numPages, 8); i++) { var pg = await doc.getPage(i), tc = await pg.getTextContent(); out.push(tc.items.map(function (t) { return t.str; }).join(" ")); }
    return out.join("\n");
  }
  if (name.endsWith(".docx")) {
    if (!window.mammoth) await loadScript("https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js");
    var res = await window.mammoth.extractRawText({ arrayBuffer: buf }); return res.value || "";
  }
  return "";
}
async function board() {
  var r = await sb.rpc("list_posts_public", { p_key: ckey }); if (r.error) throw r.error; var o = r.data; if (!o) return gone("This page isn't available");
  document.title = "Work with " + o.company_name;
  box.innerHTML = top(o) + '<h1 class="ph1">Work with ' + esc(o.company_name) + '</h1><p class="muted" style="margin-top:0">Open freelance roles. Tap one to apply.</p>' +
    (o.posts.length ? '<div class="jobs">' + o.posts.map(function (p) { var rt = rate(p); return '<a class="job" style="text-decoration:none;color:inherit" ' + (EMBEDJ ? 'target="_blank" rel="noopener" ' : "") + 'href="/job.html?p=' + esc(p.token) + '"><h3>' + esc(p.title) + '</h3><div class="small muted">' + esc(meta(p).join(" · ")) + "</div>" + (rt ? '<div class="small" style="font-weight:700">' + esc(rt) + "</div>" : "") + (p.closes_on ? '<div class="small muted">Closes ' + esc(dates(p.closes_on)) + "</div>" : "") + '<span class="btn btn-sm" style="align-self:flex-start;margin-top:6px">View and apply</span></a>'; }).join("") + "</div>"
      : '<div class="card empty">No open roles right now. Check back soon.</div>') + foot();
}
(ptok && uuid.test(ptok) ? post() : ckey && uuid.test(ckey) ? board() : Promise.resolve(gone())).catch(function (e) { console.warn(e); gone("Something went wrong"); });
