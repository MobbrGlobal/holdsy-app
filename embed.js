/* Holdsy website embed. Paste on your site:
   <script src="https://holdsy.app/embed.js" data-holdsy-form="YOUR-KEY" async></script>   (enquiry form)
   <script src="https://holdsy.app/embed.js" data-holdsy-jobs="YOUR-KEY" async></script>   (open crew roles)
   Optional: data-accent="#1C3019" */
(function () {
  var scripts = document.querySelectorAll("script[data-holdsy-form],script[data-holdsy-jobs]");
  var here = new URL(location.href), track = { page: location.href.split("#")[0].slice(0, 300), referrer: (document.referrer || "").slice(0, 300) };
  ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach(function (k) { var v = here.searchParams.get(k); if (v) track[k] = v.slice(0, 120); });
  try { var first = JSON.parse(sessionStorage.getItem("holdsy-first") || "null"); if (first) { if (!track.utm_source && first.utm_source) track.utm_source = first.utm_source; if (first.referrer && (!track.referrer || new URL(track.referrer).host === location.host)) track.referrer = first.referrer; } else sessionStorage.setItem("holdsy-first", JSON.stringify(track)); } catch (e) { /* storage off */ }
  [].forEach.call(scripts, function (s) {
    if (s.getAttribute("data-holdsy-done")) return; s.setAttribute("data-holdsy-done", "1");
    var isForm = s.hasAttribute("data-holdsy-form"), key = s.getAttribute(isForm ? "data-holdsy-form" : "data-holdsy-jobs") || "";
    var src = new URL(isForm ? "https://holdsy.app/enquire.html" : "https://holdsy.app/jobs.html");
    src.searchParams.set(isForm ? "k" : "c", key); src.searchParams.set("embed", "1");
    if (isForm) Object.keys(track).forEach(function (k) { src.searchParams.set(k === "page" ? "src_page" : k === "referrer" ? "src_ref" : k, track[k]); });
    var f = document.createElement("iframe");
    f.src = src.toString(); f.title = isForm ? "Enquiry form" : "Open roles"; f.loading = "lazy";
    f.style.cssText = "width:100%;border:0;min-height:520px;display:block;background:transparent;color-scheme:normal";
    f.setAttribute("allow", "clipboard-write");
    s.parentNode.insertBefore(f, s.nextSibling);
    window.addEventListener("message", function (e) {
      if (e.origin !== "https://holdsy.app" || e.source !== f.contentWindow || !e.data || e.data.holdsy !== "height") return;
      f.style.height = Math.max(200, Math.min(6000, +e.data.h || 0)) + "px"; f.style.minHeight = "0";
    });
  });
})();
