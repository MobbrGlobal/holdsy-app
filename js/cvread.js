import { isUS } from "/js/sb.js";
// Read a crew CV in the browser and pick out the details a production company needs.
// No AI and nothing leaves the device: pdf.js / mammoth pull the text, then plain rules find the fields.

function loadScript(src) { return new Promise(function (ok, no) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }

// PDF (first 8 pages) or .docx to plain text. Other files give "".
export async function cvToText(file) {
  var name = file.name.toLowerCase(), buf = await file.arrayBuffer();
  if (name.endsWith(".pdf")) {
    var pdfjs = await import("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.min.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs";
    var doc = await pdfjs.getDocument({ data: buf }).promise, out = [];
    for (var i = 1; i <= Math.min(doc.numPages, 8); i++) {
      var pg = await doc.getPage(i), tc = await pg.getTextContent(), line = "", lastY = null, lines = [];
      tc.items.forEach(function (t) { var y = t.transform ? Math.round(t.transform[5]) : null; if (lastY !== null && y !== null && Math.abs(y - lastY) > 2) { lines.push(line); line = ""; } line += (line && !/\s$/.test(line) ? " " : "") + t.str; lastY = y; });
      lines.push(line); out.push(lines.join("\n"));
    }
    return out.join("\n");
  }
  if (name.endsWith(".docx")) {
    if (!window.mammoth) await loadScript("https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js");
    var res = await window.mammoth.extractRawText({ arrayBuffer: buf }); return res.value || "";
  }
  return "";
}

// Other ways people write each role. The key must be one of the app's ROLES.
var ROLE_ALIASES = {
  "Producer": ["producer", "line producer", "series producer", "executive producer"],
  "Production Manager": ["production manager", "prod manager", "unit production manager", "upm"],
  "Production Coordinator": ["production coordinator", "production co-ordinator", "production assistant"],
  "Director": ["director", "self-shooting director", "shooting director"],
  "1st AD": ["1st ad", "first ad", "1st assistant director", "first assistant director"],
  "2nd AD": ["2nd ad", "second ad", "2nd assistant director", "second assistant director"],
  "DoP": ["dop", "d.o.p", "director of photography", "cinematographer", "lighting camera", "lighting cameraman", "lighting camerawoman"],
  "Camera Operator": ["camera operator", "camera op", "cameraman", "camerawoman", "shooter", "videographer"],
  "1st AC": ["1st ac", "first ac", "focus puller", "1st assistant camera", "first assistant camera"],
  "2nd AC": ["2nd ac", "second ac", "clapper loader", "2nd assistant camera", "camera assistant", "camera trainee"],
  "DIT": ["dit", "digital imaging technician", "data wrangler", "data manager"],
  "Gaffer": ["gaffer", "lighting director", "chief lighting technician"],
  "Best Boy": ["best boy", "best person"],
  "Spark": ["spark", "electrician", "lighting technician", "lighting assistant"],
  "Grip": ["grip", "key grip", "dolly grip"],
  "Sound Recordist": ["sound recordist", "sound mixer", "production sound mixer", "location sound", "sound engineer"],
  "Boom Op": ["boom op", "boom operator", "sound assistant", "2nd sound"],
  "Art Director": ["art director", "production designer", "set designer"],
  "Props": ["props", "prop master", "props master", "prop maker", "set dresser"],
  "Hair & Make-up": ["hair and make-up", "hair & make-up", "hair and makeup", "hair & makeup", "make-up artist", "makeup artist", "mua", "hmu"],
  "Stylist": ["stylist", "fashion stylist", "food stylist"],
  "Wardrobe": ["wardrobe", "costume designer", "costume supervisor", "costume assistant"],
  "Runner": ["runner", "production runner", "floor runner", "office runner"],
  "Driver": ["driver", "unit driver", "minibus driver"],
  "Editor": ["editor", "video editor", "offline editor", "online editor", "assistant editor"],
  "Colourist": ["colourist", "colorist", "colour grader", "grader"],
  "Photographer": ["photographer", "stills photographer", "unit stills"],
  "Drone Operator": ["drone operator", "drone pilot", "uav pilot", "aerial camera"],
  "Steadicam Operator": ["steadicam operator", "steadicam op", "steadicam"],
  "Location Manager": ["location manager", "location scout", "locations manager", "unit manager"],
  "Floor Manager": ["floor manager", "studio floor manager"],
  "Vision Mixer": ["vision mixer", "vision switcher"],
  "Script Supervisor": ["script supervisor", "continuity supervisor"],
  "Researcher": ["researcher", "shooting researcher", "development researcher"],
  "Stage Manager": ["stage manager", "company stage manager", "csm"],
  "Deputy Stage Manager": ["deputy stage manager", "dsm"],
  "Assistant Stage Manager": ["assistant stage manager", "asm"],
  "Company Manager": ["company manager"],
  "Production Electrician": ["production electrician", "chief lx", "head of lx", "chief electrician"],
  "Lighting Designer": ["lighting designer", "associate lighting designer"],
  "Lighting Programmer": ["lighting programmer", "lx programmer", "lx operator", "lighting operator", "lx op"],
  "Sound Designer": ["sound designer", "associate sound designer"],
  "Sound No.1": ["sound no.1", "sound no 1", "sound number one", "no.1 sound", "head of sound"],
  "Stage Crew": ["stage crew", "stage technician", "stagehand", "dayman", "dayperson"],
  "Flys": ["flys", "flyman", "fly operator", "flies"],
  "Costume Supervisor": ["costume supervisor", "wardrobe supervisor", "wardrobe mistress", "wardrobe master"],
  "Dresser (wardrobe)": ["show dresser", "theatre dresser", "wardrobe dresser", "wardrobe assistant"],
  "Wigs": ["wigs", "wigs supervisor", "wig supervisor", "wigs and make-up"]
};

// Kit, software and tickets worth noting. [label, pattern]
var SKILLS = [
  ["ARRI Alexa", /\balexa\b/], ["ARRI Amira", /\bamira\b/], ["Sony Venice", /\bvenice\b/], ["Sony FX9", /\bfx[- ]?9\b/], ["Sony FX6", /\bfx[- ]?6\b/], ["Sony FX3", /\bfx[- ]?3\b/], ["Sony FS7", /\bfs[- ]?7\b/],
  ["RED", /\bred (?:komodo|raptor|v-raptor|monstro|helium|gemini|dragon)\b|\bkomodo\b/], ["Canon C300", /\bc[- ]?300\b/], ["Canon C70", /\bc[- ]?70\b/], ["Blackmagic", /\bblackmagic\b|\bbmpcc\b|\bursa\b/],
  ["Steadicam", /\bsteadicam\b/], ["Gimbal (Ronin)", /\bronin\b|\bgimbal\b/], ["Drone", /\bdrone\b|\buav\b|\bdji (?:mavic|inspire|mini|air|avata|matrice|fpv)\b/], ["Easyrig", /\beasyrig\b/],
  ["DaVinci Resolve", /\bdavinci\b|\bresolve\b/], ["Avid", /\bavid\b|\bmedia composer\b/], ["Premiere Pro", /\bpremiere\b/], ["Final Cut", /\bfinal cut\b|\bfcpx\b/], ["After Effects", /\bafter effects\b/],
  ["Sound Devices", /\bsound devices\b|\bmixpre\b|\b8-?series\b/], ["Zaxcom", /\bzaxcom\b/], ["Radio mics", /\bradio mics?\b|\blav(?:alier)?s?\b/],
  ["Own kit", /\bown kit\b|\bown equipment\b|\bkit available\b|\bfull kit\b/], ["Driving licence", /\b(?:clean|full) (?:uk |full |clean )?driving licen[cs]e\b/],
  ["Own vehicle", /\bown (?:car|van|vehicle|transport)\b/], ["First aid", /\bfirst aid\b/], ["IPAF", /\bipaf\b/], ["PASMA", /\bpasma\b/], ["CSCS", /\bcscs\b/],
  ["BS7909", /\bbs ?7909\b/], ["CAA / GVC drone licence", /\bgvc\b|\bcaa\b|\bpfco\b|\ba2 ?c ?of ?c\b/], ["DBS checked", /\bdbs\b/], ["Bectu member", /\bbectu\b/],
  ["Live / multicam", /\bmulti-?cam(?:era)?\b|\blive broadcast\b|\bob\b/], ["Underwater", /\bunderwater\b/]
];

// UK places production people usually give as their base. Longest first so "Newcastle upon Tyne" beats "Newcastle".
var PLACES = ["Newcastle upon Tyne", "Milton Keynes", "Stoke-on-Trent", "Kingston upon Hull", "St Albans", "Tunbridge Wells", "Hebden Bridge",
  "London", "Manchester", "Salford", "Liverpool", "Leeds", "Bradford", "Sheffield", "York", "Harrogate", "Hull", "Newcastle", "Gateshead", "Sunderland", "Durham", "Middlesbrough",
  "Birmingham", "Coventry", "Wolverhampton", "Nottingham", "Leicester", "Derby", "Bristol", "Bath", "Cardiff", "Swansea", "Newport", "Glasgow", "Edinburgh", "Aberdeen", "Dundee",
  "Belfast", "Derry", "Brighton", "Southampton", "Portsmouth", "Bournemouth", "Plymouth", "Exeter", "Cornwall", "Oxford", "Cambridge", "Norwich", "Ipswich", "Reading", "Guildford",
  "Watford", "Luton", "Preston", "Blackpool", "Lancaster", "Chester", "Stockport", "Bolton", "Wigan", "Warrington", "Huddersfield", "Wakefield", "Halifax", "Doncaster", "Lincoln",
  "Northampton", "Peterborough", "Gloucester", "Cheltenham", "Worcester", "Hereford", "Shrewsbury", "Carlisle", "Kendal", "Inverness", "Stirling", "Dublin"];

function esc(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
function hasWord(hay, w) { return new RegExp("(^|[^a-z0-9])" + esc(w) + "([^a-z0-9]|$)").test(hay); }

// Pull the useful bits out of CV text. roles = the app's role names. Returns only what it found.
export function parseCv(text, roles) {
  var raw = String(text || "").replace(/\r/g, "");
  if (raw.trim().length < 20) return null;
  var low = raw.toLowerCase(), head = low.slice(0, 1500), out = {};

  var em = raw.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i); if (em) out.email = em[0].toLowerCase();
  var ph = raw.match(/(?:\+44\s?\(?0?\)?\s?7\d{3}|\(?07\d{3}\)?)[\s-]?\d{3}[\s-]?\d{3}/); if (ph) out.phone = ph[0].replace(/[()]/g, "").replace(/\s+/g, " ").trim();

  // Name: the first short line made of 2-4 capitalised words, before anything that looks like contact details.
  var lines = raw.split("\n").map(function (l) { return l.trim(); }).filter(Boolean).slice(0, 12);
  for (var i = 0; i < lines.length; i++) {
    var l = lines[i].replace(/\b(curriculum vitae|cv|resume|résumé)\b/ig, "").replace(/[|•·–—-].*$/, "").trim();
    if (/@|\d|www\.|http/i.test(l)) continue;
    if (/^([A-Z][a-zA-Z'’-]+|[A-Z]{2,})(\s+([A-Z][a-zA-Z'’-]+|[A-Z]{2,})){1,3}$/.test(l) && l.length <= 40) {
      var wl = l.toLowerCase();
      if (!Object.keys(ROLE_ALIASES).some(function (k) { return ROLE_ALIASES[k].some(function (a) { return wl === a; }); })) { out.name = l.split(/\s+/).map(function (w) { return w.length > 2 && w === w.toUpperCase() ? w[0] + w.slice(1).toLowerCase() : w; }).join(" "); break; }
    }
  }

  // Role: the one named nearest the top wins, then the one named most often.
  var best = null;
  (roles || Object.keys(ROLE_ALIASES)).forEach(function (r) {
    var al = (ROLE_ALIASES[r] || [r.toLowerCase()]).concat([r.toLowerCase()]), pos = -1, n = 0;
    al.forEach(function (a) { var re = new RegExp("(^|[^a-z0-9])" + esc(a) + "([^a-z0-9]|$)", "g"), m; while ((m = re.exec(low))) { n++; if (pos < 0 || m.index < pos) pos = m.index; } });
    if (!n) return;
    var score = (pos < 300 ? 100 : pos < 1500 ? 40 : 0) + n * 5 + (al.some(function (a) { return a.length > 6 && hasWord(head, a); }) ? 10 : 0);
    if (!best || score > best.score) best = { role: r, score: score };
  });
  if (best) out.role = best.role;

  // Town: "based in X" first, then a known place near the top.
  var based = raw.match(/\b(?:based in|living in|lives in|location:?|located in)\s+([A-Z][a-zA-Z'-]+(?:[ -][A-Z][a-zA-Z'-]+)?)/);
  if (based) out.town = based[1];
  else { var hit = PLACES.find(function (p) { return hasWord(head, p.toLowerCase()); }); if (hit) out.town = hit; }

  // Day rate written as £350 a day / £350 per day / day rate £350.
  var rate = low.match(/(?:day rate|daily rate)[^£\d]{0,12}£\s?(\d{2,4})/) || low.match(/£\s?(\d{2,4})\s?(?:\+\s?vat\s?)?(?:per|a|\/)\s?day/);
  // US accounts: $650 a day / day rate $650 too.
  if (!rate && isUS()) rate = low.match(/(?:day rate|daily rate)[^$\d]{0,12}\$\s?(\d{2,4})/) || low.match(/\$\s?(\d{2,4})\s?(?:per|a|\/)\s?day/);
  if (rate && +rate[1] >= 50 && +rate[1] <= 5000) out.day_rate = +rate[1];

  var yrs = low.match(/(\d{1,2})\+?\s*(?:years|yrs)(?:'|’)?\s*(?:of\s+)?(?:industry\s+|professional\s+)?experience/) || low.match(/over\s+(\d{1,2})\s+years/);
  if (yrs && +yrs[1] < 50) out.years = +yrs[1];

  var sk = SKILLS.filter(function (s) { return s[1].test(low); }).map(function (s) { return s[0]; });
  if (sk.length) out.skills = sk.slice(0, 12);

  var urls = raw.match(/\b(?:https?:\/\/)?(?:www\.)?(?:vimeo\.com|youtube\.com|youtu\.be|imdb\.com|linkedin\.com\/in)\/[^\s,)]+/ig);
  if (urls) out.links = urls.slice(0, 3);

  return Object.keys(out).length ? out : null;
}

// One line for the crew notes, e.g. "From CV: 8 years' experience · Kit: Sony FX9, Steadicam · Showreel: vimeo.com/…"
export function cvNote(p) {
  if (!p) return "";
  var parts = [];
  if (p.years) parts.push(p.years + " years' experience");
  if (p.skills && p.skills.length) parts.push("Kit and skills: " + p.skills.join(", "));
  if (p.links && p.links.length) parts.push("Links: " + p.links.join(" "));
  return parts.length ? "From CV: " + parts.join(" · ") : "";
}
