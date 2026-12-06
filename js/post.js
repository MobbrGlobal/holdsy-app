// Editor's post page for one job: no login. ?t= is the job's editor link.
import { sb, esc, dates, friendly } from "/js/sb.js";

var box = document.getElementById("r");
var token = new URLSearchParams(location.search).get("t") || "";
var D = null;
var STAGES = ["ingest", "assembly", "rough", "fine", "grade", "mix", "lock", "delivered"];
var LABEL = { ingest: "Ingest", assembly: "Assembly", rough: "Rough cut", fine: "Fine cut", grade: "Grade", mix: "Sound mix", lock: "Picture lock", delivered: "Delivered" };
var VST = { review: "With the client", approved: "Approved", changes: "Changes asked for" }, VPILL = { review: "asked", approved: "confirmed", changes: "declined" };
var NAME_KEY = "holdsy_post_name";

function getName() { try { return localStorage.getItem(NAME_KEY) || ""; } catch (e) { return ""; } }
function setName(n) { try { localStorage.setItem(NAME_KEY, n); } catch (e) { /* fine */ } }
function msg(title, text) { box.innerHTML = '<div class="brand"><i></i>holdsy</div><h1 class="d up" style="font-size:24px;margin:10px 0 6px">' + esc(title) + '</h1><p class="muted">' + text + "</p>"; }
function ago(t) { var s = (Date.now() - new Date(t).getTime()) / 1000; if (s < 60) return "just now"; if (s < 3600) return Math.round(s / 60) + " min ago"; if (s < 86400) return Math.round(s / 3600) + "h ago"; return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" }); }
function nextLabel() {
  var base = ["rough", "fine", "assembly"].indexOf(D.post_stage) > -1 ? LABEL[D.post_stage] : "Cut";
  return base + " v" + (D.versions.filter(function (v) { return v.label.toLowerCase().indexOf(base.toLowerCase()) === 0; }).length + 1);
}

function draw(note) {
  var d = D, at = STAGES.indexOf(d.post_stage);
  box.innerHTML = '<div class="brand"><i></i>holdsy</div>' + (d.logo ? '<img src="' + esc(d.logo) + '" alt="" style="max-height:44px;max-width:160px;margin-bottom:10px">' : "") +
    '<div class="small muted" style="font-weight:800">' + esc(d.company) + " · post-production</div>" +
    '<h1 class="d up" style="font-size:26px;margin:8px 0 2px">' + esc(d.job) + "</h1>" + '<p class="muted" style="margin:0 0 14px">' + esc(d.start_date ? "Shot " + dates(d.start_date, d.end_date) : "") + "</p>" +
    (note ? '<div class="note" style="margin:0 0 14px">' + esc(note) + "</div>" : "") +
    '<div class="card" style="margin:0 0 14px"><div class="card-b"><b>Where are we up to?</b><p class="small muted" style="margin:4px 0 10px">Tap the stage you\'re on.' + (d.client_sees ? " The client sees this." : "") + '</p><div class="pstages">' +
    STAGES.map(function (s, i) { return '<button class="pst' + (i < at ? " done" : i === at ? " now" : "") + '" data-st="' + s + '">' + (i < at ? "✓ " : "") + esc(LABEL[s]) + "</button>"; }).join("") + "</div>" +
    '<div class="f" style="margin-top:12px"><label>Next deadline<input type="date" id="due" value="' + esc(d.post_due || "") + '"></label><label>Note' + (d.client_sees ? " (the client sees this)" : "") + '<input id="pnote" maxlength="500" value="' + esc(d.post_note || "") + '" placeholder="e.g. Grade booked for Tuesday"></label></div>' +
    '<button class="btn btn-sm btn-line" id="savemeta" style="margin-top:8px">Save</button></div></div>' +
    '<div class="card" style="margin:0 0 14px"><div class="card-b"><b>Post a new version</b><form id="vf" novalidate style="margin-top:10px">' +
    '<label>Name<input name="label" maxlength="80" required value="' + esc(nextLabel()) + '"></label>' +
    '<label>Link to watch it<input name="url" type="url" maxlength="1000" required placeholder="https://frame.io/… or https://vimeo.com/…"></label>' +
    '<label>Note (optional)<textarea name="note" maxlength="1000" placeholder="What\'s changed, what you\'d like feedback on"></textarea></label>' +
    '<label>Your name<input name="name" maxlength="120" value="' + esc(getName()) + '" placeholder="So they know who posted it"></label>' +
    '<p class="small muted" style="margin:4px 0 10px">' + (d.client_sees ? "The client gets an email with the link and can approve it or ask for changes. " : "") + esc(d.company) + " gets an email too.</p>" +
    '<button class="btn" type="submit">Post version</button><p class="err"></p></form></div></div>' +
    (d.versions.length ? '<div class="card" style="margin:0 0 14px"><div class="card-b"><b>Versions</b><ul class="vers">' + d.versions.map(function (v) {
      return '<li class="ver"><div class="grow"><div class="t"><b>' + esc(v.label) + '</b> <span class="pill s-' + VPILL[v.status] + '">' + esc(VST[v.status]) + '</span></div><div class="small muted">' + esc(v.added_by ? v.added_by + " · " : "") + esc(ago(v.created_at)) + ' · <a class="link" href="' + esc(v.url) + '" target="_blank" rel="noopener">Watch</a></div>' +
        (v.note ? '<div class="small" style="margin-top:4px;white-space:pre-wrap">' + esc(v.note) + "</div>" : "") +
        (v.status !== "review" ? '<div class="ver-fb ' + v.status + '"><b>' + esc(v.decided_by || "Client") + "</b> " + (v.status === "approved" ? "approved this" : "asked for changes") + (v.client_note ? '<div style="margin-top:4px;white-space:pre-wrap">' + esc(v.client_note) + "</div>" : "") + "</div>" : "") + "</div></li>";
    }).join("") + "</ul></div></div>" : "") +
    '<p class="err" id="perr"></p><p class="small muted" style="margin-top:12px">Keep this link. It only works for this job, and ' + esc(d.company) + ' can switch it off at any time. <a class="link" href="/privacy.html">Privacy</a></p>';

  box.querySelectorAll("[data-st]").forEach(function (b) { b.addEventListener("click", function () { saveMeta(b.getAttribute("data-st")); }); });
  document.getElementById("savemeta").addEventListener("click", function () { saveMeta(D.post_stage); });
  var f = document.getElementById("vf");
  f.addEventListener("submit", async function (e) {
    e.preventDefault(); var er = f.querySelector(".err"), btn = f.querySelector('[type="submit"]'), url = f.url.value.trim();
    if (!f.label.value.trim()) { er.textContent = "Give it a name, like Rough cut v1."; return; }
    if (!/^https:\/\/\S{4,}$/i.test(url)) { er.textContent = "Paste the full link, starting https://"; return; }
    btn.disabled = true; btn.textContent = "Posting…"; setName(f.name.value.trim());
    try { var r = await sb.rpc("post_add_version", { p_token: token, p_label: f.label.value, p_url: url, p_note: f.note.value, p_name: f.name.value }); if (r.error) throw r.error; if (!r.data || !r.data.ok) throw new Error("This link doesn't work any more. Ask " + D.company + " for a new one.");
      await load(f.label.value.trim() + " is posted." + (D.client_sees ? " The client has been emailed." : "")); }
    catch (x) { er.textContent = friendly(x); btn.disabled = false; btn.textContent = "Post version"; }
  });
}
async function saveMeta(stage) {
  var due = document.getElementById("due").value || null, note = document.getElementById("pnote").value;
  try { var r = await sb.rpc("post_update", { p_token: token, p_stage: stage || "", p_due: due, p_note: note }); if (r.error) throw r.error; if (!r.data || !r.data.ok) throw new Error("This link doesn't work any more.");
    await load("Saved. " + (stage ? "Post is at " + LABEL[stage] + "." : "")); }
  catch (x) { var pe = document.getElementById("perr"); if (pe) pe.textContent = friendly(x); }
}
async function load(note) {
  var r = await sb.rpc("post_get", { p_token: token });
  if (r.error) throw r.error;
  if (!r.data || !r.data.ok) return msg("Link not recognised", "This post link doesn't work any more. Ask the production company for a new one.");
  D = r.data; document.title = "Post · " + D.job; draw(note);
}
(async function () {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return msg("Link not recognised", "This link doesn't look right. Use the link the production company sent you.");
  try { await load(); } catch (x) { msg("Something went wrong", esc(friendly(x)) + " Try again in a minute."); }
})();
