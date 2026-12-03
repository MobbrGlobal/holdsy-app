// Holdsy email templates. Pure functions so they can be tested anywhere.
// Deliverability: every email has a matching plain-text version, preview text, a proper
// <head>, a real postal address and a line saying why the person got it.

export type Outbox = {
  id: number;
  kind: string;
  to_email: string;
  to_name: string | null;
  data: Record<string, any>;
};

export type Rendered = { subject: string; html: string; text: string; replyTo?: string; fromName: string };

const SYMBOL: Record<string, string> = { GBP: "£", EUR: "€", USD: "$" };
const ADDRESS = "Holdsy is run by Mobbr Ltd, 23 Broome Way, Huntington, York, YO32 9RL";

export function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export function money(amount: unknown, currency = "GBP"): string {
  if (amount === null || amount === undefined || amount === "") return "";
  const n = Number(amount);
  if (!isFinite(n)) return "";
  const s = SYMBOL[currency] ?? "";
  return s + (Number.isInteger(n) ? String(n) : n.toFixed(2));
}

function fmt(d: string, withYear: boolean): string {
  const dt = new Date(d + "T12:00:00Z");
  return dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" });
}

// "12 Feb", "12–14 Feb", "30 Jan – 2 Feb"; dates written out so UK and US read them the same.
export function dates(start?: string | null, end?: string | null): string {
  if (!start) return "Dates to be confirmed";
  if (!end || end === start) return fmt(start, false);
  const a = new Date(start + "T12:00:00Z"), b = new Date(end + "T12:00:00Z");
  if (a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear()) {
    return `${a.getUTCDate()}–${fmt(end, false)}`;
  }
  return `${fmt(start, false)} – ${fmt(end, false)}`;
}

type Shell = { company: string; subject: string; preview: string; why: string; body: string; appUrl: string };

function shell(s: Shell): string {
  const pad = "&#847;&zwnj;&nbsp;".repeat(40); // stops the inbox preview pulling in body text
  return `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(s.subject)}</title></head>
<body style="margin:0;padding:0;background:#F6F6F3;font-family:Inter,'Helvetica Neue',Arial,sans-serif;color:#101010">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(s.preview)}${pad}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F6F3;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background:#FFFFFF;border:1px solid #E6E6E0;border-radius:14px">
<tr><td style="padding:24px 28px 4px;font-size:16px;font-weight:800;letter-spacing:-.01em">${esc(s.company)}</td></tr>
<tr><td style="padding:8px 28px 28px;font-size:15px;line-height:1.6">${s.body}</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px"><tr><td style="padding:16px 8px 0;font-size:12px;line-height:1.6;color:#6B6B65">
${esc(s.why)}<br>Sent with <a href="${esc(s.appUrl)}" style="color:#6B6B65">Holdsy</a>. ${esc(ADDRESS)}.
</td></tr></table>
</td></tr></table></body></html>`;
}

function textFooter(why: string): string {
  return `\n\n--\n${why}\nSent with Holdsy. ${ADDRESS}.`;
}

function button(href: string, label: string): string {
  return `<p style="margin:22px 0 6px"><a href="${esc(href)}" style="display:inline-block;background:#101010;color:#FFFFFF;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:10px">${esc(label)}</a></p>
<p style="margin:8px 0 0;font-size:12px;color:#6B6B65">Or copy this link: <a href="${esc(href)}" style="color:#6B6B65;word-break:break-all">${esc(href)}</a></p>`;
}

