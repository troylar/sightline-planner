// Small questions asked on the page you're on: a new project, a holiday, setting up a plan, and a review before work moves.
// Each one changes nothing until you say so. Fails on the build before this. The plans here are small and invented.
const {JSDOM, VirtualConsole} = require("jsdom"), fs = require("fs"), path = require("path"), {pinDate} = require("./today.js");
const html = fs.readFileSync(process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html"), "utf8").replace(/<link[^>]+fonts[^>]+>/, "");
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x !== "" ? "  (" + String(x).slice(0, 300) + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 110000).unref();
const wait = ms => new Promise(r=>setTimeout(r, ms));
const PLAN = (over = {}) => ({meta:{title:"Sample", start:"2026-09-21", weeks:12, sprintWeeks:2, planId:"p-204", autoSchedule:false}, lanes:[{id:"l1", name:"Search"}, {id:"l2", name:"Integrations"}],
  people:[{id:"pa", name:"Avery Stone"}, {id:"pb", name:"Blake Rivera"}], bars:[{id:"a", lane:"l1", start:0, span:6, label:"Search relevance", status:"inprogress"}], milestones:[], gates:[], holidays:[], sprints:[{id:"s0", name:"S0", weeks:12}], ...over});
async function open(plan, day = "2026-10-15"){          // a Thursday
  const dom = new JSDOM(html, {runScripts:"dangerously", pretendToBeVisual:true, url:"https://local.test/", virtualConsole:new VirtualConsole(), beforeParse(w){ pinDate(w, day);
    w.HTMLDialogElement.prototype.showModal = function(){ this.open = true; }; w.HTMLDialogElement.prototype.close = function(){ this.open = false; };
    w.indexedDB = undefined; w.confirm = ()=>true; w.prompt = ()=>null; w.alert = ()=>{}; w.URL.createObjectURL = ()=>"blob:x"; w.URL.revokeObjectURL = ()=>{};
    w.Element.prototype.scrollIntoView = function(){}; w.scrollTo = ()=>{}; w.HTMLCanvasElement.prototype.getContext = ()=>null; w.CSS = w.CSS || {}; w.CSS.escape = w.CSS.escape || (s=>s);
    w.errs = []; w.addEventListener("error", e=>w.errs.push(e.message)); }});
  const w = dom.window, d = w.document, ev = s=>w.eval(s), $ = s=>d.querySelector(s); await wait(200);
  ev("askWhoOnStart = ()=>{}"); if (plan){ w.__p = JSON.stringify(plan); ev("S = normalize(JSON.parse(__p), false); resetHistory(); goWs('projects'); render();"); }
  const p = {w, d, ev, $, say:()=>($("dialog[open] .sdmsg") || {}).textContent || "", status:()=>$("#status").textContent, plan:()=>ev("JSON.stringify(S)"),
    add:t=>{ $("#addBtn").click(); [...d.querySelectorAll("#addMenu button")].find(b=>b.textContent.startsWith(t)).click(); }, set:(q, v)=>{ $(q).value = v; $(q).dispatchEvent(new w.Event("change", {bubbles:true})); }, last:()=>JSON.parse(ev("JSON.stringify(S.bars.at(-1))"))};
  return p;
}
(async()=>{
  const sec = async (n, fn) => { try { await fn(); } catch(e){ ok(n + " ran", false, String(e && e.stack || e).slice(0, 280)); } };
  await sec("P", async()=>{
    const p = await open(PLAN()), was = p.plan(); p.add("Project");
    ok("P1 + Add > Project asks on the same page and adds nothing yet", p.ev("UI.ws") === "projects" && !!p.$("#dlgProject") && p.plan() === was);
    ok("P2 it offers today as the start and two weeks of work", p.$("#np-from").value === "2026-10-15" && p.$("#np-to").value === "2026-10-28", p.$("#np-from").value + " " + p.$("#np-to").value);
    p.$("#np-save").click(); ok("P3 it needs a name", /name/.test(p.say()) && p.plan() === was, p.say());
    p.$("#np-name").value = "Trial project"; p.set("#np-to", "2026-10-14"); p.$("#np-save").click(); ok("P4 an end before the start is refused", /before it starts/.test(p.say()) && p.plan() === was, p.say());
    p.set("#np-to", "2026-10-16"); p.$("#np-save").click(); ok("P5 too short says the first end that works", /Oct 19, 2026/.test(p.say()), p.say());
    p.set("#np-from", "2026-09-01"); p.set("#np-to", "2026-11-04"); p.$("#np-save").click(); ok("P6 a start before the plan's is refused", /starts Sep 21, 2026/.test(p.say()), p.say());
    p.set("#np-from", "2026-10-15"); p.$("#np-owner").value = "Nobody Here"; p.$("#np-save").click(); ok("P7 a name that isn't picked is pointed out, not dropped", /Nobody Here/.test(p.say()) && p.plan() === was, p.say());
    p.$("#np-owner").value = "blake rivera"; p.$("#np-lane").value = "l2"; p.$("#np-save").click(); const b = p.last();
    ok("P8 it is added with its name, owner and workstream", b.label === "Trial project" && b.owners.join() === "pb" && b.lane === "l2" && !p.$("#dlgProject"), JSON.stringify(b));
    ok("P9 …on exactly those days", p.ev("dayToIso(wkDay(S.bars.at(-1).start))") === "2026-10-15" && p.ev("dayToIso(barEndDay(S.bars.at(-1)))") === "2026-11-04");
    ok("P10 …and you're still on Projects, told what happened", p.ev("UI.ws") === "projects" && /^Added Trial project\. It starts today and ends Nov 4\.$/.test(p.status()), p.status());
    ok("P11 a project that starts today isn't past its start date", !/past its start/.test(p.$("#projectsWs .sub").textContent), p.$("#projectsWs .sub").textContent);
    ok("P12 it survives saving and opening", JSON.parse(p.ev("JSON.stringify(parseText(serialize(S,'x.json')).bars.at(-1))")).start === b.start);
    p.ev("undo()"); ok("P13 one Undo takes it away", p.ev("S.bars.length") === 1);
    p.add("Project"); p.$("#np-name").value = "Long one"; p.set("#np-to", "2027-03-01"); p.$("#np-save").click();
    ok("P14 an end past the plan grows the plan", p.ev("dayToIso(barEndDay(S.bars.at(-1)))") === "2027-03-01" && p.ev("S.meta.weeks") > 12 && /plan now runs/.test(p.status()), p.status());
    p.add("Project"); p.$("#np-name").value = "New owner"; p.$("#np-owner").value = "Casey Nguyen"; p.$("#np-owner").dispatchEvent(new p.w.Event("input")); p.$("#np-owner-oadd").click();
    ok("P15 someone new is shown but not on the team until you add the project", /Casey Nguyen/.test(p.$("#dlgProject .ochip").textContent) && p.ev("S.people.length") === 2);
    p.$("#np-save").click(); ok("P16 …then they are", p.ev("S.people.length") === 3 && p.ev("personById(S.bars.at(-1).owners[0]).name") === "Casey Nguyen");
    p.add("Project"); p.$("#np-name").value = "Far"; p.set("#np-to", "2062-03-01"); p.$("#np-save").click(); ok("P17 a mistyped year is caught", /Check the year/.test(p.say()), p.say());
    ok("P18 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
    const s = await open(PLAN(), "2026-10-17"); s.add("Project"); ok("P19 on a Saturday it offers Monday", s.$("#np-from").value === "2026-10-19", s.$("#np-from").value);
    const c = await open(PLAN()); c.ev("goWs('timeline'); createAt('initiative', 'l1', todayDay())"); ok("P20 one added on the chart starts today too", c.ev("dayToIso(wkDay(S.bars.at(-1).start))") === "2026-10-15");
  });
  await sec("H", async()=>{
    const p = await open(PLAN()), was = p.plan(); p.add("Holiday");
    ok("H1 + Add > Holiday asks first, on the same page", !!p.$("#dlgHoliday") && p.ev("UI.ws") === "projects" && p.plan() === was);
    p.$("#nh-from").value = "2026-10-20"; p.$("#nh-save").click(); ok("H2 it needs a name", /Name it/.test(p.say()) && p.plan() === was, p.say());
    p.$("#nh-name").value = "Fall break"; p.$("#nh-from").value = "2026-10-24"; p.$("#nh-save").click(); ok("H3 a weekend says why it can't be added", /already off/.test(p.say()) && p.plan() === was, p.say());
    p.$("#nh-from").value = "2026-10-20"; p.$("#nh-to").value = "2026-10-19"; p.$("#nh-save").click(); ok("H4 the last day can't come first", /before the first/.test(p.say()), p.say());
    p.$("#nh-to").value = "2026-10-21"; p.$("#nh-save").click(); ok("H5 both days are added with the name", p.ev("S.holidays.map(x=>x.date + x.name).join()") === "2026-10-20Fall break,2026-10-21Fall break" && !p.$("#dlgHoliday"));
    ok("H6 it says what it did to the work, in this page's words", /^Added Fall break: 2 working days, Oct 20 – Oct 21\. 1 project ends on a different day\.$/.test(p.status()), p.status());
  });
  await sec("S", async()=>{
    const p = await open(); p.$("#ezLocal").click(); await wait(80); p.$("#ezSetup").click();
    ok("S1 Set up this plan asks for its name, on the same page", p.ev("UI.ws") === "boards" && /called/.test(p.$("#dlgSetup h2").textContent) && /Step 1 of 3/.test(p.$("#dlgSetup").textContent));
    p.$("#su-name").value = "Team plan"; p.$("#su-next").click(); ok("S2 then who is on the team", p.ev("S.meta.title") === "Team plan" && !!p.$("#su-team"));
    p.$("#su-team").value = "Avery Stone\n\nBlake Rivera\navery stone\n"; p.$("#su-next").click(); ok("S3 each name once", p.ev("S.people.map(x=>x.name).join()") === "Avery Stone,Blake Rivera", p.ev("S.people.map(x=>x.name).join()"));
    p.$("#su-back").click(); ok("S4 Back shows who is already here, and going on adds nobody twice", /Already here: Avery Stone, Blake Rivera/.test(p.$("#dlgSetup").textContent)); p.$("#su-next").click();
    p.$("#np-name").value = "Search relevance"; p.$("#su-next").click();
    ok("S5 then the first project, and it opens The plan with the project on it", p.ev("S.bars.length") === 1 && p.ev("S.people.length") === 2 && !p.$("#dlgSetup") && /Search relevance/.test(p.$("#theplanWs").textContent) && p.ev("UI.ws") === "theplan");
    const q = await open(); q.$("#ezLocal").click(); await wait(80); q.$("#ezSetup").click(); q.$("#su-next").click(); q.$("#su-next").click(); q.$("#su-later").click();
    ok("S6 every step can be left for later", !q.$("#dlgSetup") && q.ev("S.bars.length") === 0 && q.ev("S.people.length") === 0 && !!q.$("#ezSetup"));
    ok("S7 no page errors", ![...p.w.errs, ...q.w.errs].length, [...p.w.errs, ...q.w.errs].join(" | "));
  });
  await sec("M", async()=>{
    const p = await open(PLAN({bars:[{id:"a", lane:"l1", start:6, span:5, label:"Search relevance"}, {id:"b", lane:"l1", start:7, span:4, label:"Usage dashboard", dependsOn:["a"]}, {id:"c", lane:"l1", start:11, span:1, label:"Release", dependsOn:["b"]}, {id:"d", lane:"l2", start:0, span:1, label:"Old search"}]}));
    p.ev("goWs('timeline')"); const was = p.plan(), hist = p.ev("past.length");
    ok("M1 the bar offers a review", /^Review it$/.test(p.$("#fixDeps").textContent), p.$("#fixDeps").textContent); p.$("#fixDeps").click(); const t = p.$("#dlgMove").textContent;
    ok("M2 it says how many would move, and moves nothing", p.$("#dlgMove h2").textContent === "Move 2 items later?" && p.plan() === was && p.ev("past.length") === hist, p.$("#dlgMove h2").textContent);
    ok("M3 it lists each one with its dates, and leaves out work that stays", /Usage dashboardNov 9, 2026 to Dec 7, 2026/.test(t) && /Release/.test(t) && !/Old search/.test(t), t);
    ok("M4 it says when the last work would end and how long the plan gets", /last work would end Jan 8, 2027 instead of Dec 11, 2026/.test(p.$("#moveEnd").textContent) && /from 12 to \d+ weeks/.test(p.$("#moveEnd").textContent), p.$("#moveEnd").textContent);
    p.$("#moveNo").click(); ok("M5 Leave them changes nothing", !p.$("#dlgMove") && p.plan() === was);
    p.$("#fixDeps").click(); p.$("#moveYes").click(); ok("M6 yes moves them to where it said", p.ev("dayToIso(wkDay(barById('b').start))") === "2026-12-07" && p.ev("dayToIso(barEndDay(barById('c')))") === "2027-01-08" && p.ev("depClashes().length") === 0 && /^Moved 2 items/.test(p.status()), p.status());
    p.ev("undo()"); ok("M7 one Undo puts them back", p.ev("dayToIso(wkDay(barById('b').start))") === "2026-11-09" && p.ev("S.meta.weeks") === 12);
    const bars = Array.from({length:60}, (_, i)=>({id:"x" + i, lane:"l1", start:0, span:1, label:"Item " + i, ...(i ? {dependsOn:["x0"]} : {})})), q = await open(PLAN({bars})); q.ev("goWs('timeline')"); q.$("#fixDeps").click();
    ok("M8 a long list shows eight, then all", q.d.querySelectorAll("#dlgMove li").length === 8 && /Show all 59/.test(q.$("#moveAll").textContent)); q.$("#moveAll").click(); ok("M9 …all of them", q.d.querySelectorAll("#dlgMove li").length === 59);
    ok("M10 no page errors", ![...p.w.errs, ...q.w.errs].length, [...p.w.errs, ...q.w.errs].join(" | "));
  });
  console.log(R.join("\n")); const f = R.filter(x=>x.startsWith("FAIL")).length;
  console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
