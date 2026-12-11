// Rebuilds help.html from js/help.js. Run: node scripts/build-help.mjs
import { ARTICLES, HELP_CATS, helpMd } from "../js/help.js";
import fs from "fs";
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pub = b => b.replace(/message us from the bottom of this panel/g, "email **hello@holdsy.app**").replace(/using \*\*Message us\*\* at the bottom of this panel/g, "by emailing **hello@holdsy.app**");
const body = HELP_CATS.map(c => `<section class="hc-cat"><h2>${esc(c)}</h2>` + ARTICLES.filter(a => a.cat === c).map(a =>
  `<details class="hc-art" id="${a.id}" data-k="${esc((a.t + " " + a.k + " " + a.b).toLowerCase())}"><summary>${esc(a.t)}</summary><div class="hp-a">${helpMd(pub(a.b))}</div></details>`).join("") + `</section>`).join("");
const html = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Help · Holdsy</title>
<meta name="description" content="How to use Holdsy: importing your crew list, creating jobs, how Holdsy asks and chases crew, emails, team logins, plans and privacy.">
<link rel="canonical" href="https://holdsy.app/help.html">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Inter+Tight:wght@700;800;900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/app.css">
<link rel="stylesheet" href="/legal.css">
<style>
.hc-top{display:flex;align-items:center;gap:10px;margin-bottom:22px}.hc-top .brand{padding:0}.hc-top .sp{flex:1}
.hc-search{position:sticky;top:0;background:var(--bg);padding:8px 0 12px;z-index:2}
.hc-cat h2{margin-top:26px}
.hc-art{border-bottom:1px solid var(--line)}
.hc-art summary{cursor:pointer;padding:12px 0;font-weight:600;list-style:none;display:flex;gap:8px}
.hc-art summary::after{content:"+";margin-left:auto;color:var(--mut);font-weight:400;font-size:20px;line-height:1}
.hc-art[open] summary::after{content:"–"}
.hc-art .hp-a{padding:0 0 14px}
.hp-a p{margin:0 0 9px;line-height:1.6}
.hp-a .hl-n{display:flex;gap:8px}.hp-a .hl-n span{flex:none;width:22px;height:22px;border-radius:50%;background:var(--lil3);border:1px solid var(--lil2);font-size:12px;font-weight:700;display:grid;place-items:center;margin-top:1px}
.hp-a .hl-b{padding-left:16px;position:relative}.hp-a .hl-b::before{content:"";position:absolute;left:4px;top:.65em;width:5px;height:5px;border-radius:50%;background:var(--grn)}
.hc-none{display:none;padding:20px 0;color:var(--mut)}
.hc-contact{margin-top:34px;padding:20px;border-radius:16px;background:#fff;border:1px solid var(--line)}
</style>
</head>
<body>
<div class="legal">
<div class="hc-top"><a class="brand" href="/"><i></i>holdsy</a><span class="sp"></span><a class="btn btn-ghost btn-sm" href="/app.html">Log in</a><a class="btn btn-sm" href="/app.html#signup-production">Try free</a></div>
<h1>Help</h1>
<p class="muted">Short guides to everything in Holdsy. Signed in? The <b>Help</b> button in the app has these too.</p>
<div class="hc-search"><input id="hcq" type="search" placeholder="Search, e.g. import from Excel" aria-label="Search help" autocomplete="off"></div>
<p class="hc-none" id="hcnone">Nothing matched. Try other words, or email <a href="mailto:hello@holdsy.app">hello@holdsy.app</a>.</p>
${body}
<div class="hc-contact"><b>Still stuck?</b> Email <a href="mailto:hello@holdsy.app?subject=Holdsy%20help">hello@holdsy.app</a> and a real person will get back to you, usually within a working day.</div>
<p class="small muted" style="margin-top:30px"><a href="/">Holdsy home</a> · <a href="/privacy.html">Privacy</a> · <a href="/terms.html">Terms</a></p>
</div>
<script>
(function () {
  var q = document.getElementById("hcq"), arts = [].slice.call(document.querySelectorAll(".hc-art")), cats = [].slice.call(document.querySelectorAll(".hc-cat")), none = document.getElementById("hcnone");
  q.addEventListener("input", function () {
    var ws = q.value.toLowerCase().split(/\\s+/).filter(function (w) { return w.length > 1; }), shown = 0;
    arts.forEach(function (a) { var ok = !ws.length || ws.every(function (w) { return a.dataset.k.indexOf(w.length > 4 ? w.slice(0, -1) : w) > -1; }); a.style.display = ok ? "" : "none"; a.open = !!ws.length && ok; if (ok) shown++; });
    cats.forEach(function (c) { c.style.display = [].slice.call(c.querySelectorAll(".hc-art")).some(function (a) { return a.style.display !== "none"; }) ? "" : "none"; });
    none.style.display = shown ? "none" : "block";
  });
  if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t && t.tagName === "DETAILS") t.open = true; }
})();
</script>
</body>
</html>
`;
fs.writeFileSync(new URL("../help.html", import.meta.url), html);
console.log("help.html", html.length, "bytes");