function details(d: Record<string, any>): string {
  const rows: [string, string][] = [
    ["Job", d.job_title],
    ["Role", d.role_title],
    ["Dates", dates(d.start_date, d.end_date)],
    ["Where", d.location || "To be confirmed"],
  ];
  const rate = money(d.day_rate, d.currency);
  if (rate) rows.push(["Day rate", rate]);
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:16px 0;border-collapse:collapse;width:100%">${rows
    .map(([k, v]) => `<tr><td style="padding:7px 0;color:#6B6B65;width:90px;font-size:14px;border-top:1px solid #EFEFEA">${esc(k)}</td><td style="padding:7px 0;font-weight:600;font-size:14px;border-top:1px solid #EFEFEA">${esc(v)}</td></tr>`)
    .join("")}</table>${d.job_notes ? `<p style="margin:0 0 8px;color:#4A4A45;font-size:14px">${esc(d.job_notes)}</p>` : ""}`;
}

function detailsText(d: Record<string, any>): string {
  const rate = money(d.day_rate, d.currency);
  return [`Job: ${d.job_title}`, `Role: ${d.role_title}`, `Dates: ${dates(d.start_date, d.end_date)}`, `Where: ${d.location || "To be confirmed"}`, rate ? `Day rate: ${rate}` : "", d.job_notes ? `\n${d.job_notes}` : ""].filter(Boolean).join("\n");
}

function first(name: unknown): string {
  return String(name ?? "").trim().split(/\s+/)[0] || "there";
}

export function render(o: Outbox, appUrl: string): Rendered {
  const d = o.data || {};
  const company = d.company_name || "Holdsy";
  const fromName = `${company} via Holdsy`.slice(0, 70);
  const replyLink = `${appUrl}/reply.html?t=${encodeURIComponent(d.token ?? "")}`;
  const jobLink = `${appUrl}/app.html#job/${encodeURIComponent(d.job_id ?? "")}`;
  const when = dates(d.start_date, d.end_date);
  const availLink = d.avail_token ? `${appUrl}/avail.html?t=${encodeURIComponent(d.avail_token)}` : "";
  const availHtml = availLink ? `<p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #EFEFEA;font-size:13px;color:#6B6B65">Away or booked elsewhere soon? <a href="${esc(availLink)}" style="color:#101010;font-weight:600">Mark the days you can't work</a> and ${esc(company)} won't ask you about those dates.</p>` : "";
  const availText = availLink ? `\n\nAway or booked elsewhere soon? Mark the days you can't work:\n${availLink}` : "";
  const base = { replyTo: d.reply_to || undefined, fromName };
  const crewWhy = `You got this because ${company} has you on their crew list in Holdsy.${d.reply_to ? " Reply to this email to reach them directly." : ""}`;
  const teamWhy = `You got this because you book crew for ${company} on Holdsy.`;
  const mk = (subject: string, preview: string, why: string, body: string, text: string, co = company) =>
    ({ subject, html: shell({ company: co, subject, preview, why, body, appUrl }), text: text + textFooter(why) });

  switch (o.kind) {
    case "ask": {
      const subject = `Are you free? ${d.role_title} for ${company}, ${when}`;
      return { ...mk(subject, `${d.job_title}, ${when}${d.location ? ", " + d.location : ""}. Reply yes, maybe or no in one tap.`, crewWhy,
        `<p style="margin:0">Hi ${esc(first(d.crew_name))},</p>
<p>${esc(company)} would like to book you. Are you free?</p>${details(d)}
${button(replyLink, "Reply: yes, maybe or no")}
<p style="color:#6B6B65;font-size:13px;margin-top:14px">One tap, no account needed.</p>${availHtml}`,
        `Hi ${first(d.crew_name)},\n\n${company} would like to book you. Are you free?\n\n${detailsText(d)}\n\nReply yes, maybe or no here (no account needed):\n${replyLink}${availText}`), ...base };
    }
    case "chase": {
      const subject = `Quick nudge: ${d.role_title} for ${company}, ${when}`;
      return { ...mk(subject, `${company} still has you pencilled in first. Can you let them know?`, crewWhy,
        `<p style="margin:0">Hi ${esc(first(d.crew_name))},</p>
<p>Just checking you saw this. ${esc(company)} still has you pencilled in first.</p>${details(d)}
${button(replyLink, "Reply now")}`,
        `Hi ${first(d.crew_name)},\n\nJust checking you saw this. ${company} still has you pencilled in first.\n\n${detailsText(d)}\n\nReply here:\n${replyLink}`), ...base };
    }
    case "booked": {
      const subject = `You're booked: ${d.role_title} on ${d.job_title}`;
      return { ...mk(subject, `${when}${d.location ? ", " + d.location : ""}. Keep this email for your booking details.`, crewWhy,
        `<p style="margin:0">Brilliant, ${esc(first(d.crew_name))}. You're booked.</p>${details(d)}
<p>${esc(company)} will send the call sheet before the shoot. Keep this link to see your booking any time.</p>
${button(replyLink, "See your booking")}${availHtml}`,
        `Brilliant, ${first(d.crew_name)}. You're booked.\n\n${detailsText(d)}\n\n${company} will send the call sheet before the shoot. Your booking:\n${replyLink}${availText}`), ...base };
    }
    case "released": {
      const subject = `${d.job_title}: the ${d.role_title} role is now filled`;
      return { ...mk(subject, `You're free for ${when}. Thanks for your time.`, crewWhy,
        `<p style="margin:0">Hi ${esc(first(d.crew_name))},</p>
<p>Thanks for your time. The ${esc(d.role_title)} role on ${esc(d.job_title)} (${esc(when)}) is now filled, so you're free for those dates.</p>
<p>You're still on ${esc(company)}'s crew list for next time.</p>`,
        `Hi ${first(d.crew_name)},\n\nThanks for your time. The ${d.role_title} role on ${d.job_title} (${when}) is now filled, so you're free for those dates.\n\nYou're still on ${company}'s crew list for next time.`), ...base };
    }
    case "not_this_time": {
      const subject = `${d.job_title}: not this time`;
      return { ...mk(subject, `Thanks for getting back about ${d.role_title}.`, crewWhy,
        `<p style="margin:0">Hi ${esc(first(d.crew_name))},</p>
<p>Thanks for getting back to us about ${esc(d.role_title)} on ${esc(d.job_title)}. ${esc(company)} is going another way this time.</p>
<p>You're still on their crew list for next time.</p>`,
        `Hi ${first(d.crew_name)},\n\nThanks for getting back about ${d.role_title} on ${d.job_title}. ${company} is going another way this time.\n\nYou're still on their crew list for next time.`), ...base };
    }
    case "maybe_hirer": {
      const counter = money(d.counter_rate, d.currency);
      const subject = `${d.crew_name} replied maybe for ${d.role_title}${counter ? " at " + counter : ""}`;
      return { ...mk(subject, `Approve or pass from the job page.`, teamWhy,
        `<p style="margin:0">${esc(d.crew_name)} replied <strong>maybe</strong> for ${esc(d.role_title)} on ${esc(d.job_title)}.</p>
${counter ? `<p>They've asked for <strong>${esc(counter)}</strong> a day (you offered ${esc(money(d.day_rate, d.currency) || "no rate")}).</p>` : ""}
${d.reply_note ? `<p style="background:#F6F6F3;border-radius:10px;padding:12px 14px">"${esc(d.reply_note)}"</p>` : ""}
${button(jobLink, "Approve or pass")}`,
        `${d.crew_name} replied maybe for ${d.role_title} on ${d.job_title}.${counter ? `\nThey've asked for ${counter} a day.` : ""}${d.reply_note ? `\n\n"${d.reply_note}"` : ""}\n\nApprove or pass:\n${jobLink}`, "Holdsy"), fromName: "Holdsy" };
    }
    case "list_empty": {
      const subject = `Your ${d.role_title} list has run out on ${d.job_title}`;
      return { ...mk(subject, `Add a few more names and Holdsy will carry on asking.`, teamWhy,
        `<p style="margin:0">Everyone on your ${esc(d.role_title)} list for ${esc(d.job_title)} has said no or didn't reply.</p>
<p>Add a few more names and Holdsy will carry on asking.</p>${button(jobLink, "Add crew")}`,
        `Everyone on your ${d.role_title} list for ${d.job_title} has said no or didn't reply.\n\nAdd a few more names and Holdsy will carry on asking:\n${jobLink}`, "Holdsy"), fromName: "Holdsy" };
    }
    case "invite": {
      const link = `${appUrl}/app.html#invite=${encodeURIComponent(d.token ?? "")}`;
      const subject = `${d.inviter} invited you to ${company} on Holdsy`;
      return { ...mk(subject, `Join ${company} to book crew together. The invite lasts 14 days.`, `You got this because ${d.inviter} added your email address to ${company}'s team on Holdsy. If you weren't expecting it, you can ignore it.`,
        `<p style="margin:0">${esc(d.inviter)} has invited you to book crew for <strong>${esc(company)}</strong> on Holdsy.</p>
<p>Sign up with this email address to join. The invite lasts 14 days.</p>${button(link, "Join " + company)}`,
        `${d.inviter} has invited you to book crew for ${company} on Holdsy.\n\nSign up with this email address to join. The invite lasts 14 days:\n${link}`, "Holdsy"), fromName: "Holdsy" };
    }
    case "availability": {
      const subject = `${company}: can you mark the days you can't work?`;
      return { ...mk(subject, `Takes a minute, no account needed. ${company} won't ask you about days you're away.`, crewWhy,
        `<p style="margin:0">Hi ${esc(first(d.crew_name))},</p>
<p>${esc(company)} uses Holdsy to book crew. To save you being asked about days you can't do, tap the days you're away or booked elsewhere.</p>
<p>It takes a minute and you don't need an account. You can come back and change it any time with the same link.</p>${button(availLink, "Mark my availability")}`,
        `Hi ${first(d.crew_name)},\n\n${company} uses Holdsy to book crew. To save you being asked about days you can't do, mark the days you're away or booked elsewhere. It takes a minute, no account needed, and you can change it any time:\n${availLink}`), ...base };
    }
    default:
      throw new Error(`Unknown email kind: ${o.kind}`);
  }
}
