// One very full, made-up plan that a save still accepts: something on every page, about ten times a busy team.
// node test/perf/everything.js [outDir] writes plan.json, jira/status.json and jira/issues.json into outDir ("everything").
// Open the plan in Sightline and connect the folder to look at any page with a lot in it. test/perf/pages.js times every page.
const fs = require("fs"), path = require("path");
const {generate, SIZES, TODAY} = require("./gen.js");

SIZES.EVERYTHING ||= {lanes:24, initiatives:300, tasks:2000, stories:6000, weeks:78};
const DAY = 86400000, day = s => Date.parse(s + "T00:00:00Z"), iso = ms => new Date(ms).toISOString().slice(0, 10);
const AREAS = ["Billing","Search","Mobile app","Sign-in and accounts","Reporting","Data platform","Partner integrations","Notifications","Onboarding","Admin tools","Public API","Payments","Customer support desk","Design system","Marketing site","Security and access","Performance","Content library","Scheduling","Exports and archives","Analytics","Help center","Internal tools","Regional launches and translations"];
const WHAT = ["checkout","monthly invoices","saved searches","the mobile home screen","single sign-on","usage reports","nightly imports","partner webhooks","email alerts","the welcome tour","bulk edits","rate limits","refunds","ticket routing","the color palette","the pricing page","audit logs","page load times","the template library","calendar sync","archived projects","funnel charts","help articles","release tooling","right-to-left languages"];
const DO = ["Rebuild","Launch","Speed up","Simplify","Retire the old version of","Add filters to","Move customers to the new","Fix the gaps in","Let admins manage","Translate","Automate","Test at full load:"];
const ROLES = ["Engineer","Designer","Product manager","QA","Data analyst","Team lead","Contractor"];

