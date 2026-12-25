// The simple pages: Coming up (what Sightline opens on), Projects, People and More. What each one shows from the plan and
// from Jira, what it leaves out for a team that doesn't use it, and that looking at them never changes the plan.
// Fails on the build before this. The plan here is small and invented, dated around today so "coming up" has something in it.
const {JSDOM, VirtualConsole} = require("jsdom"), fs = require("fs"), path = require("path");
const html = fs.readFileSync(process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html"), "utf8").replace(/<link[^>]+fonts[^>]+>/, "");
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "sample-plan.json"), "utf8"));
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x !== "" ? "  (" + String(x).slice(0, 300) + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 110000).unref();
const wait = ms => new Promise(r=>setTimeout(r, ms));
const now = new Date(), DAY = 864e5, mon = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())); mon.setUTCDate(mon.getUTCDate() - (mon.getUTCDay() + 6) % 7);
const day = n => new Date(+mon + n * DAY).toISOString().slice(0, 10);            // n days after this week's Monday
const sprints = names => names.map((name, i)=>({id:"s" + i, name, weeks:2, goal:""}));
const PLAN = (over = {}) => ({meta:{title:"Sample", start:day(-14), weeks:14, sprintWeeks:2, firstSprint:0, planId:"p-201"}, lanes:[{id:"l1", name:"Search"}],
  people:[{id:"pa", name:"Avery Stone", role:"Lead"}, {id:"pb", name:"Blake Rivera", off:[{from:day(14), to:day(18)}]}], holidays:[{date:day(9), name:"Founders Day"}],
  bars:[{id:"b1", lane:"l1", start:0, span:5, label:"Search relevance", owners:["pa"], status:"inprogress", kind:"work", blocked:{reason:"waiting on test data", since:day(-3)}},
    {id:"b2", lane:"l1", start:3, span:3, label:"Usage dashboard", owners:["pb"], status:"notstarted", kind:"work"}, {id:"b3", lane:"l1", start:0, span:1, label:"Old search", owners:["pa"], status:"done", kind:"work"}],
  milestones:[{id:"m1", what:"Search goes live", lane:"l1", at:6.2, status:"commit"}], gates:[], decisions:[], risks:[], sprints:sprints(["S0","S1","S2","S3","S4","S5","S6"]),
  meetings:[{id:"mt1", title:"Standup", date:day(-14), time:"09:30", end:"09:45", recur:{freq:"daily", weekdays:true, every:1}}, {id:"mt2", title:"Demo day", date:day(11), time:"14:00", end:"15:00"}], ...over});
const JIRA = {kind:"sightline-jira-status", generated:new Date().toISOString(), version:1, tracker:{kind:"jira", server:"https://jira.example.com"}, issues:{}, rollups:{},
  sprints:[{id:7, name:"Sprint 42", state:"active", start:day(0), end:day(13), goal:"Ship the index"}, {id:8, name:"Sprint 43", state:"future", start:day(14), end:day(27)}],
  releases:[{id:"301", name:"1.5", project:"ABC", date:day(16), released:false}]};
