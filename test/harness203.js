// The pages under More in the simple look: the headline and the way back to More, the Timeline's simple view, Today, Sprint and
// Settings. Fails on the build before this. The plan is small and invented, dated around today.
const {JSDOM, VirtualConsole} = require("jsdom"), fs = require("fs"), path = require("path");
const html = fs.readFileSync(process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html"), "utf8").replace(/<link[^>]+fonts[^>]+>/, "");
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "sample-plan.json"), "utf8"));
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x !== "" ? "  (" + String(x).slice(0, 300) + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 110000).unref();
const wait = ms => new Promise(r=>setTimeout(r, ms));
const now = new Date(), DAY = 864e5, mon = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())); mon.setUTCDate(mon.getUTCDate() - (mon.getUTCDay() + 6) % 7);
const day = n => new Date(+mon + n * DAY).toISOString().slice(0, 10);            // n days after this week's Monday
const sprints = names => names.map((name, i)=>({id:"s" + i, name, weeks:2, goal:""}));
const PLAN = (over = {}) => ({meta:{title:"Sample", start:day(-14), weeks:14, sprintWeeks:2, firstSprint:0, planId:"p-203"}, lanes:[{id:"l1", name:"Search"}],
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
  const many = n => Array.from({length:n}, (_, i)=>({id:"x" + i, lane:i % 2 ? "l1" : "l2", start:-1, span:1, label:`Project number ${i}`, owners:i % 3 ? ["pa"] : ["pb"], status:"inprogress", kind:"work"}));
  const two = [{id:"l1", name:"Search"}, {id:"l2", name:"Platform"}];
  await sec("P", async()=>{
    const p = await open({plan:PLAN()}); p.ev("goWs('today')");
    ok("P1 a page under More has a headline, then the way back to More and no row of pages", p.$$("#pageTop h1").length === 1 && !p.$("#pgTabs") && /More/.test(p.text("#pgToMore")), p.text(".pgbar"));
    p.$("#pgToMore").click(); p.$('#ezPinned [data-pinpage="tab-standup"]').click(); ok("P2 a pinned page is two presses away: More, then it", p.ev("UI.ws") === "standup");
    p.ev("goWs('roadmap')"); ok("P3 a page that isn't pinned has the same way back", !!p.$("#pgToMore") && !p.$("#pgTabs"));
    p.$("#pgToMore").click(); p.$("#ezPinsGo").click(); ok("P4 Change pinned pages opens the menu of every page", !p.$("#sidenav").hidden); p.ev("showNav(false)");
    p.ev("setPin('delivery-milestones', true); goWs('more')"); ok("P5 pinning a page puts it on More at once", !!p.$('#ezPinned [data-pinpage="delivery-milestones"]')); p.ev("goWs('today')");
    ok("P6 the ask bar is on these pages too", !!p.$("#pageAsk #ezAskIn"));
    p.$("#ezAskIn").value = "Move it"; p.$("#ezAskIn").dispatchEvent(new p.w.Event("input", {bubbles:true})); p.$("#ezAskIn").focus(); p.ev("render()"); ok("P7 …and a redraw keeps what you typed", p.$("#ezAskIn").value === "Move it", p.$("#ezAskIn").value);
    p.ev("present = true; render()"); ok("P8 presenting shows the page alone", p.$("#pageTop").hidden && p.$("#pageAsk").hidden && p.$("#sidenav").hidden); p.ev("present = false; render()");
    ok("P9 no page errors", !p.w.errs.length, p.w.errs.join());
  });
  await sec("L", async()=>{
    const p = await open({plan:PLAN({lanes:two, bars:[...PLAN().bars, ...many(10)]}), jira:JIRA}), kept = p.ev("JSON.stringify(planOfRecord(S))"); p.ev("goWs('today')"); p.ev("goPart('tab-timeline')");
    ok("L1 the Timeline opens on the simple view", p.ev("tlSimple()") === true && !p.$("#tlEasy").hidden && p.$("#ws-timeline > .layout").hidden);
    ok("L2 the headline says what's stuck and late", /^1 stuck, 10 late$/.test(p.text("#pageTop h1")), p.text("#pageTop h1"));
    ok("L3 a group per workstream, with its projects and how many are late", p.$$("#tlRows [data-row^='l-']").length === 2 && /7 projects, (\d+ stuck, )?5 late/.test(p.text("#tlRows [data-row='l-l1']")), p.text("#tlRows [data-row='l-l1'] .tlg"));
    ok("L4 each project has its own line", p.$$("#tlRows [data-row='l-l1'] .ezit").length === 7 && !p.$("#tlRows [data-row='l-l1'] .ezmore"), p.$$("#tlRows [data-row='l-l1'] .ezit").length);
    const big = await open({plan:PLAN({lanes:two, bars:[...PLAN().bars, ...many(30)]}), jira:JIRA}); big.ev("goWs('today')"); big.ev("goPart('tab-timeline')");
    const shown = () => big.$$("#tlRows [data-row='l-l1'] .ezit").length, more = big.text("#tlRows [data-row='l-l1'] .ezmore"), all = Number((/(\d+) in all/.exec(more) || [0, 0])[1]);
    ok("L5 a long workstream shows ten and says how many more there are", shown() === 10 && /Show \d+ more, \d+ in all/.test(more), shown() + " " + more);
    big.$("#tlRows [data-row='l-l1'] .ezmore").click(); ok("L5a …which opens them all", shown() === all && all > 10, shown());
    p.$("#tlLate").click(); ok("L6 Late shows only the late ones", p.$$("#tlRows .ezit").length > 0 && p.$$("#tlRows .ezit").every(b=>/Project number/.test(b.textContent)) && p.$("#tlLate").getAttribute("aria-pressed") === "true"); p.$("#tlLate").click();
    const by = p.$("#tlBy"); by.value = "person"; by.dispatchEvent(new p.w.Event("change")); ok("L7 rows can be people", p.$$("#tlRows [data-row^='p-']").length === 2 && p.ev("UI.tlBy") === "person"); p.ev("UI.tlBy = 'lane'; render()");
    p.$$("#tlRows .ezit").find(b=>/Search relevance/.test(b.textContent)).click(); ok("L8 pressing a project shows it in place", /Search relevance/.test(p.text("#ezItemH")) && p.ev("tlSimple()") === true && p.ev("sel") === null);
    ok("L9 looking changes nothing in the plan", p.ev("JSON.stringify(planOfRecord(S))") === kept);
    p.ev("UI.filter = normFilter({people:['pb']}); render()"); ok("L10 filtered projects are counted, with a way to show them", /hide \d+ projects/.test(p.text("#tlCut")), p.text("#tlCut")); p.$("#tlShowAll").click(); ok("L10a …which does", !p.$("#tlCut"));
    const press = k => p.d.dispatchEvent(new p.w.KeyboardEvent("keydown", {key:k, bubbles:true})), on = () => p.d.activeElement.dataset.ez; p.d.activeElement.blur();
    press("j"); const j1 = on(); press("j"); const j2 = on(); press("k"); ok("L10b J and K step through the projects here too", !!j1 && !!j2 && j1 !== j2 && on() === j1, [j1, j2, on()].join());
    p.$("#tlChart").click(); ok("L11 Full chart has the whole Timeline", p.ev("tlSimple()") === false && !p.$("#ws-timeline > .layout").hidden && !!p.$("#gantt .bar"));
    p.ev("goWs('today')"); p.ev("goPart('tab-timeline')"); ok("L12 …and is what opens next time", p.ev("tlSimple()") === false); p.$("#tlSimpleGo").click(); ok("L13 Simple view goes back", p.ev("tlSimple()") === true);
    p.ev("select('bar','b1')"); ok("L14 anything that points at an item opens the full chart", p.ev("UI.ws === 'timeline' && !tlSimple()") === true);
    const e = await open({plan:PLAN({bars:[]})}); e.ev("goWs('today')"); e.ev("goPart('tab-timeline')"); ok("L15 a plan with no projects opens the full chart", e.ev("tlSimple()") === false);
    const dup = PLAN(); const par = dup.bars.find(b=>b.id === "b1"); par.epics = ["ABC-10"]; dup.bars.push({id:"leaf", lane:par.lane, parent:par.id, start:0, span:1, label:"Leaf for a story", jira:"ABC-20", status:"inprogress", kind:"work"});
    const q = await open({plan:dup, jira:{...JIRA, issues:{"ABC-20":{summary:"Story twenty", status:"In Progress", category:"inprogress"}, "ABC-21":{summary:"Story twenty-one", status:"In Progress", category:"inprogress"}}, rollups:{[par.epics[0]]:{total:2, todo:0, inprogress:2, done:0, unknown:0, points:0, pointsDone:0, unestimated:2, byState:{}, childrenCut:false, children:["ABC-20", "ABC-21"]}}}});
    const inside = q.ev(`(b => { const el = tlInside(b); return el ? [...el.querySelectorAll("li .g > :first-child")].map(x=>x.textContent) : []; })(S.bars.find(b=>b.id === "${par.id}"))`);
    ok("L15a a story that's already a piece of the project is listed once", inside.filter(x=>/Leaf for a story|Story twenty$/.test(x)).length === 1 && inside.includes("Story twenty-one"), inside.join(" | "));
    ok("L16 no page errors", !p.w.errs.length && !e.w.errs.length, p.w.errs.concat(e.w.errs).join());
  });
  await sec("E", async()=>{
    const p = await open({plan:PLAN({lanes:two}), jira:JIRA}); p.ev("goWs('today')"); p.ev("goPart('tab-timeline')");
    const esc = (el = p.d.activeElement) => el.dispatchEvent(new p.w.KeyboardEvent("keydown", {key:"Escape", bubbles:true, cancelable:true})), row = () => p.$$("#tlRows .tlrow").find(b=>/Search relevance/.test(b.textContent));
    ok("E1 the Timeline's buttons and the way back are in the page's top block", !!p.$("#pageTop #pgTools #tlBy") && !!p.$("#pageTop #pgToMore"));
    if (p.$("#tlBy")) p.$("#tlBy").focus(); p.ev("renderEasyKept()"); ok("E2 ...and a redraw keeps focus on them", !!p.$("#pgTools") && p.d.activeElement.id === "tlBy", p.d.activeElement.id);
    row().click(); ok("E3 the details say the name to a screen reader only, and take focus", p.$("#ezItemH").classList.contains("vh") && p.d.activeElement.id === "ezItemBox", p.d.activeElement.id);
    p.ev("renderEasyKept()"); ok("E4 ...and a redraw keeps it there", p.d.activeElement.id === "ezItemBox", p.d.activeElement.id);
    esc(); ok("E5 Escape closes them and goes back to the row", !p.$(".tldet") && p.d.activeElement === row(), p.d.activeElement.className);
    p.$("#tlChart").click(); p.ev("select('bar','b1')"); const bar = () => p.$('#gantt [data-sel="bar:b1"]');
    const box = p.d.createElement("textarea"); p.$("#side").append(box); box.value = "half a thought"; box.dispatchEvent(new p.w.Event("input", {bubbles:true}));
    p.d.activeElement.blur(); esc(p.d.body); ok("E6 Escape leaves a panel open while something is typed in it", p.ev("!!sel") === true && box.isConnected);
    box.value = ""; box.focus(); esc(); ok("E7 ...and closes it once there's nothing to lose, back to what opened it", p.ev("sel") === null && p.d.activeElement === bar(), p.d.activeElement.className);
    ok("E8 no page errors", !p.w.errs.length, p.w.errs.join());
  });
  await sec("F", async()=>{
    const p = await open({plan:PLAN({lanes:two}), jira:JIRA});
    const put = names => p.ev(`(()=>{ const b = barById("b1"); b.tasks = ${JSON.stringify(names)}.map((label, i)=>({id:"tn" + i, label, start:S.meta.start, days:1, owners:[], jira:"", status:"notstarted"})); render(); goWs("boards"); bdPath = []; bdIn("bar:b1"); })()`);
    const rows = () => p.$$("#boardsWs .prj .bditem b").filter(x=>/docs|copy/.test(x.textContent));
    put(["Shared name: docs", "Shared name: copy"]);
    ok("F1 a start every row has is left off the screen", rows().length === 2 && rows().every(x=>x.querySelector(".vh")?.textContent === "Shared name: "), rows().map(x=>x.innerHTML).join("|"));
    ok("F2 ...and the whole name stays for screen readers and on hover", rows().every(x=>x.textContent.startsWith("Shared name: ") && x.title === x.textContent));
    put(["Shared name: docs", "Other: copy"]);
    ok("F3 rows that don't share one keep their whole names", rows().length === 2 && rows().every(x=>!x.querySelector(".vh") && !x.title), rows().map(x=>x.innerHTML).join("|"));
  });
  await sec("G", async()=>{
    const p = await open({plan:PLAN({lanes:two}), jira:JIRA});
    const now = () => p.d.body.classList.contains("now");
    p.ev("goWs('today')"); ok("G1 a page with no past and future draws no header line", !now() && p.d.body.classList.contains("split"));
    p.ev("goPart('tab-timeline')"); ok("G2 the simple Timeline draws it", now(), p.d.body.className);
    p.$("#tlChart").click(); ok("G3 the full chart draws its own today line instead, with the days behind it washed", !now() && !!p.$("#gantt .pastwash") && !!p.$("#gantt .today"), p.d.body.className);
    p.ev("goWs('upcoming')"); ok("G4 Coming up washes the days behind today and keeps the today line", !!p.$("#upcomingWs .ezrow .t>b.ezpast") && !!p.$("#upcomingWs .ezrow .t>i"));
    p.ev("goWs('theplan')"); ok("G5 ...and so does The plan", !!p.$("#theplanWs .tpback i.past"));
    ok("G6 no page errors", !p.w.errs.length, p.w.errs.join());
  });
  await sec("T", async()=>{
    const p = await open({plan:PLAN({lanes:two, bars:many(12)})}); p.ev("UI.todayScope = 'team'; goWs('today')");
    ok("T1 Today's headline counts what's late, stuck or due", /^12 things are late, stuck or due today$/.test(p.text("#pageTop h1")), p.text("#pageTop h1"));
    const hot = () => p.$("#today .tsec.hot"); ok("T2 one list is the dark card, and it comes first", p.$$("#today .tsec.hot").length === 1 && p.$("#today .tsec") === hot());
    ok("T3 a long list shows five, then a button for the rest", hot().querySelectorAll("li").length === 5 && /Show all 12/.test(hot().textContent)); hot().querySelector(".tmore").click(); ok("T4 …which shows them all, and keeps focus on it", hot().querySelectorAll("li").length === 12 && p.d.activeElement === hot().querySelector(".tmore"));
    ok("T5 the late strip isn't repeated above it", !/12 late:/.test(p.text("#banners")));
    const q = await open({plan:PLAN({bars:[]})}); q.ev("goWs('today')"); ok("T6 with nothing waiting it says so", /Nothing is late, stuck or due today/.test(q.text("#pageTop h1")), q.text("#pageTop h1"));
    const iso = n => p.ev(`dayToIso(todayDay() + ${n})`), dec = async n => { const x = await open({plan:PLAN({bars:[], decisions:[{id:"d1", text:"Pick a vendor", state:"open", due:iso(n)}]})}); x.ev("UI.todayScope = 'team'; goWs('today')"); return x; };
    const d0 = await dec(0), d3 = await dec(3);
    ok("T6a a decision due today counts in the headline", /^1 thing is late, stuck or due today$/.test(d0.text("#pageTop h1")) && /1 decision due/.test(d0.text("#pageTop")), d0.text("#pageTop h1"));
    ok("T6b one due later this week is named, not called clear", /Nothing is late, stuck or due today/.test(d3.text("#pageTop h1")) && /1 decision is due in the next week/.test(d3.text("#pageTop")) && !/waiting on a decision/.test(d3.text("#pageTop")) && !!d3.$("#todaySum [data-tchip='Decisions due']"), d3.text("#pageTop"));
    ok("T7 no page errors", !p.w.errs.length && !q.w.errs.length, p.w.errs.concat(q.w.errs).join());
  });
  await sec("S", async()=>{
    const p = await open({plan:PLAN(), jira:JIRA}); p.ev("goWs('settings')");
    ok("S1 Settings is a page of its own: where the plan is, Jira, then every setting", p.ev("UI.ws") === "settings" && /only in this browser/.test(p.text("#pageTop h1")) && !!p.$("#setSave") && /Jira is connected/.test(p.text("#settingsWs")) && p.$$("#setCols section").length === 3);
    ok("S2 each setting says what it's set to now", /Sample, 14 weeks/.test(p.text("[data-set=details]")) && /None yet/.test(p.text("[data-set=tags]")) && /Not connected yet/.test(p.text("[data-set=assistant]")) && /Boards/.test(p.text("[data-set=start]")), p.text("#setCols"));
    p.$("[data-set=details]").click(); ok("S3 a setting opens where you change it", p.ev("UI.ws") === "plan" && p.ev("UI.planTab") === "details");
    const n = p.$("#planName"); ok("S4 Plan details has the plan's name", n.value === "Sample"); n.value = "New name"; n.dispatchEvent(new p.w.Event("input", {bubbles:true})); ok("S5 …and typing there renames it", p.ev("S.meta.title") === "New name", p.ev("S.meta.title"));
    p.ev("jiraDir = {name:'jira', queryPermission:async()=>'granted', getFileHandle:async()=>{ throw new Error('gone'); }}; goWs('settings')"); p.$("#setJiraReload").click(); await new Promise(r=>setTimeout(r, 60));
    ok("S5a when a reload fails, Settings says why instead of saying it worked", /has no Sightline Jira files/.test(p.ev("$('#status').textContent")), p.ev("$('#status').textContent"));
    ok("S6 no page errors", !p.w.errs.length, p.w.errs.join());
  });
  await sec("N", async()=>{
    const iss = (n, over = {}) => Object.fromEntries(Array.from({length:n}, (_, i)=>["ABC-" + (i + 1), {summary:"Story " + i, status:"In Progress", category:"inprogress", points:5, sprintId:7, sprint:"Sprint 42", assignee:"Avery Stone", assigneeKey:"avery", ...over}]));
    const plan = PLAN(); plan.people[0].jira = {key:"avery", user:"avery", name:"Avery Stone"}; plan.people[0].capacity = 20;
    const p = await open({plan, jira:{...JIRA, issues:iss(12)}}); p.ev("goWs('standup')");
    ok("N1 Sprint's headline says how the sprint is going, in points", /^Sprint 42 (is \d+ points? (behind|ahead)|is on track|ends today with \d+ points left)$/.test(p.text("#pageTop h1")), p.text("#pageTop h1"));
    ok("N2 what to settle is the dark card, and checks that passed are folded", p.$("#suCommit").classList.contains("hot") && p.$$("#suCommit > .bwclist .bwc.ok").length === 0 && p.$$("#bwcPassed .bwc.ok").length > 0 && !p.$("#bwcPassed").open, p.text("#suCommit header"));
    ok("N3 people are measured against what they can take", /1 person has too much/.test(p.text("#suCap h3")) && /\d+ over \d+/.test(p.text("#capMeters")), p.text("#capMeters"));
    ok("N4 the full capacity table is one press away", !!p.$("#capTable [data-cap]") && !p.$("#capTable").open);
    const col = p.$('#standupWs .surow[data-person="pa"] [data-label="In progress"]'); ok("N5 a long column shows five cards, then a button for the rest", col.querySelectorAll(".sucard").length === 5 && /Show 7 more/.test(col.textContent), col.querySelectorAll(".sucard").length);
    col.querySelector(".sumore").click(); ok("N6 …which shows them", p.$$('#standupWs .surow[data-person="pa"] .sucard').length === 12);
    ok("N7 no page errors", !p.w.errs.length, p.w.errs.join());
  });
  console.log(R.join("\n")); const f = R.filter(x=>x.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
