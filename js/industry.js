// One place for everything that changes with a company's industry (its "dashboard"): role list, wording,
// starter text and which tools show. companies.industry picks the entry (default "production", the mixed one).
// To add an industry, add an entry here; anything an entry leaves out falls back to production.

var TV_ROLES = ["Executive Producer", "Series Producer", "Producer", "Producer/Director", "Self-shooting PD", "Director", "Production Manager", "Production Coordinator", "Production Secretary", "Line Producer", "Researcher", "Assistant Producer", "Edit Producer", "Floor Manager", "Assistant Floor Manager", "Camera Operator", "Camera Supervisor", "Lighting Director", "Gaffer", "Spark", "Sound Supervisor", "Sound Recordist", "Boom Op", "Vision Mixer", "Vision Supervisor", "Gallery PA", "Script Supervisor", "Autocue Operator", "Editor", "Assistant Editor", "Colourist", "Online Editor", "DIT", "Drone Operator", "Hair & Make-up", "Wardrobe", "Runner", "Driver", "Location Manager", "Health & Safety Advisor"];
var FILM_ROLES = ["Producer", "Line Producer", "Production Manager", "Production Coordinator", "Director", "1st AD", "2nd AD", "3rd AD", "Script Supervisor", "DoP", "Camera Operator", "1st AC", "2nd AC", "DIT", "Steadicam Operator", "Gaffer", "Best Boy", "Spark", "Key Grip", "Grip", "Sound Recordist", "Boom Op", "Production Designer", "Art Director", "Set Decorator", "Props", "Costume Designer", "Wardrobe", "Hair & Make-up", "SFX", "Stunt Coordinator", "Location Manager", "Unit Manager", "Runner", "Driver", "Editor", "Colourist", "Stills Photographer", "Drone Operator", "Unit Medic"];
var THEATRE_ROLES = ["Production Manager", "Technical Manager", "Company Manager", "Stage Manager", "Deputy Stage Manager", "Assistant Stage Manager", "Head of Stage", "Stage Crew", "Flys", "Head of LX", "Production Electrician", "Lighting Programmer", "Lighting Operator", "Follow Spot", "Head of Sound", "Sound No.1", "Sound No.2", "Radio Mic Technician", "Video Technician", "Automation Operator", "Rigger", "Carpenter", "Scenic Painter", "Head of Wardrobe", "Wardrobe Assistant", "Dresser", "Wigs", "Hair & Make-up", "Props", "Pyrotechnician", "Lighting Designer", "Sound Designer", "Production Assistant", "Driver"];

var FREELANCE_ROLES = ["Videographer", "Photographer", "Editor", "Model", "Make-up Artist", "Stylist", "Other Creator", "Second Shooter", "Camera Operator", "Photographer", "Photo Assistant", "Content Creator", "UGC Creator", "Talent / Model", "Presenter", "Studio Manager", "Set Designer", "Food Stylist", "Retoucher", "Producer", "Director", "Sound Recordist", "Gaffer", "Lighting Assistant", "Drone Operator", "Editor", "Colourist", "Motion Designer", "Animator", "Hair & Make-up", "Stylist", "Runner", "Driver"];

// Certificates people look for when booking. Theatre's list leads with rigging and working at height.
var CERTS_THEATRE = ["ABTT Bronze Award", "IPAF (MEWP)", "PASMA (towers)", "Working at height", "Rigging (NRC)", "Flying / counterweight", "Pyrotechnics", "First aid", "Electrical (PAT testing)", "Forklift", "Manual handling", "Fire marshal", "DBS check"];
var CERTS_SCREEN = ["First aid", "Drone (A2 CofC / GVC)", "IPAF (MEWP)", "PASMA (towers)", "Working at height", "Electrical (PAT testing)", "Driving licence (C1)", "Water safety", "Fire marshal", "DBS check", "Manual handling", "Covid / medical clearance"];

