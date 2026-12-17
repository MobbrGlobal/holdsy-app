// Holdsy Creator workspace (17 Dec 2026): dashboard, content planner, content calendar, brand partnerships,
// campaign deliverables and the shoot plan tab. Used when the company's set-up is "Creator" (industry key 'freelance').
// Shoots are Holdsy jobs; collaborators are Holdsy crew. app.js passes its helpers in with init().
import { sb, esc, money, locale } from "/js/sb.js";

var X = null; // helpers from app.js: S, V, $, q, run, toast, openDrawer, closeDrawer, refresh, render, go, byId, cur, todayStr, IND, WD, pill
export function init(ctx) { X = ctx; }
export function on() { return !!X && X.IND().key === "freelance"; }

export var TABLES = ["campaigns", "content_items", "shoot_items", "expenses", "reminders"];
export var NAV = [["today", "Today"], ["jobs", "Shoots"], ["content", "Content"], ["calendar", "Calendar"], ["brands", "Brands"], ["kit", "Media kit"], ["crew", "Collaborators"], ["clients", "Clients"], ["settings", "Settings"]];
export var ICONS = {
  content: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/></svg>',
  calendar: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  kit: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="9" r="2.5"/><path d="M8 16c1-2 7-2 8 0"/></svg>',
  brands: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12l8-8 8 8-8 8z"/><circle cx="12" cy="12" r="2.5"/></svg>'
};

export var STAGES = [["idea", "Idea"], ["planning", "Planning"], ["ready", "Ready to shoot"], ["filmed", "Filmed"], ["editing", "Editing"], ["approval", "Awaiting approval"], ["changes", "Changes requested"], ["approved", "Approved"], ["scheduled", "Scheduled"], ["published", "Published"]];
var SPILL = { idea: "queued", planning: "queued", ready: "asked", filmed: "asked", editing: "asked", approval: "maybe", changes: "declined", approved: "confirmed", scheduled: "confirmed", published: "confirmed" };
export var CSTAGES = [["lead", "Potential"], ["contacted", "Contacted"], ["negotiating", "Negotiating"], ["agreed", "Agreed"], ["in_progress", "In progress"], ["delivered", "Delivered"], ["invoiced", "Invoiced"], ["paid", "Paid"], ["lost", "Didn't happen"]];
var CPILL = { lead: "queued", contacted: "asked", negotiating: "maybe", agreed: "confirmed", in_progress: "asked", delivered: "confirmed", invoiced: "maybe", paid: "confirmed", lost: "cancelled" };
export var CHANNELS = [["instagram", "Instagram"], ["tiktok", "TikTok"], ["youtube", "YouTube"], ["facebook", "Facebook"], ["linkedin", "LinkedIn"], ["podcast", "Podcast"], ["website", "Website"], ["other", "Other"]];
export var FORMATS = [["reel", "Reel"], ["story", "Story"], ["post", "Post"], ["carousel", "Carousel"], ["video", "Video"], ["short", "Short"], ["integration", "Integration"], ["photo", "Photo"], ["ugc", "UGC video"], ["episode", "Episode"], ["live", "Live"], ["other", "Other"]];
var LISTS = [["kit", "Equipment"], ["props", "Props"], ["wardrobe", "Wardrobe"], ["docs", "Documents and release forms"]];
// Shoot templates: checklists and deliverables for each type of shoot (all editable once added)
var TPL = {
  ugc: { kit: ["Phone or camera", "Tripod", "Ring light", "Lav mic", "Spare battery"], props: ["The product", "Clean background"], wardrobe: ["Plain top, no logos"], docs: ["Brief", "Usage rights agreement"], deliver: [["tiktok", "ugc", "UGC video"], ["instagram", "ugc", "UGC video (cutdown)"]] },
  youtube: { kit: ["A camera", "B camera", "Lav mics", "Key light", "Memory cards"], props: ["Set dressing"], wardrobe: ["Outfit (no busy patterns)"], docs: ["Sponsor brief", "Guest release form"], deliver: [["youtube", "video", "YouTube video"], ["youtube", "short", "Short cutdown"]] },
  reel: { kit: ["Phone", "Gimbal", "Light", "Mic"], props: [], wardrobe: ["Outfit"], docs: ["Brief"], deliver: [["instagram", "reel", "Instagram reel"]] },
  tiktok: { kit: ["Phone", "Tripod", "Light", "Mic"], props: [], wardrobe: ["Outfit"], docs: ["Brief"], deliver: [["tiktok", "video", "TikTok video"]] },
  photo: { kit: ["Camera body", "Lenses", "Flash or strobes", "Reflector", "Memory cards"], props: ["Styling props"], wardrobe: ["Looks per shot"], docs: ["Model release form", "Shot list sign-off"], deliver: [["other", "photo", "Edited photographs"]] },
  product: { kit: ["Camera", "Macro lens", "Light tent or softboxes", "Turntable"], props: ["Products", "Surfaces and backdrops"], wardrobe: [], docs: ["Product list"], deliver: [["instagram", "photo", "Product photographs"], ["instagram", "reel", "Product reel"]] },
  podcast: { kit: ["Microphones", "Audio interface", "Headphones", "Cameras for video", "Lights"], props: ["Branded backdrop"], wardrobe: [], docs: ["Guest release form", "Running order"], deliver: [["podcast", "episode", "Full episode"], ["instagram", "reel", "Clips for social"]] },
  brand: { kit: ["Camera", "Lenses", "Lights", "Mic"], props: ["Brand products"], wardrobe: ["Agreed outfits"], docs: ["Contract", "Brief", "Usage rights agreement", "Release forms"], deliver: [["instagram", "reel", "Instagram reel"], ["instagram", "story", "Instagram stories"]] },
  studio: { kit: ["Camera", "Lights", "Backdrops"], props: [], wardrobe: [], docs: ["Studio booking confirmation"], deliver: [] },
  social: { kit: ["Phone or camera", "Light", "Mic"], props: [], wardrobe: [], docs: ["Content plan"], deliver: [["instagram", "post", "Social post"]] },
  other: { kit: ["Camera", "Lights", "Mic"], props: [], wardrobe: [], docs: ["Release form"], deliver: [] }
};

