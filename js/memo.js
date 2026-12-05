// Deal memo / contract signing page: no login. ?t= is the memo's private link.
import { sb, esc, first, friendly, countryFromToken, w, locale } from "/js/sb.js";

var box = document.getElementById("r");
var token = new URLSearchParams(location.search).get("t") || "";
var D = null;

function msg(title, text) {
  box.innerHTML = '<div class="brand"><i></i>holdsy</div><h1 class="d up" style="font-size:24px;margin:10px 0 6px">' + esc(title) + '</h1><p class="muted">' + text + "</p>";
}
function para(t) { return esc(t || "").replace(/\n/g, "<br>"); }
function when(t) { return t ? new Date(t).toLocaleString(locale(), { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }) : ""; }

async function fileLink() {
  var p = await sb.rpc("memo_file_path", { p_token: token });
  if (p.error || !p.data) return null;
  var u = await sb.storage.from("docs").createSignedUrl(p.data, 600);
  return u.error ? null : u.data.signedUrl;
}

function draw() {
  var d = D, signed = d.status === "signed";
  box.innerHTML = '<div class="brand noprint"><i></i>holdsy</div>' +
    (d.logo ? '<img src="' + esc(d.logo) + '" alt="" style="max-height:44px;max-width:160px;margin-bottom:10px">' : "") +
    '<div class="small muted" style="font-weight:800">' + esc(d.company) + "</div>" +
    '<h1 class="d up" style="font-size:24px;margin:8px 0 12px">' + esc(d.title) + "</h1>" +
    '<div class="memo-body">' + para(d.body) + "</div>" +
    (d.has_file ? '<p><button class="btn btn-line btn-sm noprint" id="pdf">Open the attached document</button></p>' : "") +
    (signed ? '<div class="memo-sig"><div class="small muted">Signed electronically by</div><div class="memo-name">' + esc(d.signed_name) + '</div><div class="small">' + esc(when(d.signed_at)) + '</div><div class="small muted" style="word-break:break-all;margin-top:6px">Fingerprint: ' + esc(d.sign_hash) + "</div></div>" +
      '<p class="noprint"><button class="btn btn-line" onclick="window.print()">Print or save as PDF</button></p>'
    : d.status === "declined" ? '<div class="note">You said you had a question, so this hasn\'t been signed. ' + esc(d.company) + " will be in touch.</div>"
    : d.status === "void" ? '<div class="note">This has been withdrawn by ' + esc(d.company) + ". Nothing more you need to do.</div>"
    : '<form id="sg" class="noprint" style="margin-top:18px" novalidate><label>Type your full name to sign<input name="nm" autocomplete="name" placeholder="' + esc(d.crew_name || "") + '"></label>' +
      '<label class="inline"><input type="checkbox" name="ok"> I\'ve read this and agree to it. I understand typing my name is my electronic signature.</label>' +
      '<p class="err" id="perr"></p><button class="btn" style="width:100%">Sign</button>' +
      '<p style="text-align:center;margin:10px 0 0"><button type="button" class="link" id="q">Something not right? Don\'t sign, tell them</button></p></form>') +
    '<p class="small muted noprint" style="margin-top:16px">This is between you and ' + esc(d.company) + ". Holdsy records when and how it was signed but doesn't check what it says. <a class=\"link\" href=\"/privacy.html\">Privacy</a></p>";
  var pb = document.getElementById("pdf");
  if (pb) pb.addEventListener("click", async function () { pb.disabled = true; var u = await fileLink(); pb.disabled = false; if (u) window.open(u, "_blank", "noopener"); else pb.textContent = "Couldn't open it, try again"; });
  var f = document.getElementById("sg");
  if (f) {
    f.addEventListener("submit", async function (e) {
      e.preventDefault(); var err = document.getElementById("perr"), b = f.querySelector(".btn");
      if (f.elements.nm.value.trim().length < 3) { err.textContent = "Type your full name to sign."; return; }
      if (!f.elements.ok.checked) { err.textContent = "Tick the box to agree."; return; }
      b.disabled = true; b.textContent = "Signing…";
      try {
        var r = await sb.rpc("memo_sign", { p_token: token, p_name: f.elements.nm.value.trim(), p_agree: true, p_agent: navigator.userAgent.slice(0, 300) });
        if (r.error) throw r.error;
        var g = await sb.rpc("memo_get", { p_token: token }); if (g.data && g.data.ok) D = g.data; draw(); window.scrollTo(0, 0);
      } catch (x) { err.textContent = friendly(x); b.disabled = false; b.textContent = "Sign"; }
    });
    document.getElementById("q").addEventListener("click", async function () {
      var note = prompt("What's not right? This goes to " + D.company + ".");
      if (note === null) return;
      var r = await sb.rpc("memo_decline", { p_token: token, p_note: note });
      if (!r.error) { D.status = "declined"; draw(); }
    });
  }
}

(async function () {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return msg("Link not recognised", "This link doesn't look right. Use the link from your email.");
  try {
    var cc = countryFromToken(token); var r = await sb.rpc("memo_get", { p_token: token }); await cc;
    if (r.error) throw r.error;
    if (!r.data || !r.data.ok) return msg("Link not recognised", "This link doesn't work any more. Reply to the email you were sent.");
    D = r.data; document.title = D.title + " · " + D.company; draw();
  } catch (x) { msg("Something went wrong", esc(friendly(x)) + " Try again in a minute."); }
})();
