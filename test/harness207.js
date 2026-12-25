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
  console.log(R.join("\n")); const f = R.filter(x=>x.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
