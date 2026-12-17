// Holdsy's mascot: a small celebration card for the moments that matter (new enquiry, quote won, paid, crewed...).
// Only the signed-in team sees it, never clients or crew. People can turn it off in Settings (per device).
// Everything it remembers (what it has already shown) is kept in this browser only, and it copes if storage is off.
import { esc, money } from "/js/sb.js";

var POSES = ["psst", "done", "star-eyes", "hmm", "brew", "sorted", "big-win", "grumpy", "feet-up", "off-we-go"];
var PREF = "holdsy-celebrations";
var queue = [], showing = false, timer = null, mem = {};

// GSAP (17 Dec 2026) gives the pop-ups a springier entrance, a little celebration dance and real confetti.
// It loads quietly in the background; until it's there (or if it never arrives) the CSS animations are used.
var gsP = null;
function reduced() { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }
function loadGsap() {
  if (window.gsap || gsP || reduced()) return;
  gsP = new Promise(function (res) { var s = document.createElement("script"); s.src = "/js/vendor/gsap.min.js"; s.async = true; s.onload = res; s.onerror = res; document.head.appendChild(s); });
}
function gs() { return !reduced() && window.gsap; }
setTimeout(function () { if (mascotOn()) loadGsap(); }, 1500);

export function mascotOn() { try { return localStorage.getItem(PREF) !== "off"; } catch (e) { return true; } }
export function mascotSet(on) { try { localStorage.setItem(PREF, on ? "on" : "off"); } catch (e) { /* storage off */ } if (!on) clear(); }

function load(cid) { var k = "holdsy-mascot-" + cid; try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return mem[k] || null; } }
function save(cid, st) { var k = "holdsy-mascot-" + cid; mem[k] = st; try { localStorage.setItem(k, JSON.stringify(st)); } catch (e) { /* kept in memory */ } }

function el() {
  var d = document.getElementById("mascot");
  if (!d) { d = document.createElement("div"); d.id = "mascot"; d.setAttribute("role", "status"); d.setAttribute("aria-live", "polite"); document.body.appendChild(d); }
  return d;
}
function clear() { queue = []; clearTimeout(timer); showing = false; var d = document.getElementById("mascot"); if (d) d.className = ""; }

// n = { pose, title, msg, btn, act, id, go, ctab, big }
export function mascot(n) {
  if (!n || !mascotOn() || POSES.indexOf(n.pose) < 0) return;
  if (queue.length >= 4 && !n.demo) return; // never pile up; the activity feed has the rest
  queue.push(n); if (!showing) next();
}
function next() {
  var n = queue.shift(); if (!n) { showing = false; return; }
  showing = true;
  var d = el();
  var btn = n.btn ? '<button class="btn btn-sm mz-go" ' + (n.act ? 'data-act="' + esc(n.act) + '" data-id="' + esc(n.id || "") + '"' : 'data-go="' + esc(n.go || "today") + '"' + (n.ctab ? ' data-ctab="' + esc(n.ctab) + '"' : "")) + ">" + esc(n.btn) + "</button>" : "";
  d.innerHTML = '<img class="mz-pic" src="/media/mascot/' + n.pose + '.webp" alt="" width="112" height="112">' +
    '<div class="mz-t"><b>' + esc(n.title) + "</b><span>" + esc(n.msg) + "</span>" + btn + "</div>" +
    '<button class="mz-x" aria-label="Close">×</button>' + (n.big ? confetti() : "");
  var G = gs();
  if (G) G.killTweensOf([d].concat([].slice.call(d.querySelectorAll("*"))));
  d.className = "on" + (n.big ? " big" : "") + (G ? " gs" : "");
  if (G) animIn(G, d, n);
  d.querySelector(".mz-x").onclick = done;
  var g = d.querySelector(".mz-go"); if (g) g.addEventListener("click", function () { setTimeout(done, 0); });
  d.onmouseenter = function () { clearTimeout(timer); };
  d.onmouseleave = function () { clearTimeout(timer); timer = setTimeout(done, 2500); };
  clearTimeout(timer); timer = setTimeout(done, n.big ? 7000 : 5500);
}
function done() {
  clearTimeout(timer); var d = document.getElementById("mascot");
  var G = d && d.classList.contains("gs") && gs();
  if (G) {
    G.killTweensOf(d.querySelector(".mz-pic"));
    G.to(d, { autoAlpha: 0, y: 18, scale: 0.97, duration: 0.25, ease: "power2.in", onComplete: function () { G.set(d, { clearProps: "all" }); d.className = ""; next(); } });
    return;
  }
  if (d) d.className = d.className.replace("on", "off"); setTimeout(next, 350);
}