export var INDUSTRIES = {
  production: {
    label: "All types",
    short: "All",
    roles: ["Producer", "Production Manager", "Production Coordinator", "Director", "1st AD", "2nd AD", "DoP", "Camera Operator", "1st AC", "2nd AC", "DIT", "Gaffer", "Best Boy", "Spark", "Grip", "Sound Recordist", "Boom Op", "Art Director", "Props", "Hair & Make-up", "Stylist", "Wardrobe", "Runner", "Driver", "Editor", "Colourist", "Photographer", "Drone Operator", "Steadicam Operator", "Location Manager", "Floor Manager", "Vision Mixer", "Script Supervisor", "Researcher", "Stage Manager", "Deputy Stage Manager", "Assistant Stage Manager", "Company Manager", "Production Electrician", "Lighting Designer", "Lighting Programmer", "Sound Designer", "Sound No.1", "Stage Crew", "Flys", "Costume Supervisor", "Dresser (wardrobe)", "Wigs"],
    words: { job: "job", jobs: "jobs", Job: "Job", Jobs: "Jobs", day: "shoot day", schedule: "call sheet", venue: "location", rate: "day" },
    examples: { jobName: "e.g. Spring campaign, Leeds", location: "e.g. Leeds" },
    tools: { shots: true, callsheet: true, calls: false, tour: false },
    stages: { prep: "Pre-production", shoot: "Shoot", post: "Post", wrap: "Wrap" },
    certs: CERTS_SCREEN,
    emptyIcon: "🎬",
    emptyJobs: "No jobs yet. Add your next shoot, pick the roles and who to ask, and Holdsy does the asking."
  },
  tv: {
    label: "TV production",
    short: "TV",
    roles: TV_ROLES,
    stages: { shoot: "Record" },
    words: { job: "production", jobs: "productions", Job: "Production", Jobs: "Productions", day: "record day", schedule: "call sheet", venue: "location", rate: "day" },
    examples: { jobName: "e.g. Series 3, studio block 2", location: "e.g. MediaCityUK, Salford" },
    tools: { shots: true, callsheet: true, calls: false, tour: false },
    certs: CERTS_SCREEN,
    emptyIcon: "📺",
    emptyJobs: "No productions yet. Add your next block or record, pick the roles and who to ask, and Holdsy does the asking."
  },
  film: {
    label: "Film production",
    short: "Film",
    roles: FILM_ROLES,
    words: { job: "production", jobs: "productions", Job: "Production", Jobs: "Productions", day: "shoot day", schedule: "call sheet", venue: "location", rate: "day" },
    examples: { jobName: "e.g. The Long Field, main unit", location: "e.g. Whitby" },
    tools: { shots: true, callsheet: true, calls: false, tour: false },
    certs: CERTS_SCREEN,
    emptyIcon: "🎞️",
    emptyJobs: "No productions yet. Add your next shoot, pick the roles and who to ask, and Holdsy does the asking."
  },
  theatre: {
    label: "Theatre production",
    short: "Theatre",
    roles: THEATRE_ROLES,
    words: { job: "production", jobs: "productions", Job: "Production", Jobs: "Productions", day: "call", schedule: "schedule", venue: "venue", rate: "call" },
    examples: { jobName: "e.g. A Christmas Carol, main house", location: "e.g. Leeds Playhouse" },
    tools: { shots: false, callsheet: false, calls: true, tour: true },
    stages: { shoot: "Get-in & tech", post: "The run", wrap: "Get-out" },
    certs: CERTS_THEATRE,
    emptyIcon: "🎭",
    emptyJobs: "No productions yet. Add your next show, build the schedule from get-in to get-out, and Holdsy books crew for each call."
  },
  // Creators (17 Dec 2026; was "Freelance and content"): content creators, UGC creators, influencers, YouTubers,
  // photographers, videographers and podcasters. Jobs are called shoots; crew are collaborators. Creator workspace in js/creator.js.
  freelance: {
    label: "Creator",
    short: "Creator",
    roles: FREELANCE_ROLES.filter(function (r, i, a) { return a.indexOf(r) === i; }),
    words: { job: "shoot", jobs: "shoots", Job: "Shoot", Jobs: "Shoots", day: "shoot day", schedule: "call sheet", venue: "location", rate: "day" },
    examples: { jobName: "e.g. Glow skincare UGC", location: "e.g. Manchester" },
    tools: { shots: true, callsheet: true, calls: false, tour: false },
    stages: { prep: "Pre-production", shoot: "Shoot", post: "Edit", wrap: "Wrap" },
    certs: CERTS_SCREEN,
    emptyIcon: "🎥",
    emptyJobs: "No shoots yet. Add your next shoot, pick the type (UGC, YouTube, reel, TikTok, photo, podcast...) and Holdsy sets up the plan, checklists and deliverables.",
    // Type of shoot (jobs.kind). Each one adds starter tasks (public.task_kind_extras) and has checklists and deliverables in js/creator.js.
    kinds: [["ugc", "UGC content"], ["youtube", "YouTube video"], ["reel", "Instagram reel"], ["tiktok", "TikTok video"], ["photo", "Photography"], ["podcast", "Podcast"], ["product", "Product shoot"], ["brand", "Brand collaboration"], ["studio", "Studio shoot"], ["social", "Other social content"], ["corporate", "Corporate or interview"], ["event", "Event coverage"], ["music", "Music video"], ["other", "Something else"]]
  },
  // Not offered in the switcher yet. Kept here so it's ready when Holdsy opens to events.
  events: {
    label: "Events and live experiences",
    short: "Events",
    roles: ["Event Manager", "Production Manager", "Stage Manager", "Technical Manager", "AV Technician", "Sound Engineer", "Lighting Technician", "Video / LED Technician", "Camera Operator", "Rigger", "Stage Crew", "Carpenter", "Site Crew", "Steward", "Host", "Runner", "Driver", "Photographer", "Videographer", "Hair & Make-up"],
    words: { job: "event", jobs: "events", Job: "Event", Jobs: "Events", day: "event day", schedule: "run sheet", venue: "venue", rate: "day" },
    examples: { jobName: "e.g. Product launch, Manchester Central", location: "e.g. Manchester Central" },
    tools: { shots: false, callsheet: true, calls: true, tour: false },
    certs: CERTS_THEATRE
  }
};

