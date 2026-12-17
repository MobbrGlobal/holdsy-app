// What the Holdsy support assistant knows.
// 11 Dec 2026: the how-to part now comes from the live help articles (holdsy.app/js/help.js), read at
// run time and cached for an hour, so the assistant can't drift out of step with the help centre.
// If the help file can't be fetched, the assistant still has the summary below.
const INTRO = `
ABOUT HOLDSY
Holdsy (holdsy.app) helps TV, film, commercials and theatre production companies book freelance crew. You add your crew list and a job, put people in the order you'd ask them for each role, and Holdsy emails them, chases anyone who goes quiet, books the first yes and tells everyone else when a role is full. It also does holds, urgent call-outs, start forms, deal memos signed online, call sheets, crew invoices, payment runs (UK), calendar feeds and client tools. Holdsy is run by Mobbr Ltd. Human support: hello@holdsy.app.

PLANS AND TRIAL
- Creator £19/month (1 login, up to 5 collaborators; for content creators, UGC creators, influencers, YouTubers, photographers and podcasters: Creator workspace with dashboard, content planner board, content calendar, brand deals and campaign deliverables, shoot plans with templates, quotes, invoices, client sign-off; no urgent call-outs; Christmas price if paid by 8 Jan 2027: £15/month for the first 12 months or £150 for the first year). Solo PM £49/month (1 login, unlimited crew), Production company £129/month (up to 5 logins), Studio from £349/month (unlimited logins, set up with the team: hello@holdsy.app). Also priced in $ and €. Prices exclude VAT where it applies. Yearly billing gives two months free.
- Every new company gets 14 days free with every tool switched on. No card is needed to start.
- To keep going after the trial, the owner picks a plan in Settings, then Your plan. Checkout is by Stripe. If they pick a plan before the trial ends, the first payment is taken when the trial ends. If they don't pick one, nothing is charged: their data stays safe and Holdsy stops sending asks until they do.
- Once on a plan, the owner changes plan, updates the card, downloads invoices or cancels in Settings, then Your plan, then Manage billing.
- Free set-up: anyone can email their crew list to hello@holdsy.app and the team will import it and set the account up for them, during the trial too.

SECURITY AND PRIVACY
- Data is stored in London (UK), encrypted, and each company's data is only visible to its own team. Bank, NI and UTR numbers on start forms get extra AES-256 encryption. Crew only see what's meant for them through their own private links. Details: holdsy.app/security.html. Privacy policy: holdsy.app/privacy.html. Terms: holdsy.app/terms.html.
- The production company is the controller of its crew data; Mobbr Ltd is its processor. For a data processing agreement, or data requests, email hello@holdsy.app.

NOT AVAILABLE YET (be honest; offer to pass the request to the team)
- Asking crew by text message or WhatsApp. Asks go by email for now, so crew need an email address.
- A native app from the App Store or Google Play. Holdsy works in the phone's browser and can be added to the home screen.
`;

const HELP_URL = "https://holdsy.app/js/help.js";
const ART = /\{\s*id:\s*"[^"]*",\s*cat:\s*"((?:[^"\\]|\\.)*)",\s*t:\s*"((?:[^"\\]|\\.)*)",\s*k:\s*"(?:[^"\\]|\\.)*",\s*b:\s*"((?:[^"\\]|\\.)*)"/g;
let cache = { at: 0, text: "" };
const str = (s: string) => { try { return JSON.parse(`"${s}"`) as string; } catch (_) { return s; } };

export async function getKB(): Promise<string> {
  if (!cache.text || Date.now() - cache.at > 3600e3) {
    try {
      const r = await fetch(HELP_URL);
      if (r.ok) {
        const src = await r.text();
        const out: string[] = [];
        for (const m of src.matchAll(ART)) out.push(`### ${str(m[1])}: ${str(m[2])}\n${str(m[3]).replace(/\*\*/g, "")}`);
        if (out.length) cache = { at: Date.now(), text: out.join("\n\n") };
      }
    } catch (_) { /* keep what we had */ }
  }
  return INTRO + (cache.text ? `\nHOW-TO ARTICLES (the Holdsy help centre)\n${cache.text}\n` : "");
}
