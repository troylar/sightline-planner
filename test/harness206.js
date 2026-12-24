// Fifteen pages: four at the top and eleven in the menu. Pages that share a job are one page with a button for each part, and
// every old link, key and pin still opens the right part. Fails on 1.195.0. The plan is small and invented.
const {JSDOM, VirtualConsole} = require("jsdom"), fs = require("fs"), path = require("path");
const html = fs.readFileSync(process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html"), "utf8").replace(/<link[^>]+fonts[^>]+>/, "");
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "sample-plan.json"), "utf8"));
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x !== "" ? "  (" + String(x).slice(0, 300) + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 110000).unref();
const wait = ms => new Promise(r=>setTimeout(r, ms));
const now = new Date(), DAY = 864e5, mon = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())); mon.setUTCDate(mon.getUTCDate() - (mon.getUTCDay() + 6) % 7);
const day = n => new Date(+mon + n * DAY).toISOString().slice(0, 10);            // n days after this week's Monday
const sprints = names => names.map((name, i)=>({id:"s" + i, name, weeks:2, goal:""}));
const PLAN = (over = {}) => ({meta:{title:"Sample", start:day(-14), weeks:14, sprintWeeks:2, firstSprint:0, planId:"p-206"}, lanes:[{id:"l1", name:"Search"}],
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
(async()=>{
  const sec = async (n, fn) => { try { await fn(); } catch(e){ ok(n + " ran", false, String(e && e.stack || e).slice(0, 280)); } };
  const old = {"tab-today":"tab-today","tab-standup":"tab-standup","work-cards":"tab-standup","work-sort":"work-sort","work-proposals":"work-sort","tab-timeline":"tab-timeline","delivery-milestones":"delivery-milestones",
    "delivery-gates":"delivery-milestones","delivery-decisions":"delivery-decisions","delivery-risks":"delivery-decisions","set-calendar":"set-calendar","set-meetings":"set-calendar","set-types":"set-calendar",
    "delivery-status":"delivery-status","tab-roadmap":"tab-roadmap","delivery-activity":"delivery-activity","delivery-snapshots":"delivery-activity","set-details":"set-home","set-tags":"set-home","set-cards":"set-home","set-guide":"set-home","set-jira":"set-home"};
  await sec("M", async()=>{
    const p = await open({plan:PLAN()}); p.go("more");
    ok("M1 the menu has eleven pages, and four more are at the top", p.$$("#sidenav .sngroup .snp").length === 11 && p.$$("#ezNav [data-easy]").length === 4, p.$$("#sidenav .sngroup .snp").map(x=>x.id).join());
    ok("M2 More offers the same eleven, each saying what it's for", p.$$("#ezMore [data-page]").length === 11 && p.$$("#ezMore [data-page]").every(x=>x.querySelector("span").textContent.length > 10));
    const lost = [], wrong = [];
    for (const [id, home] of Object.entries(old)){ const b = p.$("#" + id); if (!b){ lost.push(id); continue; } b.click(); const cur = p.$$('#sidenav .sngroup [aria-current="page"], #snpins [aria-current="page"]').map(x=>x.id.replace(/^pin-/, "")); if (cur.join() !== home) wrong.push(`${id}: ${cur.join() || "none"}`); }
    ok("M3 every page of the old menu still opens", !lost.length, lost.join()); ok("M4 …and its new page is the one marked as current", !wrong.length, wrong.join(" | "));
    ok("M5 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  await sec("P", async()=>{
    const p = await open({plan:PLAN()}), bad = [];
    for (const {id, parts} of JSON.parse(p.ev("JSON.stringify(HOMES)"))) for (const [part, label] of parts){ if (part === "updates-notes") continue;
      p.ev(`goPart(${JSON.stringify(part)})`); const on = p.$$('.homesw [aria-pressed="true"]').map(x=>x.textContent).join(), n = p.$$(".homesw").length;
      if (on !== label || n !== 1) bad.push(`${id}/${part}: ${n} switches, on "${on}"`); }
    ok("P1 a page with parts has one switch, with the part you're on pressed", !bad.length, bad.join(" | "));
    p.ev("goPart('projects')"); p.$("#pt-tab-list").click(); ok("P2 pressing a part opens it, and focus stays on the switch", p.ev("UI.ws") === "list" && p.d.activeElement?.id === "pt-tab-list");
    p.ev("goCap('forecast')"); const fc = p.$("#ws-people").dataset.part; p.$("#pt-cap-load").click(); ok("P3 People splits capacity into load and forecast", fc === "forecast" && p.$("#ws-people").dataset.part === "load" && p.$('#ezNav [aria-current="page"]')?.dataset.easy === "team");
    p.ev("goPart('delivery-status')"); ok("P4 a page with one part has no switch", !p.$(".homesw"));
    p.$("#set-tags").click(); ok("P5 a setting is inside Settings, one press from its list", p.$("#set-home").getAttribute("aria-current") === "page" && p.ev("UI.planTab") === "tags");
    ok("P6 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  await sec("O", async()=>{
    const p = await open({plan:PLAN(), ui:{navPins:["delivery-gates","delivery-milestones","delivery-risks","tab-people","tab-today"]}});
    ok("O1 pins from before land on the pages that hold them, once each", p.$$("#snpins .snk").map(x=>x.id).join() === "pin-delivery-milestones,pin-delivery-decisions,pin-tab-today", p.$$("#snpins .snk").map(x=>x.id).join());
    p.ev("S.risks = [{id:'r1', what:'Vendor slips', sev:'high'}]; goWs('today'); render()"); ok("O2 a high risk still shows in the menu, on Decisions and risks", /1 high/.test(p.text("#delivery-decisions")), p.text("#delivery-decisions"));
    const names = JSON.parse(p.ev("JSON.stringify(COMMANDS.map(c=>c.label + ' ' + (c.also || '')))")).join("|").toLowerCase(), gone = ["gates","risks","snapshots","activity","work calendar","meetings","capacity","jira change proposals","tags","planning guide","customer release notes"].filter(x=>!names.includes(x));
    ok("O3 Find knows every old name", !gone.length, gone.join()); p.ev("goWs('timeline'); openFind(); renderFind('notes')"); ok("O5 …but an action by the same word still comes first", /^(Show|Hide) notes/.test(p.text("#findList .fcmd .ft")), p.text("#findList .fcmd .ft"));
    ok("O4 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  console.log(R.join("\n")); const f = R.filter(x=>x.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
