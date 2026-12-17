// Public media kit / rate card: holdsy.app/kit/<slug> (17 Dec 2026). Reads only what media_kit_public returns.
import { sb, esc, money } from "/js/sb.js";
import { setBrand } from "/js/brand.js";
var box = document.getElementById("r");
var slug = (location.pathname.match(/^\/kit\/([a-z0-9-]{3,40})\/?$/i) || [])[1] || new URLSearchParams(location.search).get("s") || "";
var CH = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", facebook: "Facebook", linkedin: "LinkedIn", x: "X", threads: "Threads", pinterest: "Pinterest", twitch: "Twitch", podcast: "Podcast", website: "Website", other: "Other" };
function n(v) { v = Number(v); if (!isFinite(v) || v <= 0) return ""; return v >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace(/\.0$/, "") + "M" : v >= 1e4 ? Math.round(v / 1e3) + "K" : v >= 1e3 ? (v / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : String(Math.round(v)); }
function safe(u) { return /^https:\/\/\S+$/i.test(u || "") ? u : ""; }
function none() { document.title = "Media kit not found"; box.innerHTML = '<div class="kit-empty"><h1>This media kit isn\'t available</h1><p class="muted">The link may be wrong, or the creator has taken the page down.</p><p><a class="link" href="/">Holdsy</a></p></div>'; }
async function load() {
  if (!/^[a-z0-9][a-z0-9-]{2,39}$/i.test(slug)) return none();
  var r = await sb.rpc("media_kit_public", { p_slug: slug.toLowerCase() });
  if (r.error || !r.data) return none();
  var k = r.data, cur = k.currency || "GBP";
  if (k.brand_color) setBrand(k.brand_color);
  document.title = (k.name || "Media kit") + " · Media kit";
  var md = document.createElement("meta"); md.name = "description"; md.content = (k.headline || k.name || "Media kit").slice(0, 160); document.head.appendChild(md);
  var chs = (k.channels || []).filter(function (c) { return c && (c.handle || c.url || c.followers); });
  var total = chs.reduce(function (t, c) { return t + (Number(c.followers) || 0); }, 0);
  var rates = (k.rates || []).filter(function (x) { return x && x.label; });
  var brands = String(k.brands || "").split(/[,\n]+/).map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 40);
  var res = k.results || null;
  var enquire = k.enquiry_key ? "/enquire.html?k=" + encodeURIComponent(k.enquiry_key) + "&utm_source=media_kit" : "";
  var mail = k.contact_email ? "mailto:" + encodeURIComponent(k.contact_email).replace(/%40/g, "@") + "?subject=" + encodeURIComponent("Working together") : "";
  var photo = safe(k.photo_url);
  box.innerHTML =
    '<header class="kit-head">' + (photo ? '<img class="kit-av" src="' + esc(photo) + '" alt="">' : "") +
    '<div><p class="kit-eyebrow">Media kit</p><h1>' + esc(k.name || "") + "</h1>" + (k.headline ? '<p class="kit-lead">' + esc(k.headline) + "</p>" : "") +
    '<p class="kit-meta">' + [k.location, k.niches].filter(Boolean).map(esc).join(" · ") + "</p>" +
    '<div class="kit-cta">' + (enquire ? '<a class="btn" href="' + esc(enquire) + '">Work with me</a>' : "") + (mail ? '<a class="btn btn-line" href="' + esc(mail) + '">Email me</a>' : "") + "</div></div></header>" +
    (chs.length ? '<section class="kit-sec"><h2>Channels' + (total ? ' <span class="muted">' + esc(n(total)) + " total followers</span>" : "") + '</h2><div class="kit-chs">' + chs.map(function (c) {
      var u = safe(c.url), name = CH[c.channel] || "Channel";
      return '<div class="kit-chc"><div class="kit-chn">' + esc(name) + "</div>" + (c.handle ? '<div class="kit-hd">' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener nofollow">' + esc(c.handle) + "</a>" : esc(c.handle)) + "</div>" : u ? '<div class="kit-hd"><a href="' + esc(u) + '" target="_blank" rel="noopener nofollow">Visit</a></div>' : "") +
        '<div class="kit-nums">' + (n(c.followers) ? "<div><b>" + esc(n(c.followers)) + "</b><span>" + (c.channel === "youtube" ? "subscribers" : "followers") + "</span></div>" : "") + (n(c.avg_views) ? "<div><b>" + esc(n(c.avg_views)) + "</b><span>avg views</span></div>" : "") + (Number(c.engagement) > 0 ? "<div><b>" + esc(String(Math.round(Number(c.engagement) * 10) / 10)) + "%</b><span>engagement</span></div>" : "") + "</div></div>";
    }).join("") + "</div></section>" : "") +
    (k.bio || k.audience ? '<section class="kit-sec kit-two">' + (k.bio ? '<div><h2>About</h2><p class="kit-p">' + esc(k.bio) + "</p></div>" : "") + (k.audience ? '<div><h2>Audience</h2><p class="kit-p">' + esc(k.audience) + "</p></div>" : "") + "</section>" : "") +
    (res && (res.pieces || res.views) ? '<section class="kit-sec"><h2>Track record</h2><div class="kit-stats">' + (res.pieces ? "<div><b>" + esc(n(res.pieces)) + "</b><span>pieces published</span></div>" : "") + (res.views ? "<div><b>" + esc(n(res.views)) + "</b><span>views</span></div>" : "") + (res.likes ? "<div><b>" + esc(n(res.likes)) + "</b><span>likes</span></div>" : "") + (res.brands ? "<div><b>" + esc(n(res.brands)) + "</b><span>brand campaigns</span></div>" : "") + '</div><p class="small muted">Totals from content tracked in Holdsy.</p></section>' : "") +
    (brands.length ? '<section class="kit-sec"><h2>Brands I\'ve worked with</h2><div class="kit-brands">' + brands.map(function (b) { return "<span>" + esc(b) + "</span>"; }).join("") + "</div></section>" : "") +
    (rates.length ? '<section class="kit-sec"><h2>Rates</h2><div class="kit-rates">' + rates.map(function (x) { return '<div class="kit-rate"><div><b>' + esc(x.label) + "</b>" + (x.note ? '<span class="small muted">' + esc(x.note) + "</span>" : "") + "</div><div class=\"kit-price\">" + (x.price != null && x.price !== "" ? esc(money(x.price, cur)) : "Ask me") + "</div></div>"; }).join("") + '</div><p class="small muted">Prices are a guide and may change with usage rights, exclusivity and timings.</p></section>' : "") +
    (enquire || mail ? '<section class="kit-sec kit-end"><h2>Let\'s make something</h2><div class="kit-cta">' + (enquire ? '<a class="btn" href="' + esc(enquire) + '">Work with me</a>' : "") + (mail ? '<a class="btn btn-line" href="' + esc(mail) + '">Email me</a>' : "") + "</div></section>" : "") +
    '<footer class="kit-foot">Made with <a href="/creators?utm_source=media_kit">Holdsy</a></footer>';
}
load().catch(none);
