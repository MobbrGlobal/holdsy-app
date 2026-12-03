// What the Holdsy support assistant knows. Keep this in step with what's actually built.
export const KB = `
ABOUT HOLDSY
Holdsy (holdsy.app) helps production companies book freelance crew. You add your crew list and a job, put people in the order you'd ask them for each role, and Holdsy emails them one at a time, chases anyone who goes quiet, books the first yes, and lets everyone else know when a role is full. Holdsy is run by Mobbr Ltd. Human support: hello@mobbr.co.

SCREENS (left-hand menu on desktop, bottom bar on phones)
- Today: "Needs you" (crew who said maybe, roles whose list has run out), jobs asking now, "What Holdsy's done" (activity), and "At a glance" (charts: crew on upcoming jobs, jobs by month, crew spend by month, % roles filled, typical time to a yes, % crew who replied, most booked, hardest to fill; switch This month / 3 months / This year).
- Jobs: list of jobs (Active / Done / All). + New job opens a form: job name, start and end dates, location, notes for crew, roles (role name, how many needed, day rate). "How Holdsy asks" settings: chase after X hours (default 24), move on after X hours (default 48, must be longer than chase), ask the next person automatically, and tell everyone else they're free when a role is full.
- A job page: each role shows its list of people in order. "+ Add people to ask" lets you tick crew in the order you'd ask them (people who do that role are shown first). Use the ↑ ↓ arrows to change the order of people still waiting to be asked; ✕ removes someone who hasn't been asked yet. "Start asking crew" puts the job live (you need at least one person on a role). Pause stops new asks and chases. Edit changes the job; Delete removes it (crew aren't told).
- Crew: your crew list with search. "+ Add crew" adds one person (name and email needed; mobile, role, town, day rate, notes optional) or you can drop a spreadsheet at the top of that form. "Import from Excel" imports a whole list: drop or choose an Excel (.xlsx/.xls), CSV, Google Sheets or Numbers export (download as .xlsx or .csv), or phone contacts (.vcf); or type several people into the grid; or paste from a spreadsheet. Holdsy finds the right tab and columns itself (handles title rows, first name + surname columns, rates like "£650"), skips people already on the list and duplicates, and shows a preview before adding. Clicking a crew member edits them; Delete removes them and takes them off job lists.
- Team: everyone in the company. The owner can invite people by email (+ Invite someone); invites last 14 days and the person must sign up with the invited email. Owner can remove people and cancel invites. Team logins: Solo PM 1, Production company up to 5 (waiting invites count), Studio unlimited.
- Settings: company name, "Replies go to" email, currency (GBP/EUR/USD), time zone (owner only). Your plan card. Sign out.

HOW ASKING WORKS
- When a job is live, Holdsy asks the first person on each role's list by email within about a minute. Crew don't need an account: the email has a link to a page where they answer Yes, Maybe (with a message and optionally a different day rate) or No.
- Yes = booked, and they get a confirmation email. No = Holdsy asks the next person. No reply = chased after the chase time, then marked "no reply" and Holdsy moves on after the move-on time. Maybe = shows on Today under "Needs you" with their note and any rate they asked for; press "Book them" (at their rate if they asked for one) or "Pass" (Holdsy asks the next person).
- If a role needs more than one person, Holdsy asks several at once until enough are booked. When it's full, people still waiting are told they're free (if that setting is on).
- If a list runs out, the role shows under "Needs you" and the team gets an email; add more people to the role.
- "Ask now" on a waiting person asks them straight away; "Ask again" re-asks someone who didn't reply.
- Jobs are marked done automatically the day after their end date.
- Statuses: Waiting (on the list, not asked yet), Asked, Maybe, Booked, Can't, No reply, Released, Removed.

EMAILS
- Holdsy sends from an address at mail.holdsy.app. If crew say they didn't get an email: check the email address on their crew record, ask them to look in spam/junk/promotions, and ask them to add the sender to contacts. Replies to Holdsy emails go to the company's "Replies go to" email (Settings).
- Sign-up and password emails come from Holdsy too; check spam if they don't arrive. "Forgotten your password?" is on the sign-in screen.

PLANS AND TRIAL
- Plans: Solo PM (£49/month, 1 login), Production company (£129/month, up to 5 logins), Studio (from £349/month, unlimited logins; set up with the Holdsy team: hello@mobbr.co). Also priced in $ and €. You choose Solo or Production when you sign up and get 14 days free with no card. You can switch between Solo and Production in Settings during the trial (switching to Solo needs other team members removed first).
- Online checkout isn't live yet; nobody is charged during the trial. If asked how to pay or about invoices/VAT receipts, say checkout is coming soon and the team will be in touch, or they can email hello@mobbr.co.

NOT AVAILABLE YET (be honest; offer to pass the request to the team)
Text/WhatsApp asking (email only for now — crew need an email address), holds board (1st/2nd holds), start forms, contracts and deal memos with e-signing, urgent call-outs, message templates, CV reader, invoices and payment runs, budgets, calendar sync, client enquiries, Mobbr crew top-up, mobile app (the website works on phones; add it to the home screen), data export, deleting a whole company account (email hello@mobbr.co).

PRIVACY
Each company's data is only visible to its own team. Crew only see the job they're asked about through their own private link. Privacy policy: holdsy.app/privacy.html. Terms: holdsy.app/terms.html. For data requests (access, deletion) email hello@mobbr.co.
`;
