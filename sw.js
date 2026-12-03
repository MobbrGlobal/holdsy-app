// Holdsy service worker: makes the team app installable, shows an offline screen, and shows push notifications.
// It deliberately caches almost nothing. Holdsy's data is live, and crew pages (reply, start form, invoice...) hold
// private links, so those requests are never touched here: the browser handles them as normal.
var VERSION = "holdsy-sw-3";
var SHELL = ["/offline.html", "/icons/holdsy-192.png", "/icons/badge-96.png", "/favicon.svg"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Only the team app gets the offline screen. Everything else goes straight to the network.
  if (req.mode === "navigate" && (url.pathname === "/app.html" || url.pathname === "/app")) {
    e.respondWith(fetch(req).catch(function () { return caches.match("/offline.html"); }));
    return;
  }
  if (SHELL.indexOf(url.pathname) > -1 && url.search === "") {
    e.respondWith(caches.match(req).then(function (hit) { return hit || fetch(req); }));
  }
});

/* ---------- push notifications ---------- */
self.addEventListener("push", function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : "" }; }
  var title = d.title || "Holdsy";
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || "Something happened in Holdsy.",
    icon: "/icons/holdsy-192.png",
    badge: "/icons/badge-96.png",
    tag: d.tag || undefined,
    renotify: !!d.tag,
    timestamp: d.ts ? Date.parse(d.ts) : Date.now(),
    data: { url: d.url || "/app.html#today" }
  }));
});

self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var target = new URL((e.notification.data && e.notification.data.url) || "/app.html#today", self.location.origin);
  if (target.origin !== self.location.origin) target = new URL("/app.html#today", self.location.origin);
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      var c = list[i], u = new URL(c.url);
      if (u.pathname === "/app.html" || u.pathname === "/app") {
        return c.focus().then(function (fc) { return (fc || c).navigate ? (fc || c).navigate(target.href) : null; }).catch(function () { return self.clients.openWindow(target.href); });
      }
    }
    return self.clients.openWindow(target.href);
  }));
});