// The dashboards people can pick between, in order.
export var DASHBOARDS = ["production", "tv", "film", "theatre", "freelance"];

export function industryOf(company) {
  var key = company && company.industry;
  return INDUSTRIES[key] ? key : "production";
}

// The settings for a company (or a dashboard key), with production filling any gaps.
export function industry(company) {
  var key = typeof company === "string" ? (INDUSTRIES[company] ? company : "production") : industryOf(company);
  var base = INDUSTRIES.production, it = INDUSTRIES[key];
  return {
    key: key,
    label: it.label,
    short: it.short || it.label,
    roles: it.roles || base.roles,
    words: Object.assign({}, base.words, it.words),
    examples: Object.assign({}, base.examples, it.examples),
    tools: Object.assign({}, base.tools, it.tools),
    stages: Object.assign({}, base.stages, it.stages),
    certs: it.certs || base.certs,
    emptyIcon: it.emptyIcon || base.emptyIcon,
    emptyJobs: it.emptyJobs || base.emptyJobs,
    kinds: it.kinds || null
  };
}

// Every certificate name Holdsy suggests, for the picker (the company's own list first).
export function allCerts(key) {
  var first = industry(key).certs, out = first.slice();
  CERTS_THEATRE.concat(CERTS_SCREEN).forEach(function (c) { if (out.indexOf(c) < 0) out.push(c); });
  return out;
}
