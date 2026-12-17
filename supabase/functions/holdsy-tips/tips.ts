// Holdsy trial tips: the onboarding emails from Kieran during a free trial. Kept apart from
// holdsy-mailer so crew emails never depend on this code. Same look as the crew emails.
export type Tip = { id: number; kind: string; to_email: string; to_name: string | null; data: Record<string, any> };
export type Rendered = { subject: string; html: string; text: string; fromName: string };
const ADDRESS = "Holdsy is run by Mobbr Ltd, 23 Broome Way, Huntington, York, YO32 9RL";

export function esc(v: unknown): string {
  return String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function longDate(v: unknown): string { const t = new Date(String(v ?? "")); return isNaN(t.getTime()) ? "the day your trial ends" : t.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/London" }); }
function planName(p: unknown): string { return p === "freelancer" ? "Freelancer" : p === "solo" ? "Solo PM" : p === "studio" ? "Studio" : "Production company"; }
function first(name: unknown): string { return String(name ?? "").trim().split(/\s+/)[0] || "there"; }
function shell(company: string, subject: string, preview: string, why: string, body: string, appUrl: string): string {
  const pad = "&#847;&zwnj;&nbsp;".repeat(40);
  return `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#F6F6F3;font-family:Inter,'Helvetica Neue',Arial,sans-serif;color:#101010">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preview)}${pad}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F6F3;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background:#FFFFFF;border:1px solid #E6E6E0;border-radius:14px">
<tr><td style="padding:24px 28px 4px;font-size:16px;font-weight:800;letter-spacing:-.01em">${esc(company)}</td></tr>
<tr><td style="padding:8px 28px 28px;font-size:15px;line-height:1.6">${body}</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px"><tr><td style="padding:16px 8px 0;font-size:12px;line-height:1.6;color:#6B6B65">
${esc(why)}<br>Sent with <a href="${esc(appUrl)}" style="color:#6B6B65">Holdsy</a>. ${esc(ADDRESS)}.
</td></tr></table>
</td></tr></table></body></html>`;
}
function button(href: string, label: string): string {
  return `<p style="margin:22px 0 6px"><a href="${esc(href)}" style="display:inline-block;background:#101010;color:#FFFFFF;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:10px">${esc(label)}</a></p>
<p style="margin:8px 0 0;font-size:12px;color:#6B6B65">Or copy this link: <a href="${esc(href)}" style="color:#6B6B65;word-break:break-all">${esc(href)}</a></p>`;
}

// Freelancer plan (17 Dec 2026): trial emails about clients, quotes and invoices, not booking crew.
const XMAS_END = Date.parse("2027-01-09T00:00:00Z");
function xmasFl(price: string): string {
  if (Date.now() >= XMAS_END) return "";
  const sym = price.charAt(0);
  const m = sym === "$" ? ["$19", "$190"] : sym === "€" ? ["€17", "€175"] : ["£15", "£150"];
  return ` Pick it by 8 January and it's ${m[0]} a month for your first 12 months, or ${m[1]} for your first year.`;
}
function freelancerPart(o: Tip, d: Record<string, any>, app: string, settings: string): { subject: string; preview: string; paras: string[]; cta: string; ctaLabel: string } {
  const jobs = +d.jobs_n || 0, clients = +d.clients_n || 0, quotes = +d.quotes_n || 0, accepted = +d.accepted_n || 0, invoices = +d.invoices_n || 0, paid = +d.paid_n || 0;
  const price = String(d.price || "");
  const n = (x: number, one: string, many = one + "s") => `${x} ${x === 1 ? one : many}`;
  const stats = `${n(jobs, "job")}, ${n(clients, "client")}, ${n(quotes, "quote")} sent${accepted ? ` (${accepted} accepted)` : ""} and ${n(invoices, "invoice")} out${paid ? `, ${paid} paid` : ""}.`;
  const clientsUrl = app.replace("#today", "#clients");
  if (o.kind === "trial_d1") {
    if (!jobs) return { subject: "Add your next job to Holdsy", preview: "Pick the type of job and Holdsy starts it with the right checklist.",
      paras: ["Kieran here. Thanks for trying Holdsy.", "The quickest way to see it working is to add your next job. Pick the type (UGC, studio shoot, photo shoot, brand film and so on) and Holdsy starts it with a checklist from brief to paid: usage rights for UGC, studio hire for a studio day, and the rest.", "Tick things off as you go and the bar on the job fills up until it's done."],
      cta: app, ctaLabel: "Add a job" };
    if (!quotes) return { subject: "Send your first quote from Holdsy", preview: "Your client signs it from a link. Then you invoice straight from it.",
      paras: ["Kieran here. Your job's in, so here's the bit that saves the most time: quotes.", "Add your client, send a quote with your line items and VAT, and they accept it with a signature from a link. When the work's done, you invoice from the accepted quote in one tap, and they can pay by card or bank transfer."],
      cta: clientsUrl, ctaLabel: "Send a quote" };
    return { subject: "You're up and running", preview: "One tip: put your enquiry form link in your bio.",
      paras: ["Kieran here. You've sent your first quote, which is the hard bit done.", "One tip: copy your enquiry form link (Clients, then Get enquiries in) into your Instagram bio, your website and your email signature. New enquiries land straight in Holdsy, with where they found you."],
      cta: clientsUrl, ctaLabel: "Get my enquiry link" };
  }
  if (o.kind === "trial_d3") {
    if (!quotes) return { subject: "Try it on yourself (two minutes)", preview: "Send yourself a quote and see exactly what your clients get.",
      paras: ["Kieran here. The best way to get a feel for Holdsy is to be the client for a minute.", "Add yourself as a client with your own email, send yourself a quote, accept it on your phone, then turn it into an invoice. You'll see exactly what your clients see."],
      cta: clientsUrl, ctaLabel: "Try it on myself" };
    return { subject: "Three things freelancers miss in their first week", preview: "Client sign-off on cuts, card payments and your money at a glance.",
      paras: [`Kieran here. You've sent ${n(quotes, "quote")}${accepted ? ` and ${accepted} ${accepted === 1 ? "has" : "have"} been accepted` : ""}, so here are three things that save the most time after that:`,
        "1. Post each cut on the job (a Frame.io, Vimeo or Drive link). Your client approves it or asks for changes from their link, so feedback stops getting lost in email.",
        "2. Turn on card payments in Settings and clients can pay your invoice there and then. It marks itself paid.",
        "3. The top of Today shows what's been paid this month, what you're owed and what's out on quotes."],
      cta: app, ctaLabel: "Open Holdsy" };
  }
  if (o.kind === "trial_d10") {
    const when = longDate(d.trial_ends_at);
    return { subject: `${d.days_left || 4} days left of your free trial`,
      preview: d.has_card ? `Your plan starts on ${when}. Nothing to do if you're happy.` : `Your trial ends on ${when}. Pick a plan to keep going.`,
      paras: ["Kieran here. Your free trial has a few days left, so here's where you're at:", stats,
        d.has_card
          ? `On ${when} your Freelancer plan starts at ${price} a month. You don't need to do anything to keep going.`
          : `Your trial ends on ${when}. To keep your quotes, invoices and client links working after that, pick a plan in Settings. Freelancer is ${price} a month, and there's nothing to pay until your trial ends.${xmasFl(price)}`,
        d.has_card ? "Not for you? Cancel in Settings before then and you won't pay a penny. I'd really like to know why, though." : "If it's not for you, there's nothing to cancel. I'd really like to know why, though: just reply."],
      cta: d.has_card ? app : settings, ctaLabel: d.has_card ? "Open Holdsy" : "Pick my plan" };
  }
  if (o.kind === "trial_d13") {
    return { subject: "Your free trial ends tomorrow",
      preview: d.has_card ? `Tomorrow your plan starts at ${price} a month. Everything stays as it is.` : "Pick a plan today so your quotes and invoices keep working.",
      paras: d.has_card
        ? ["Kieran here. A quick heads up that your free trial ends tomorrow.", `From then your Freelancer plan is ${price} a month, taken from the card you added. Your jobs, clients, quotes and invoices all stay exactly as they are.`, "To change plan or cancel, go to Settings, then Your plan, then Manage billing. Cancel before tomorrow and you won't be charged."]
        : ["Kieran here. A quick heads up that your free trial ends tomorrow.", `To keep going, pick a plan in Settings. Freelancer is ${price} a month, and you can cancel any time.${xmasFl(price)}`, "If you don't pick one, nothing is charged. Your jobs, clients, quotes and invoices stay safe until you do."],
      cta: settings, ctaLabel: d.has_card ? "Manage my plan" : "Pick my plan" };
  }
  // trial_over
  return { subject: "Your Holdsy trial has ended", preview: "Everything you added is safe. Pick a plan and carry on where you left off.",
    paras: [`Kieran here. Your free trial for ${d.company_name || "your business"} ended yesterday.`, `Everything's still there: ${stats}`, `Pick a plan and you carry on exactly where you left off. Freelancer is ${price} a month, and you can cancel any time.${xmasFl(price)}`, "Not the right fit? Reply and tell me what was missing. I read every one."],
    cta: settings, ctaLabel: "Pick my plan" };
}

export function render(o: Tip, appUrl: string): Rendered {
  const d = o.data || {};
  const company = d.company_name || "Holdsy";
  const mk = (subject: string, preview: string, why: string, body: string, text: string, co = company) =>
    ({ subject, html: shell(co, subject, preview, why, body, appUrl), text: text + `\n\n--\n${why}\nSent with Holdsy. ${ADDRESS}.` });
  switch (o.kind) {
    case "trial_d1":
    case "trial_d3":
    case "trial_d10":
    case "trial_d13":
    case "trial_over": {
      // Trial emails from Kieran. What they say depends on how far the company has got.
      const hi = `Hi ${first(d.owner_name)},`;
      const app = `${appUrl}/app.html#today`;
      const settings = `${appUrl}/app.html#settings`;
      const why = `You got this because you started a Holdsy trial for ${company}. Don't want these? Turn off tips in Settings: ${settings}`;
      const sign = `Any questions, just reply. It comes straight to me.\n\nKieran\nHoldsy`;
      const signHtml = `<p>Any questions, just reply. It comes straight to me.</p><p style="margin-bottom:0">Kieran<br><span style="color:#6B6B65">Holdsy</span></p>`;
      const crew = +d.crew_n || 0, jobs = +d.jobs_n || 0, asks = +d.asks_n || 0, booked = +d.booked_n || 0;
      let subject = "", preview = "", paras: string[] = [], cta = "", ctaLabel = "";
      if (d.plan === "freelancer") {
        ({ subject, preview, paras, cta, ctaLabel } = freelancerPart(o, d, app, settings));
      } else if (o.kind === "trial_d1") {
        if (!crew) {
          subject = "Get your crew list into Holdsy in two minutes";
          preview = "Drop in the spreadsheet you already use. Holdsy sorts the columns out.";
          paras = ["Kieran here. I built Holdsy after one too many 11pm availability texts.", "The quickest way to see it working is to drop in the crew list you already have: a spreadsheet, a Google Sheets export or your phone contacts. Holdsy works out which column is which, so there's no tidying up first.", "Then add a job, put your crew in the order you'd ask them, and Holdsy does the asking and chasing for you."];
          cta = app; ctaLabel = "Import my crew list";
        } else if (!jobs) {
          subject = "Nice one, your crew's in. Now add a job";
          preview = "Pick who to ask, in order. Holdsy asks, chases and books the first yes.";
          paras = ["Kieran here. Good start: your crew list is in.", "Next, add a job and put a few people in the order you'd normally ring them. Holdsy asks the first, chases if they go quiet and moves down the list until someone says yes.", "It's a good one to try on a real job this week."];
          cta = app; ctaLabel = "Add a job";
        } else if (!asks) {
          subject = "Ready when you are: send your first ask";
          preview = "Your job's set up. Press go and Holdsy starts asking.";
          paras = ["Kieran here. Your job's set up, so you're one tap away.", "Open it, check the order of who to ask, and press start. Holdsy sends the first ask straight away and keeps going until the role's filled."];
          cta = app; ctaLabel = "Open Holdsy";
        } else {
          subject = "You're up and running";
          preview = "One tip: add yourself as crew to see what your crew see.";
          paras = ["Kieran here. Holdsy's already asking crew for you, which is the hard bit done.", `One tip: ${d.me_in_crew ? "you're on your own crew list, so ask yourself for a test role and you'll see exactly what your crew get." : "add yourself to your crew list and ask yourself for a test role. You'll see exactly what your crew get, on your own phone."}`];
          cta = app; ctaLabel = "Open Holdsy";
        }
      } else if (o.kind === "trial_d3") {
        if (!asks) {
          subject = "Try Holdsy on yourself (two minutes)";
          preview = "Add yourself as crew, make a test job and ask yourself. You'll see both sides.";
          paras = ["Kieran here. The best way to get a feel for Holdsy is to be the crew for a minute.", "Add yourself to your crew list, make a test job and ask yourself for a role. You'll get the email, reply on your phone, and watch Holdsy book you and send your start form.", "Stuck on anything? Just reply and tell me where. It comes straight to me."];
          cta = app; ctaLabel = "Try it on myself";
        } else {
          subject = "Three things people miss in their first week";
          preview = "Start forms on booking, call sheets that track who's confirmed, and crew invoices.";
          paras = [`Kieran here. You've sent ${asks} ask${asks === 1 ? "" : "s"}${booked ? ` and booked ${booked}` : ""}, so here are three things that save the most time after that:`,
            "1. Start forms go out automatically when someone's booked: bank, insurance and right to work, in one place.",
            "2. Call sheets show you who's confirmed they've got them, so you're not chasing the night before.",
            "3. After the job, ask everyone for their invoice in one tap. Holdsy fills in the agreed rate and flags anything that doesn't match."];
          cta = app; ctaLabel = "Open Holdsy";
        }
      } else if (o.kind === "trial_d10") {
        const when = longDate(d.trial_ends_at), price = String(d.price || "");
        subject = `${d.days_left || 4} days left of your free trial`;
        preview = `Your plan starts on ${when}. Nothing to do if you're happy.`;
        if (!d.has_card) preview = `Your trial ends on ${when}. Pick a plan to keep going.`;
        paras = ["Kieran here. Your free trial has a few days left, so here's where you're at:",
          `${crew} crew on your list, ${jobs} job${jobs === 1 ? "" : "s"}, ${asks} ask${asks === 1 ? "" : "s"} sent and ${booked} booking${booked === 1 ? "" : "s"}.`,
          d.has_card
            ? `On ${when} your ${planName(d.plan)} plan starts at ${price} a month${d.founding ? ", your founding price, locked in for life" : ""}. You don't need to do anything to keep going.`
            : `Your trial ends on ${when}. To keep Holdsy asking and booking for you after that, pick a plan in Settings. ${planName(d.plan)} is ${price} a month, and there's nothing to pay until your trial ends.`,
          d.has_card ? "Not for you? Cancel in Settings before then and you won't pay a penny. I'd really like to know why, though." : "If it's not for you, there's nothing to cancel. I'd really like to know why, though: just reply."];
        cta = d.has_card ? app : settings; ctaLabel = d.has_card ? "Open Holdsy" : "Pick my plan";
      } else if (o.kind === "trial_d13") {
        const price = String(d.price || "");
        subject = "Your free trial ends tomorrow";
        preview = `Tomorrow your plan starts at ${price} a month. Everything stays as it is.`;
        if (!d.has_card) preview = "Pick a plan today so Holdsy keeps asking and booking for you.";
        paras = d.has_card ? ["Kieran here. A quick heads up that your free trial ends tomorrow.",
          `From then your ${planName(d.plan)} plan is ${price} a month${d.founding ? " (your founding price, for life)" : ""}, taken from the card you added. Your crew list, jobs and paperwork all stay exactly as they are.`,
          "To change plan or cancel, go to Settings, then Your plan, then Manage billing. Cancel before tomorrow and you won't be charged."]
          : ["Kieran here. A quick heads up that your free trial ends tomorrow.",
          `To keep Holdsy asking, chasing and booking crew for you, pick a plan in Settings. ${planName(d.plan)} is ${price} a month, and you can cancel any time.`,
          "If you don't pick one, nothing is charged. Your crew list, jobs and paperwork stay safe, and Holdsy just stops sending asks until you do."];
        cta = settings; ctaLabel = d.has_card ? "Manage my plan" : "Pick my plan";
      } else if (o.kind === "trial_over") {
        const price = String(d.price || "");
        subject = "Your Holdsy trial has ended";
        preview = "Everything you added is safe. Pick a plan and carry on where you left off.";
        paras = [`Kieran here. Your free trial for ${company} ended yesterday.`,
          `Everything's still there: ${crew} crew, ${jobs} job${jobs === 1 ? "" : "s"} and all your paperwork. Holdsy has just stopped sending asks.`,
          `Pick a plan and you carry on exactly where you left off. ${planName(d.plan)} is ${price} a month, and you can cancel any time.`,
          "Not the right fit? Reply and tell me what was missing. I read every one."];
        cta = settings; ctaLabel = "Pick my plan";
      } else {
        throw new Error(`Retired tip kind: ${o.kind}`);
      }
      const html = `<p style="margin:0">${esc(hi)}</p>${paras.map((p) => `<p>${esc(p)}</p>`).join("")}${button(cta, ctaLabel)}${signHtml}`;
      const text = `${hi}\n\n${paras.join("\n\n")}\n\n${ctaLabel}:\n${cta}\n\n${sign}`;
      return { ...mk(subject, preview, why, html, text, "Holdsy"), fromName: "Kieran at Holdsy" };
    }
    default:
      throw new Error(`Unknown tip kind: ${o.kind}`);
  }
}