/* ---------- small helpers ---------- */
function L(arr, k) { var x = arr.find(function (y) { return y[0] === k; }); return x ? x[1] : k || ""; }
function opts(arr, v, blank) { return (blank ? '<option value="">' + esc(blank) + "</option>" : "") + arr.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === v ? " selected" : "") + ">" + esc(x[1]) + "</option>"; }).join(""); }
function d(s) { if (!s) return ""; return new Date(String(s).slice(0, 10) + "T12:00:00Z").toLocaleDateString(locale(), { day: "numeric", month: "short", timeZone: "UTC" }); }
function addDays(s, n) { var t = new Date(s + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
function S() { return X.S; }
function list(name) { return S()[name] || []; }
function camps() { return list("campaigns"); }
function items() { return list("content_items"); }
function brandOf(c) { var cl = c.client_id ? X.byId(S().clients || [], c.client_id) : null; return cl ? cl.name : c.brand_name || "No brand yet"; }
function campItems(c) { return items().filter(function (i) { return i.campaign_id === c.id; }); }
function doneItem(i) { return i.stage === "published" || (i.stage === "approved" && !i.publish_on); }
function prog(c) { var all = campItems(c), done = all.filter(doneItem).length; return { all: all.length, done: done, pct: all.length ? Math.round(done * 100 / all.length) : 0 }; }
function bar(p) { return '<div class="cr-bar" role="progressbar" aria-valuenow="' + p + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + p + '%"></i></div>'; }
function money0(v) { return money(v || 0, X.cur()); }
function val(f, n) { var e = f.elements[n]; return e ? String(e.value || "").trim() : ""; }
function num(f, n) { var v = val(f, n); return v === "" ? null : Number(v); }
function link(u) { return /^https?:\/\//i.test(u || "") ? '<a class="link" href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(u.replace(/^https?:\/\/(www\.)?/, "").slice(0, 48)) + "</a>" : esc(u || ""); }
function isUrl(u) { return !u || /^https?:\/\/\S+$/i.test(u); }

/* ---------- dashboard ---------- */
export function viewHome(page, title, acts) {
  var s = S(), today = X.todayStr(), wk = addDays(today, 7), fortnight = addDays(today, 14), month = today.slice(0, 7);
  title.textContent = "Today";
  acts.innerHTML = '<details class="cr-quick"><summary class="btn">+ Create</summary><div class="cr-quick-m">' +
    '<button data-act="new-job">Shoot</button><button data-act="cr-camp-new">Brand campaign</button><button data-act="cr-item-new" data-p="idea">Content idea</button><button data-act="new-quote">Quote</button><button data-act="new-cinv">Invoice</button><button data-act="cr-rem-new">Meeting or reminder</button></div></details>';
  var shoots = s.jobs.filter(function (j) { return j.start_date && j.start_date >= today && j.status !== "cancelled"; }).slice(0, 5);
  var active = camps().filter(function (c) { return ["agreed", "in_progress", "delivered"].indexOf(c.stage) > -1; });
  var approvals = items().filter(function (i) { return i.stage === "approval"; });
  var versions = (s.versions || []).filter(function (v) { return v.status === "review"; });
  var publishing = items().filter(function (i) { return i.publish_on && i.publish_on >= today && i.publish_on <= fortnight && i.stage !== "published"; }).sort(function (a, b) { return a.publish_on < b.publish_on ? -1 : 1; });
  var due = [];
  items().forEach(function (i) { if (i.stage === "published") return; if (i.edit_due && i.edit_due <= wk) due.push([i.edit_due, "Edit due: " + i.title, 'data-act="cr-item" data-id="' + i.id + '"']); if (i.approval_due && i.approval_due <= wk && ["approved", "scheduled"].indexOf(i.stage) < 0) due.push([i.approval_due, "Approval due: " + i.title, 'data-act="cr-item" data-id="' + i.id + '"']); });
  camps().forEach(function (c) { if (c.follow_up_on && c.follow_up_on <= wk && ["paid", "lost"].indexOf(c.stage) < 0) due.push([c.follow_up_on, "Follow up: " + brandOf(c), 'data-go="campaign/' + c.id + '"']); if (c.end_date && c.end_date >= today && c.end_date <= wk && ["paid", "lost", "delivered", "invoiced"].indexOf(c.stage) < 0) due.push([c.end_date, "Campaign deadline: " + c.title, 'data-go="campaign/' + c.id + '"']); });
  camps().forEach(function (c) { var two = addDays(today, 14); if (c.usage_until && c.usage_until >= today && c.usage_until <= two) due.push([c.usage_until, "Usage rights end: " + brandOf(c), 'data-go="campaign/' + c.id + '"']); if (c.exclusivity_until && c.exclusivity_until >= today && c.exclusivity_until <= two) due.push([c.exclusivity_until, "Exclusivity ends: " + brandOf(c), 'data-go="campaign/' + c.id + '"']); });
  list("reminders").forEach(function (r) { if (!r.done && r.on_date <= wk) due.push([r.on_date, (r.kind === "meeting" ? "Meeting: " : "") + r.title, 'data-act="cr-rem" data-id="' + r.id + '"']); });
  due.sort(function (a, b) { return a[0] < b[0] ? -1 : 1; });
  var openTasks = (s.tasks || []).filter(function (t) { var j = X.byId(s.jobs, t.job_id); return !t.done && j && j.status !== "cancelled" && (!j.start_date || j.start_date >= addDays(today, -14)); }).length;
  var upJobs = shoots.map(function (j) { return j.id; });
  var waiting = s.asks.filter(function (a) { return upJobs.indexOf(a.job_id) > -1 && (a.status === "asked" || a.status === "maybe"); });
  var booked = s.asks.filter(function (a) { return upJobs.indexOf(a.job_id) > -1 && a.status === "confirmed"; });
  var enq = (s.enquiries || []).filter(function (e) { return e.status === "new"; });
  var owed = (s.cinv || []).filter(function (x) { return x.status === "sent" || x.status === "viewed"; });
  var owedSum = owed.reduce(function (t, x) { return t + Number(x.total || 0); }, 0);
  var income = (s.cinv || []).filter(function (x) { return x.status === "paid" && String(x.paid_at || "").slice(0, 7) === month; }).reduce(function (t, x) { return t + Number(x.total || 0); }, 0);
  var spent = list("expenses").filter(function (e) { return String(e.spent_on).slice(0, 7) === month; }).reduce(function (t, e) { return t + Number(e.amount || 0); }, 0);
  function tile(n, label, go, sub) { return '<button class="cr-tile" ' + go + '><b>' + esc(String(n)) + "</b><span>" + esc(label) + "</span>" + (sub ? '<small>' + esc(sub) + "</small>" : "") + "</button>"; }
  function rows(arr, empty) { return arr.length ? '<ul class="rows">' + arr.join("") + "</ul>" : '<p class="muted small" style="margin:0">' + esc(empty) + "</p>"; }
  function row(t, sub, attr, right) { return '<li ' + (attr || "") + ' style="cursor:pointer"><div class="grow"><div class="t">' + esc(t) + '</div><div class="small muted">' + sub + "</div></div>" + (right || "") + "</li>"; }
  page.innerHTML =
    '<div class="cr-tiles">' +
    tile(shoots.length, "Upcoming shoots", 'data-go="jobs"') + tile(active.length, "Active campaigns", 'data-go="brands"') +
    tile(approvals.length + versions.length, "Awaiting approval", 'data-go="content"') + tile(publishing.length, "Publishing in 14 days", 'data-go="calendar"') +
    tile(due.length + openTasks, "Tasks and deadlines", 'data-go="calendar"', openTasks ? openTasks + " shoot tasks open" : "") + tile(waiting.length, "Collaborators to confirm", 'data-go="crew"', booked.length ? booked.length + " confirmed" : "") +
    tile(enq.length, "New enquiries", 'data-go="clients" data-ctab="enquiries"') + tile(money0(owedSum), "Owed to you", 'data-go="clients" data-ctab="cinv"', owed.length + " invoice" + (owed.length === 1 ? "" : "s")) +
    tile(money0(income - spent), "This month", 'data-go="calendar"', money0(income) + " in · " + money0(spent) + " out") + "</div>" +
    '<div class="cols">' +
    '<section class="card"><div class="card-h"><h2>Coming up</h2></div><div class="card-b">' +
    rows(shoots.map(function (j) { return row(j.title, "Shoot · " + esc(d(j.start_date)) + (j.location ? " · " + esc(j.location) : ""), 'data-go="job/' + j.id + '"'); }).concat(due.slice(0, 8).map(function (x) { return row(x[1], esc(d(x[0])) + (x[0] < today ? ' · <span style="color:var(--warn);font-weight:700">overdue</span>' : ""), x[2]); })), "Nothing booked in yet. Add a shoot or a content idea to get started.") + "</div></section>" +
    '<section class="card"><div class="card-h"><h2>Content</h2></div><div class="card-b">' +
    rows(approvals.map(function (i) { return row(i.title, "Waiting for approval" + (i.approval_due ? " · due " + esc(d(i.approval_due)) : ""), 'data-act="cr-item" data-id="' + i.id + '"', X.pill("maybe", "Approval")); })
      .concat(versions.map(function (v) { var j = X.byId(s.jobs, v.job_id); return row(v.label + (j ? " · " + j.title : ""), "Cut with the client", j ? 'data-go="job/' + j.id + '"' : "", X.pill("maybe", "Review")); }))
      .concat(publishing.filter(function (i) { return i.stage !== "approval"; }).slice(0, 6).map(function (i) { return row(i.title, esc(L(CHANNELS, i.channel)) + " · publishes " + esc(d(i.publish_on)), 'data-act="cr-item" data-id="' + i.id + '"', X.pill(SPILL[i.stage], L(STAGES, i.stage))); })), "Nothing waiting. Add ideas on the Content board.") +
    "</div></section></div>" +
    '<section class="card"><div class="card-h"><h2>Active campaigns</h2><span class="sp"></span><button class="btn btn-sm btn-line" data-act="cr-camp-new">+ Campaign</button></div><div class="card-b">' +
    rows(active.map(function (c) { var p = prog(c); return row(brandOf(c) + " · " + c.title, (p.all ? p.done + " of " + p.all + " deliverables done" : "No deliverables yet") + (c.end_date ? " · due " + esc(d(c.end_date)) : "") + bar(p.pct), 'data-go="campaign/' + c.id + '"', c.fee ? '<b>' + esc(money0(c.fee)) + "</b>" : ""); }), "No active campaigns. Track brand deals on the Brands page.") + "</div></section>";
}

/* ---------- content planner board ---------- */
export function viewContent(page, title, acts) {
  var V = X.V; V.crCh = V.crCh || ""; V.crCamp = V.crCamp || "";
  title.textContent = "Content";
  acts.innerHTML = '<button class="btn" data-act="cr-item-new" data-p="idea">+ Content idea</button>';
  var its = items().filter(function (i) { return (!V.crCh || i.channel === V.crCh) && (!V.crCamp || i.campaign_id === V.crCamp); });
  page.innerHTML = '<div class="toolbar"><select id="crch" class="mini-sel" aria-label="Channel">' + opts(CHANNELS, V.crCh, "All channels") + '</select><select id="crcamp" class="mini-sel" aria-label="Campaign">' + opts(camps().map(function (c) { return [c.id, brandOf(c) + " · " + c.title]; }), V.crCamp, "All campaigns") + '</select><span class="sp"></span><span class="small muted">Drag a card to move it, or open it to change its stage.</span></div>' +
    '<div class="cr-board">' + STAGES.map(function (st) {
      var col = its.filter(function (i) { return i.stage === st[0]; }).sort(function (a, b) { return (a.publish_on || "9") < (b.publish_on || "9") ? -1 : 1; });
      return '<section class="cr-col" data-stage="' + st[0] + '"><h3>' + esc(st[1]) + ' <span class="muted">' + col.length + "</span></h3>" + col.map(card).join("") +
        (st[0] === "idea" ? '<button class="cr-add" data-act="cr-item-new" data-p="idea">+ Add an idea</button>' : "") + "</section>";
    }).join("") + "</div>";
  X.$("#crch").addEventListener("change", function (e) { V.crCh = e.target.value; X.render(); });
  X.$("#crcamp").addEventListener("change", function (e) { V.crCamp = e.target.value; X.render(); });
  wireDrag(page);
}
function card(i) {
  var c = i.campaign_id ? X.byId(camps(), i.campaign_id) : null;
  return '<article class="cr-card" draggable="true" data-id="' + i.id + '" data-act="cr-item"><b>' + esc(i.title) + '</b><span class="small muted">' + esc(L(CHANNELS, i.channel)) + " · " + esc(L(FORMATS, i.format)) + "</span>" +
    (c ? '<span class="small">' + esc(brandOf(c)) + "</span>" : "") + (i.publish_on ? '<span class="small">Publishes ' + esc(d(i.publish_on)) + "</span>" : i.edit_due ? '<span class="small">Edit due ' + esc(d(i.edit_due)) + "</span>" : "") + "</article>";
}
function wireDrag(root) {
  var dragId = "";
  root.querySelectorAll(".cr-card").forEach(function (c) { c.addEventListener("dragstart", function (e) { dragId = c.getAttribute("data-id"); e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", dragId); } catch (x) { /* old browser */ } c.classList.add("drag"); }); c.addEventListener("dragend", function () { c.classList.remove("drag"); }); });
  root.querySelectorAll(".cr-col").forEach(function (col) {
    col.addEventListener("dragover", function (e) { e.preventDefault(); col.classList.add("over"); });
    col.addEventListener("dragleave", function () { col.classList.remove("over"); });
    col.addEventListener("drop", function (e) { e.preventDefault(); col.classList.remove("over"); var id = dragId; if (id) moveItem(id, col.getAttribute("data-stage")); });
  });
}
async function moveItem(id, stage) {
  var it = X.byId(items(), id); if (!it || it.stage === stage) return;
  var patch = { stage: stage };
  if (stage === "approved" && !it.approved_at) { patch.approved_at = new Date().toISOString(); patch.approved_by = patch.approved_by || "Marked by you"; }
  await X.run(async function () { X.q(await sb.from("content_items").update(patch).eq("id", id)); await X.refresh(); X.toast("Moved to " + L(STAGES, stage)); }).catch(function () { });
}

/* ---------- content piece form (also used for deliverables) ---------- */
export function itemForm(it, def) {
  it = it || Object.assign({ stage: "idea", channel: "instagram", format: "reel" }, def || {});
  var jobs = S().jobs.filter(function (j) { return j.status !== "cancelled"; });
  X.openDrawer(it.id ? it.title : "New content",
    '<form id="crif" novalidate><label>Title<input name="title" required maxlength="200" value="' + esc(it.title || "") + '" placeholder="e.g. Morning routine reel"></label>' +
    '<div class="f"><label>Channel<select name="channel">' + opts(CHANNELS, it.channel) + '</select></label><label>Format<select name="format">' + opts(FORMATS, it.format) + "</select></label></div>" +
    '<div class="f"><label>Stage<select name="stage">' + opts(STAGES, it.stage) + '</select></label><label>Campaign<select name="campaign_id">' + opts(camps().map(function (c) { return [c.id, brandOf(c) + " · " + c.title]; }), it.campaign_id || "", "None") + "</select></label></div>" +
    '<label>Shoot<select name="job_id">' + opts(jobs.map(function (j) { return [j.id, j.title + (j.start_date ? " · " + d(j.start_date) : "")]; }), it.job_id || "", "None") + "</select></label>" +
    '<div class="f"><label>Edit due<input type="date" name="edit_due" value="' + esc(it.edit_due || "") + '"></label><label>Approval due<input type="date" name="approval_due" value="' + esc(it.approval_due || "") + '"></label><label>Publish on<input type="date" name="publish_on" value="' + esc(it.publish_on || "") + '"></label></div>' +
    '<label>Hook<input name="hook" maxlength="300" value="' + esc(it.hook || "") + '" placeholder="The first line or first 3 seconds"></label>' +
    '<label>Script<textarea name="script" rows="4" maxlength="8000">' + esc(it.script || "") + "</textarea></label>" +
    '<label>Caption<textarea name="caption" rows="3" maxlength="4000">' + esc(it.caption || "") + "</textarea></label>" +
    '<label>References <span class="muted" style="font-weight:400">(links or notes, one per line)</span><textarea name="refs" rows="3" maxlength="4000">' + esc(it.refs || "") + "</textarea></label>" +
    '<label>Published link<input name="published_url" type="url" value="' + esc(it.published_url || "") + '" placeholder="https://"></label>' +
    '<fieldset class="cr-appr"><legend>Results</legend>' + (it.stats_at ? '<p class="small muted" style="margin:0 0 6px">Updated from YouTube ' + esc(d(it.stats_at)) + "</p>" : /youtu/i.test(it.published_url || "") ? '<p class="small muted" style="margin:0 0 6px">YouTube numbers fill in by themselves each morning.</p>' : "") + '<div class="f cr-stats">' + STATS.map(function (k) { return '<label>' + k[1] + '<input name="' + k[0] + '" type="number" min="0" step="1" inputmode="numeric" value="' + esc(it[k[0]] == null ? "" : it[k[0]]) + '"></label>'; }).join("") + "</div></fieldset>" +
    '<fieldset class="cr-appr"><legend>Approval</legend>' + (it.approved_at ? '<p class="small" style="margin:0 0 6px">Approved by <b>' + esc(it.approved_by || "") + "</b> on " + esc(d(it.approved_at)) + "</p>" : "") +
    '<div class="f"><label>Approved by<input name="approved_by" maxlength="120" value="' + esc(it.approved_by || "") + '" placeholder="Name at the brand"></label><label>Approval note<input name="approval_note" maxlength="500" value="' + esc(it.approval_note || "") + '"></label></div></fieldset>' +
    '<p class="err"></p></form>',
    (it.id ? '<button class="btn btn-ghost danger" data-act="cr-item-del" data-id="' + it.id + '">Delete</button>' : "") + '<span class="sp"></span><button class="btn btn-line" data-close>Cancel</button><button class="btn" id="crisave">Save</button>');
  X.$("#crisave").addEventListener("click", async function () {
    var f = X.$("#crif"), err = f.querySelector(".err");
    var data = { title: val(f, "title"), channel: val(f, "channel"), format: val(f, "format"), stage: val(f, "stage"), campaign_id: val(f, "campaign_id") || null, job_id: val(f, "job_id") || null,
      edit_due: val(f, "edit_due") || null, approval_due: val(f, "approval_due") || null, publish_on: val(f, "publish_on") || null, hook: val(f, "hook") || null, script: val(f, "script") || null, caption: val(f, "caption") || null,
      refs: val(f, "refs") || null, published_url: val(f, "published_url") || null, approved_by: val(f, "approved_by") || null, approval_note: val(f, "approval_note") || null };
    STATS.forEach(function (k) { var v = num(f, k[0]); data[k[0]] = v == null || !(v >= 0) ? null : Math.round(v); });
    if (!data.title) { err.textContent = "Give it a title."; return; }
    if (!isUrl(data.published_url)) { err.textContent = "The published link needs to start with https://"; return; }
    if (data.stage === "approved" || data.stage === "scheduled" || data.stage === "published") { if (!it.approved_at) data.approved_at = new Date().toISOString(); if (!data.approved_by) data.approved_by = "Marked by you"; }
    if (data.published_url && data.stage !== "published") data.stage = "published";
    await X.run(async function () {
      if (it.id) X.q(await sb.from("content_items").update(data).eq("id", it.id));
      else X.q(await sb.from("content_items").insert(Object.assign({ company_id: S().cid }, data)));
      X.closeDrawer(); await X.refresh(); X.toast("Saved");
    }, this);
  });
}

/* ---------- content calendar ---------- */
function events() {
  var s = S(), ev = [], V = X.V;
  s.jobs.forEach(function (j) { if (j.start_date && j.status !== "cancelled") ev.push({ date: j.start_date, kind: "shoot", label: "Shoot", title: j.title, camp: j.campaign_id || "", client: j.client_id || "", done: j.status === "done", attr: 'data-go="job/' + j.id + '"' }); });
  items().forEach(function (i) {
    var c = i.campaign_id ? X.byId(camps(), i.campaign_id) : null, base = { channel: i.channel, camp: i.campaign_id || "", client: c ? c.client_id || "" : "", attr: 'data-act="cr-item" data-id="' + i.id + '"' };
    if (i.edit_due) ev.push(Object.assign({ date: i.edit_due, kind: "edit", label: "Edit due", title: i.title, done: ["editing", "idea", "planning", "ready", "filmed"].indexOf(i.stage) < 0 }, base));
    if (i.approval_due) ev.push(Object.assign({ date: i.approval_due, kind: "approval", label: "Client approval", title: i.title, done: ["approved", "scheduled", "published"].indexOf(i.stage) > -1 }, base));
    if (i.publish_on) ev.push(Object.assign({ date: i.publish_on, kind: "publish", label: L(CHANNELS, i.channel), title: i.title, done: i.stage === "published" }, base));
  });
  camps().forEach(function (c) {
    var base = { camp: c.id, client: c.client_id || "", attr: 'data-go="campaign/' + c.id + '"' };
    if (c.end_date) ev.push(Object.assign({ date: c.end_date, kind: "campaign", label: "Campaign deadline", title: brandOf(c) + " · " + c.title, done: ["delivered", "invoiced", "paid", "lost"].indexOf(c.stage) > -1 }, base));
    if (c.usage_until) ev.push(Object.assign({ date: c.usage_until, kind: "campaign", label: "Usage ends", title: brandOf(c) + " · " + c.title, done: false }, base));
    if (c.exclusivity_until) ev.push(Object.assign({ date: c.exclusivity_until, kind: "campaign", label: "Exclusivity ends", title: brandOf(c) + " · " + c.title, done: false }, base));
    if (c.follow_up_on) ev.push(Object.assign({ date: c.follow_up_on, kind: "meeting", label: "Follow up", title: brandOf(c), done: ["paid", "lost"].indexOf(c.stage) > -1 }, base));
  });
  list("reminders").forEach(function (r) { var c = r.campaign_id ? X.byId(camps(), r.campaign_id) : null; ev.push({ date: r.on_date, kind: "meeting", label: r.kind === "meeting" ? "Meeting" + (r.at_time ? " " + String(r.at_time).slice(0, 5) : "") : "Reminder", title: r.title, camp: r.campaign_id || "", client: c ? c.client_id || "" : "", done: r.done, attr: 'data-act="cr-rem" data-id="' + r.id + '"' }); });
  return ev.filter(function (e) { return (!V.cfCh || e.channel === V.cfCh) && (!V.cfCamp || e.camp === V.cfCamp) && (!V.cfCl || e.client === V.cfCl) && (!V.cfSt || (V.cfSt === "open" ? !e.done : e.done)); })
    .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
}
var EKIND = [["shoot", "Shoots"], ["edit", "Editing deadlines"], ["approval", "Client approvals"], ["publish", "Publishing"], ["campaign", "Campaign deadlines"], ["meeting", "Meetings and reminders"]];
function chip(e) { return '<button class="cr-ev k-' + e.kind + (e.done ? " done" : "") + '" ' + e.attr + ' title="' + esc(e.label + ": " + e.title) + '"><span>' + esc(e.label) + "</span> " + esc(e.title) + "</button>"; }
export function viewCalendar(page, title, acts) {
  var V = X.V; V.cview = V.cview || (window.innerWidth < 560 ? "list" : "month"); V.cmonth = V.cmonth || X.todayStr().slice(0, 7);
  title.textContent = "Calendar";
  acts.innerHTML = '<button class="btn btn-line" data-act="cr-rem-new">+ Meeting or reminder</button><button class="btn" data-act="cr-item-new" data-p="planning">+ Content</button>';
  var ev = events(), today = X.todayStr();
  var bar0 = '<div class="toolbar cr-filters"><div class="seg" role="tablist">' + [["month", "Calendar"], ["list", "List"], ["board", "Board"]].map(function (x) { return '<button data-act="cr-cview" data-p="' + x[0] + '" aria-selected="' + (V.cview === x[0]) + '">' + x[1] + "</button>"; }).join("") + "</div>" +
    '<select id="cfch" class="mini-sel" aria-label="Channel">' + opts(CHANNELS, V.cfCh || "", "All channels") + '</select><select id="cfcamp" class="mini-sel" aria-label="Campaign">' + opts(camps().map(function (c) { return [c.id, brandOf(c) + " · " + c.title]; }), V.cfCamp || "", "All campaigns") + "</select>" +
    '<select id="cfcl" class="mini-sel" aria-label="Client">' + opts((S().clients || []).map(function (c) { return [c.id, c.name]; }), V.cfCl || "", "All clients") + '</select><select id="cfst" class="mini-sel" aria-label="Status">' + opts([["open", "Still to do"], ["done", "Done"]], V.cfSt || "", "Any status") + "</select>" +
    '<span class="sp"></span><a class="btn btn-sm btn-ghost" data-go="settings">Add to my phone calendar</a></div>';
  var body = "";
  if (V.cview === "list") {
    var up = ev.filter(function (e) { return e.date >= addDays(today, -7); });
    body = up.length ? '<section class="card"><div class="card-b"><ul class="rows">' + up.map(function (e) { return '<li ' + e.attr + ' style="cursor:pointer"><div style="width:72px;font-weight:700">' + esc(d(e.date)) + '</div><div class="grow"><div class="t">' + esc(e.title) + '</div><div class="small muted">' + esc(e.label) + "</div></div>" + (e.done ? X.pill("confirmed", "Done") : e.date < today ? X.pill("declined", "Overdue") : "") + "</li>"; }).join("") + "</ul></div></section>" : '<div class="card empty"><p>Nothing on the calendar yet.</p></div>';
  } else if (V.cview === "board") {
    body = '<div class="cr-board cr-board6">' + EKIND.map(function (k) { var col = ev.filter(function (e) { return e.kind === k[0] && e.date >= addDays(today, -7); }); return '<section class="cr-col"><h3>' + esc(k[1]) + ' <span class="muted">' + col.length + "</span></h3>" + col.map(function (e) { return '<article class="cr-card" ' + e.attr + '><b>' + esc(e.title) + '</b><span class="small muted">' + esc(d(e.date)) + " · " + esc(e.label) + "</span>" + (e.done ? '<span class="small" style="color:var(--ok);font-weight:700">Done</span>' : "") + "</article>"; }).join("") + "</section>"; }).join("") + "</div>";
  } else {
    var m0 = new Date(V.cmonth + "-01T12:00:00Z"), first = (m0.getUTCDay() + 6) % 7, start = addDays(V.cmonth + "-01", -first), cells = [];
    for (var i = 0; i < 42; i++) cells.push(addDays(start, i));
    var label = m0.toLocaleDateString(locale(), { month: "long", year: "numeric", timeZone: "UTC" });
    body = '<div class="cr-mhead"><button class="btn btn-sm btn-line" data-act="cr-month" data-p="-1" aria-label="Previous month">‹</button><h2>' + esc(label) + '</h2><button class="btn btn-sm btn-line" data-act="cr-month" data-p="1" aria-label="Next month">›</button><button class="btn btn-sm btn-ghost" data-act="cr-month" data-p="0">This month</button></div>' +
      '<div class="cr-month"><div class="cr-dow">' + ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(function (x) { return "<span>" + x + "</span>"; }).join("") + "</div><div class=\"cr-grid\">" +
      cells.map(function (c) { var es = ev.filter(function (e) { return e.date === c; }); return '<div class="cr-day' + (c.slice(0, 7) !== V.cmonth ? " out" : "") + (c === today ? " today" : "") + '"><span class="cr-dn">' + Number(c.slice(8)) + "</span>" + es.slice(0, 4).map(chip).join("") + (es.length > 4 ? '<span class="small muted">+' + (es.length - 4) + " more</span>" : "") + "</div>"; }).join("") + "</div></div>" +
      '<div class="cr-key">' + EKIND.map(function (k) { return '<span class="k-' + k[0] + '"><i></i>' + esc(k[1]) + "</span>"; }).join("") + "</div>";
  }
  page.innerHTML = bar0 + body;
  [["#cfch", "cfCh"], ["#cfcamp", "cfCamp"], ["#cfcl", "cfCl"], ["#cfst", "cfSt"]].forEach(function (x) { X.$(x[0]).addEventListener("change", function (e) { V[x[1]] = e.target.value; X.render(); }); });
}

/* ---------- brand partnerships ---------- */
export function viewBrands(page, title, acts) {
  title.textContent = "Brands";
  acts.innerHTML = '<button class="btn" data-act="cr-camp-new">+ Brand deal</button>';
  var all = camps(), open = all.filter(function (c) { return ["lead", "contacted", "negotiating"].indexOf(c.stage) > -1; }), live = all.filter(function (c) { return ["agreed", "in_progress", "delivered", "invoiced"].indexOf(c.stage) > -1; });
  var sum = function (a) { return a.reduce(function (t, c) { return t + Number(c.fee || 0); }, 0); };
  var paidYear = all.filter(function (c) { return c.stage === "paid" && String(c.end_date || c.created_at).slice(0, 4) === X.todayStr().slice(0, 4); });
  page.innerHTML = '<div class="cr-tiles cr-tiles3"><div class="cr-tile"><b>' + esc(money0(sum(open))) + '</b><span>In the pipeline</span><small>' + open.length + ' potential</small></div><div class="cr-tile"><b>' + esc(money0(sum(live))) + '</b><span>Agreed, not paid yet</span><small>' + live.length + (live.length === 1 ? " deal" : " deals") + '</small></div><div class="cr-tile"><b>' + esc(money0(sum(paidYear))) + '</b><span>Paid this year</span><small>' + paidYear.length + (paidYear.length === 1 ? " deal" : " deals") + "</small></div></div>" +
    '<div class="cr-board">' + CSTAGES.map(function (st) {
      var col = all.filter(function (c) { return c.stage === st[0]; });
      return '<section class="cr-col" data-cstage="' + st[0] + '"><h3>' + esc(st[1]) + ' <span class="muted">' + col.length + "</span></h3>" + col.map(function (c) {
        var p = prog(c);
        return '<article class="cr-card" draggable="true" data-cid="' + c.id + '" data-go="campaign/' + c.id + '"><b>' + esc(brandOf(c)) + '</b><span class="small">' + esc(c.title) + "</span>" + (c.fee ? '<span class="small"><b>' + esc(money0(c.fee)) + "</b></span>" : "") + (p.all ? '<span class="small muted">' + p.done + "/" + p.all + " deliverables</span>" + bar(p.pct) : "") + (c.follow_up_on ? '<span class="small' + (c.follow_up_on <= X.todayStr() ? '" style="color:var(--warn);font-weight:700' : "") + '">Follow up ' + esc(d(c.follow_up_on)) + "</span>" : "") + "</article>";
      }).join("") + (st[0] === "lead" ? '<button class="cr-add" data-act="cr-camp-new">+ Add a brand</button>' : "") + "</section>";
    }).join("") + "</div>";
  var dragId = "";
  page.querySelectorAll("[data-cid]").forEach(function (c) { c.addEventListener("dragstart", function (e) { dragId = c.getAttribute("data-cid"); try { e.dataTransfer.setData("text/plain", dragId); } catch (x) { /* old browser */ } }); });
  page.querySelectorAll("[data-cstage]").forEach(function (col) {
    col.addEventListener("dragover", function (e) { e.preventDefault(); col.classList.add("over"); });
    col.addEventListener("dragleave", function () { col.classList.remove("over"); });
    col.addEventListener("drop", async function (e) { e.preventDefault(); col.classList.remove("over"); var c = X.byId(camps(), dragId), st = col.getAttribute("data-cstage"); if (!c || c.stage === st) return; await X.run(async function () { X.q(await sb.from("campaigns").update({ stage: st }).eq("id", c.id)); await X.refresh(); X.toast("Moved to " + L(CSTAGES, st)); }).catch(function () { }); });
  });
}
export function campaignForm(c, def) {
  c = c || Object.assign({ stage: "lead", contract_status: "none" }, def || {});
  var cls = S().clients || [];
  X.openDrawer(c.id ? "Edit brand deal" : "New brand deal",
    '<form id="crcf" novalidate><div class="f"><label>Brand (from your clients)<select name="client_id">' + opts(cls.map(function (x) { return [x.id, x.name]; }), c.client_id || "", "Not a client yet") + '</select></label><label>Or brand name<input name="brand_name" maxlength="160" value="' + esc(c.brand_name || "") + '" placeholder="e.g. Glow Skincare"></label></div>' +
    '<p class="small muted" style="margin:-4px 0 10px">Contact details live on the client. <button type="button" class="link" data-act="new-client">Add a client</button></p>' +
    '<label>Campaign<input name="title" required maxlength="160" value="' + esc(c.title || "") + '" placeholder="e.g. Winter launch"></label>' +
    '<div class="f"><label>Stage<select name="stage">' + opts(CSTAGES, c.stage) + '</select></label><label>Agreed fee<input name="fee" type="number" min="0" step="0.01" inputmode="decimal" value="' + esc(c.fee == null ? "" : c.fee) + '"></label></div>' +
    '<div class="f"><label>Starts<input type="date" name="start_date" value="' + esc(c.start_date || "") + '"></label><label>Deadline<input type="date" name="end_date" value="' + esc(c.end_date || "") + '"></label><label>Follow up on<input type="date" name="follow_up_on" value="' + esc(c.follow_up_on || "") + '"></label></div>' +
    '<label>Campaign brief<textarea name="brief" rows="4" maxlength="8000">' + esc(c.brief || "") + "</textarea></label>" +
    '<label>Negotiation notes <span class="muted" style="font-weight:400">(offers, counter-offers, usage, exclusivity)</span><textarea name="negotiation" rows="3" maxlength="8000">' + esc(c.negotiation || "") + "</textarea></label>" +
    '<label>Usage rights <span class="muted" style="font-weight:400">(where and how the brand can use your content)</span><input name="usage_terms" maxlength="2000" value="' + esc(c.usage_terms || "") + '" placeholder="e.g. Organic and paid social, UK, 6 months"></label>' +
    '<div class="f"><label>Usage ends<input type="date" name="usage_until" value="' + esc(c.usage_until || "") + '"></label><label>Exclusivity ends<input type="date" name="exclusivity_until" value="' + esc(c.exclusivity_until || "") + '"></label></div>' +
    '<div class="f"><label>Contract link<input name="contract_url" type="url" value="' + esc(c.contract_url || "") + '" placeholder="https://"></label><label>Contract<select name="contract_status">' + opts([["none", "Not yet"], ["sent", "Sent"], ["signed", "Signed"]], c.contract_status) + "</select></label></div>" +
    '<label>Notes<textarea name="notes" rows="2" maxlength="4000">' + esc(c.notes || "") + '</textarea></label><p class="err"></p></form>',
    (c.id ? '<button class="btn btn-ghost danger" data-act="cr-camp-del" data-id="' + c.id + '">Delete</button>' : "") + '<span class="sp"></span><button class="btn btn-line" data-close>Cancel</button><button class="btn" id="crcsave">Save</button>');
  X.$("#crcsave").addEventListener("click", async function () {
    var f = X.$("#crcf"), err = f.querySelector(".err");
    var data = { client_id: val(f, "client_id") || null, brand_name: val(f, "brand_name") || null, title: val(f, "title"), stage: val(f, "stage"), fee: num(f, "fee"), start_date: val(f, "start_date") || null, end_date: val(f, "end_date") || null, follow_up_on: val(f, "follow_up_on") || null, brief: val(f, "brief") || null, negotiation: val(f, "negotiation") || null, contract_url: val(f, "contract_url") || null, contract_status: val(f, "contract_status"), notes: val(f, "notes") || null, usage_terms: val(f, "usage_terms") || null, usage_until: val(f, "usage_until") || null, exclusivity_until: val(f, "exclusivity_until") || null };
    if (!data.title) { err.textContent = "Give the campaign a name."; return; }
    if (!data.client_id && !data.brand_name) { err.textContent = "Pick a client or type the brand's name."; return; }
    if (!isUrl(data.contract_url)) { err.textContent = "The contract link needs to start with https://"; return; }
    await X.run(async function () {
      if (c.id) { X.q(await sb.from("campaigns").update(data).eq("id", c.id)); X.closeDrawer(); await X.refresh(); X.toast("Saved"); }
      else { var row = X.q(await sb.from("campaigns").insert(Object.assign({ company_id: S().cid }, data)).select().single()); X.closeDrawer(); await X.refresh(); X.go("campaign/" + row.id); X.toast("Brand deal added. Now add what you've agreed to deliver."); }
    }, this);
  });
}
export function viewCampaign(page, title, acts, id) {
  var c = X.byId(camps(), id), s = S();
  if (!c) { title.textContent = "Brands"; page.innerHTML = '<div class="card empty">That campaign isn\'t here. <button class="link" data-go="brands">Back to Brands</button></div>'; return; }
  var cl = c.client_id ? X.byId(s.clients || [], c.client_id) : null, p = prog(c), its = campItems(c).sort(function (a, b) { return (a.publish_on || a.approval_due || "9") < (b.publish_on || b.approval_due || "9") ? -1 : 1; });
  var invs = cl ? (s.cinv || []).filter(function (x) { return x.client_id === cl.id && x.status !== "void"; }) : [];
  var spent = list("expenses").filter(function (e) { return e.campaign_id === c.id; });
  var others = camps().filter(function (x) { return x.id !== c.id && ((cl && x.client_id === cl.id) || (!cl && c.brand_name && x.brand_name === c.brand_name)); });
  var shoots = s.jobs.filter(function (j) { return j.campaign_id === c.id; });
  title.innerHTML = esc(brandOf(c)) + " · " + esc(c.title) + " " + X.pill(CPILL[c.stage], L(CSTAGES, c.stage));
  acts.innerHTML = '<button class="btn btn-line" data-act="cr-camp-edit" data-id="' + c.id + '">Edit</button><button class="btn" data-act="cr-deliv" data-id="' + c.id + '">+ Deliverables</button>';
  page.innerHTML = '<div class="cols"><section class="card"><div class="card-h"><h2>Deliverables</h2><span class="sp"></span><span class="small muted">' + p.done + " of " + p.all + " done</span></div><div class=\"card-b\">" + bar(p.pct) +
    (its.length ? '<ul class="rows" style="margin-top:10px">' + its.map(function (i) {
      return '<li data-act="cr-item" data-id="' + i.id + '" style="cursor:pointer"><div class="grow"><div class="t">' + esc(i.title) + '</div><div class="small muted">' + esc(L(CHANNELS, i.channel)) + " · " + esc(L(FORMATS, i.format)) + (i.publish_on ? " · due " + esc(d(i.publish_on)) : i.approval_due ? " · approval " + esc(d(i.approval_due)) : "") +
        (i.approved_at ? " · approved by " + esc(i.approved_by || "") + " " + esc(d(i.approved_at)) : "") + "</div>" + (i.published_url ? '<div class="small">' + link(i.published_url) + "</div>" : "") + "</div>" + X.pill(SPILL[i.stage], L(STAGES, i.stage)) + "</li>";
    }).join("") + "</ul>" : '<p class="muted">Add what you\'ve agreed to deliver, for example 2 Instagram reels, 5 stories and 1 TikTok. Each one gets its own deadline, approval and published link.</p>') +
    resultsLine(its) +
    '<div class="toolbar" style="margin:12px 0 0"><button class="btn btn-sm" data-act="cr-deliv" data-id="' + c.id + '">+ Add deliverables</button><button class="btn btn-sm btn-line" data-act="cr-report" data-id="' + c.id + '">Copy results report</button><button class="btn btn-sm btn-ghost" data-act="cr-stats">Update YouTube stats</button><button class="btn btn-sm btn-line" data-act="new-job" >+ Shoot for this campaign</button></div>' +
    (shoots.length ? '<p class="small" style="margin:12px 0 0"><b>Shoots:</b> ' + shoots.map(function (j) { return '<a class="link" href="#job/' + j.id + '">' + esc(j.title) + "</a>"; }).join(", ") + "</p>" : "") + "</div></section>" +
    '<section class="card"><div class="card-h"><h2>The deal</h2></div><div class="card-b small">' +
    '<p style="margin-top:0"><b>Fee:</b> ' + (c.fee ? esc(money0(c.fee)) : "not agreed yet") + " · <b>Contract:</b> " + esc(L([["none", "not yet"], ["sent", "sent"], ["signed", "signed"]], c.contract_status)) + (c.contract_url ? " · " + link(c.contract_url) : "") + "</p>" +
    (c.usage_terms || c.usage_until || c.exclusivity_until ? '<p><b>Usage:</b> ' + esc(c.usage_terms || "terms not noted") + (c.usage_until ? " · ends " + esc(d(c.usage_until)) : "") + (c.exclusivity_until ? " · <b>exclusivity</b> ends " + esc(d(c.exclusivity_until)) : "") + "</p>" : '<p class="muted">Usage rights not noted yet. <button class="link" data-act="cr-camp-edit" data-id="' + c.id + '">Add them</button></p>') +
    '<p><b>Dates:</b> ' + (c.start_date ? esc(d(c.start_date)) : "start not set") + " to " + (c.end_date ? esc(d(c.end_date)) : "no deadline") + (c.follow_up_on ? " · <b>Follow up</b> " + esc(d(c.follow_up_on)) : "") + "</p>" +
    (cl ? '<p><b>Brand contact:</b> ' + esc(cl.contact_name || cl.name) + (cl.email ? ' · <a class="link" href="mailto:' + esc(cl.email) + '">' + esc(cl.email) + "</a>" : "") + (cl.phone ? " · " + esc(cl.phone) : "") + ' <button class="link" data-act="edit-client" data-id="' + cl.id + '">Edit</button></p>' : '<p class="muted">Pick or add the brand as a client to keep their contact details and send quotes and invoices.</p>') +
    (c.brief ? '<p><b>Brief</b></p><p style="white-space:pre-wrap">' + esc(c.brief) + "</p>" : "") + (c.negotiation ? '<p><b>Negotiation</b></p><p style="white-space:pre-wrap">' + esc(c.negotiation) + "</p>" : "") + (c.notes ? '<p style="white-space:pre-wrap">' + esc(c.notes) + "</p>" : "") +
    '<p><b>Payment:</b> ' + esc(L(CSTAGES, c.stage)) + "</p>" + (invs.length ? '<ul class="rows">' + invs.map(function (x) { return '<li><div class="grow">#' + x.number + " " + esc(x.title || "") + '</div><b>' + esc(money0(x.total)) + "</b> " + X.pill(x.status === "paid" ? "confirmed" : "maybe", x.status === "paid" ? "Paid" : "To pay") + "</li>"; }).join("") + "</ul>" : "") +
    '<div class="toolbar" style="margin:8px 0 0">' + (cl ? '<button class="btn btn-sm btn-line" data-act="new-quote" data-client="' + cl.id + '">Quote</button><button class="btn btn-sm btn-line" data-act="new-cinv">Invoice</button>' : "") + '<button class="btn btn-sm btn-line" data-act="cr-exp-new" data-p="campaign" data-id="' + c.id + '">+ Expense</button><button class="btn btn-sm btn-ghost" data-act="cr-rem-new" data-id="' + c.id + '">+ Reminder</button></div>' +
    (spent.length ? '<p style="margin:10px 0 0"><b>Expenses:</b> ' + esc(money0(spent.reduce(function (t, e) { return t + Number(e.amount); }, 0))) + "</p>" : "") +
    (others.length ? '<p style="margin:12px 0 0"><b>Campaign history with ' + esc(brandOf(c)) + ":</b> " + others.map(function (x) { return '<a class="link" href="#campaign/' + x.id + '">' + esc(x.title) + "</a> (" + esc(L(CSTAGES, x.stage)) + ")"; }).join(", ") + "</p>" : "") +
    "</div></section></div>";
}
var STATS = [["views", "Views"], ["likes", "Likes"], ["comments", "Comments"], ["shares", "Shares"], ["saves", "Saves"]];
function totals(its) { var t = {}; STATS.forEach(function (k) { t[k[0]] = its.reduce(function (a, i) { return a + (Number(i[k[0]]) || 0); }, 0); }); return t; }
function nf(n) { return Number(n || 0).toLocaleString("en-GB"); }
function resultsLine(its) {
  var t = totals(its); if (!STATS.some(function (k) { return t[k[0]]; })) return "";
  return '<p class="small" style="margin:10px 0 0"><b>Results so far:</b> ' + STATS.filter(function (k) { return t[k[0]]; }).map(function (k) { return nf(t[k[0]]) + " " + k[1].toLowerCase(); }).join(" · ") + "</p>";
}
// Plain-text campaign report for the brand: deliverables, links and results
function report(c) {
  var its = campItems(c), t = totals(its), live = its.filter(function (i) { return i.stage === "published"; });
  var lines = [brandOf(c) + " x " + (S().company && S().company.name ? S().company.name : "me") + ": " + c.title, ""];
  lines.push("Delivered: " + live.length + " of " + its.length);
  its.forEach(function (i) { lines.push("- " + i.title + " (" + L(CHANNELS, i.channel) + ")" + (i.stage === "published" ? (i.published_url ? ": " + i.published_url : ": live") : ": " + L(STAGES, i.stage).toLowerCase()) + (STATS.some(function (k) { return i[k[0]]; }) ? " | " + STATS.filter(function (k) { return i[k[0]]; }).map(function (k) { return nf(i[k[0]]) + " " + k[1].toLowerCase(); }).join(", ") : "")); });
  if (STATS.some(function (k) { return t[k[0]]; })) { lines.push(""); lines.push("Total: " + STATS.filter(function (k) { return t[k[0]]; }).map(function (k) { return nf(t[k[0]]) + " " + k[1].toLowerCase(); }).join(", ")); }
  if (c.usage_terms || c.usage_until) { lines.push(""); lines.push("Usage: " + (c.usage_terms || "") + (c.usage_until ? " (until " + d(c.usage_until) + ")" : "")); }
  return lines.join("\n");
}
function delivForm(c) {
  X.openDrawer("Add deliverables",
    '<form id="crdf" novalidate><p class="small muted" style="margin-top:0">For example 2 × Instagram reel, due 20 Jan. Add a line for each kind.</p><div id="crdl"></div><button type="button" class="btn btn-sm btn-line" id="crdadd">+ Another line</button><p class="err"></p></form>',
    '<span class="sp"></span><button class="btn btn-line" data-close>Cancel</button><button class="btn" id="crdsave">Add</button>');
  function line() { return '<div class="f cr-dline"><label>How many<input type="number" name="n" min="1" max="30" value="1"></label><label>Channel<select name="channel">' + opts(CHANNELS, "instagram") + '</select></label><label>Format<select name="format">' + opts(FORMATS, "reel") + '</select></label><label>Due<input type="date" name="due" value="' + esc(c.end_date || "") + '"></label></div>'; }
  var box = X.$("#crdl"); box.innerHTML = line();
  X.$("#crdadd").addEventListener("click", function () { box.insertAdjacentHTML("beforeend", line()); });
  X.$("#crdsave").addEventListener("click", async function () {
    var rows = [];
    box.querySelectorAll(".cr-dline").forEach(function (l) {
      var n = Math.max(1, Math.min(30, +l.querySelector("[name=n]").value || 1)), ch = l.querySelector("[name=channel]").value, fm = l.querySelector("[name=format]").value, due = l.querySelector("[name=due]").value || null;
      for (var i = 1; i <= n; i++) rows.push({ company_id: S().cid, campaign_id: c.id, title: L(CHANNELS, ch) + " " + L(FORMATS, fm).toLowerCase() + (n > 1 ? " " + i : ""), channel: ch, format: fm, stage: "planning", publish_on: due });
    });
    await X.run(async function () { X.q(await sb.from("content_items").insert(rows)); X.closeDrawer(); await X.refresh(); X.toast(rows.length + " deliverable" + (rows.length === 1 ? "" : "s") + " added"); }, this);
  });
}

/* ---------- reminders and expenses ---------- */
function remForm(r, campId) {
  r = r || { kind: "meeting", on_date: X.todayStr(), campaign_id: campId || null };
  X.openDrawer(r.id ? "Edit" : "Meeting or reminder",
    '<form id="crrf" novalidate><label>What<input name="title" required maxlength="160" value="' + esc(r.title || "") + '" placeholder="e.g. Call with Glow about the brief"></label>' +
    '<div class="f"><label>Type<select name="kind">' + opts([["meeting", "Meeting"], ["reminder", "Reminder"]], r.kind) + '</select></label><label>Date<input type="date" name="on_date" required value="' + esc(r.on_date || "") + '"></label><label>Time<input type="time" name="at_time" value="' + esc(String(r.at_time || "").slice(0, 5)) + '"></label></div>' +
    '<label>Campaign<select name="campaign_id">' + opts(camps().map(function (c) { return [c.id, brandOf(c) + " · " + c.title]; }), r.campaign_id || "", "None") + "</select></label>" +
    '<label>Notes<textarea name="notes" rows="2" maxlength="2000">' + esc(r.notes || "") + "</textarea></label>" + (r.id ? '<label class="inline"><input type="checkbox" name="done"' + (r.done ? " checked" : "") + "> Done</label>" : "") + '<p class="err"></p></form>',
    (r.id ? '<button class="btn btn-ghost danger" data-act="cr-rem-del" data-id="' + r.id + '">Delete</button>' : "") + '<span class="sp"></span><button class="btn btn-line" data-close>Cancel</button><button class="btn" id="crrsave">Save</button>');
  X.$("#crrsave").addEventListener("click", async function () {
    var f = X.$("#crrf"), err = f.querySelector(".err"), data = { title: val(f, "title"), kind: val(f, "kind"), on_date: val(f, "on_date"), at_time: val(f, "at_time") || null, campaign_id: val(f, "campaign_id") || null, notes: val(f, "notes") || null };
    if (f.elements.done) data.done = f.elements.done.checked;
    if (!data.title || !data.on_date) { err.textContent = "Add what it is and the date."; return; }
    await X.run(async function () { if (r.id) X.q(await sb.from("reminders").update(data).eq("id", r.id)); else X.q(await sb.from("reminders").insert(Object.assign({ company_id: S().cid }, data))); X.closeDrawer(); await X.refresh(); X.toast("Saved"); }, this);
  });
}
function expForm(def) {
  X.openDrawer("Add an expense",
    '<form id="crxf" novalidate><label>What for<input name="label" required maxlength="160" placeholder="e.g. Props, studio hire, travel"></label><div class="f"><label>Amount<input name="amount" type="number" min="0" step="0.01" inputmode="decimal" required></label><label>Date<input type="date" name="spent_on" value="' + X.todayStr() + '"></label></div><p class="err"></p></form>',
    '<span class="sp"></span><button class="btn btn-line" data-close>Cancel</button><button class="btn" id="crxsave">Add</button>');
  X.$("#crxsave").addEventListener("click", async function () {
    var f = X.$("#crxf"), err = f.querySelector(".err"), data = Object.assign({ company_id: S().cid, label: val(f, "label"), amount: num(f, "amount"), spent_on: val(f, "spent_on") || X.todayStr() }, def);
    if (!data.label || data.amount == null || !(data.amount >= 0)) { err.textContent = "Add what it was for and the amount."; return; }
    await X.run(async function () { X.q(await sb.from("expenses").insert(data)); X.closeDrawer(); await X.refresh(); X.toast("Expense added"); }, this);
  });
}

/* ---------- shoot plan tab (on the shoot's page) ---------- */
export function planTab(j) {
  var its = list("shoot_items").filter(function (x) { return x.job_id === j.id; }), ex = list("expenses").filter(function (e) { return e.job_id === j.id; });
  var spent = ex.reduce(function (t, e) { return t + Number(e.amount); }, 0), dl = items().filter(function (i) { return i.job_id === j.id; });
  var c = j.campaign_id ? X.byId(camps(), j.campaign_id) : null, tpl = TPL[j.kind] || TPL.other;
  var mood = String(j.moodboard || "").split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
  return '<div class="cols"><section class="card"><div class="card-h"><h2>Brief and moodboard</h2><span class="sp"></span><button class="btn btn-sm btn-line" data-act="cr-brief" data-id="' + j.id + '">Edit</button></div><div class="card-b">' +
    (c ? '<p class="small" style="margin-top:0"><b>Campaign:</b> <a class="link" href="#campaign/' + c.id + '">' + esc(brandOf(c)) + " · " + esc(c.title) + "</a></p>" : "") +
    (j.brief ? '<p style="white-space:pre-wrap;margin-top:0">' + esc(j.brief) + "</p>" : '<p class="muted" style="margin-top:0">No brief yet.</p>') +
    (mood.length ? '<div class="cr-mood">' + mood.map(function (u) { return /^https?:\/\/\S+\.(jpe?g|png|webp|gif)(\?\S*)?$/i.test(u) ? '<a href="' + esc(u) + '" target="_blank" rel="noopener"><img src="' + esc(u) + '" alt="" loading="lazy"></a>' : '<span class="cr-moodlink">' + link(u) + "</span>"; }).join("") + "</div>" : '<p class="small muted">Add Pinterest, Instagram or image links for your moodboard.</p>') +
    "</div></section>" +
    '<section class="card"><div class="card-h"><h2>Budget and expenses</h2><span class="sp"></span><button class="btn btn-sm btn-line" data-act="cr-exp-new" data-p="job" data-id="' + j.id + '">+ Expense</button></div><div class="card-b">' +
    '<p style="margin-top:0"><b>' + esc(money0(spent)) + "</b> spent" + (j.budget != null ? " of " + esc(money0(j.budget)) + " budget" : "") + "</p>" + (j.budget ? bar(Math.min(100, Math.round(spent * 100 / Number(j.budget)))) : "") +
    (ex.length ? '<ul class="rows">' + ex.map(function (e) { return '<li><div class="grow">' + esc(e.label) + '<div class="small muted">' + esc(d(e.spent_on)) + "</div></div><b>" + esc(money0(e.amount)) + '</b><button class="link danger" data-act="cr-exp-del" data-id="' + e.id + '" aria-label="Remove">Remove</button></li>'; }).join("") + "</ul>" : "") + "</div></section></div>" +
    '<section class="card"><div class="card-h"><h2>Checklists</h2><span class="sp"></span>' + (its.length ? "" : '<button class="btn btn-sm" data-act="cr-tpl" data-id="' + j.id + '">Add the ' + esc(j.kind ? (X.IND().kinds || []).reduce(function (t, k) { return k[0] === j.kind ? k[1] : t; }, "shoot") : "shoot") + " checklist</button>") + '</div><div class="card-b"><div class="cr-lists">' +
    LISTS.map(function (l) { var xs = its.filter(function (x) { return x.list === l[0]; }).sort(function (a, b) { return a.pos - b.pos; });
      return '<div class="cr-list"><h3>' + esc(l[1]) + ' <span class="muted small">' + xs.filter(function (x) { return x.done; }).length + "/" + xs.length + "</span></h3><ul>" + xs.map(function (x) { return '<li><label class="inline"><input type="checkbox" data-act="cr-si-tick" data-id="' + x.id + '"' + (x.done ? " checked" : "") + "> " + (x.file_path ? '<button type="button" class="link" data-act="cr-si-open" data-id="' + x.id + '">' + esc(x.title) + ' <span class="small muted">(' + esc(fileExt(x.file_name)) + ')</span></button>' : x.url ? '<a class="link" href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.title) + "</a>" : esc(x.title)) + '</label>' + (l[0] === "docs" && !x.file_path && !x.url ? '<label class="link small cr-attach">Attach file<input type="file" hidden class="cr-siup" data-si="' + x.id + '" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.heic,.heif"></label>' : "") + '<button class="link danger" data-act="cr-si-del" data-id="' + x.id + '" aria-label="Remove ' + esc(x.title) + '">×</button></li>'; }).join("") + "</ul>" +
        '<form class="cr-siadd" data-list="' + l[0] + '" data-job="' + j.id + '"><input name="t" maxlength="200" placeholder="Add' + (l[0] === "docs" ? " a document or link" : "") + '" aria-label="Add to ' + esc(l[1]) + '"><button class="btn btn-sm btn-line">Add</button></form>' + (l[0] === "docs" ? '<label class="btn btn-sm btn-line cr-upbtn">Upload a file<input type="file" hidden class="cr-siup" data-job="' + j.id + '" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.heic,.heif"></label><p class="small muted" style="margin:4px 0 0">Signed release forms, contracts and briefs. PDF, Word or photo, up to 10MB. Only your team can open them.</p>' : "") + '</div>';
    }).join("") + "</div></div></section>" +
    '<section class="card"><div class="card-h"><h2>Deliverables</h2><span class="sp"></span>' + (dl.length || !tpl.deliver.length ? "" : '<button class="btn btn-sm btn-line" data-act="cr-tpl-del" data-id="' + j.id + '">Add the usual deliverables</button>') + '<button class="btn btn-sm" data-act="cr-item-new" data-p="planning" data-job="' + j.id + '">+ Deliverable</button></div><div class="card-b">' +
    (dl.length ? '<ul class="rows">' + dl.map(function (i) { return '<li data-act="cr-item" data-id="' + i.id + '" style="cursor:pointer"><div class="grow"><div class="t">' + esc(i.title) + '</div><div class="small muted">' + esc(L(CHANNELS, i.channel)) + (i.publish_on ? " · publishes " + esc(d(i.publish_on)) : "") + "</div></div>" + X.pill(SPILL[i.stage], L(STAGES, i.stage)) + "</li>"; }).join("") + "</ul>" : '<p class="muted small" style="margin:0">What this shoot produces: reels, videos, photos. They show on your Content board and calendar.</p>') +
    '<p class="small muted" style="margin:12px 0 0">Shot list, call sheet, tasks and client sign-off are on the other tabs. Book collaborators on the Collaborators tab.</p></div></section>';
}
function fileExt(n) { var m = /\.([a-z0-9]{2,5})$/i.exec(n || ""); return m ? m[1].toUpperCase() : "file"; }
async function upDoc(file) {
  if (!/\.(pdf|docx?|jpe?g|png|heic|heif)$/i.test(file.name)) throw new Error("Upload a PDF, Word document or photo.");
  if (file.size > 10 * 1024 * 1024) throw new Error("That file is over 10MB.");
  var path = S().cid + "/" + crypto.randomUUID() + "." + file.name.split(".").pop().toLowerCase();
  var up = await sb.storage.from("docs").upload(path, file, { contentType: file.type || undefined, upsert: false });
  if (up.error) throw up.error;
  return path;
}
export function bindPlan(j) {
  document.querySelectorAll(".cr-siup").forEach(function (inp) {
    inp.addEventListener("change", async function () {
      var file = inp.files && inp.files[0]; if (!file) return;
      var si = inp.getAttribute("data-si"), lab = inp.closest("label");
      await X.run(async function () {
        var path = await upDoc(file), nm = file.name.slice(0, 200);
        if (si) X.q(await sb.from("shoot_items").update({ file_path: path, file_name: nm }).eq("id", si));
        else X.q(await sb.from("shoot_items").insert({ company_id: S().cid, job_id: j.id, list: "docs", title: nm.replace(/\.[a-z0-9]+$/i, "").slice(0, 200) || "Document", file_path: path, file_name: nm, pos: list("shoot_items").filter(function (x) { return x.job_id === j.id; }).length }));
        await X.refresh(); X.toast("File saved to this shoot");
      }, lab).catch(function () { });
      inp.value = "";
    });
  });
  document.querySelectorAll(".cr-siadd").forEach(function (f) {
    f.addEventListener("submit", async function (e) {
      e.preventDefault(); var t = f.elements.t.value.trim(); if (!t) return;
      var row = { company_id: S().cid, job_id: j.id, list: f.getAttribute("data-list"), title: t, pos: list("shoot_items").filter(function (x) { return x.job_id === j.id; }).length };
      var m = /^(.*?)\s*(https?:\/\/\S+)$/i.exec(t); if (m) { row.url = m[2]; row.title = m[1] || m[2].replace(/^https?:\/\/(www\.)?/, "").slice(0, 60); }
      await X.run(async function () { X.q(await sb.from("shoot_items").insert(row)); await X.refresh(); var nf = document.querySelector('.cr-siadd[data-list="' + row.list + '"] input'); if (nf) nf.focus(); }).catch(function () { });
    });
  });
}
function briefForm(j) {
  X.openDrawer("Brief and moodboard",
    '<form id="crbf" novalidate><label>Creative brief<textarea name="brief" rows="7" maxlength="10000">' + esc(j.brief || "") + '</textarea></label><label>Moodboard and references <span class="muted" style="font-weight:400">(one link per line; image links show as pictures)</span><textarea name="mood" rows="5" maxlength="6000">' + esc(j.moodboard || "") + '</textarea></label>' +
    '<div class="f"><label>Budget<input name="budget" type="number" min="0" step="0.01" inputmode="decimal" value="' + esc(j.budget == null ? "" : j.budget) + '"></label><label>Campaign<select name="campaign_id">' + opts(camps().map(function (c) { return [c.id, brandOf(c) + " · " + c.title]; }), j.campaign_id || "", "None") + '</select></label></div><p class="err"></p></form>',
    '<span class="sp"></span><button class="btn btn-line" data-close>Cancel</button><button class="btn" id="crbsave">Save</button>');
  X.$("#crbsave").addEventListener("click", async function () {
    var f = X.$("#crbf"), err = f.querySelector(".err"), lines = val(f, "mood").split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
    if (lines.some(function (u) { return /^[a-z]+:/i.test(u) && !/^https?:\/\//i.test(u); })) { err.textContent = "Links need to start with https://"; return; }
    await X.run(async function () { X.q(await sb.from("jobs").update({ brief: val(f, "brief") || null, moodboard: lines.join("\n") || null, budget: num(f, "budget"), campaign_id: val(f, "campaign_id") || null }).eq("id", j.id)); X.closeDrawer(); await X.refresh(); X.toast("Saved"); }, this);
  });
}

/* ---------- actions (data-act starting cr-) ---------- */
export async function act(a, id, b) {
  if (a.indexOf("cr-") !== 0) return false;
  var s = S();
  if (a === "cr-item") { var it = X.byId(items(), id); if (it) itemForm(it); return true; }
  if (a === "cr-item-new") { itemForm(null, { stage: b.getAttribute("data-p") || "idea", job_id: b.getAttribute("data-job") || null, campaign_id: X.V.view === "campaign" ? X.V.id : null }); return true; }
  if (a === "cr-item-del") { if (!confirm("Delete this piece of content?")) return true; await X.run(async function () { X.q(await sb.from("content_items").delete().eq("id", id)); X.closeDrawer(); await X.refresh(); X.toast("Deleted"); }); return true; }
  if (a === "cr-camp-new") { campaignForm(null); return true; }
  if (a === "cr-camp-edit") { campaignForm(X.byId(camps(), id)); return true; }
  if (a === "cr-camp-del") { if (!confirm("Delete this brand deal? Its deliverables stay on your Content board.")) return true; await X.run(async function () { X.q(await sb.from("campaigns").delete().eq("id", id)); X.closeDrawer(); X.go("brands"); await X.refresh(); X.toast("Deleted"); }); return true; }
  if (a === "cr-deliv") { delivForm(X.byId(camps(), id)); return true; }
  if (a === "cr-rem") { remForm(X.byId(list("reminders"), id)); return true; }
  if (a === "cr-rem-new") { remForm(null, id || (X.V.view === "campaign" ? X.V.id : null)); return true; }
  if (a === "cr-rem-del") { await X.run(async function () { X.q(await sb.from("reminders").delete().eq("id", id)); X.closeDrawer(); await X.refresh(); }); return true; }
  if (a === "cr-exp-new") { var def = {}; def[b.getAttribute("data-p") === "campaign" ? "campaign_id" : "job_id"] = id; expForm(def); return true; }
  if (a === "cr-exp-del") { await X.run(async function () { X.q(await sb.from("expenses").delete().eq("id", id)); await X.refresh(); }); return true; }
  if (a === "cr-brief") { briefForm(X.byId(s.jobs, id)); return true; }
  if (a === "cr-si-tick") { var x = X.byId(list("shoot_items"), id); if (x) await X.run(async function () { X.q(await sb.from("shoot_items").update({ done: !x.done }).eq("id", id)); await X.refresh(); }); return true; }
  if (a === "cr-si-del") { var sx = X.byId(list("shoot_items"), id); if (sx && sx.file_path && !confirm("Remove " + (sx.file_name || "this file") + "? The file is deleted too.")) return true; await X.run(async function () { X.q(await sb.from("shoot_items").delete().eq("id", id)); if (sx && sx.file_path) await sb.storage.from("docs").remove([sx.file_path]); await X.refresh(); }); return true; }
  if (a === "cr-si-open") { var fx = X.byId(list("shoot_items"), id); if (!fx || !fx.file_path) return true; var w = window.open("", "_blank"); var r = await sb.storage.from("docs").createSignedUrl(fx.file_path, 600); if (r.error) { if (w) w.close(); X.toast("Couldn't open that file. Try again.", true); } else if (w) { w.opener = null; w.location = r.data.signedUrl; } else location.href = r.data.signedUrl; return true; }
  if (a === "cr-stats") { await refreshStats(b); return true; }
  if (a === "cr-digest") { var on = !S().company.creator_digest; await X.run(async function () { X.q(await sb.from("companies").update({ creator_digest: on }).eq("id", S().cid)); await X.refresh(); X.toast(on ? "Morning emails on" : "Morning emails off"); }, b); return true; }
  if (a === "cr-tpl") {
    var j = X.byId(s.jobs, id), t = TPL[j.kind] || TPL.other, rows = [];
    ["kit", "props", "wardrobe", "docs"].forEach(function (l) { (t[l] || []).forEach(function (title, i) { rows.push({ company_id: s.cid, job_id: j.id, list: l, title: title, pos: i }); }); });
    await X.run(async function () { if (rows.length) X.q(await sb.from("shoot_items").insert(rows)); await X.refresh(); X.toast("Checklist added. Tick, add or remove anything."); }); return true;
  }
  if (a === "cr-tpl-del") {
    var j2 = X.byId(s.jobs, id), t2 = TPL[j2.kind] || TPL.other;
    var rows2 = t2.deliver.map(function (x) { return { company_id: s.cid, job_id: j2.id, campaign_id: j2.campaign_id || null, title: x[2], channel: x[0], format: x[1], stage: "planning" }; });
    await X.run(async function () { X.q(await sb.from("content_items").insert(rows2)); await X.refresh(); X.toast(rows2.length + " deliverables added"); }); return true;
  }
  if (a === "cr-report") { var rc = X.byId(camps(), id), txt = report(rc); try { await navigator.clipboard.writeText(txt); X.toast("Results report copied. Paste it into an email to the brand."); } catch (e) { prompt("Copy this report:", txt); } return true; }
  if (a === "cr-cview") { X.V.cview = b.getAttribute("data-p"); X.render(); return true; }
  if (a === "cr-month") { var k = +b.getAttribute("data-p"); if (!k) X.V.cmonth = X.todayStr().slice(0, 7); else { var t3 = new Date(X.V.cmonth + "-15T12:00:00Z"); t3.setUTCMonth(t3.getUTCMonth() + k); X.V.cmonth = t3.toISOString().slice(0, 7); } X.render(); return true; }
  return false;
}

// New shoot (17 Dec 2026): set it up from a saved template, or from its type's checklist and usual deliverables.
export async function seedShoot(job, tpl) {
  var s = S(), t = TPL[job.kind] || null, rows = [], dl = [];
  if (tpl && (tpl.items || []).length) tpl.items.forEach(function (x, i) { rows.push({ company_id: s.cid, job_id: job.id, list: x.list, title: x.title, url: x.url || null, pos: i }); });
  else if (t) ["kit", "props", "wardrobe", "docs"].forEach(function (l) { (t[l] || []).forEach(function (title, i) { rows.push({ company_id: s.cid, job_id: job.id, list: l, title: title, pos: i }); }); });
  if (tpl && (tpl.deliver || []).length) tpl.deliver.forEach(function (x) { dl.push({ company_id: s.cid, job_id: job.id, campaign_id: job.campaign_id || null, title: x.title, channel: x.channel, format: x.format, stage: "planning" }); });
  else if (t) t.deliver.forEach(function (x) { dl.push({ company_id: s.cid, job_id: job.id, campaign_id: job.campaign_id || null, title: x[2], channel: x[0], format: x[1], stage: "planning" }); });
  try { if (rows.length) await sb.from("shoot_items").insert(rows); if (dl.length) await sb.from("content_items").insert(dl); if (tpl && tpl.brief) await sb.from("jobs").update({ brief: tpl.brief }).eq("id", job.id); } catch (e) { console.warn(e); }
}
// What a saved shoot template keeps, on top of the usual job template
export function templateExtras(j) {
  return { kind: j.kind || null, brief: j.brief || null,
    items: list("shoot_items").filter(function (x) { return x.job_id === j.id; }).map(function (x) { return { list: x.list, title: x.title, url: x.url || null }; }),
    deliver: items().filter(function (i) { return i.job_id === j.id; }).map(function (i) { return { title: i.title, channel: i.channel, format: i.format }; }) };
}

/* ---------- automatic stats (YouTube) ---------- */
async function refreshStats(btn) {
  await X.run(async function () {
    var r = await sb.functions.invoke("holdsy-stats", { body: { action: "refresh", company_id: S().cid } });
    if (r.error || !r.data || r.data.error) throw new Error((r.data && r.data.error) || (X.fnError ? await X.fnError(r) : "") || "Couldn't fetch stats right now.");
    await X.refresh();
    X.toast(r.data.updated ? "Updated " + r.data.updated + " YouTube video" + (r.data.updated === 1 ? "" : "s") : "No published YouTube links to update yet. Add the link to a published piece first.");
  }, btn).catch(function () { });
}

/* ---------- Settings: Creator card ---------- */
export function settingsCard() {
  var c = S().company, own = X.isOwner();
  return '<section class="card"><div class="card-h"><h2>Creator emails and media kit</h2></div><div class="card-b">' +
    '<label class="inline" style="margin-top:0"><input type="checkbox" data-act="cr-digest"' + (c.creator_digest !== false ? " checked" : "") + (own ? "" : " disabled") + '> Email me each morning with what\'s overdue, due today and due tomorrow</label>' +
    '<p class="small muted">Shoots, edits, client approvals, publishing, follow-ups, campaign deadlines, meetings, and a week\'s notice before usage rights or exclusivity end. Nothing is sent on quiet days.' + (own ? "" : " Only the owner can change this.") + "</p>" +
    '<p class="small" style="margin-bottom:0">Your media kit and rate card: <a class="link" href="#kit">set it up</a>.</p></div></section>';
}

/* ---------- media kit / rate card ---------- */
var KIT_CH = [["instagram", "Instagram"], ["tiktok", "TikTok"], ["youtube", "YouTube"], ["facebook", "Facebook"], ["linkedin", "LinkedIn"], ["x", "X"], ["threads", "Threads"], ["pinterest", "Pinterest"], ["twitch", "Twitch"], ["podcast", "Podcast"], ["website", "Website"], ["other", "Other"]];
var RATE_EX = [["Instagram reel", 0], ["TikTok video", 0], ["UGC video (no posting)", 0], ["Instagram story set (3 frames)", 0], ["YouTube integration (60–90s)", 0], ["Usage rights, paid ads (per month)", 0]];
function kitUrl(slug) { return location.origin + "/kit/" + slug; }
function slugify(t) { return String(t || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40); }
async function loadKit() {
  var r = await sb.from("media_kits").select("*").eq("company_id", S().cid).maybeSingle();
  S().kit = r.error ? null : r.data || { company_id: S().cid, slug: "", published: false, channels: [], rates: [], show_enquiry: true, show_results: false };
  S().kitFor = S().cid;
}
export function viewKit(page, title, acts) {
  title.textContent = "Media kit";
  if (S().kitFor !== S().cid) { page.innerHTML = '<p class="muted">Loading…</p>'; loadKit().then(function () { if (X.V.view === "kit") X.render(); }); return; }
  var k = S().kit; if (!k) { page.innerHTML = '<div class="card empty"><p>Couldn\'t load your media kit. Refresh the page to try again.</p></div>'; return; }
  var chs = (k.channels || []).slice(), rates = (k.rates || []).slice();
  if (!chs.length) chs.push({ channel: "instagram", handle: "", url: "", followers: "", avg_views: "", engagement: "" });
  if (!rates.length) rates = [{ label: "", price: "", note: "" }];
  acts.innerHTML = (k.slug && k.published ? '<a class="btn btn-line" href="' + esc(kitUrl(k.slug)) + '" target="_blank" rel="noopener">View page</a><button class="btn btn-line" data-act="copy" data-text="' + esc(kitUrl(k.slug)) + '">Copy link</button>' : "") + '<button class="btn" id="kitsave2">Save</button>';
  var cur = X.cur(), sym = money(0, cur).replace(/[0-9.,\s]/g, "");
  function chRow(c, i) { return '<div class="kit-row kit-ch" data-i="' + i + '"><select name="ch_channel" aria-label="Channel">' + opts(KIT_CH, c.channel || "instagram") + '</select><input name="ch_handle" maxlength="60" placeholder="@handle" value="' + esc(c.handle || "") + '" aria-label="Handle"><input name="ch_url" type="url" maxlength="300" placeholder="https://link to your profile" value="' + esc(c.url || "") + '" aria-label="Link"><input name="ch_followers" type="number" min="0" inputmode="numeric" placeholder="Followers" value="' + esc(c.followers == null ? "" : c.followers) + '" aria-label="Followers"><input name="ch_avg" type="number" min="0" inputmode="numeric" placeholder="Avg views" value="' + esc(c.avg_views == null ? "" : c.avg_views) + '" aria-label="Average views"><input name="ch_eng" type="number" min="0" max="100" step="0.1" inputmode="decimal" placeholder="Eng. %" value="' + esc(c.engagement == null ? "" : c.engagement) + '" aria-label="Engagement rate %"><button type="button" class="link danger" data-kdel="ch" aria-label="Remove channel">×</button></div>'; }
  function rateRow(r, i) { return '<div class="kit-row kit-rrow" data-i="' + i + '"><input name="r_label" maxlength="80" placeholder="e.g. Instagram reel" value="' + esc(r.label || "") + '" aria-label="What"><input name="r_price" type="number" min="0" step="1" inputmode="decimal" placeholder="' + esc(sym || "£") + ' price" value="' + esc(r.price == null ? "" : r.price) + '" aria-label="Price"><input name="r_note" maxlength="120" placeholder="Note, e.g. includes 30 days organic usage" value="' + esc(r.note || "") + '" aria-label="Note"><button type="button" class="link danger" data-kdel="rate" aria-label="Remove rate">×</button></div>'; }
  page.innerHTML = '<p class="muted" style="margin-top:0">One page brands can see before they book you: who you are, your channels and numbers, your rates and who you\'ve worked with. Share the link in your bio, emails and pitches.</p>' +
    '<form id="kitf" novalidate><div class="cols"><section class="card"><div class="card-h"><h2>About you</h2></div><div class="card-b">' +
    '<div class="kit-photo">' + (k.photo_url || S().company.logo_url ? '<img src="' + esc(k.photo_url || S().company.logo_url) + '" alt="">' : '<span class="kit-ph">Photo</span>') + '<div><label class="btn btn-sm btn-line">' + (k.photo_url ? "Change photo" : "Add a photo") + '<input type="file" hidden id="kitphoto" accept="image/png,image/jpeg,image/webp"></label><p class="small muted" style="margin:4px 0 0">A clear headshot works best. Without one, your logo is used.</p></div></div>' +
    '<label>Name<input name="name" maxlength="120" value="' + esc(k.name || S().company.name || "") + '"></label>' +
    '<label>Headline<input name="headline" maxlength="200" value="' + esc(k.headline || "") + '" placeholder="e.g. UGC and lifestyle creator for skincare and wellness brands"></label>' +
    '<label>About<textarea name="bio" rows="5" maxlength="3000" placeholder="A few lines on what you make, your style and why brands work with you">' + esc(k.bio || "") + "</textarea></label>" +
    '<div class="f"><label>Based in<input name="location" maxlength="120" value="' + esc(k.location || "") + '" placeholder="e.g. Manchester, UK"></label><label>Niches<input name="niches" maxlength="300" value="' + esc(k.niches || "") + '" placeholder="e.g. Skincare, fitness, food"></label></div>' +
    '<label>Audience <span class="muted" style="font-weight:400">(who follows you: ages, countries, gender split)</span><textarea name="audience" rows="3" maxlength="1500" placeholder="e.g. 78% women, mostly 25–34, 64% UK, 12% US">' + esc(k.audience || "") + "</textarea></label>" +
    '<label>Brands you\'ve worked with<textarea name="brands" rows="2" maxlength="1500" placeholder="e.g. Glow Skincare, Fizz Drinks, Northside Gym">' + esc(k.brands || "") + "</textarea></label>" +
    '<label>Email for brand enquiries<input name="contact_email" type="email" maxlength="200" value="' + esc(k.contact_email || "") + '"></label>' +
    "</div></section>" +
    '<section class="card"><div class="card-h"><h2>Your page</h2></div><div class="card-b">' +
    '<label>Page address<div class="kit-slug"><span>' + esc(location.host) + '/kit/</span><input name="slug" maxlength="40" value="' + esc(k.slug || slugify(k.name || S().company.name)) + '" pattern="[a-z0-9][a-z0-9-]{2,39}" aria-label="Page address"></div></label>' +
    '<label class="inline"><input type="checkbox" name="published"' + (k.published ? " checked" : "") + "> Page is live (anyone with the link can see it)</label>" +
    '<label class="inline"><input type="checkbox" name="show_enquiry"' + (k.show_enquiry !== false ? " checked" : "") + '> Show a "Work with me" button (goes to your enquiry form, lands in Clients)</label>' +
    '<label class="inline"><input type="checkbox" name="show_results"' + (k.show_results ? " checked" : "") + "> Show totals from your published content (pieces, views, likes, brands worked with)</label>" +
    '<p class="small muted">Rates show in ' + esc(cur) + ". Nothing private (clients, fees, contracts) ever appears on the page.</p>" +
    (k.slug && k.published ? '<div class="note small" style="word-break:break-all">' + esc(kitUrl(k.slug)) + "</div>" : "") +
    "</div></section></div>" +
    '<section class="card"><div class="card-h"><h2>Channels</h2><span class="sp"></span><button type="button" class="btn btn-sm btn-ghost" data-act="cr-stats">Update YouTube numbers</button><button type="button" class="btn btn-sm btn-line" id="kitaddch">+ Channel</button></div><div class="card-b"><div id="kitch">' + chs.map(chRow).join("") + '</div><p class="small muted" style="margin:6px 0 0">YouTube subscribers update by themselves each morning when the link is your channel (youtube.com/@name). Type the rest in from your insights.</p></div></section>' +
    '<section class="card"><div class="card-h"><h2>Rate card</h2><span class="sp"></span><button type="button" class="btn btn-sm btn-line" id="kitaddr">+ Rate</button></div><div class="card-b"><div id="kitrates">' + rates.map(rateRow).join("") + '</div><p class="small muted" style="margin:6px 0 0">Leave a price empty to show "Ask me". Ideas: ' + esc(RATE_EX.map(function (x) { return x[0]; }).join(", ")) + ".</p></div></section>" +
    '<p class="err"></p><div class="toolbar"><span class="sp"></span><button class="btn" id="kitsave">Save media kit</button></div></form>';
  function readRows() {
    var f = X.$("#kitf");
    chs = Array.prototype.map.call(f.querySelectorAll(".kit-ch"), function (r) { function v(n) { return r.querySelector('[name="' + n + '"]').value.trim(); } function n(nm) { var x = v(nm); return x === "" ? null : Number(x); } return { channel: v("ch_channel"), handle: v("ch_handle").slice(0, 60), url: v("ch_url"), followers: n("ch_followers"), avg_views: n("ch_avg"), engagement: n("ch_eng") }; });
    rates = Array.prototype.map.call(f.querySelectorAll(".kit-rrow"), function (r) { function v(n) { return r.querySelector('[name="' + n + '"]').value.trim(); } var p = v("r_price"); return { label: v("r_label"), price: p === "" ? null : Number(p), note: v("r_note") }; });
  }
  X.$("#kitaddch").addEventListener("click", function () { readRows(); if (chs.length >= 10) return; chs.push({ channel: "tiktok" }); X.$("#kitch").innerHTML = chs.map(chRow).join(""); });
  X.$("#kitaddr").addEventListener("click", function () { readRows(); if (rates.length >= 25) return; rates.push({}); X.$("#kitrates").innerHTML = rates.map(rateRow).join(""); });
  page.addEventListener("click", function (e) { var b = e.target.closest("[data-kdel]"); if (!b) return; readRows(); var row = b.closest(".kit-row"), i = +row.getAttribute("data-i"); if (b.getAttribute("data-kdel") === "ch") { chs.splice(i, 1); X.$("#kitch").innerHTML = chs.map(chRow).join(""); } else { rates.splice(i, 1); X.$("#kitrates").innerHTML = rates.map(rateRow).join(""); } });
  X.$("#kitphoto").addEventListener("change", async function (e) {
    var file = e.target.files && e.target.files[0]; if (!file) return;
    await X.run(async function () {
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error("Use a PNG, JPG or WebP photo.");
      var blob = await shrink(file, 800), path = S().cid + "/kit-" + Math.random().toString(36).slice(2, 12) + ".jpg";
      var up = await sb.storage.from("logos").upload(path, blob, { contentType: "image/jpeg", upsert: false }); if (up.error) throw up.error;
      var url = sb.storage.from("logos").getPublicUrl(path).data.publicUrl, old = k.photo_url;
      await saveKit({ photo_url: url });
      if (old) { var m = /\/logos\/(.+)$/.exec(old); if (m && m[1].indexOf("/kit-") > 0) await sb.storage.from("logos").remove([m[1]]); }
      X.render(); X.toast("Photo saved");
    }).catch(function () { });
  });
  async function onSave(e) {
    e.preventDefault(); readRows();
    var f = X.$("#kitf"), err = f.querySelector(".err"); err.textContent = "";
    var data = { name: val(f, "name") || null, headline: val(f, "headline") || null, bio: val(f, "bio") || null, location: val(f, "location") || null, niches: val(f, "niches") || null, audience: val(f, "audience") || null, brands: val(f, "brands") || null, contact_email: val(f, "contact_email") || null,
      slug: slugify(val(f, "slug")) || null, published: f.elements.published.checked, show_enquiry: f.elements.show_enquiry.checked, show_results: f.elements.show_results.checked,
      channels: chs.filter(function (c) { return c.handle || c.url || c.followers; }).map(function (c) { var o = { channel: c.channel, handle: c.handle || null, url: c.url || null, followers: c.followers, avg_views: c.avg_views, engagement: c.engagement }; var old = (k.channels || []).find(function (x) { return x.channel === "youtube" && x.auto && x.url === c.url; }); if (old && c.followers === old.followers) o.auto = true; return o; }),
      rates: rates.filter(function (r) { return r.label; }).map(function (r) { return { label: r.label.slice(0, 80), price: r.price != null && r.price >= 0 ? r.price : null, note: r.note ? r.note.slice(0, 120) : null }; }) };
    if (data.published && (!data.slug || !/^[a-z0-9][a-z0-9-]{2,39}$/.test(data.slug))) { err.textContent = "Pick a page address of at least 3 letters or numbers."; return; }
    if (data.contact_email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.contact_email)) { err.textContent = "Check the email address."; return; }
    if (data.channels.some(function (c) { return c.url && !/^https:\/\/\S+$/i.test(c.url); })) { err.textContent = "Channel links need to start with https://"; return; }
    await X.run(async function () {
      try { await saveKit(data); } catch (x) { if (/duplicate|unique/i.test(String(x && (x.message || x.code)))) throw new Error("That page address is taken. Try another."); throw x; }
      X.render(); X.toast(data.published ? "Saved. Your media kit is live." : "Saved. Tick \"Page is live\" when you're ready to share it.");
    }, e.submitter || X.$("#kitsave")).catch(function () { });
  }
  X.$("#kitf").addEventListener("submit", onSave);
  X.$("#kitsave2").addEventListener("click", function (e) { X.$("#kitf").requestSubmit(); });
}
async function saveKit(patch) {
  var row = Object.assign({ company_id: S().cid }, patch);
  var r = await sb.from("media_kits").upsert(row, { onConflict: "company_id" }).select().single();
  if (r.error) throw r.error;
  S().kit = r.data;
}
function shrink(file, max) {
  return new Promise(function (res, rej) {
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function () { var sc = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); c.toBlob(function (b) { b ? res(b) : rej(new Error("Couldn't read that photo.")); }, "image/jpeg", 0.85); };
    img.onerror = function () { URL.revokeObjectURL(url); rej(new Error("Couldn't read that photo.")); };
    img.src = url;
  });
}