function animIn(G, d, n) {
  var pic = d.querySelector(".mz-pic"), card = d.querySelector(".mz-t");
  G.set(d, { clearProps: "all" });
  var tl = G.timeline();
  tl.fromTo(card, { x: -24, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.4, ease: "power3.out" })
    .fromTo(pic, { y: 50, scale: 0.5, rotation: -14, autoAlpha: 0, transformOrigin: "50% 100%" }, { y: 0, scale: 1, rotation: 0, autoAlpha: 1, duration: 0.6, ease: "back.out(2.2)" }, 0.05)
    .from(card.children, { y: 8, autoAlpha: 0, stagger: 0.06, duration: 0.3, ease: "power2.out" }, 0.2);
  if (n.big) {
    // Big wins: two happy hops with a squash on landing, then confetti bursting out of the card.
    tl.to(pic, { keyframes: [
      { y: -26, scaleY: 1.06, scaleX: 0.95, duration: 0.22, ease: "power2.out" },
      { y: 0, scaleY: 0.9, scaleX: 1.08, duration: 0.18, ease: "power2.in" },
      { y: -16, scaleY: 1.04, scaleX: 0.97, duration: 0.18, ease: "power2.out" },
      { y: 0, scaleY: 1, scaleX: 1, duration: 0.3, ease: "bounce.out" }
    ] }, 0.55);
    burst(G, d);
  } else {
    // Everyday moments: a quick happy wiggle.
    tl.to(pic, { keyframes: { rotation: [0, -7, 6, -3, 0] }, duration: 0.7, ease: "sine.inOut" }, 0.6);
  }
}

function burst(G, d) {
  var box = d.querySelector(".mz-conf"); if (!box) return;
  [].slice.call(box.children).forEach(function (i, k) {
    G.set(i, { left: "18%", bottom: 0, opacity: 1, animation: "none" });
    var dx = G.utils.random(-70, 220), up = G.utils.random(70, 150);
    G.timeline({ delay: 0.5 + k * 0.012 })
      .to(i, { x: dx, duration: 1.3, ease: "power1.out" }, 0)
      .to(i, { y: -up, duration: 0.45, ease: "power2.out" }, 0)
      .to(i, { y: G.utils.random(10, 50), duration: 0.85, ease: "power2.in" }, 0.45)
      .to(i, { rotation: G.utils.random(-540, 540), duration: 1.3, ease: "none" }, 0)
      .to(i, { opacity: 0, duration: 0.3 }, 1);
  });
}
function confetti() {
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "";
  var s = '<div class="mz-conf" aria-hidden="true">';
  for (var i = 0; i < 18; i++) s += '<i style="left:' + (5 + Math.round(Math.random() * 90)) + "%;animation-delay:" + (Math.random() * 0.25).toFixed(2) + "s;--r:" + Math.round(Math.random() * 360) + "deg;--x:" + Math.round(Math.random() * 60 - 30) + 'px;background:' + (i % 3 ? "var(--lil)" : "var(--ink)") + '"></i>';
  return s + "</div>";
}

