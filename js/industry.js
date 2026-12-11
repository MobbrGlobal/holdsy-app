// One place for everything that changes with a company's industry: role list, wording and starter text.
// companies.industry picks the entry (default "production"). To add an industry, add an entry here;
// anything an entry leaves out falls back to production.

export var INDUSTRIES = {
  production: {
    label: "Film, TV, theatre and commercials",
    roles: ["Producer", "Production Manager", "Production Coordinator", "Director", "1st AD", "2nd AD", "DoP", "Camera Operator", "1st AC", "2nd AC", "DIT", "Gaffer", "Best Boy", "Spark", "Grip", "Sound Recordist", "Boom Op", "Art Director", "Props", "Hair & Make-up", "Stylist", "Wardrobe", "Runner", "Driver", "Editor", "Colourist", "Photographer", "Drone Operator", "Steadicam Operator", "Location Manager", "Floor Manager", "Vision Mixer", "Script Supervisor", "Researcher", "Stage Manager", "Deputy Stage Manager", "Assistant Stage Manager", "Company Manager", "Production Electrician", "Lighting Designer", "Lighting Programmer", "Sound Designer", "Sound No.1", "Stage Crew", "Flys", "Costume Supervisor", "Dresser (wardrobe)", "Wigs"],
    words: { job: "job", jobs: "jobs", day: "shoot day", schedule: "call sheet", venue: "location" },
    examples: { jobName: "e.g. Spring campaign, Leeds" }
  },
  // Not offered at sign-up yet. Kept here so the switch is ready when Holdsy opens to events.
  events: {
    label: "Events and live experiences",
    roles: ["Event Manager", "Production Manager", "Stage Manager", "Technical Manager", "AV Technician", "Sound Engineer", "Lighting Technician", "Video / LED Technician", "Camera Operator", "Rigger", "Stage Crew", "Carpenter", "Site Crew", "Steward", "Host", "Runner", "Driver", "Photographer", "Videographer", "Hair & Make-up"],
    words: { job: "event", jobs: "events", day: "event day", schedule: "run sheet", venue: "venue" },
    examples: { jobName: "e.g. Product launch, Manchester Central" }
  }
};

export function industryOf(company) {
  var key = company && company.industry;
  return INDUSTRIES[key] ? key : "production";
}

// The settings for a company, with production filling any gaps.
export function industry(company) {
  var base = INDUSTRIES.production, it = INDUSTRIES[industryOf(company)];
  return {
    key: industryOf(company),
    label: it.label,
    roles: it.roles || base.roles,
    words: Object.assign({}, base.words, it.words),
    examples: Object.assign({}, base.examples, it.examples)
  };
}