async function open({ui, hash, plan, jira} = {}){
  const dom = new JSDOM(html, {runScripts:"dangerously", pretendToBeVisual:true, url:"https://local.test/" + (hash || ""), virtualConsole:new VirtualConsole(), beforeParse(w){
    if (ui) w.localStorage.setItem("timeline-planner-ui", JSON.stringify(ui));
    w.HTMLDialogElement.prototype.showModal = function(){ this.open = true; }; w.HTMLDialogElement.prototype.close = function(){ this.open = false; };
    w.showOpenFilePicker = async()=>[]; w.showSaveFilePicker = async()=>null; w.indexedDB = undefined; w.confirm = ()=>true; w.prompt = ()=>"Tester"; w.alert = ()=>{}; w.URL.createObjectURL = ()=>"blob:x"; w.URL.revokeObjectURL = ()=>{};
    w.HTMLAnchorElement.prototype.click = function(){}; w.Element.prototype.scrollIntoView = function(){}; w.scrollTo = ()=>{}; w.HTMLCanvasElement.prototype.getContext = ()=>null;
    w.CSS = w.CSS || {}; w.CSS.escape = w.CSS.escape || (s=>s); w.errs = []; w.addEventListener("error", e=>w.errs.push(e.message)); }});
  const w = dom.window, d = w.document, ev = s=>w.eval(s); await wait(250);
  if (plan){ w.__p = JSON.stringify(plan); w.__j = jira ? JSON.stringify(jira) : ""; ev("askWhoOnStart = ()=>{}; S = normalize(JSON.parse(__p), false); if (__j) JIRA = parseJiraStatus(__j); goWs('upcoming'); render();"); }
  const $ = s=>d.querySelector(s), $$ = s=>[...d.querySelectorAll(s)];
  return {w, d, ev, $, $$, text:s=>($(s) || {}).textContent || "", rows:()=>$$("#ezTl .ezrow[data-row]").map(x=>x.dataset.row).join(" "), go:k=>{ const top = $(`#ezNav [data-easy="${k}"]`); if (top) top.click(); else { $('#ezNav [data-easy="more"]').click(); $(`#ezMore [data-page="${k}"]`).click(); } },
    item:l=>$$("#ezTl .ezit").find(x=>x.querySelector(".lb").textContent === l)};
}
(async()=>{
  const sec = async (n, fn) => { try { await fn(); } catch(e){ ok(n + " ran", false, String(e && e.stack || e).slice(0, 280)); } };
  await sec("O", async()=>{
    const p = await open(); ok("O1 a first open lands on The plan, with four pages to choose from", p.ev("UI.ws") === "theplan" && p.d.body.classList.contains("simple") && p.$$("#ezNav button").map(b=>b.textContent).join() === "The plan,For you,Share,More" && p.$('#ezNav [aria-current="page"]').textContent === "The plan");
    ok("O2 …and offers the same three ways to start as before", !!p.$("#ezOpenPlan") && !!p.$("#ezNewPlan") && !!p.$("#ezLocal"));
    const q = await open({ui:{ws:"timeline"}}); ok("O3 someone who used the Timeline before opens on The plan too", q.ev("UI.ws") === "theplan", q.ev("UI.ws"));
    const l = await open({ui:{ws:"timeline", startWith:""}}); ok("O4 …unless they chose where they left off", l.ev("UI.ws") === "timeline", l.ev("UI.ws"));
    const h = await open({hash:"#ws=timeline"}); ok("O5 a link still opens the page it points to, with the full menu", h.ev("UI.ws") === "timeline" && !h.d.body.classList.contains("simple"));
    h.$("#navHome").click(); ok("O6 the name at the top goes to The plan", h.ev("UI.ws") === "theplan");
  });
  await sec("C", async()=>{
    const p = await open({plan:PLAN()}), was = p.ev("JSON.stringify(S)");
    ok("C1 a team without sprints sees no sprint row", p.rows() === "holidays dates ceremonies projects away", p.rows());
    ok("C2 the top line is the next date", /^Next: Search goes live, /.test(p.text(".ezslab h1")), p.text(".ezslab h1"));
    ok("C3 a daily meeting is named under the chart, not drawn on every day", !p.item("Standup") && /Standup/.test(p.text("#ezDaily")) && !!p.item("Demo day"));
    ok("C4 finished work isn't drawn", !p.item("Old search") && !!p.item("Search relevance") && !!p.item("Usage dashboard"));
    ok("C5 a stuck project is marked and named, with its reason", p.item("Search relevance").classList.contains("look") && /Search relevance is stuck: waiting on test data/.test(p.text("#ezNeed")), p.text("#ezNeed"));
    ok("C6 Next up is in date order", (()=>{ const t = p.$$("#ezNext .n").map(x=>x.textContent); return t[0] === "Founders Day" && t.indexOf("Demo day") === 1 && t.indexOf("Blake Rivera away") === 2; })(), p.$$("#ezNext .n").map(x=>x.textContent).join(" | "));
    ok("C7 every item says its name and days to a screen reader", p.$$("#ezTl .ezit").every(x=>/, \w+ \d/.test(x.getAttribute("aria-label"))) && /Needs a look: Stuck/.test(p.item("Search relevance").getAttribute("aria-label")));
    p.$("#ezRowsBtn").click(); const box = p.$('[data-rowon="holidays"]'); box.checked = false; box.dispatchEvent(new p.w.Event("change"));
    ok("C8 a row can be turned off, for this browser only", !/holidays/.test(p.rows()) && JSON.parse(p.ev("localStorage.getItem('timeline-planner-ui')")).upRows.holidays === false, p.rows());
    ok("C9 looking and choosing rows leave the plan as it was", p.ev("JSON.stringify(S)") === was);
    const u = await open({plan:PLAN({sprints:sprints(["Sprint 1","Sprint 2","Sprint 3","Sprint 4"])})}); ok("C10 a team that named its sprints sees them", /^sprints /.test(u.rows()) && !!u.item("Sprint 2"), u.rows());
    ok("C11 no page errors", !p.w.errs.length && !u.w.errs.length, [...p.w.errs, ...u.w.errs].join(" | "));
  });
  await sec("J", async()=>{
    const p = await open({plan:PLAN(), jira:JIRA}); ok("J1 Jira's sprints and releases are drawn", !!p.item("Sprint 42") && !!p.item("Release 1.5"), p.rows());
    ok("J2 the next release leads the page", /^Release 1\.5 goes out /.test(p.text(".ezslab h1")), p.text(".ezslab h1"));
    p.item("Release 1.5").click(); ok("J3 picking it says it comes from Jira", /From Jira/.test(p.text(".ezitem")) && /Not out yet/.test(p.text(".ezitem")), p.text(".ezitem"));
    p.item("Founders Day").click(); ok("J4 …and a holiday says it was added here", /Added here/.test(p.text(".ezitem")) && p.$$(".ezitem").length === 1);
    ok("J5 none of it is copied into the plan", !/Sprint 42|"1\.5"/.test(p.ev("JSON.stringify(S)")));
  });
  await sec("I", async()=>{
    const p = await open({plan:PLAN()}); p.item("Search relevance").click();
    ok("I1 picking a project shows when, who and why it needs a look", /Avery Stone/.test(p.text(".ezitem")) && /Stuck/.test(p.text(".ezitem")) && p.d.activeElement.id === "ezItemH", p.text(".ezitem"));
    p.ev("commit(s=>{ s.bars[0].chartName = 'Better search'; s.bars[0].label = 'Better search'; })"); ok("I2 a change to the plan shows at once", /Better search/.test(p.text("#ezItemH")), p.text("#ezItemH"));
    p.$("#ezItemAsk").click(); ok("I3 Ask for a change starts the question with its name", /^About "Better search"/.test(p.$("#ezAskIn").value) && p.d.activeElement.id === "ezAskIn", p.$("#ezAskIn").value);
    p.ev("commit(s=>{ s.bars = s.bars.filter(b=>b.id !== 'b1'); })"); ok("I4 an item someone deleted closes", !p.$(".ezitem"));
    p.item("Usage dashboard").click(); p.$("#ezItemOpen").click(); ok("I5 Open full details goes to it in the full planner", !p.d.body.classList.contains("simple") && p.ev("UI.ws") === "timeline", p.ev("UI.ws"));
    const x = await open({plan:PLAN({holidays:[{date:day(9), name:'<img src=x onerror="window.bad=1">'}]})}); ok("I6 names from the plan are shown as text", !x.$("#upcomingWs img") && !x.w.bad && /<img/.test(x.text("#ezNext")));
  });
  await sec("P", async()=>{
    const p = await open({plan:PLAN()}), was = p.ev("JSON.stringify(S)"); p.go("projects");
    ok("P1 Projects lists what's in progress and what starts later, soonest finish first", p.$$("#projectsWs [data-project]").map(x=>x.dataset.project).join() === "b1,b2" && /Starting later/.test(p.text("#projectsWs")), p.$$("#projectsWs [data-project]").map(x=>x.dataset.project).join());
    ok("P2 …with its status as a word, and what's done behind a button", /Stuck/.test(p.text('[data-project="b1"]')) && /Not started/.test(p.text('[data-project="b2"]')) && p.text("#ezDone") === "Show 1 done");
    p.go("team"); ok("P3 People shows each person's projects and time off", /Search relevance/.test(p.text('[data-who="pa"]')) && /Away /.test(p.text('[data-who="pb"]')) && /Here \d+ of \d+ days/.test(p.text('[data-who="pa"]')), p.text("#ezPeople"));
    p.go("more"); const pages = p.$$("#sidenav .sngroup .snp").map(x=>x.id), there = p.$$("#ezMore [data-page]").map(x=>x.dataset.page);
    ok("P4 More has every page of the full menu, each with a line on what it's for", pages.length === 11 && pages.every(x=>there.includes(x)) && p.$$("#ezMore [data-page]").every(x=>x.querySelector("span").textContent), [pages.length, there.length, p.$$("#ezMore [data-page]").filter(x=>!x.querySelector("span").textContent).map(x=>x.dataset.page)].join());
    p.$('#ezMore [data-page="tab-today"]').click(); ok("P5 …and opens it", p.ev("UI.ws") === "today" && !p.d.body.classList.contains("simple"));
    ok("P6 going through the pages leaves the plan as it was", p.ev("JSON.stringify(S)") === was);
    ok("P7 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  await sec("A", async()=>{
    const p = await open({plan:PLAN()}); p.ev("window._copied = ''; copyText = t => { _copied = t; };"); const i = p.$("#ezAskIn"); i.value = "Add a holiday on Friday"; i.dispatchEvent(new p.w.Event("input")); p.$("#ezAskGo").click(); await wait(20);
    ok("A1 with no assistant connected, Ask says so and keeps the question", /No assistant is connected here yet/.test(p.text("#ezAskNote")) && !!p.$("#ezConnect") && p.$("#ezAskIn").value === "Add a holiday on Friday");
    ok("A2 …and copies it, asking for changes to review", /sightline-plan skill\. Add a holiday on Friday/.test(p.ev("_copied")) && /for me to review/.test(p.ev("_copied")), p.ev("_copied"));
    p.$("#addBtn").click(); const kinds = p.$$("#addMenu button").map(b=>b.textContent); ok("A3 + Add offers the four things people add here", ["Project","Date to hit","Holiday","Time off"].every(k=>kinds.some(x=>x.includes(k))) && kinds.length === 4, kinds.join(" | "));
    ok("A4 the fixture plan draws without errors", (p.w.__f = JSON.stringify(FIX), p.ev("S = normalize(JSON.parse(__f), false); ['upcoming','projects','team','more'].forEach(k=>goWs(k)); errs.length") === 0), p.w.errs.join(" | "));
  });
  await sec("V", async()=>{ // found in review
    const p = await open({plan:PLAN(), jira:JIRA}); p.item("Release 1.5").click();
    p.ev(`JIRA = parseJiraStatus(${JSON.stringify(JSON.stringify({...JIRA, releases:[{...JIRA.releases[0], released:true, date:day(17)}]}))}); render()`);
    ok("V1 an open release follows a new sync", /StatusOut/.test(p.text(".ezitem")) && !/Not out yet/.test(p.text(".ezitem")), p.text(".ezitem"));
    p.go("projects"); p.$('[data-project="b1"]').click(); const vis = p.$("#projectsWs");
    ok("V2 opening an item on Projects after Coming up puts focus on it", vis.contains(p.d.activeElement) && p.d.activeElement.id === "ezItemH", p.d.activeElement.id);
    p.$('#projectsWs #ezItemAsk').click(); ok("V3 …and Ask for a change reaches the box on screen", vis.contains(p.d.activeElement) && p.d.activeElement.id === "ezAskIn" && p.$$("#ezAskIn").length === 1, p.$$("#ezAskIn").length);
    const bare = {people:[], holidays:[], bars:[], milestones:[], meetings:[]}, q = await open({plan:PLAN(bare), jira:{...JIRA, sprints:[]}}); ok("V4 a plan with only Jira releases shows them, not an empty page", !!q.item("Release 1.5"), q.text(".ezslab h1"));
    const u = await open({plan:PLAN({...bare, sprints:sprints(["Sprint 1","Sprint 2","Sprint 3","Sprint 4"])})}); ok("V5 …and so does one with only named sprints", !!u.item("Sprint 2"), u.text(".ezslab h1"));
    const n = await open({plan:PLAN(bare)}); ok("V6 …but a new, blank plan still says nothing is planned", /Nothing planned yet|See what your team/.test(n.text(".ezslab h1")), n.text(".ezslab h1"));
    const pp = PLAN(); pp.people[0].jira = {key:"u1", user:"avery", name:"Avery Stone"}; const c = await open({plan:pp, jira:JIRA}); c.ev("capOf = () => 8"); c.go("team");
    ok("V7 points show only for someone linked to Jira; for anyone else they're not known, never zero", /0 of 8 points/.test(c.text('[data-who="pa"]')) && !/of 8 points/.test(c.text('[data-who="pb"]')) && /Points not known/.test(c.text('[data-who="pb"]')), c.text("#ezPeople"));
    c.ev("epicRollup = () => ({total:4, done:1, cut:true}); goWs('projects')"); c.$('[data-project="b1"]').click(); ok("V8 a partial count of stories says it's partial", /1 of 4 stories done \(partial\)/.test(c.text(".ezitem")), c.text(".ezitem"));
  });
  await sec("E", async()=>{ // a shared file: read-only until someone starts editing, and the buttons to save and finish are there while they do
    const p = await open(), t = {v:JSON.stringify(PLAN())}, shown = s => { const e = p.$(s); return !!e && !e.hidden && p.w.getComputedStyle(e).display !== "none"; };
    p.w.__hd = {name:"sample-plan.json", async getFile(){ const x = t.v; return {size:x.length, lastModified:1, text:async()=>x}; }, async createWritable(){ let b = ""; return {write:async x=>{ b += x; }, close:async()=>{ t.v = b; }}; }, async queryPermission(){ return "granted"; }, async requestPermission(){ return "granted"; }};
    p.ev("askWhoOnStart = ()=>{}; whoAmI = (x, cb)=>cb && cb();"); await p.ev("adopt(__hd, true)"); await wait(50); p.ev("stopAuto(); setMe('pa'); goWs('upcoming');");
    ok("E1 a shared plan can be edited from here: Start editing shows, and the file's status line doesn't", shown("#startEdit") && !shown("#editstrip"));
    await p.ev("startEditing()"); p.ev("commit(s=>{ s.bars[0].chartName = 'Better search'; })"); await wait(50);
    const acts = p.$$("#editstrip button").map(b=>b.textContent); ok("E2 …and while editing, Save and Done editing are on the page", shown("#editstrip") && acts.includes("Save") && acts.includes("Done editing"), acts.join(" | "));
    p.$('#editstrip [data-act="Save"]').click(); await wait(300); ok("E3 …and Save saves", /Better search/.test(t.v), p.text("#status"));
  });
  await sec("F", async()=>{
    const plan = PLAN(), one = plan.bars[0]; plan.bars = Array.from({length:140}, (_, i)=>({...one, id:"f" + i, label:`Project ${i} with a name long enough to be cut`, chartName:"", status:"notstarted"}));
    const p = await open({plan}); p.go("projects"); const n = ()=>p.$$(".ezp").length;
    ok("F1 140 projects: one line each, and 50 drawn at first", n() === 50 && !!p.$(".ezlist.compact") && !!p.$(".ez.full"), n());
    const all = p.$("#projectsWs [data-all]"); ok("F2 …with a button that says how many there are", /^Show all 1\d\d$/.test(all.textContent), all.textContent);
    all.click(); ok("F3 …that shows them all, and can put them back", n() === 140 && p.$("#projectsWs [data-all]").getAttribute("aria-expanded") === "true", n());
    ok("F4 a cut name is whole in its tooltip", /cut$/.test(p.$(".ezp .n").title), p.$(".ezp .n").title);
    p.$("#projectsWs [data-all]").click(); ok("F5 …back to 50", n() === 50, n());
    ok("F6 a small team keeps the roomy rows", await (async()=>{ const q = await open({plan:PLAN()}); q.go("projects"); return !q.$(".ez.full") && !q.$("#ezFindProject"); })());
    ok("F7 the arcs are decoration: hidden from screen readers, and they rise once, not on every redraw", p.$(".ezarcs").getAttribute("aria-hidden") === "true" && !p.$(".ezarcs").classList.contains("rise"));
    ok("F8 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  await sec("N", async()=>{ // ten times the size: late work comes first, and the project bars say something
    const plan = PLAN(), one = {...plan.bars[1]}, bar = (i, over) => ({...one, id:"n" + i, label:"Work " + i, chartName:"", ...over}); plan.meta.weeks = 40;
    plan.bars = [...Array.from({length:20}, (_, i)=>bar(i, {start:0, span:20 + i % 5, status:"inprogress"})), ...Array.from({length:5}, (_, i)=>bar(100 + i, {start:0, span:1, status:"inprogress"})), bar(200, {start:3, span:1.6, label:"Ends soon", owners:["pa"], status:"inprogress"}), bar(201, {start:0, span:20, status:"notstarted"})];
    const p = await open({plan}), before = (a, b) => !!(p.$(a).compareDocumentPosition(p.$(b)) & 4), n = ()=>p.$$("#ezNeed [data-need]").length;
    ok("N1 what needs a look comes before the weeks, and says how many", before("#ezNeed", "#ezTl") && p.text("#ezNeed h2") === "5 projects need a look", p.text("#ezNeed"));
    ok("N2 …three at first, with a button for the rest", n() === 3 && p.text("#ezNeedMore") === "Show all 5", n() + " " + p.text("#ezNeedMore"));
    p.$("#ezNeedMore").click(); ok("N3 …that shows them all, keeps your place, and can put them back", n() === 5 && p.d.activeElement.id === "ezNeedMore" && p.text("#ezNeedMore") === "Show fewer", n());
    ok("N4 the top of the page says how many projects are late", p.text("#upcomingWs .ezslab .sub") === "5 projects late", p.text("#upcomingWs .ezslab .sub"));
    const soon = p.item("Ends soon"); ok("N5 a project that finishes in these weeks is drawn ahead of ones that run right through", !!soon && soon.matches('[data-row="projects"] *'), p.$$('[data-row="projects"] .lb').map(x=>x.textContent).join());
    const more = p.$('[data-more="projects"]').textContent; ok("N6 …and the rest are counted, with when they finish", /^Show \d+ more that finish after \w+ \d+$/.test(more), more);
    ok("N7 a project's bar says its status and when it finishes", !!soon && /\. Working/.test(soon.getAttribute("aria-label")) && !!p.$('[data-row="projects"] .ezit.past svg') && /^to \w+ \d/.test(p.text('[data-row="projects"] .ezit.past .to')), soon && soon.getAttribute("aria-label"));
    p.go("projects"); ok("N8 Projects counts only started work as in progress, and says what hasn't started", p.text("#projectsWs h1") === "26 projects in progress" && /1 past its start date and not started/.test(p.text("#projectsWs .sub")), p.text("#projectsWs .ezslab"));
    p.$("#ezFindProject").click(); ok("N9 Find a project opens the search box, and it stays open", !p.$("#findPop").hidden); await wait(30);
    p.$("#projectsWs h1").click(); ok("N10 …until you click somewhere else", p.$("#findPop").hidden);
    ok("N11 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  console.log(R.join("\n")); const f = R.filter(r=>r.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
