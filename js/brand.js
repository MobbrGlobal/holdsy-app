// Company brand colour on client-facing pages (17 Dec 2026). One colour, set by the owner in Settings.
// Buttons and the header line take the colour; text on buttons is black or white, whichever reads better.
import { sb } from "/js/sb.js";

export function inkFor(hex) {
  var m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return "#ffffff";
  var n = parseInt(m[1], 16), ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  var L = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  return L > 0.36 ? "#101010" : "#ffffff";
}
export function setBrand(hex, el) {
  el = el || document.body;
  if (!/^#[0-9a-f]{6}$/i.test(hex || "")) { el.classList.remove("branded"); return; }
  el.style.setProperty("--brand", hex); el.style.setProperty("--brand-ink", inkFor(hex)); el.classList.add("branded");
}
// kind: quote | invoice | portal | enquiry. Never blocks the page.
export async function applyBrand(kind, token) {
  if (!token) return;
  try { var r = await sb.rpc("brand_for", { p_kind: kind, p_token: token }); if (!r.error && r.data) setBrand(r.data); } catch (e) { /* default look */ }
}
