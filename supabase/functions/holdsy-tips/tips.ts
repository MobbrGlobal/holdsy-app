// Holdsy trial tips: the onboarding emails from Kieran during a free trial. Kept apart from
// holdsy-mailer so crew emails never depend on this code. Same look as the crew emails.
export type Tip = { id: number; kind: string; to_email: string; to_name: string | null; data: Record<string, any> };
export type Rendered = { subject: string; html: string; text: string; fromName: string };
const ADDRESS = "Holdsy is run by Mobbr Ltd, 23 Broome Way, Huntington, York, YO32 9RL";

export function esc(v: unknown): string {
  return String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function longDate(v: unknown): string { const t = new Date(String(v ?? "")); return isNaN(t.getTime()) ? "the day your trial ends" : t.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/London" }); }
function planName(p: unknown): string { return p === "solo" ? "Solo PM" : p === "studio" ? "Studio" : "Production company"; }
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

export function render(o: Tip, appUrl: string): Rendered {
  const d = o.data || {};
  const company = d.company_name || "Holdsy";
  const mk = (subject: string, preview: string, why: string, body: string, text: string, co = company) =>
    ({ subject, html: shell(co, subject, preview, why, body, appUrl), text: text + `\n\n--\n${why}\nSent with Holdsy. ${ADDRESS}.` });
  switch (o.kind) {
    case "trial_card":
    case "trial_d1":
    case "trial_d3":
    case "trial_d10":
    case "trial_d13":
    case "trial_ended": {
      // Trial emails from Kieran. What they say depends on how far the company has got.
      const hi = `Hi ${first(d.owner_name)},`;
      const app = `${appUrl}/app.html#today`;
      const settings = `${appUrl}/app.html#settings`;
      const why = `You got this because you started a Holdsy trial for ${company}. Don't want these? Turn off tips in Settings: ${settings}`;
      const sign = `Any questions, just reply. It comes straight to me.\n\nKieran\nHoldsy`;
      const signHtml = `<p>Any questions, just reply. It comes straight to me.</p><p style="margin-bottom:0">Kieran<br><span style="color:#6B6B65">Holdsy</span></p>`;
      const crew = +d.crew_n || 0, jobs = +d.jobs_n || 0, asks = +d.asks_n || 0, booked = +d.booked_n || 0;
      let subject = "", preview = "", paras: string[] = [], cta = "", ctaLabel = "";
      if (o.kind === "trial_d1") {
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
      } else if (o.kind === "trial_d10" && !d.has_card) {
        // 8 Dec 2026: no-card trial. Ask them to carry on.
        const when = longDate(d.trial_ends_at), price = String(d.price || "");
        subject = `${d.days_left || 4} days left of your free trial`;
        preview = `Want to keep going? It's ${price} a month${d.founding ? ", locked in for life" : ""}. Nothing is taken until ${when}.`;
        paras = ["Kieran here. Your free trial has a few days left, so here's where you're at:",
          `${crew} crew on your list, ${jobs} job${jobs === 1 ? "" : "s"}, ${asks} ask${asks === 1 ? "" : "s"} sent and ${booked} booking${booked === 1 ? "" : "s"}.`,
          `If it's saving you time, you can keep going on ${planName(d.plan)} for ${price} a month${d.founding ? ". That's the founding price, locked in for life, while the 20 founding places last" : ""}. Press Continue in Holdsy and add a card. Nothing is taken until your trial ends on ${when}.`,
          "Not for you? No need to do anything. Nothing gets charged, and I'd really like to know why, so just reply."];
        cta = app; ctaLabel = `Continue for ${price} a month`;
      } else if (o.kind === "trial_d13" && !d.has_card) {
        const price = String(d.price || "");
        subject = "Your free trial ends tomorrow";
        preview = `Keep Holdsy running for ${price} a month. Your crew list and jobs stay exactly as they are.`;
        paras = ["Kieran here. A quick heads up that your free trial ends tomorrow.",
          `To keep going, press Continue in Holdsy and add a card. ${planName(d.plan)} is ${price} a month${d.founding ? " (founding price, locked in for life)" : ""}, and your crew list, jobs and paperwork all stay exactly as they are.`,
          "If you leave it, Holdsy pauses and nothing is charged. Everything you've added stays safe if you come back later."];
        cta = app; ctaLabel = `Continue for ${price} a month`;
      } else if (o.kind === "trial_ended") {
        const price = String(d.price || "");
        subject = "Your Holdsy trial has ended";
        preview = "Everything you added is safe. Pick up where you left off any time.";
        paras = [`Kieran here. Your free trial for ${company} has ended, so Holdsy has paused. Nothing has been charged.`,
          `Your crew list, jobs and paperwork are all still there. To pick up where you left off, sign in and press Continue: ${planName(d.plan)} is ${price} a month${d.founding ? " at the founding price, if places are still left" : ""}.`,
          "If Holdsy wasn't right for you, I'd genuinely like to know why."];
        cta = app; ctaLabel = "Pick up where I left off";
      } else if (o.kind === "trial_d10") {
        const when = longDate(d.trial_ends_at), price = String(d.price || "");
        subject = `${d.days_left || 4} days left of your free trial`;
        preview = `Your plan starts on ${when}. Nothing to do if you're happy.`;
        paras = ["Kieran here. Your free trial has a few days left, so here's where you're at:",
          `${crew} crew on your list, ${jobs} job${jobs === 1 ? "" : "s"}, ${asks} ask${asks === 1 ? "" : "s"} sent and ${booked} booking${booked === 1 ? "" : "s"}.`,
          `On ${when} your ${planName(d.plan)} plan starts at ${price} a month${d.founding ? ", your founding price, locked in for life" : ""}. You don't need to do anything to keep going.`,
          "Not for you? Cancel in Settings before then and you won't pay a penny. I'd really like to know why, though."];
        cta = app; ctaLabel = "Open Holdsy";
      } else if (o.kind === "trial_d13") {
        const price = String(d.price || "");
        subject = "Your free trial ends tomorrow";
        preview = `Tomorrow your plan starts at ${price} a month. Everything stays as it is.`;
        paras = ["Kieran here. A quick heads up that your free trial ends tomorrow.",
          `From then your ${planName(d.plan)} plan is ${price} a month${d.founding ? " (your founding price, for life)" : ""}, taken from the card you added. Your crew list, jobs and paperwork all stay exactly as they are.`,
          "To change plan or cancel, go to Settings, then Your plan, then Manage billing. Cancel before tomorrow and you won't be charged."];
        cta = settings; ctaLabel = "Manage my plan";
      } else {
        subject = "You're one step from your Holdsy trial";
        preview = "Add a card and your 14-day free trial starts. Nothing is taken today.";
        paras = [`Kieran here. You set up ${company} on Holdsy but didn't quite finish.`,
          "Add a card and your 14-day free trial starts straight away. Nothing is taken today, and you can cancel any time before the trial ends.",
          "If something put you off, just reply and tell me. It genuinely helps."];
        cta = `${appUrl}/app.html`; ctaLabel = "Finish setting up";
      }
      const html = `<p style="margin:0">${esc(hi)}</p>${paras.map((p) => `<p>${esc(p)}</p>`).join("")}${button(cta, ctaLabel)}${signHtml}`;
      const text = `${hi}\n\n${paras.join("\n\n")}\n\n${ctaLabel}:\n${cta}\n\n${sign}`;
      return { ...mk(subject, preview, why, html, text, "Holdsy"), fromName: "Kieran at Holdsy" };
    }
    default:
      throw new Error(`Unknown tip kind: ${o.kind}`);
  }
}
