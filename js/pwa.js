// Holdsy as an app: service worker, "Install Holdsy" and push notifications. (3 Dec 2026)
import { sb } from "/js/sb.js";

var PUSH_FN = "https://hiudnsbslwwesqlpmqhy.supabase.co/functions/v1/holdsy-push?key=public";
var installEvt = null, reg = null, onChange = function () { }, lastBox = "";

export function isStandalone() { return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true; }
export function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); }
export function pushSupported() { return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; }

export function pwaInit(changed) {
  if (changed) onChange = changed;
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); installEvt = e; onChange(); });
  window.addEventListener("appinstalled", function () { installEvt = null; onChange(); });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js", { scope: "/" }).then(function (r) { reg = r; }).catch(function (e) { console.warn("sw", e); });
}

export async function install() {
  if (!installEvt) return false;
  installEvt.prompt();
  var c = await installEvt.userChoice; installEvt = null; onChange();
  return c && c.outcome === "accepted";
}

function b64ToBytes(s) { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; var raw = atob(s), a = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) a[i] = raw.charCodeAt(i); return a; }
async function swReg() { return reg || (reg = await navigator.serviceWorker.ready); }
var keyP = null;
// The server's public key. If notifications aren't switched on server-side yet, this fails and the app hides the option.
export function pushKey() {
  if (!keyP) keyP = fetch(PUSH_FN).then(function (r) { if (!r.ok) throw new Error("push off"); return r.json(); }).then(function (j) { if (!j.publicKey) throw new Error("no key"); return j.publicKey; }).catch(function (e) { keyP = null; throw e; });
  return keyP;
}
export async function pushState() {
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  var r = await swReg(), s = await r.pushManager.getSubscription();
  return s ? "on" : "off";
}
export async function pushOn() {
  var key = await pushKey();
  var perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error(perm === "denied" ? "Notifications are blocked for Holdsy. Allow them in your phone or browser settings, then try again." : "Notifications weren't allowed.");
  var r = await swReg(), s = await r.pushManager.getSubscription();
  if (s) {
    var cur = s.options && s.options.applicationServerKey ? btoa(String.fromCharCode.apply(null, new Uint8Array(s.options.applicationServerKey))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : key;
    if (cur !== key) { await s.unsubscribe(); s = null; }
  }
  if (!s) s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
  var j = s.toJSON();
  var res = await sb.rpc("push_subscribe", { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_ua: navigator.userAgent.slice(0, 300) });
  if (res.error) throw res.error;
}
export async function pushOff() {
  if (!pushSupported()) return;
  var r = await swReg(), s = await r.pushManager.getSubscription();
  if (!s) return;
  try { await sb.rpc("push_unsubscribe", { p_endpoint: s.endpoint }); } catch (_) { }
  await s.unsubscribe();
}
export async function pushTest() {
  var res = await sb.rpc("push_test");
  if (res.error) throw res.error;
  return res.data;
}

// Settings card: "Holdsy on your phone".
export function appCardHtml() {
  var install;
  if (isStandalone()) install = '<p class="small" style="margin-top:0">You\'re using the Holdsy app. ✓</p>';
  else if (installEvt) install = '<p class="small" style="margin-top:0">Put Holdsy on your home screen. It opens full screen, like any other app.</p><button class="btn btn-sm" data-act="pwa-install">Install Holdsy</button>';
  else if (isIOS()) install = '<p class="small" style="margin-top:0"><b>On iPhone:</b> open holdsy.app in Safari, tap the Share button <span aria-hidden="true">(the square with an arrow)</span>, then <b>Add to Home Screen</b>. Open Holdsy from your home screen and come back here to turn on notifications.</p>';
  else install = '<p class="small" style="margin-top:0"><b>On your phone:</b> open holdsy.app in Chrome (Android) or Safari (iPhone) and add it to your home screen. In Chrome on a laptop, use the install icon in the address bar.</p>';
  return '<section class="card" id="pwa"><div class="card-h"><h2>Holdsy on your phone</h2></div><div class="card-b">' + install +
    '<div id="pushbox"' + (lastBox ? "" : " hidden") + ' style="border-top:1px solid var(--line);margin-top:14px;padding-top:12px">' + lastBox + "</div></div></section>";
}

// Fills in the notifications part once we know the server is ready. Stays hidden if it isn't.
export async function fillPushBox() {
  var box = document.getElementById("pushbox"); if (!box) return;
  try { await pushKey(); } catch (_) { box.hidden = true; lastBox = ""; return; }
  var st = await pushState().catch(function () { return "unsupported"; });
  var head = '<div class="small" style="font-weight:700;margin-bottom:4px">Notifications on this device</div>';
  var why = '<p class="small muted" style="margin:0 0 10px">A ping when crew say yes or maybe, a list runs out, someone signs, sends an invoice or start form, or a new enquiry comes in.</p>';
  if (st === "unsupported") box.innerHTML = head + '<p class="small muted" style="margin:0">' + (isIOS() && !isStandalone() ? "On iPhone, add Holdsy to your home screen first (above), then open it from there to turn these on." : "This browser can't do notifications. Try Chrome, Edge, or Safari on iPhone with Holdsy added to your home screen.") + "</p>";
  else if (st === "blocked") box.innerHTML = head + '<p class="small muted" style="margin:0">Notifications are blocked for Holdsy. Allow them in your ' + (isIOS() ? "iPhone Settings, under Notifications, then Holdsy" : "browser's site settings for holdsy.app") + ", then come back here.</p>";
  else if (st === "on") box.innerHTML = head + why + '<span class="chip ok">On</span> <div class="toolbar" style="margin:10px 0 0"><button class="btn btn-sm btn-line" data-act="push-test">Send a test</button><button class="btn btn-sm btn-ghost" data-act="push-off">Turn off</button></div>';
  else box.innerHTML = head + why + '<button class="btn btn-sm" data-act="push-on">Turn on notifications</button>';
  lastBox = box.innerHTML; box.hidden = false;
}