function everything(today = TODAY){
  const g = generate("EVERYTHING", 7, today), {plan, status} = g; let a = 20260101;
  const r = () => { a = a + 0x6D2B79F5 >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1)), pick = x => x[Math.floor(r() * x.length)], some = (x, n) => [...new Set(Array.from({length:n}, () => pick(x)))];
  const T = day(today), at = (days, h = 10) => new Date(T - days * DAY + h * 3600000 - 12 * 3600000).toISOString(), near = (lo, hi) => iso(T + int(lo, hi) * DAY);
  const thing = () => pick(DO) + " " + pick(WHAT), who = () => pick(plan.people).id, stamp = d => ({by:who(), at:at(d, int(1, 9))});
  Object.assign(plan.meta, {title:"Everything, everywhere: the whole company's delivery plan", planId:"p-everything-example"});

  // names a person would write, a few of them very long
  plan.lanes.forEach((l, i) => { l.name = AREAS[i]; l.note = i % 3 ? "" : "Everything to do with " + AREAS[i].toLowerCase(); l.members = plan.people.filter((p, j) => j % plan.lanes.length === i).map(p => p.id); });
  const s0 = day(plan.meta.start), nowWk = (T - s0) / DAY / 7;
  plan.bars.forEach((b, i) => { b.label = thing() + (i % 40 === 0 ? ", then roll it out region by region, starting with the customers who asked for it first and finishing before the annual review" : "");
    const end = b.start + b.span; b.status = end < nowWk - 1 ? (r() < 0.9 ? "done" : "inprogress") : b.start > nowWk ? "notstarted" : pick(["inprogress","inprogress","inprogress","atrisk","blocked","notstarted"]);
    b.tasks.forEach(t => { t.label = thing(); const e = day(t.start) + t.days * DAY; t.status = b.status === "done" ? "done" : e < T ? (r() < 0.93 ? "done" : "inprogress") : day(t.start) > T ? "notstarted" : pick(["inprogress","done","notstarted","blocked"]); if (r() < 0.1) t.tags = ["tag-" + int(1, 40)]; });
    if (r() < 0.4) b.tags = some(Array.from({length:40}, (_, k) => "tag-" + (k + 1)), int(1, 4)); b.added = stamp(int(20, 200)); if (r() < 0.5) b.edited = stamp(int(0, 20)); });
  for (const it of Object.values(status.issues)) it.summary = thing();
  plan.bars.forEach((b, i) => { if (i % 3) b.effort = {low:1 + i % 4, likely:2 + i % 5, high:4 + i % 7}; });   // person-weeks, for the forecast
  plan.milestones.forEach((m, i) => { m.what = i % 9 ? thing() : thing() + " for every customer in every region, with the partner announcement on the same day"; m.owners = [who()]; });
  while (plan.milestones.length < 90){ const w = Math.min(plan.meta.weeks - 1, nowWk + int(-8, 30)) + 0.4; plan.milestones.push({id:"msx" + plan.milestones.length, date:"", what:thing(), dep:"", status:pick(["commit","stretch","gated"]), lane:pick(plan.lanes).id, at:w, owners:[who()]}); }

  plan.people.forEach((p, i) => { p.role = ROLES[i % ROLES.length]; p.off = Array.from({length:int(0, 4)}, () => { const f = int(-60, 150); return {from:iso(T + f * DAY), to:iso(T + (f + int(0, 9)) * DAY), note:pick(["Vacation","Conference","Parental leave","Training"])}; }); p.capacity = int(5, 13); if (i % 5 === 0) p.skills = ["skill-1"]; });
  plan.tags = Array.from({length:40}, (_, i) => ({id:"tag-" + (i + 1), name:["Customer promise","Compliance","Tech debt","Quick win","Board topic"][i % 5] + " " + (Math.floor(i / 5) + 1)}));
  plan.skills = ["Databases","Accessibility","Copywriting","Security review"].map((label, i) => ({id:"skill-" + (i + 1), label}));
  plan.groups = Array.from({length:12}, (_, i) => ({id:"group-" + i, name:AREAS[i] + " crew", members:some(plan.people.map(p => p.id), 7)}));
  plan.gates = Array.from({length:60}, (_, i) => ({id:"gate-" + i, gate:pick(["Security has signed off on","Legal has approved","Support is trained on","The partner has tested"]) + " " + pick(WHAT), date:near(-20, 160), blocks:thing(), owners:[who()]}));
  plan.bars.forEach((b, i) => { if (i % 6 === 0) b.waitsFor = ["gate-" + (i / 6 % 60)]; });
  plan.decisions = Array.from({length:140}, (_, i) => ({id:"dec-" + i, text:pick(["Do we","When do we","Who will","Should we still"]) + " " + thing().toLowerCase() + "?" + (i % 10 ? "" : " We heard three different answers in the last review, and the teams that depend on this can't finish their plans until there's one."), state:i % 3 ? "open" : "decided", owners:[who()], due:near(-30, 90), item:pick(plan.bars).id, ...(i % 4 ? {} : {next:"Bring the numbers to the next review", waitingOn:"Finance"}), added:stamp(int(1, 90))}));
  plan.risks = Array.from({length:90}, (_, i) => ({id:"risk-" + i, sev:pick(["high","med","med","low"]), text:pick(["We may lose two weeks on","Nobody has tested","One person knows how to","The vendor could change"]) + " " + pick(WHAT), owners:[who()], item:pick(plan.bars).id, ...(i % 6 ? {} : {state:"closed"}), added:stamp(int(1, 90))}));
  const y = Number(today.slice(0, 4)), q = Math.floor((Number(today.slice(5, 7)) - 1) / 3), quarter = n => { const k = q + n; return y + Math.floor(k / 4) + "-Q" + ((k % 4 + 4) % 4 + 1); };
  const loose = Object.keys(status.issues).filter(k => status.issues[k].type === "Story");
  plan.deliverables = Array.from({length:220}, (_, i) => ({id:"dv-" + i, name:thing(), line:pick(["Less waiting","Fewer clicks","One place to look","No more spreadsheets"]) + " for " + pick(["new teams","large accounts","admins","everyone"]), kind:pick(["new","improved","fixed"]),
    stage:i < 40 ? "done" : i < 150 ? "planned" : "idea", ...(i < 40 ? {target:quarter(int(-2, 0))} : i < 190 ? {target:quarter(int(0, 5))} : i < 205 ? {target:"later"} : {}), lane:pick(plan.lanes).id, owners:[who()], ...(i % 4 === 0 ? {jira:some(loose, 4)} : {}), ...(i % 3 ? {} : {class:pick(["rock","pebble","sand"]), why:"Asked for by " + int(2, 40) + " customers"}), added:stamp(int(1, 200))}));
  plan.bars.forEach((b, i) => { if (i % 3 === 0) b.delivers = ["dv-" + (40 + i / 3 % 110)]; });
  plan.holidays = Array.from({length:40}, (_, i) => ({date:iso(s0 + Math.round(i * plan.meta.weeks * 7 / 40) * DAY), name:pick(["Company day off","Bank holiday","Founders' day","Volunteer day"])}));
  plan.meetings = Array.from({length:45}, (_, i) => ({id:"meet-" + i, title:AREAS[i % 24] + " " + pick(["standup","planning","review","retro","office hours"]), date:iso(s0 + (i % 5) * DAY), time:String(8 + i % 9).padStart(2, "0") + ":30", end:String(9 + i % 9).padStart(2, "0") + ":00", recur:{freq:"weekly", every:1 + i % 2, days:[1 + i % 5], ends:"never"}, attendees:some(plan.people.map(p => p.id), 6), groups:i % 9 ? [] : ["everyone"], lane:plan.lanes[i % 24].id, note:"Notes are in the usual place"}));
  plan.types = ["Code freeze","Release","Demo day","Planning day","Backup test","Retro","Security scan","Customer call"].map((name, i) => ({id:"type-" + i, name, shape:i % 4 ? "moment" : "window", days:3, rule:{anchor:i % 2 ? "start" : "end", n:1 + i}, color:"#6b5bd6"}));
  plan.notes = Array.from({length:160}, (_, i) => { const b = pick(plan.bars); return {id:"note-" + i, text:thing() + ". " + pick(["Waiting to hear back.","Sam's team can help.","Worth another look next month."]), date:near(-60, 90), lane:b.lane, author:who(), on:"bar:" + b.id, added:stamp(int(1, 60))}; });
  plan.updates = Array.from({length:900}, (_, i) => { const b = pick(plan.bars); return {id:"upd-" + i, item:r() < 0.5 && b.tasks.length ? "task:" + pick(b.tasks).id : "bar:" + b.id, at:at(int(0, 120), int(1, 9)), by:who(), text:pick(["Halfway there.","Waiting on the vendor.","Done with the hard part.","Moved a week because of the outage."]) + " Next: " + thing().toLowerCase() + "."}; });
  plan.own = Array.from({length:160}, (_, i) => ({id:"own-" + String(i).padStart(12, "0"), text:pick(["Ask about","Read up on","Book time for","Send notes on"]) + " " + pick(WHAT), owner:i < 45 ? plan.people[0].id : who(), ...(i % 4 ? {} : {closed:{as:"done", by:plan.people[0].id, at:at(int(0, 20))}})}));
  plan.views = Array.from({length:24}, (_, i) => ({id:"view-" + i, name:AREAS[i] + (i % 2 ? ", next three sprints" : ""), def:{filter:{lanes:[plan.lanes[i].id]}, zoom:"weeks", rows:"lanes"}}));
  plan.changes = Array.from({length:700}, (_, i) => { const b = pick(plan.bars); return {id:"chg-" + i, by:who(), at:at((700 - i) / 24, 9), what:pick(["Moved","Renamed","Set the owner of","Marked as done:"]) + " " + b.label.slice(0, 60), ops:[{type:"bars", op:"set", id:b.id, field:"status", prev:"notstarted", value:"inprogress"}]}; });
  const wk = w => s0 + w * 7 * DAY, info = () => ({b:Object.fromEntries(plan.bars.map(b => [b.id, [b.label.slice(0, 60), iso(wk(b.start + int(-1, 1))), iso(wk(b.start + b.span) - DAY), b.status, b.lane, 0]])), t:{}, m:Object.fromEntries(plan.milestones.map(m => [m.id, [m.what.slice(0, 60), iso(wk(Math.floor(m.at)))]])), dv:{}});
  plan.snapshots = Array.from({length:8}, (_, i) => ({id:"snap-" + i, name:"Monthly review " + (i + 1), takenAt:at((8 - i) * 30), by:who(), base:{}, info:info()}));
  plan.reports = Array.from({length:26}, (_, i) => ({id:"rep-" + i, at:at(i * 7 + 1), by:who(), status:pick(["ontrack","ontrack","atrisk"]), title:"Week of " + iso(T - (i * 7 + 1) * DAY), sections:Object.fromEntries(["ontrack","changed","risk","decisions","next"].map(k => [k, Array.from({length:5}, thing).join(". ") + "."]))}));
  const live = Object.keys(status.issues), names = status.sprints.map(s => s.id).slice(0, -1);
  plan.proposals = Array.from({length:80}, (_, i) => ({id:"prop-" + i, server:status.jiraBase, key:pick(loose), field:pick(["points","labels+"]), value:i % 2 ? "customer-promise" : 5, seen:{value:"", at:at(3)}, why:"Agreed in planning", review:{state:i % 3 ? "proposed" : "approved", by:who(), at:at(1)}})).map(p => ({...p, value:p.field === "points" ? 5 : "customer-promise"}));
  plan.planningGuide = [{id:"purpose", text:"Give every customer one place to see their work, by the end of the year."}, ...plan.lanes.map(l => ({id:"lane:" + l.id, text:"Keep " + l.name.toLowerCase() + " simple. Ship small pieces and tell support first."}))];

  // what the team's own Jira searches found and nobody has placed yet
  const mk = (key, epic, i) => ({key, summary:thing(), status:"To Do", category:"todo", assignee:"", assigneeKey:"", assigneeUser:"", due:"", updated:at(int(1, 60)), resolved:false, resolution:"", type:epic ? "Epic" : i % 5 ? "Story" : "Bug", epic:"", parent:"", sprint:"", sprintId:0, sprintStart:"", sprintEnd:"", sprintState:"", points:epic ? null : int(1, 8), isEpic:epic, priority:pick(["High","Medium","Low"]), labels:[], url:"https://jira.example.com/browse/" + key, created:at(int(60, 200))});
  const epics = Array.from({length:180}, (_, i) => mk("NEW-" + (i + 1), true, i)), stories = Array.from({length:700}, (_, i) => mk("NEW-" + (i + 1001), false, i));
  const issues = {kind:"sightline-jira-issues", version:2, generatedAt:status.generatedAt, jiraBase:"https://jira.example.com", jql:"project = NEW", total:880, truncated:false,
    searches:[{name:"Epics", jql:"project = NEW AND type = Epic", total:180, truncated:false, keys:epics.map(x => x.key)}, {name:"Open stories", jql:"project = NEW AND type != Epic", total:700, truncated:false, keys:stories.map(x => x.key)}], issues:[...epics, ...stories]};
  status.generatedAt = issues.generatedAt = new Date(Math.min(Date.now(), T + 8 * 3600000)).toISOString();
  return {plan, status, issues};
}
module.exports = {everything};
if (require.main === module){
  const out = process.argv[2] || "everything", g = everything(), text = JSON.stringify(g.plan);
  fs.mkdirSync(path.join(out, "jira"), {recursive:true});
  fs.writeFileSync(path.join(out, "plan.json"), text); fs.writeFileSync(path.join(out, "jira/status.json"), JSON.stringify(g.status)); fs.writeFileSync(path.join(out, "jira/issues.json"), JSON.stringify(g.issues));
  console.log(`${out}: ${(text.length / 1048576).toFixed(2)} MB plan, ` + Object.entries(g.plan).filter(([, v]) => Array.isArray(v) && v.length).map(([k, v]) => `${v.length} ${k}`).join(", ") + `, ${g.plan.bars.reduce((n, b) => n + b.tasks.length, 0)} tasks, ${Object.keys(g.status.issues).length + g.issues.issues.length} Jira issues`);
}
