// A big plan on every page: the work starts near the top, a long message is said in full once, and numbers and names read well.
// Fails on 1.199.0. The plan is small and invented.
const {JSDOM, VirtualConsole} = require("jsdom"), fs = require("fs"), path = require("path");
const html = fs.readFileSync(process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html"), "utf8").replace(/<link[^>]+fonts[^>]+>/, "");
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "sample-plan.json"), "utf8"));
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x !== "" ? "  (" + String(x).slice(0, 300) + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 110000).unref();
const wait = ms => new Promise(r=>setTimeout(r, ms));
const now = new Date(), DAY = 864e5, mon = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())); mon.setUTCDate(mon.getUTCDate() - (mon.getUTCDay() + 6) % 7);
const day = n => new Date(+mon + n * DAY).toISOString().slice(0, 10);            // n days after this week's Monday
const sprints = names => names.map((name, i)=>({id:"s" + i, name, weeks:2, goal:""}));
const PLAN = (over = {}) => ({meta:{title:"Sample", start:day(-14), weeks:14, sprintWeeks:2, firstSprint:0, planId:"p-207"}, lanes:[{id:"l1", name:"Search"}],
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
  return {w, d, ev, $, $$, text:s=>($(s) || {}).textContent || "", rows:()=>$$("#ezTl .ezrow[data-row]").map(x=>x.dataset.row).join(" "), go:k=>$(`#ezNav [data-easy="${k}"]`).click(),
    item:l=>$$("#ezTl .ezit").find(x=>x.querySelector(".lb").textContent === l)};
}
const FILE = async (p, plan) => { const t = {v:JSON.stringify(plan)};
  p.w.__hd = {name:"plan.json", async getFile(){ const x = t.v; return {size:x.length, lastModified:1, text:async()=>x}; }, async createWritable(){ let b = ""; return {write:async x=>{ b += x; }, close:async()=>{ t.v = b; }}; }, async queryPermission(){ return "granted"; }, async requestPermission(){ return "granted"; }, async isSameEntry(){ return false; }};
  p.ev("askWhoOnStart = ()=>{}; whoAmI = (x, cb)=>cb && cb();"); await p.ev("adopt(__hd, true)"); await wait(50); p.ev("stopAuto(); setMe('pa');"); return t; };
(async()=>{
  const sec = async (n, fn) => { try { await fn(); } catch(e){ ok(n + " ran", false, String(e && e.stack || e).slice(0, 280)); } };
  const chain = Array.from({length:7}, (_, i)=>({id:"x" + i, lane:"l1", start:0, span:2, label:"Item " + i, status:"notstarted", kind:"work", ...(i ? {dependsOn:["x0"]} : {})}));
  await sec("T", async()=>{
    const p = await open(), shown = s => { const e = p.$(s); return !!e && !e.hidden && p.w.getComputedStyle(e).display !== "none"; }; await FILE(p, PLAN({bars:chain}));
    const pages = ["cap-load", "tab-list", "delivery-milestones", "delivery-decisions", "set-calendar", "set-tags", "tab-roadmap", "tab-standup"], bad = pages.filter(id=>{ p.ev(`goPart(${JSON.stringify(id)})`); return shown("#editstrip") || !shown("#startEdit"); });
    ok("T1 while reading, no page repeats that it's read-only: the file button says so, and Start editing is beside it", !bad.length && /read-only/.test(p.text("#sourceText")), bad.join(" "));
    const nag = pages.filter(id=>{ p.ev(`goPart(${JSON.stringify(id)})`); return !!p.$("#banners .banner.warn"); });
    ok("T2 what starts too early is listed on the Timeline, where it's moved, and not on every page", !nag.length, nag.join(" "));
    p.ev("goWs('timeline'); UI.tl = 'chart'; render()"); const b = p.text("#banners .banner.warn");
    ok("T3 ...there it's one line: two names, then how many more", /6 start before what they wait for finishes: Item \d, Item \d and 4 more/.test(b), b);
    ok("T4 the file button still names the file", /Shared file: plan\.json/.test(p.$("#source").title));
    p.$("#saygMenu").checked = true; p.$("#saygMenu").dispatchEvent(new p.w.Event("change")); await wait(20);
    ok("T5 Save as you go is in the File menu", p.ev("saygOn()") === true && p.ev("editable()") === true && shown("#editstrip")); p.ev("setSayg(false)"); await wait(20);
    p.ev("goPart('set-tags')"); await p.ev("startEditing()"); await wait(30); ok("T6 while editing, the strip with Save and Done editing is there", shown("#editstrip") && !shown("#startEdit") && !!p.$('#editstrip [data-act="Save"]'));
    ok("T7 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  await sec("S", async()=>{
    const p = await open({plan:PLAN()}), long = "Couldn't start editing: " + "the plan is too big to save, so delete something first. ".repeat(4);
    p.w.__l = long; p.ev("goPart('set-tags'); setStatus(__l)"); ok("S1 a message too long for the top bar is said in full under it", p.text("#banners").includes(long.trim()) && !!p.$("#saidClose"));
    p.$("#saidClose").click(); ok("S2 Close takes it away", !p.$("#saidClose")); p.ev("setStatus(__l); setStatus('Saved.')"); ok("S3 ...and so does the next thing said", !p.$("#saidClose") && p.text("#status") === "Saved.");
  });
  await sec("N", async()=>{
    const p = await open({plan:PLAN()}); ok("N1 big numbers have a comma", p.ev("ezN(1006, 'thing')") === "1,006 things" && p.ev("ezN(1, 'thing')") === "1 thing");
  });
  await sec("L", async()=>{
    const team = Array.from({length:30}, (_, i)=>({id:"q" + i, name:"Person " + String(i).padStart(2, "0"), jira:{key:"u" + i, user:"u" + i, name:"Person " + i}, off:[{from:day(20 + i), to:day(21 + i)}]}));
    const work = team.flatMap((x, i)=>Array.from({length:i === 29 ? 4 : 1}, (_, k)=>({id:`w${i}-${k}`, lane:"l1", start:26, span:4, label:`Work ${i} ${k}`, owners:[x.id], status:"notstarted", kind:"work"})));
    const story = i => ({type:"Story", summary:"Story " + i, status:"To Do", category:"new", assignee:"Person " + i % 30, assigneeKey:"u" + i % 30, sprint:"Sprint 42", sprintId:7, sprintState:"active", sprintStart:day(0), sprintEnd:day(13)});
    const p = await open({plan:PLAN({people:team, bars:work, meta:{title:"Sample", start:day(-7 * 26), weeks:60, sprintWeeks:2, firstSprint:0, planId:"p-207"}, sprints:sprints(Array.from({length:30}, (_, i)=>"S" + i))}),
      jira:{...JIRA, issues:Object.fromEntries(Array.from({length:40}, (_, i)=>["ABC-" + (i + 1), story(i)]))}}), more = k => p.$(`[data-long="${k}"]`), n = q => p.$$(q).length, first = () => p.text(".lnav b");
    p.ev("goPart('cap-load')");
    ok("L1 Load by week starts at last week, not months ago, and shows ten of thirty people", !!more("load") && n(".lgrid .c") === 120 && first().startsWith(p.ev("wkDate(Math.floor(todayWeek()) - 1)")), `${n(".lgrid .c")} ${first()}`);
    ok("L2 ...whoever has too much comes first", /Person 29/.test(p.text(".lgrid")) && p.text(".lgrid").indexOf("Person 29") < p.text(".lgrid").indexOf("Person 00"));
    const was = first(); p.$("#loadNext").click(); const later = first(); p.$("#loadNow").click(); ok("L3 Later and Now turn the weeks", later !== was && first() === was, `${was} / ${later}`);
    more("load").click(); ok("L4 Show all shows everyone, and folds again", n(".lgrid .c") === 360 && more("load").textContent === "Show the first 10" && p.d.activeElement === more("load"), n(".lgrid .c")); more("load").click();
    ok("L5 time off and Jira's people are ten long too", !!more("off") && !!more("jpeople") && /Show all 30 people in Jira/.test(more("jpeople").textContent));
    p.w.dispatchEvent(new p.w.Event("beforeprint")); const printed = n(".lgrid .c"); p.w.dispatchEvent(new p.w.Event("afterprint")); ok("L6 on paper everyone is there", printed === 360 && n(".lgrid .c") === 120, printed);
    p.ev("goPart('work-add')"); ok("L7 stories in a sprint: ten, then all forty, and Pick all still means all", !!more("sprint-loose") && /all 40 stories/.test(more("sprint-loose").textContent) && /Pick all 40/.test(p.d.body.textContent), more("sprint-loose")?.textContent);
    more("sprint-loose").click(); ok("L8 ...which open in place", /first 10/.test(more("sprint-loose").textContent));
    p.ev("goPart('tab-standup'); UI.layer = 'all'; render()"); const su = p.$('[data-long^="su:"]'); ok("L9 the sprint's people: ten, then a button for the rest", !!su && /Show all 3\d people/.test(su.textContent) && n(".sugrid .surow:not(.suhead)") === 10, su?.textContent + " " + n(".sugrid .surow:not(.suhead)"));
    ok("L10 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  await sec("M", async()=>{
    const N = (n, fn) => Array.from({length:n}, (_, i)=>fn(i)), team = N(30, i=>({id:"q" + i, name:"Person " + String(i).padStart(2, "0")}));
    const p = await open({plan:PLAN({people:team, meta:{title:"Sample", start:day(-7 * 30), weeks:80, sprintWeeks:2, firstSprint:0, planId:"p-207"}, sprints:sprints(N(40, i=>"S" + i)),
      bars:team.map((x, i)=>({id:"w" + i, lane:"l1", start:31, span:4, label:"Work " + i, owners:[x.id], status:"notstarted", kind:"work", effort:{low:1, likely:2, high:3}})),
      meetings:N(25, i=>({id:"mt" + i, title:"Meeting " + i, date:day(i), time:"09:30", end:"10:00"})), holidays:N(24, i=>({date:day(-7 * 10 + 7 * i + 2), name:"Holiday " + i})),
      proposals:N(24, i=>({id:"pr" + i, server:i < 22 ? "https://jira.example.com" : "https://other.example.com", key:"ABC-" + (i + 1), field:"points", from:null, to:5, state:"proposed", why:""}))}), jira:{...JIRA, jiraBase:"https://jira.example.com"}});
    const n = q => p.$$(q).length, more = k => p.$(`[data-long="${k}"]`);
    const ten = (id, k, q, all) => { p.ev(`goPart('${id}')`); const a = n(q), b = more(k); b && b.click(); const c = n(q); more(k) && more(k).click(); return a === 10 && !!b && c === all && n(q) === 10 ? "" : `${id}: ${a}, ${c}`; };
    const bad = [["team", "who", "#ezPeople [data-who]", 30], ["set-team", "team", "#t-team tbody tr", 30], ["set-meetings", "meet", "#t-meetings tbody tr", 25], ["cap-forecast", "fc", "#fcItems tbody tr", 30]].map(x=>ten(...x)).filter(Boolean);
    ok("M1 people, the team, meetings and the forecast: ten, then everyone, and back", !bad.length, bad.join(" | "));
    p.ev("goPart('set-days')"); const rows = () => p.$$("#t-holidays tbody tr"), val = r => [...r.querySelectorAll("input")].map(e=>e.value).join(" ") + r.textContent, first = rows()[0];
    ok("M2 a long list of holidays starts at the next one, and the past ones are a press away", rows().length === 10 && !!first && [...first.querySelectorAll("input[type=date]")].every(e=>e.value >= new Date(now.getTime() - DAY).toISOString().slice(0, 10)) && /past ones too/.test(more("hol")?.textContent || ""), first && val(first));
    more("hol")?.click(); ok("M3 ...with all of them", rows().length === 24, rows().length);
    p.ev("goPart('work-proposals')"); ok("M4 changes for a different Jira are counted, never just missing", /^2 more are for a different Jira/.test(p.text("#propOther")) && n("#propList .prow") === 10, p.text("#propOther") + " " + n("#propList .prow"));
    ok("M5 with none, no stray word is left", (p.ev("S.proposals = S.proposals.slice(0, 3); renderProposals()"), !p.$("#propOther") && !/null/.test(p.text("#proposalsWs"))));
    ok("M6 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  console.log(R.join("\n")); const f = R.filter(x=>x.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
