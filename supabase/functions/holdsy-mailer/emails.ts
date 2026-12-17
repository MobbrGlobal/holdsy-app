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

export type Rendered = { subject: string; html: string; text: string; replyTo?: string; fromName: string; fromEmail?: string };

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
  return s + n.toLocaleString("en-GB", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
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

// Theatre jobs book crew for calls (get-in, tech, shows...). TV and film asks have no calls, so they read as before.
const CALL_KIND: Record<string, string> = { get_in: "Get-in", fit_up: "Fit-up", focus: "Focus", rehearsal: "Rehearsal", tech: "Tech", dress: "Dress", preview: "Preview", press: "Press night", show: "Show", matinee: "Matinee", get_out: "Get-out", travel: "Travel", other: "Call" };
function callDay(d: string): string {
  return new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}
function callLine(c: Record<string, any>): string {
  return `${callDay(c.day)}: ${c.label || CALL_KIND[c.kind] || "Call"}${c.start ? " " + c.start + (c.end ? "–" + c.end : "") : ""}${c.venue ? ", " + c.venue : ""}`;
}
function callsOf(d: Record<string, any>): Record<string, any>[] { return Array.isArray(d.calls) ? d.calls : []; }
function callsText(d: Record<string, any>): string {
  const cs = callsOf(d); if (!cs.length) return "";
  return `Calls:\n${cs.slice(0, 40).map((c) => "  " + callLine(c)).join("\n")}${cs.length > 40 ? `\n  and ${cs.length - 40} more` : ""}`;
}
function callsHtml(d: Record<string, any>): string {
  const cs = callsOf(d); if (!cs.length) return "";
  return `<div style="margin:0 0 12px;font-size:14px"><div style="font-weight:700;margin-bottom:4px">${cs.length} call${cs.length === 1 ? "" : "s"}</div>${cs.slice(0, 40).map((c) => `<div style="padding:3px 0;border-top:1px solid #EFEFEA">${esc(callLine(c))}</div>`).join("")}${cs.length > 40 ? `<div style="padding:3px 0;color:#6B6B65">and ${cs.length - 40} more</div>` : ""}</div>`;
}

function details(d: Record<string, any>): string {
  const perCall = callsOf(d).length > 0;
  const rows: [string, string][] = [
    ["Job", d.job_title],
    ["Role", d.role_title],
    ["Dates", dates(d.start_date, d.end_date)],
    ["Where", d.location || "To be confirmed"],
  ];
  const rate = money(d.day_rate, d.currency);
  if (rate) rows.push([perCall ? "Rate per call" : "Day rate", rate]);
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:16px 0;border-collapse:collapse;width:100%">${rows
    .map(([k, v]) => `<tr><td style="padding:7px 0;color:#6B6B65;width:90px;font-size:14px;border-top:1px solid #EFEFEA">${esc(k)}</td><td style="padding:7px 0;font-weight:600;font-size:14px;border-top:1px solid #EFEFEA">${esc(v)}</td></tr>`)
    .join("")}</table>${callsHtml(d)}${d.job_notes ? `<p style="margin:0 0 8px;color:#4A4A45;font-size:14px">${esc(d.job_notes)}</p>` : ""}`;
}

function detailsText(d: Record<string, any>): string {
  const rate = money(d.day_rate, d.currency), perCall = callsOf(d).length > 0;
  return [`Job: ${d.job_title}`, `Role: ${d.role_title}`, `Dates: ${dates(d.start_date, d.end_date)}`, `Where: ${d.location || "To be confirmed"}`, rate ? `${perCall ? "Rate per call" : "Day rate"}: ${rate}` : "", callsText(d) ? `\n${callsText(d)}` : "", d.job_notes ? `\n${d.job_notes}` : ""].filter(Boolean).join("\n");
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
  const formLink = d.avail_token ? `${appUrl}/startform.html?t=${encodeURIComponent(d.avail_token)}` : "";
  const formHtml = formLink && d.form_done === false ? `<p style="margin:16px 0 0;padding:12px 14px;background:#F6F6F3;border-radius:10px;font-size:14px">${esc(company)} needs your start form (${d.country === "US" ? "contact details, insurance and your W-9" : "contact, bank and insurance details"}). <a href="${esc(formLink)}" style="color:#101010;font-weight:700">Fill it in now</a>, it takes about 5 minutes.</p>` : "";
  const formText = formLink && d.form_done === false ? `\n\n${company} needs your start form. Fill it in here (about 5 minutes):\n${formLink}` : "";
  const base = { replyTo: d.reply_to || undefined, fromName };
  const crewWhy = `You got this because ${company} has you on their crew list in Holdsy.${d.reply_to ? " Reply to this email to reach them directly." : ""}`;
  const teamWhy = `You got this because you book crew for ${company} on Holdsy.`;
  const mk = (subject: string, preview: string, why: string, body: string, text: string, co = company) =>
    ({ subject, html: shell({ company: co, subject, preview, why, body, appUrl }), text: text + textFooter(why) });

  switch (o.kind) {
    case "ask": {
      const subject = `${d.urgent ? "Urgent: are you free?" : "Are you free?"} ${d.role_title} for ${company}, ${when}`;
      return { ...mk(subject, `${d.job_title}, ${when}${d.location ? ", " + d.location : ""}. Reply yes, maybe or no in one tap.`, crewWhy,
        `<p style="margin:0">Hi ${esc(first(d.crew_name))},</p>
<p>${esc(company)} would like to book you. Are you free?</p>${d.urgent ? `<p style="margin:0;padding:10px 14px;background:#FFF1D6;border-radius:10px;font-size:14px"><strong>Urgent:</strong> this has gone to a few people at once. The first yes gets it.</p>` : ""}${details(d)}
${button(replyLink, "Reply: yes, maybe or no")}
<p style="color:#6B6B65;font-size:13px;margin-top:14px">One tap, no account needed.</p>${availHtml}`,
        `Hi ${first(d.crew_name)},\n\n${company} would like to book you. Are you free?${d.urgent ? "\n\nUrgent: this has gone to a few people at once. The first yes gets it." : ""}\n\n${detailsText(d)}\n\nReply yes, maybe or no here (no account needed):\n${replyLink}${availText}`), ...base };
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
<p>${callsOf(d).length ? `Keep this link to see your calls any time. If you can't make one, you can ask for a dep from there.` : `${esc(company)} will send the call sheet before the shoot. Keep this link to see your booking any time.`}</p>
${button(replyLink, "See your booking")}${formHtml}${availHtml}`,
        `Brilliant, ${first(d.crew_name)}. You're booked.\n\n${detailsText(d)}\n\n${callsOf(d).length ? "Your calls, and where to ask for a dep if you can't make one:" : company + " will send the call sheet before the shoot. Your booking:"}\n${replyLink}${formText}${availText}`), ...base };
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
    case "dep_request": {
      const call = `${(CALL_KIND[d.call_kind] || "call").toLowerCase()} on ${d.call_day ? callDay(d.call_day) : ""}${d.call_start ? " at " + d.call_start : ""}`;
      const subject = `${d.crew_name} wants ${d.dep_name} to dep their ${call}`;
      return { ...mk(subject, `Approve or turn it down from the job page.`, teamWhy,
        `<p style="margin:0">${esc(d.crew_name)} (${esc(d.role_title)}) can't make the <strong>${esc(call)}</strong> on ${esc(d.job_title)} and has asked for <strong>${esc(d.dep_name)}</strong> to cover it.</p>
${d.note ? `<p style="background:#F6F6F3;border-radius:10px;padding:12px 14px">"${esc(d.note)}"</p>` : ""}
${button(jobLink, "Approve or turn down")}`,
        `${d.crew_name} (${d.role_title}) can't make the ${call} on ${d.job_title} and has asked for ${d.dep_name} to cover it.${d.note ? `\n\n"${d.note}"` : ""}\n\nApprove or turn it down:\n${jobLink}`, "Holdsy"), fromName: "Holdsy" };
    }
    case "dep_decided": {
      const call = `${(CALL_KIND[d.call_kind] || "call").toLowerCase()} on ${d.call_day ? callDay(d.call_day) : ""}`;
      const subject = d.ok ? `${d.dep_name} is covering your ${call}` : `Your dep for the ${call} wasn't approved`;
      return { ...mk(subject, `${d.job_title}, ${d.role_title}.`, crewWhy,
        `<p style="margin:0">Hi ${esc(first(d.crew_name))},</p>
<p>${d.ok ? `${esc(company)} has approved <strong>${esc(d.dep_name)}</strong> to cover your <strong>${esc(call)}</strong> on ${esc(d.job_title)}. You're not needed for that call. Everything else on your booking stays the same.` : `${esc(company)} couldn't approve ${esc(d.dep_name)} for your <strong>${esc(call)}</strong> on ${esc(d.job_title)}, so you're still on that call. Reply to this email to talk it through.`}</p>`,
        `Hi ${first(d.crew_name)},\n\n${d.ok ? `${company} has approved ${d.dep_name} to cover your ${call} on ${d.job_title}. You're not needed for that call. Everything else on your booking stays the same.` : `${company} couldn't approve ${d.dep_name} for your ${call} on ${d.job_title}, so you're still on that call. Reply to this email to talk it through.`}`), ...base };
    }
    case "dep_booked": {
      const call = `${CALL_KIND[d.call_kind] || "call"}, ${d.call_day ? callDay(d.call_day) : ""}${d.call_start ? " " + d.call_start + (d.call_end ? "–" + d.call_end : "") : ""}`;
      const subject = `You're booked as a dep: ${d.role_title} on ${d.job_title}`;
      return { ...mk(subject, `${call}${d.location ? ", " + d.location : ""}.`, `You got this because ${company} booked you through Holdsy to cover for ${d.crew_name}.${d.reply_to ? " Reply to this email to reach them directly." : ""}`,
        `<p style="margin:0">Hi ${esc(first(d.dep_name))},</p>
<p>${esc(company)} has booked you to cover for ${esc(d.crew_name)} as ${esc(d.role_title)} on <strong>${esc(d.job_title)}</strong>.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:16px 0;border-collapse:collapse;width:100%"><tr><td style="padding:7px 0;color:#6B6B65;width:90px;font-size:14px;border-top:1px solid #EFEFEA">Call</td><td style="padding:7px 0;font-weight:600;font-size:14px;border-top:1px solid #EFEFEA">${esc(call)}</td></tr><tr><td style="padding:7px 0;color:#6B6B65;font-size:14px;border-top:1px solid #EFEFEA">Where</td><td style="padding:7px 0;font-weight:600;font-size:14px;border-top:1px solid #EFEFEA">${esc(d.location || "To be confirmed")}</td></tr></table>
<p>Reply to this email if you have any questions.</p>`,
        `Hi ${first(d.dep_name)},\n\n${company} has booked you to cover for ${d.crew_name} as ${d.role_title} on ${d.job_title}.\n\nCall: ${call}\nWhere: ${d.location || "To be confirmed"}\n\nReply to this email if you have any questions.`), ...base };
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
    case "start_form": {
      const subject = `${company}: your start form`;
      return { ...mk(subject, d.country === "US" ? `Contact details, insurance and your W-9 in one go. About 5 minutes, no account needed.` : `Contact, bank and insurance details in one go. About 5 minutes, no account needed.`, crewWhy,
        `<p style="margin:0">Hi ${esc(first(d.crew_name))},</p>
<p>${esc(company)} needs a few details before you work together: contact and emergency details, ${d.country === "US" ? "how you work, your insurance and your W-9" : "how you'd like to be paid, and your insurance and right to work"}.</p>
<p>It takes about 5 minutes and you don't need an account. Only ${esc(company)} can see it.</p>${button(formLink, "Fill in my start form")}`,
        `Hi ${first(d.crew_name)},\n\n${company} needs a few details before you work together: contact and emergency details, ${d.country === "US" ? "how you work, your insurance and your W-9" : "how you'd like to be paid, and your insurance and right to work"}. It takes about 5 minutes, no account needed:\n${formLink}`), ...base };
    }
    case "expiry_crew": {
      const what = d.what === "rtw" ? "right to work document" : "insurance";
      const due = d.stage === "0" ? "has expired" : `expires on ${dates(d.expiry)}`;
      const subject = `Your ${what} ${due}`;
      return { ...mk(subject, `Update it in a minute so ${company} has the latest.`, crewWhy,
        `<p style="margin:0">Hi ${esc(first(d.crew_name))},</p>
<p>The ${esc(what)} on your start form with ${esc(company)} ${esc(due)}. When you've renewed it, pop the new details in so they've got the latest.</p>${button(formLink, "Update my details")}`,
        `Hi ${first(d.crew_name)},\n\nThe ${what} on your start form with ${company} ${due}. When you've renewed it, update your details here:\n${formLink}`), ...base };
    }
    case "callsheet": {
      const link = `${appUrl}/callsheet.html?t=${encodeURIComponent(d.token ?? "")}`;
      const day = dates(d.shoot_date);
      const subject = `${d.reminder ? "Reminder: " : d.updated ? "Updated " : ""}${d.updated && !d.reminder ? "call" : "Call"} sheet: ${d.job_title}, ${day}`;
      return { ...mk(subject, `${d.call_time ? "Call " + d.call_time + ". " : ""}${d.location || ""} Tap to see it and confirm you've got it.`, crewWhy,
        `<p style="margin:0">Hi ${esc(first(d.crew_name))},</p>
<p>${d.updated ? "The call sheet has changed. " : ""}Here's the call sheet for <strong>${esc(d.job_title)}</strong>.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:16px 0;border-collapse:collapse;width:100%">
<tr><td style="padding:7px 0;color:#6B6B65;width:90px;font-size:14px;border-top:1px solid #EFEFEA">Date</td><td style="padding:7px 0;font-weight:600;font-size:14px;border-top:1px solid #EFEFEA">${esc(day)}</td></tr>
${d.call_time ? `<tr><td style="padding:7px 0;color:#6B6B65;font-size:14px;border-top:1px solid #EFEFEA">Your call</td><td style="padding:7px 0;font-weight:700;font-size:16px;border-top:1px solid #EFEFEA">${esc(d.call_time)}</td></tr>` : ""}
${d.location ? `<tr><td style="padding:7px 0;color:#6B6B65;font-size:14px;border-top:1px solid #EFEFEA">Where</td><td style="padding:7px 0;font-weight:600;font-size:14px;border-top:1px solid #EFEFEA">${esc(d.location)}</td></tr>` : ""}
</table>${button(link, "See the call sheet and confirm")}`,
        `Hi ${first(d.crew_name)},\n\n${d.updated ? "The call sheet has changed. " : ""}Call sheet for ${d.job_title}, ${day}.${d.call_time ? "\nYour call: " + d.call_time : ""}${d.location ? "\nWhere: " + d.location : ""}\n\nSee it and confirm you've got it:\n${link}`), ...base };
    }
    case "memo": {
      const link = `${appUrl}/memo.html?t=${encodeURIComponent(d.token ?? "")}`;
      const subject = `${d.reminder ? "Reminder: " : ""}${d.title} from ${company}, ready to sign`;
      return { ...mk(subject, `Read it and sign online. Takes a minute, no account needed.`, crewWhy,
        `<p style="margin:0">Hi ${esc(first(d.crew_name))},</p>
<p>${esc(company)} has sent you <strong>${esc(d.title)}</strong> to read and sign online. If anything doesn't look right, you can say so instead of signing.</p>${button(link, "Read and sign")}`,
        `Hi ${first(d.crew_name)},\n\n${company} has sent you ${d.title} to read and sign online:\n${link}`), ...base };
    }
    case "memo_signed": {
      const link = d.job_id ? jobLink : `${appUrl}/app.html#crew`;
      const subject = `${d.crew_name} signed ${d.title}`;
      return { ...mk(subject, `Signed online. The signed copy is in Holdsy.`, teamWhy,
        `<p style="margin:0">${esc(d.crew_name)} has signed <strong>${esc(d.title)}</strong>. The signed copy, with the date, time and a fingerprint of what they signed, is in Holdsy.</p>${button(link, "Open in Holdsy")}`,
        `${d.crew_name} has signed ${d.title}. The signed copy is in Holdsy:\n${link}`, "Holdsy"), fromName: "Holdsy" };
    }
    case "invoice_request": {
      const link = `${appUrl}/invoice.html?t=${encodeURIComponent(d.avail_token ?? "")}`;
      const subject = `${company}: send your invoice for ${d.job_title}`;
      return { ...mk(subject, `Your agreed rate and days are filled in already. Takes a minute.`, crewWhy,
        `<p style="margin:0">Hi ${esc(first(d.crew_name))},</p>
<p>Thanks for your work on <strong>${esc(d.job_title)}</strong> (${esc(dates(d.start_date, d.end_date))}). Send your invoice here and it goes straight to ${esc(company)}, matched to your booking.</p>
<p>Your agreed rate and days are filled in already. Add any agreed extras and attach your own invoice if you like.</p>${button(link, "Send my invoice")}`,
        `Hi ${first(d.crew_name)},\n\nThanks for your work on ${d.job_title}. Send your invoice here, your agreed rate and days are filled in already:\n${link}`), ...base };
    }
    case "invoice_in": {
      const subject = `${d.crew_name} ${d.updated ? "updated" : "sent"} their invoice for ${d.job_title}`;
      const amt = money(d.total, d.currency);
      return { ...mk(subject, `${amt}${d.matches ? ", matches the booking" : ", check it against the booking"}.`, teamWhy,
        `<p style="margin:0">${esc(d.crew_name)} has ${d.updated ? "updated" : "sent"} their invoice for <strong>${esc(d.job_title)}</strong>: <strong>${esc(amt)}</strong>.</p>
<p>${d.matches ? "It matches the agreed rate and days." : "It doesn't match the agreed rate and days exactly, so have a look before you approve it."}</p>${button(`${appUrl}/app.html#invoices`, "Check it in Holdsy")}`,
        `${d.crew_name} has ${d.updated ? "updated" : "sent"} their invoice for ${d.job_title}: ${amt}. ${d.matches ? "It matches the booking." : "Check it against the booking."}\n${appUrl}/app.html#invoices`, "Holdsy"), fromName: "Holdsy" };
    }
    case "invoice_query": {
      const link = `${appUrl}/invoice.html?t=${encodeURIComponent(d.avail_token ?? "")}`;
      const subject = `Question about your invoice for ${d.job_title}`;
      return { ...mk(subject, `${company} needs a change before they can pay it.`, crewWhy,
        `<p style="margin:0">Hi ${esc(first(d.crew_name))},</p>
<p>${esc(company)} has a question about your invoice${d.number ? " " + esc(d.number) : ""} for ${esc(d.job_title)}:</p>
<p style="background:#F6F6F3;border-radius:10px;padding:12px 14px">${esc(d.note)}</p>
<p>Update it here and they'll get the new version straight away.</p>${button(link, "Update my invoice")}`,
        `Hi ${first(d.crew_name)},\n\n${company} has a question about your invoice for ${d.job_title}:\n\n"${d.note}"\n\nUpdate it here:\n${link}`), ...base };
    }
    case "invoice_paid": {
      const subject = `${company} has paid your invoice for ${d.job_title}`;
      const amt = money(d.total, d.currency);
      return { ...mk(subject, `${amt} is on its way.`, crewWhy,
        `<p style="margin:0">Hi ${esc(first(d.crew_name))},</p>
<p>${esc(company)} has marked your invoice${d.number ? " " + esc(d.number) : ""} for ${esc(d.job_title)} as paid: <strong>${esc(amt)}</strong>. Depending on the bank it can take a day or two to show.</p>`,
        `Hi ${first(d.crew_name)},\n\n${company} has marked your invoice for ${d.job_title} as paid: ${amt}. It can take a day or two to show.`), ...base };
    }
    case "version_posted": {
      const subject = `New cut ready: ${d.label} on ${d.job_title}`;
      return { ...mk(subject, `${d.by || "Your editor"} has posted ${d.label}.`, teamWhy,
        `<p style="margin:0">${esc(d.by || "Your editor")} has posted <strong>${esc(d.label)}</strong> for ${esc(d.job_title)}.</p><p>If you share progress with the client, they've had an email and can approve it or ask for changes from their link.</p>${button(jobLink, "Open the job")}`,
        `${d.by || "Your editor"} has posted ${d.label} for ${d.job_title}.\n\nOpen the job:\n${jobLink}`, "Holdsy"), fromName: "Holdsy" };
    }
    case "version_decided": {
      const ok = d.decision === "approved";
      const subject = ok ? `${d.by} approved ${d.label} (${d.job_title})` : `${d.by} wants changes to ${d.label} (${d.job_title})`;
      return { ...mk(subject, ok ? "Signed off from their client link." : "Their notes are inside.", teamWhy,
        `<p style="margin:0">${esc(d.by)} from ${esc(d.client_name)} has ${ok ? "<strong>approved</strong>" : "<strong>asked for changes to</strong>"} ${esc(d.label)} on ${esc(d.job_title)}.</p>${d.note ? `<p style="background:#F6F6F3;border-radius:10px;padding:12px 14px;white-space:pre-wrap">${esc(d.note)}</p>` : ""}<p style="color:#6B6B65;font-size:13px">The date, time and who signed it off are saved on the job.</p>${button(jobLink, "Open the job")}`,
        `${d.by} from ${d.client_name} has ${ok ? "approved" : "asked for changes to"} ${d.label} on ${d.job_title}.${d.note ? `\n\n"${d.note}"` : ""}\n\nOpen the job:\n${jobLink}`, "Holdsy"), fromName: "Holdsy" };
    }
    case "version_client": {
      const link = `${appUrl}/portal.html?c=${encodeURIComponent(d.portal_token ?? "")}`;
      const subject = `${d.label} is ready to watch: ${d.job_title}`;
      const why = `You got this because ${company} shares progress on ${d.job_title} with you through Holdsy.${d.reply_to ? " Reply to this email to reach them directly." : ""}`;
      return { ...mk(subject, `Have a look, then approve it or ask for changes.`, why,
        `<p style="margin:0">Hi ${esc(first(d.contact_name))},</p><p>${esc(company)} has a new version of <strong>${esc(d.job_title)}</strong> ready for you: <strong>${esc(d.label)}</strong>.</p>${d.note ? `<p style="background:#F6F6F3;border-radius:10px;padding:12px 14px;white-space:pre-wrap">${esc(d.note)}</p>` : ""}<p>Watch it, then approve it or tell them what you'd like changed, all from one page.</p>${button(link, "Watch and give feedback")}`,
        `Hi ${first(d.contact_name)},\n\n${company} has a new version of ${d.job_title} ready for you: ${d.label}.${d.note ? `\n\n"${d.note}"` : ""}\n\nWatch it, then approve it or ask for changes:\n${link}`), ...base };
    }
    case "creator_digest": {
      // Morning email for Creator accounts: overdue, today, tomorrow (and usage/exclusivity a week out)
      const its: any[] = Array.isArray(d.items) ? d.items.slice(0, 40) : [];
      const groups: [string, string][] = [["overdue", "Overdue"], ["today", "Today"], ["tomorrow", "Tomorrow"], ["in a week", "Coming up in a week"]];
      const today = its.filter((x) => x.when === "today").length, late = its.filter((x) => x.when === "overdue").length;
      const subject = late && today ? `${late} overdue, ${today} due today` : late ? `${late} overdue` : today ? `${today} thing${today === 1 ? "" : "s"} due today` : `Coming up tomorrow`;
      const why = `You got this because you use Holdsy for ${company}. Turn these emails off in Settings.`;
      const link = `${appUrl}/app.html#calendar`;
      const html = groups.map(([k, label]) => { const g = its.filter((x) => x.when === k); return g.length ? `<div style="margin:14px 0 4px;font-weight:800;${k === "overdue" ? "color:#B42318" : ""}">${esc(label)}</div>` + g.map((x) => `<div style="padding:6px 0;border-top:1px solid #EFEFEA;font-size:14px"><span style="color:#6B6B65">${esc(x.what)}${k === "overdue" || k === "in a week" ? " · " + esc(fmt(x.date, false)) : ""}</span><br><strong>${esc(x.title)}</strong></div>`).join("") : ""; }).join("");
      const text = groups.map(([k, label]) => { const g = its.filter((x) => x.when === k); return g.length ? `${label}:\n` + g.map((x) => `  ${x.what}: ${x.title}${k === "overdue" || k === "in a week" ? " (" + fmt(x.date, false) + ")" : ""}`).join("\n") : ""; }).filter(Boolean).join("\n\n");
      return { ...mk(subject, "Your shoots, edits, approvals and posts.", why,
        `<p style="margin:0">Morning. Here's what needs you.</p>${html}${button(link, "Open your calendar")}`,
        `Morning. Here's what needs you.\n\n${text}\n\nOpen your calendar:\n${link}`), fromName: "Holdsy" };
    }
    case "verify_email": {
      // Plain on purpose (deliverability): short, one button, no images. Sent from hello@holdsy.app when Resend allows it.
      const link = `${appUrl}/app.html#verify=${encodeURIComponent(d.token ?? "")}`;
      const subject = "Confirm your Holdsy email";
      const why = "You got this because someone signed up to Holdsy with this email address. If it wasn't you, ignore this email.";
      return { ...mk(subject, "One tap so crew replies reach you.", why,
        `<p style="margin:0">Hi ${esc(first(d.name))},</p>\n<p>Thanks for starting your Holdsy trial. Please confirm this is your email address, so replies from crew reach you.</p>${button(link, "Confirm my email")}`,
        `Hi ${first(d.name)},\n\nThanks for starting your Holdsy trial. Please confirm this is your email address, so replies from crew reach you:\n${link}`, "Holdsy"), fromName: "Holdsy", fromEmail: "hello@holdsy.app", replyTo: "hello@holdsy.app" };
    }
    default:
      throw new Error(`Unknown email kind: ${o.kind}`);
  }
}