// What a line in the activity feed means, if it's worth a celebration.
function fromActivity(a) {
  var m = a.message || "", r;
  if ((r = m.match(/^New enquiry (?:by email )?from (.+?)(?: \(|$)/))) return { pose: "psst", title: "Psst… new enquiry", msg: r[1] + " wants to talk. Get a quote out while it's warm.", btn: "See enquiry", go: "clients", ctab: "enquiries" };
  if ((r = m.match(/^(.+) accepted quote (\S+) \((.+)\)/))) return { pose: "star-eyes", title: "They said yes!", msg: r[1] + " approved quote #" + r[2] + " (" + r[3] + "). Let's get it in the diary.", btn: "Set up the job", go: "clients", ctab: "quotes", big: true };
  if ((r = m.match(/^(.+) declined quote \S+ \((.+)\)/))) return { pose: "hmm", title: "Not this time", msg: r[1] + " passed on " + r[2] + ". It happens. Worth asking what swung it.", btn: "View quotes", go: "clients", ctab: "quotes" };
  if ((r = m.match(/^(.+) said yes to (.+) and is booked/)) || (r = m.match(/^You booked (.+) as (.+)$/))) return { pose: "done", title: "Crew booked", msg: r[1] + " is confirmed as " + r[2] + ". One less thing on the list.", btn: a.job_id ? "View job" : "", go: a.job_id ? "job/" + a.job_id : "" };
  if ((r = m.match(/^(.+) signed "(.+)"$/))) return { pose: "sorted", title: "Signed and sealed", msg: r[1] + " has signed " + r[2] + ".", btn: a.job_id ? "View job" : "", go: a.job_id ? "job/" + a.job_id : "" };
  if ((r = m.match(/^(.+) sent their invoice for (.+)$/))) return { pose: "brew", title: "Invoice in", msg: r[1] + " sent their invoice for " + r[2] + ".", btn: "Review invoice", go: "invoices" };
  if ((r = m.match(/^(.+) filled in their start form$/))) return { pose: "done", title: "Paperwork done", msg: r[1] + "'s start form is in. No chasing needed.", btn: "View crew", go: "crew" };
  return null;
}

// Called after every refresh. The first time on a device it only takes note of where things are, so nobody gets a flood of old news.
export function mascotWatch(S, x) {
  if (!S.cid || !S.company) return;
  var st = load(S.cid), today = new Date().toISOString().slice(0, 10);
  var paid = (S.cinv || []).filter(function (i) { return i.status === "paid"; }).map(function (i) { return i.id; });
  var crewed = (S.jobs || []).filter(function (j) { var rs = S.roles.filter(function (r) { return r.job_id === j.id; }); return rs.length && rs.every(function (r) { return r.status === "filled"; }); }).map(function (j) { return j.id; });
  var wrapped = (S.jobs || []).filter(function (j) { return j.client_id && x.jobStage(j) === "wrapped"; }).map(function (j) { return j.id; });
  var top = (S.activity || []).reduce(function (n, a) { return Math.max(n, +a.id || 0); }, 0);
  var now = { act: top, paid: paid, crewed: crewed, wrapped: wrapped, crew: (S.crew || []).length, jobs: (S.jobs || []).length, nudged: (st && st.nudged) || "" };
  if (!st) { save(S.cid, now); return; }

  (S.activity || []).filter(function (a) { return +a.id > (st.act || 0); }).sort(function (a, b) { return a.id - b.id; }).forEach(function (a) { mascot(fromActivity(a)); });

  paid.filter(function (id) { return (st.paid || []).indexOf(id) < 0; }).forEach(function (id) {
    var i = S.cinv.find(function (y) { return y.id === id; }), c = (S.clients || []).find(function (y) { return y.id === i.client_id; }) || {};
    mascot({ pose: "big-win", title: "Paid!", msg: money(i.total, x.cur()) + (c.name ? " from " + c.name : "") + " just landed. That's what we like to see.", btn: "See invoices", go: "clients", ctab: "cinv", big: true });
  });
  crewed.filter(function (id) { return (st.crewed || []).indexOf(id) < 0; }).forEach(function (id) {
    var j = S.jobs.find(function (y) { return y.id === id; });
    mascot({ pose: "feet-up", title: "Fully crewed", msg: "Every role on " + j.title + " is filled. Feet up (for five minutes).", btn: "See the crew", go: "job/" + id, big: true });
  });
  wrapped.filter(function (id) { return (st.wrapped || []).indexOf(id) < 0; }).forEach(function (id) {
    var j = S.jobs.find(function (y) { return y.id === id; }), c = (S.clients || []).find(function (y) { return y.id === j.client_id; }) || {};
    mascot({ pose: "off-we-go", title: "That's a wrap", msg: j.title + " is done. Ready to invoice " + (c.name || "the client") + "?", btn: "Invoice client", act: "job-invoice", id: id });
  });
  if (!st.crew && now.crew === 1) mascot({ pose: "star-eyes", title: "Your crew list has begun", msg: (S.crew[0].name || "Your first person") + " is in. Add your regulars and booking takes seconds.", btn: "Add more crew", go: "crew" });
  if (!st.jobs && now.jobs === 1) mascot({ pose: "sorted", title: "First job on the board", msg: S.jobs[0].title + " is set up. Let's get it crewed.", btn: "Open the job", go: "job/" + S.jobs[0].id });

  // One gentle nudge a day at most: an overdue invoice first, otherwise a quote that's gone quiet.
  if (st.nudged !== today) {
    var od = (S.cinv || []).filter(function (i) { return (i.status === "sent" || i.status === "viewed") && i.due_date && i.due_date < today; })[0];
    var quiet = (S.quotes || []).filter(function (q) { return (q.status === "sent" || q.status === "viewed") && x.daysSince(q.viewed_at || q.sent_at) >= 5; })[0];
    if (od) {
      var oc = (S.clients || []).find(function (y) { return y.id === od.client_id; }) || {}, late = x.daysSince(od.due_date);
      mascot({ pose: "grumpy", title: "Ahem, " + (oc.name || "a client") + "…", msg: "Invoice #" + od.number + " is " + late + " day" + (late === 1 ? "" : "s") + " late. Want to send a polite reminder?", btn: "Send reminder", act: "chase-cinv", id: od.id });
      now.nudged = today;
    } else if (quiet) {
      var qc = (S.clients || []).find(function (y) { return y.id === quiet.client_id; }) || {}, qd = x.daysSince(quiet.viewed_at || quiet.sent_at);
      mascot({ pose: "brew", title: "Brew and a nudge?", msg: (qc.name || "Your client") + " has gone quiet on " + quiet.title + " for " + qd + " days. A friendly chase usually does it.", btn: "Send the nudge", act: "chase-quote", id: quiet.id });
      now.nudged = today;
    }
  }
  save(S.cid, now);
}

// Settings → "Preview celebrations": plays every card with example details, so people can see what to expect.
export function mascotDemo() {
  clear();
  [
    { pose: "psst", title: "Psst… new enquiry", msg: "Northlight Films wants to talk. Get a quote out while it's warm." },
    { pose: "done", title: "Quote's out", msg: "£4,250 to Northlight Films. We'll let you know when they reply." },
    { pose: "star-eyes", title: "They said yes!", msg: "Northlight Films approved quote #12 (Summer Campaign). Let's get it in the diary.", big: true },
    { pose: "hmm", title: "Not this time", msg: "Bluewater Media passed on Product launch. It happens. Worth asking what swung it." },
    { pose: "brew", title: "Brew and a nudge?", msg: "Bluewater Media has gone quiet on Brand film for 6 days. A friendly chase usually does it." },
    { pose: "done", title: "Crew booked", msg: "Jess Hartley is confirmed as DoP. One less thing on the list." },
    { pose: "feet-up", title: "Fully crewed", msg: "Every role on Summer Campaign is filled. Feet up (for five minutes).", big: true },
    { pose: "sorted", title: "Signed and sealed", msg: "Mo Ahmed has signed the 1st AC deal memo." },
    { pose: "off-we-go", title: "That's a wrap", msg: "Summer Campaign is done. Ready to invoice Northlight Films?" },
    { pose: "sorted", title: "Invoice sent", msg: "£4,250 to Northlight Films, due 13 Jan. Now we wait, professionally." },
    { pose: "grumpy", title: "Ahem, Bluewater Media…", msg: "Invoice #8 is 9 days late. Want to send a polite reminder?" },
    { pose: "big-win", title: "Paid!", msg: "£4,250 from Northlight Films just landed. That's what we like to see.", big: true }
  ].forEach(function (n) { n.demo = true; n.title += " (example)"; mascot(n); });
}
