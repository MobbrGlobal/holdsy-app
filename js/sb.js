// Supabase connection. The publishable key is safe in the browser: every table is protected by row-level security,
// and the booking engine's internal functions can only be run by the server.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
export var SUPABASE_URL = "https://hiudnsbslwwesqlpmqhy.supabase.co";
export var SUPABASE_KEY = "sb_publishable_ig8TZf7qr4oxSKlYFk45Gg_n5CSWGXo";
export var sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

export function esc(v) { return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
var SYM = { GBP: "£", EUR: "€", USD: "$" };
export function money(n, cur) { if (n === null || n === undefined || n === "") return ""; var x = Number(n); if (!isFinite(x)) return ""; return (SYM[cur || "GBP"] || "") + (Number.isInteger(x) ? x.toLocaleString("en-GB") : x.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })); }
// Country: GB (the default) or US. It only changes date format and wording, and hides UK-only features.
// Anything that isn't "US" behaves exactly as the UK always has.
var COUNTRY = "GB", LOCALE = "en-GB";
export function setCountry(c) { COUNTRY = c === "US" ? "US" : "GB"; LOCALE = COUNTRY === "US" ? "en-US" : "en-GB"; document.documentElement.lang = LOCALE; }
export function isUS() { return COUNTRY === "US"; }
export function locale() { return LOCALE; }
// UK wording first, US wording second.
export function w(uk, us) { return COUNTRY === "US" ? us : uk; }
// Crew and client pages have no login: ask which country the company is in from the private link. Falls back to GB.
export async function countryFromToken(t) { try { var r = await sb.rpc("token_country", { p_token: t }); if (!r.error && r.data === "US") setCountry("US"); } catch (e) { /* stay GB */ } }
function fmt(d, y) { return new Date(d + "T12:00:00Z").toLocaleDateString(LOCALE, Object.assign({ day: "numeric", month: "short", timeZone: "UTC" }, y ? { year: "numeric" } : {})); }
export function dates(a, b) {
  if (!a) return "Dates to be confirmed";
  if (!b || b === a) return fmt(a, true);
  var x = new Date(a + "T12:00:00Z"), y = new Date(b + "T12:00:00Z");
  if (x.getUTCMonth() === y.getUTCMonth() && x.getUTCFullYear() === y.getUTCFullYear()) {
    if (COUNTRY === "US") return x.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }) + " " + x.getUTCDate() + "–" + y.getUTCDate() + ", " + y.getUTCFullYear();
    return x.getUTCDate() + "–" + fmt(b, true);
  }
  return fmt(a, false) + " – " + fmt(b, true);
}
export function first(n) { return String(n || "").trim().split(/\s+/)[0] || "there"; }
export function initials(n) { var p = String(n || "?").trim().split(/\s+/); return ((p[0] || "")[0] || "?").toUpperCase() + ((p.length > 1 ? p[p.length - 1][0] : "") || "").toUpperCase(); }
export function ago(iso) {
  if (!iso) return ""; var s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return "just now"; if (s < 3600) return Math.floor(s / 60) + "m ago"; if (s < 86400) return Math.floor(s / 3600) + "h ago";
  if (s < 7 * 86400) return Math.floor(s / 86400) + "d ago";
  return new Date(iso).toLocaleDateString(LOCALE, { day: "numeric", month: "short" });
}
// Postgres errors into plain English.
export function friendly(e) {
  var m = (e && (e.message || e.error_description || e.msg)) || String(e || "Something went wrong");
  if (/crew_email_check/.test(m)) return "That email address doesn't look right.";
  if (/asks_role_id_crew_id_key/.test(m)) return "They're already on the list for this role.";
  if (/jobs_check/.test(m)) return "The end date is before the start date.";
  if (/positions_check/.test(m)) return "Positions must be between 1 and 50.";
  if (/Invalid login credentials/i.test(m)) return "That email and password don't match.";
  if (/Email not confirmed/i.test(m)) return "Check your inbox and confirm your email first.";
  if (/duplicate key/.test(m)) return "That's already been added.";
  if (/JWT|session/i.test(m)) return "Your session ran out. Please sign in again.";
  if (/Failed to fetch|NetworkError/i.test(m)) return "Can't reach Holdsy. Check your connection.";
  return m;
}
