// Holdsy help centre: articles + search. Shared by the in-app Help panel and /help.html.
// Keep in step with what's actually built.
export var HELP_CATS = ["Getting started", "Crew", "Jobs and asking", "Emails", "Team and account", "Privacy"];
export var ARTICLES = [
  { id: "start", cat: "Getting started", t: "Getting started in three steps", k: "begin setup new first how start welcome",
    b: "Holdsy asks your crew if they're free, chases anyone who goes quiet and books the first yes.\n1. **Add your crew.** Go to **Crew** and tap **Import from Excel** to drop in the list you already use, or **+ Add crew** to add people one by one.\n2. **Add a job.** Go to **Jobs** and tap **+ New job**. Add the dates, location and the roles you need, with a day rate for each.\n3. **Pick who to ask.** On the job, tap **+ Add people to ask** under each role and tick people in the order you'd ring them. Then tap **Start asking crew**.\nFrom then on Holdsy does the asking. Anything that needs you shows on **Today** under **Needs you**." },
  { id: "import", cat: "Crew", t: "Importing your crew list from Excel, Google Sheets or your phone", k: "import excel spreadsheet xlsx csv sheets google numbers upload file bulk list contacts vcf phone paste many",
    b: "Go to **Crew** and tap **Import from Excel** (or drop a file at the top of **+ Add crew**).\n1. Drop in your file, or tap to choose one. Holdsy reads Excel (.xlsx, .xls), CSV, Google Sheets or Numbers (download as .xlsx or .csv), and contacts exported from your phone (.vcf).\n2. Holdsy finds the right tab and columns itself. Title rows, separate first name and surname columns and rates like \"£650\" are all fine.\n3. Check the preview. People already on your list, duplicates and anyone without an email are skipped and listed so you can see why.\n4. Tap **Add crew**.\nYou can also type several people into the grid, or paste straight from a spreadsheet." },
  { id: "addcrew", cat: "Crew", t: "Adding, editing or removing a crew member", k: "add crew person freelancer edit change delete remove update details mobile rate notes",
    b: "Go to **Crew** and tap **+ Add crew**. Name and email are needed; mobile, role, town, day rate and notes are optional.\nTo change someone's details, tap their row in the crew list. To remove them, open them and tap **Delete**. This also takes them off any job lists.\nHoldsy asks crew by email, so everyone needs an email address for now." },
  { id: "noemail", cat: "Crew", t: "Crew who only have a mobile number", k: "no email phone only mobile text sms whatsapp number",
    b: "For now Holdsy asks crew by email, so each person needs an email address. Import skips anyone without one and tells you who.\nAsking by text and WhatsApp is on its way. Until then, add an email for anyone you want Holdsy to ask." },
  { id: "newjob", cat: "Jobs and asking", t: "Creating a job and its roles", k: "new job create shoot production roles positions day rate dates location notes",
    b: "Go to **Jobs** and tap **+ New job**.\n1. Give it a name, start and end dates, a location and any notes crew should see before saying yes (call time, parking, kit).\n2. Add the roles you need: the role name, how many people, and the day rate.\n3. Tap **Create job**. You'll land on the job page, ready to choose who to ask.\nYou can add more roles later with **+ Add a role**, or change a role with **Edit** next to it." },
  { id: "order", cat: "Jobs and asking", t: "Choosing who to ask, and in what order", k: "who ask order rank list priority first choice add people reorder arrows",
    b: "On the job page, tap **+ Add people to ask** under a role. People who do that role are shown first.\nTick people in the order you'd ring them; the number next to each shows their place in the queue. Tap **Add to list**.\nUse the **↑ ↓** arrows to change the order of anyone not asked yet, and **✕** to take them off." },
  { id: "howasks", cat: "Jobs and asking", t: "How Holdsy asks, chases and moves on", k: "how works asking chase reminder no reply timeout move on next person automatic settings hours",
    b: "When you tap **Start asking crew**, Holdsy emails the first person on each role's list within about a minute.\n• **Yes**: they're booked and get a confirmation email.\n• **No**: Holdsy asks the next person.\n• **No reply**: Holdsy chases them after 24 hours, and moves on after 48 hours.\n• **Maybe**: it comes to you on **Today** to decide.\nIf a role needs several people, Holdsy asks enough people at once to fill it. When it's full, anyone still waiting is told they're free.\nYou can change the chase and move-on times under **How Holdsy asks** when you create or edit a job." },
  { id: "crewsee", cat: "Jobs and asking", t: "What crew see and how they reply", k: "crew see reply page link email yes maybe no account login",
    b: "Crew get an email with the job, dates, location, rate and your notes. It has a link to a simple page where they tap **Yes**, **Maybe** or **No**.\nThey don't need an account or a password. With **Maybe** they can send you a message and suggest a different day rate.\nCrew only ever see the job they've been asked about." },
  { id: "maybe", cat: "Jobs and asking", t: "Handling \"maybe\" replies and rate requests", k: "maybe counter offer rate higher negotiate approve book pass needs you",
    b: "When someone says maybe, they show on **Today** under **Needs you** and on the job page, with their message and any rate they asked for.\n• Tap **Book them** to book them (at their rate, if they asked for one).\n• Tap **Pass** and Holdsy asks the next person." },
  { id: "runout", cat: "Jobs and asking", t: "When a list runs out", k: "run out empty nobody left list ran out no one available",
    b: "If everyone on a role's list has said no or not replied, the role shows on **Today** under **Needs you**, and your team gets an email.\nOpen the job, tap **+ Add people to ask** on that role and add more names. Holdsy carries on asking straight away." },
  { id: "askmanual", cat: "Jobs and asking", t: "Asking someone straight away, or asking again", k: "ask now again resend re-ask manual skip queue",
    b: "On a live job, tap **Ask now** next to anyone still waiting and Holdsy asks them straight away, without waiting their turn.\nIf someone didn't reply in time, tap **Ask again** next to them." },
  { id: "pause", cat: "Jobs and asking", t: "Pausing, editing or deleting a job", k: "pause stop edit change dates cancel delete remove job reopen done finished",
    b: "On the job page:\n• **Pause** stops new asks and chases. Tap **Start asking crew** to carry on.\n• **Edit** changes the name, dates, location, notes and asking settings.\n• **Delete** (inside Edit) removes the job and its lists. Crew aren't told, so let anyone booked know yourself.\nJobs move to **Done** automatically the day after they end." },
  { id: "crewemail", cat: "Emails", t: "A crew member says they didn't get the email", k: "didn't get email not received spam junk missing crew email not arriving",
    b: "1. Check their email address is right: tap them in **Crew**.\n2. Ask them to look in spam, junk or promotions. Holdsy's emails come from an address ending in **mail.holdsy.app**.\n3. Ask them to add that address to their contacts so future emails land in their inbox.\n4. On the job, tap **Ask again** next to them to resend.\nIf it still doesn't arrive, message us from the bottom of this panel." },
  { id: "myemail", cat: "Emails", t: "I didn't get my sign-up or password email", k: "sign up confirm verification password reset forgot login can't sign in",
    b: "Check spam or junk for an email from Holdsy. It can take a couple of minutes.\nForgotten your password? On the sign-in screen tap **Forgotten your password?** and we'll email you a link.\nStill nothing? Email hello@mobbr.co." },
  { id: "replies", cat: "Emails", t: "Where replies to Holdsy emails go", k: "reply to email inbox replies go where settings",
    b: "If crew reply to a Holdsy email, it goes to your company's **Replies go to** address. The owner can change it in **Settings**.\nYes, maybe and no answers should go through the link in the email, so Holdsy can update the job for you." },
  { id: "team", cat: "Team and account", t: "Inviting your team", k: "invite team colleague add user login seat member booker owner remove",
    b: "Go to **Team** and tap **+ Invite someone** (owner only). They get an email with a link that lasts 14 days, and they sign up with that email address.\nEveryone on the team shares the same crew list and jobs.\nTeam logins: **Solo PM** is just you, **Production company** is up to 5 (invites waiting count), **Studio** is unlimited. The owner can remove people or cancel invites from the Team page." },
  { id: "plans", cat: "Team and account", t: "Plans, the free trial and switching plan", k: "plan price cost trial free pay payment billing upgrade downgrade switch solo production studio checkout invoice",
    b: "• **Solo PM**: £49 a month, 1 login.\n• **Production company**: £129 a month, up to 5 logins.\n• **Studio**: from £349 a month, unlimited logins, set up with our team.\nYou pick Solo or Production when you sign up and get 14 days free, with no card needed. During your trial the owner can switch between them in **Settings**.\nOnline payment is coming soon, and nobody is charged during the trial. Questions about billing: hello@mobbr.co." },
  { id: "settings", cat: "Team and account", t: "Changing your company name, currency or time zone", k: "settings company name currency pounds dollars euros time zone change",
    b: "Go to **Settings** (owner only). Change the company name (crew see this), the **Replies go to** email, currency (£, $ or €) and time zone, then tap **Save**." },
  { id: "glance", cat: "Team and account", t: "Reading the \"At a glance\" charts", k: "charts dashboard overview stats graph donut at a glance report spend numbers",
    b: "On **Today**, scroll down to **At a glance** and choose **This month**, **3 months** or **This year**.\n• **Crew on upcoming jobs**: how many places are booked, waiting on a reply, maybe, still to ask, or have nobody left to ask.\n• **Jobs by month** and **Crew spend by month** (booked day rates × days).\n• **Roles filled**, **typical time to a yes** and **crew who replied**.\n• **Most booked** crew and the roles that are **hardest to fill**." },
  { id: "privacy", cat: "Privacy", t: "Who can see your data", k: "privacy data gdpr secure security who see access delete account export",
    b: "Only your own team can see your company's crew list and jobs. Crew only see the job they're asked about, through their own private link.\nTo get a copy of your data, delete your account or ask about privacy, email hello@mobbr.co. Read more in our privacy policy at holdsy.app/privacy.html." },
  { id: "soon", cat: "Getting started", t: "What's coming next", k: "coming soon roadmap feature request holds start forms contracts whatsapp text call out templates invoices cv",
    b: "On the way: asking crew by text and WhatsApp, a holds board (1st and 2nd holds), start forms, your own contracts and deal memos signed on a phone, urgent call-outs, message templates, a CV reader, crew invoices and payment runs.\nWant something sooner? Tell us using **Message us** at the bottom of this panel." }
];
var SYN = { excel: "import spreadsheet", xls: "import", spreadsheet: "import", upload: "import", csv: "import", contacts: "import vcf", text: "sms whatsapp", sms: "text", whatsapp: "text", price: "plan", pay: "plan billing", money: "plan", cost: "plan", login: "sign password", password: "sign", invite: "team", colleague: "team", chase: "reminder", remind: "chase", spam: "email", email: "emails", gdpr: "privacy", delete: "remove", cancel: "pause delete" };
function words(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9£€$ ]+/g, " ").split(/\s+/).filter(function (w) { return w.length > 1; }); }
export function searchHelp(q) {
  var ws = words(q); if (!ws.length) return [];
  var all = ws.slice(); ws.forEach(function (w) { if (SYN[w]) all = all.concat(SYN[w].split(" ")); });
  return ARTICLES.map(function (a) {
    var T = a.t.toLowerCase(), K = a.k, B = a.b.toLowerCase(), sc = 0;
    all.forEach(function (w, i) { var wt = i < ws.length ? 1 : 0.5, stem = w.length > 4 ? w.slice(0, w.length - 1) : w;
      if (T.indexOf(stem) > -1) sc += 5 * wt; if ((" " + K + " ").indexOf(" " + stem) > -1) sc += 4 * wt; if (B.indexOf(stem) > -1) sc += 1 * wt; });
    if (T.indexOf(String(q).toLowerCase().trim()) > -1) sc += 6;
    return { a: a, s: sc };
  }).filter(function (x) { return x.s >= 2; }).sort(function (x, y) { return y.s - x.s; }).map(function (x) { return x.a; }).slice(0, 8);
}
export function helpMd(t) {
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  return esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").split("\n").map(function (l) {
    var m = l.match(/^(\d+)\. (.*)$/); if (m) return '<p class="hl-n"><span>' + m[1] + "</span>" + m[2] + "</p>";
    if (/^• /.test(l)) return '<p class="hl-b">' + l.slice(2) + "</p>";
    return "<p>" + l + "</p>";
  }).join("");
}
