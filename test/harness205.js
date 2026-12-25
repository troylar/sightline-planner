// One count of late work on every page, and long lists that stay short: Decisions, Risks and Milestones as lines that open,
// Cards and the List with closed groups. Fails on the build before this. The plans here are invented.
const {JSDOM, VirtualConsole} = require("jsdom"), fs = require("fs"), path = require("path"), {pinDate} = require("./today.js");
const html = fs.readFileSync(process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html"), "utf8").replace(/<link[^>]+fonts[^>]+>/, "");
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x !== "" ? "  (" + String(x).slice(0, 300) + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 110000).unref();
const wait = ms => new Promise(r=>setTimeout(r, ms));
const PLAN = (over = {}) => ({meta:{title:"Sample", start:"2026-09-21", weeks:20, sprintWeeks:2, planId:"p-205", autoSchedule:false}, lanes:[{id:"l1", name:"Search"}, {id:"l2", name:"Integrations"}],
  people:[{id:"pa", name:"Avery Stone"}, {id:"pb", name:"Blake Rivera"}], bars:[], milestones:[], gates:[], holidays:[], sprints:[{id:"s0", name:"S0", weeks:20}], ...over});
async function open(plan, day = "2026-10-15"){          // a Thursday
  const dom = new JSDOM(html, {runScripts:"dangerously", pretendToBeVisual:true, url:"https://local.test/", virtualConsole:new VirtualConsole(), beforeParse(w){ pinDate(w, day);
    w.HTMLDialogElement.prototype.showModal = function(){ this.open = true; }; w.HTMLDialogElement.prototype.close = function(){ this.open = false; };
    w.indexedDB = undefined; w.confirm = ()=>true; w.prompt = ()=>null; w.alert = ()=>{}; w.Element.prototype.scrollIntoView = function(){}; w.scrollTo = ()=>{}; w.HTMLCanvasElement.prototype.getContext = ()=>null; w.CSS = w.CSS || {}; w.CSS.escape = w.CSS.escape || (s=>s);
    w.errs = []; w.addEventListener("error", e=>w.errs.push(e.message)); }});
  const w = dom.window, d = w.document, ev = s=>w.eval(s), $ = s=>d.querySelector(s), $$ = s=>[...d.querySelectorAll(s)]; await wait(200);
  w.__p = JSON.stringify(plan); ev("askWhoOnStart = ()=>{}; S = normalize(JSON.parse(__p), false); resetHistory(); goWs('upcoming'); render();");
  return {w, d, ev, $, $$, text:q=>($(q) || {}).textContent || "", go:t=>ev(`UI.planTab = "${t}"; goWs("plan"); render();`)};
}
(async()=>{
  const sec = async (n, fn) => { try { await fn(); } catch(e){ ok(n + " ran", false, String(e && e.stack || e).slice(0, 280)); } };
  await sec("L", async()=>{
    const task = (id, start, days, status = "inprogress") => ({id, label:"Task " + id, start, days, status});
    const p = await open(PLAN({bars:[{id:"a", lane:"l1", start:0, span:2, label:"Late alone", status:"inprogress"}, {id:"b", lane:"l1", start:0, span:2, label:"Late and stuck", status:"inprogress", blocked:{reason:"No access", since:"2026-10-01"}},
      {id:"c", lane:"l2", start:0, span:8, label:"On time with late work", status:"inprogress", tasks:[task("t1", "2026-09-21", 3), task("t2", "2026-09-28", 3), task("t3", "2026-10-26", 5)]},
      {id:"d", lane:"l2", start:14, span:2, label:"Next year, too early", status:"notstarted", dependsOn:["e"]}, {id:"e", lane:"l2", start:12, span:4, label:"Base", status:"notstarted"}]}));
    const want = "2 projects late, 2 tasks late";
    ok("L1 Coming up says how many projects and tasks are late", p.text("#upcomingWs .ezslab .sub") === want, p.text("#upcomingWs .ezslab .sub"));
    const need = +(/(\d+) projects? needs? a look|(\d+) need a look/.exec(p.text("#ezNeed")) || [0, 0]).slice(1).find(Boolean);
    p.ev("goWs('projects')"); const t = p.text("#projectsWs .ezslab .sub");
    ok("L2 Projects says the same", t.includes(want), t); ok("L3 …and the same number that need a look, however far off they start", need === 4 && t.includes("4 projects need a look"), need + " / " + t);
    p.ev("UI.todayScope = 'team'; goWs('today')"); ok("L4 Today says the same, and that stuck work can be late too", p.text("#pageTop").includes(want) && /1 blocked \(1 late too\)/.test(p.text("#pageTop")), p.text("#pageTop").slice(0, 200));
    p.ev("goWs('timeline'); UI.tl = 'chart'; render()"); ok("L5 the bar on the Timeline says the same", p.text("#banners .warn b").startsWith(want), p.text("#banners .warn b"));
    p.ev("UI.tlView = ''; goWs('timeline')"); ok("L6 the Timeline counts them the same", /2 projects are late/.test(p.text("#pageTop")) && /2 tasks late/.test(p.text("#pageTop")) || p.text("#banners .warn b").startsWith(want), p.text("#pageTop").slice(0, 200));
    ok("L7 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  await sec("D", async()=>{
    const p = await open(PLAN({decisions:[{id:"d1", text:"Freeze the API", state:"open", owners:["pb"], due:"2026-11-20"}, {id:"d2", text:"Old choice", state:"decided", owners:[], due:"2026-09-01"}, {id:"d3", text:"Pick the search index that every team can live with for the next two years", state:"open", owners:[], decider:"pa", due:"2026-10-01"}],
      risks:[{id:"r1", sev:"low", text:"Small one", owners:[]}, {id:"r2", sev:"high", text:"Vendor slips", owners:["pa"], next:"Ask for a date"}, {id:"r3", sev:"high", text:"Gone", state:"closed", owners:[]}],
      milestones:[{id:"m1", what:"Beta", at:10, lane:"l1", status:"unconfirmed", owners:["pb"]}, {id:"m0", what:"Kickoff", at:1, lane:"l1", status:"commit", owners:[]}]}));
    p.go("decisions"); const row = id => p.$(`[data-row="${id}"]`), txt = id => [...row(id).querySelector("button").children].filter(x=>!x.matches(".go")).map(x=>x.textContent).join("|");
    ok("D1 open decisions come first, soonest first, with the whole text, who and when", p.$$("#t-decisions [data-row]").map(x=>x.dataset.row).join() === "d3,d1" && txt("d3") === "Oct 1|Pick the search index that every team can live with for the next two yearsAvery Stone|Overdue", txt("d3"));
    ok("D2 no fields until you press one", !p.$$("#t-decisions :is(input,select,textarea)").length);
    p.$("#t-decisions .planpast").click(); ok("D3 what's decided is folded away", /Hide the 1 decided/.test(p.text("#t-decisions .planpast")) && !!row("d2"));
    row("d1").querySelector("button").click(); ok("D4 pressing a line opens its fields under it, one at a time", p.$$("#t-decisions .planedit").length === 1 && row("d1").querySelector("textarea").value === "Freeze the API");
    const ta = row("d1").querySelector("textarea"); ta.value = "Freeze the public API"; ta.dispatchEvent(new p.w.Event("input", {bubbles:true}));
    ok("D5 typing changes the plan and the line above it", p.ev("S.decisions[0].text") === "Freeze the public API" && /Freeze the public API/.test(txt("d1")));
    const st = row("d1").querySelector('[data-f="state"] select'); st.focus(); st.value = "decided"; st.dispatchEvent(new p.w.Event("change", {bubbles:true})); await wait(30);
    ok("D6 a decision just decided stays open on screen, with the cursor where it was", !!row("d1")?.querySelector(".planedit") && p.d.activeElement?.closest("[data-f]")?.dataset.f === "state");
    p.$$("#t-decisions .planacts button")[1].click(); await wait(20); ok("D7 Remove takes out that one, and Undo puts it back", p.ev("S.decisions.map(x=>x.id).join()") === "d2,d3" && (p.ev("undo()"), p.ev("S.decisions.length") === 3));
    p.$('[data-add="decisions"]').click(); await wait(20); ok("D8 + Add opens the new one, ready to type", p.d.activeElement?.tagName === "TEXTAREA" && p.d.activeElement.value === "" && !!p.d.activeElement.closest("#t-decisions .planedit"));
    p.go("risks"); ok("D9 risks: the most serious first, in words, closed ones folded", p.$$("#t-risks [data-row]").map(x=>x.dataset.row).join() === "r2,r1" && /^High\|Vendor slipsAvery Stone. Next: Ask for a date/.test(txt("r2")), txt("r2"));
    p.go("milestones"); ok("D10 milestones: what's ahead, in plain words", p.$$("#t-milestones [data-row]").map(x=>x.dataset.row).join() === "m1" && /^Nov 30\|BetaBlake Rivera. Search\|Unconfirmed/.test(txt("m1")), txt("m1"));
    p.ev("present = true; render()"); row("m1").querySelector("button").click(); ok("D11 someone only reading sees words, not fields", !!row("m1").querySelector("dl") && !row("m1").querySelector("input"));
    p.ev("present = false; S.decisions = Array.from({length:120}, (_, i)=>({id:'x' + i, text:'Decision ' + i, state:'open', owners:[], due:''})); S = normalize(JSON.parse(JSON.stringify(S)), false)"); p.go("only-decisions");
    ok("D12 a long list draws 50, then all when you ask", p.$$("#t-decisions [data-row]").length === 50 && /Show all 120/.test(p.text("#t-decisions .ezlink")) && (p.$("#t-decisions .ezlink").click(), p.$$("#t-decisions [data-row]").length === 120));
    p.ev("ezListAll = {}; goTo('decision', 'x90')"); await wait(120); ok("D13 going to one from Find opens it, wherever it is", !!row("x90")?.querySelector(".planedit"));
    ok("D14 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  await sec("G", async()=>{
    const bars = []; for (let i = 0; i < 160; i++) bars.push({id:"b" + i, lane:i % 2 ? "l2" : "l1", start:i % 10, span:3, label:"Work " + i, status:i % 4 === 0 ? "done" : "inprogress"});
    const p = await open(PLAN({bars})); p.ev("goWs('list')"); const rows = () => p.$$("#listTable tr[data-lk]").length;
    ok("G1 a long List opens on open work, in its first group", rows() === 40 && !/Work 0$/.test(p.text("#listTable tr[data-lk] .lt")) && p.$$(".lgopen").map(b=>b.getAttribute("aria-expanded")).join() === "true,false", rows());
    ok("G2 each group says how much is open and done", /Search · 40 open, 40 done/.test(p.text("#listTable tr.lgroup")), p.text("#listTable tr.lgroup"));
    p.$("#listDone").click(); ok("G3 what's done comes back when you ask, 50 to a group", rows() === 50 && /Show all 80/.test(p.text("[data-lmore]")), rows());
    p.$("[data-lmore]").click(); p.$("#listOpenAll").click(); ok("G4 Show all and Open all groups draw the rest", rows() === 130, rows());
    p.ev("listOpen = {}; listMore = {}; listDoneOn = false; select('bar', 'b157')"); ok("G5 the selected item is always on the list", !!p.$('#listTable tr.lsel[data-lk="list:bar:b157"]'));
    p.ev("sel = null; window.dispatchEvent(new Event('beforeprint'))"); ok("G6 printing draws everything", rows() === 160, rows()); p.ev("window.dispatchEvent(new Event('afterprint'))"); ok("G7 …and puts it back after", rows() < 160);
    ok("G8 Copy as table still copies it all", p.ev("listMarkdown(listGroups(listModel(), 'lane'), 'lane')").split("\n").filter(l=>/Work \d+/.test(l)).length === 160);
    p.ev(`S.bars = S.bars.slice(0, 40); S = normalize(JSON.parse(JSON.stringify(S)), false); render()`); ok("G9 a short List is as before", rows() === 40 && !p.$(".lgopen") && !p.$("#listDone"));
    ok("G10 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  await sec("C", async()=>{
    const p = await open(PLAN({bars:[{id:"a", lane:"l1", start:0, span:10, label:"Search work", status:"inprogress", epics:["ABC-1"]}, {id:"b", lane:"l2", start:0, span:10, label:"Other work", status:"inprogress", epics:["ABC-2"]}]}));
    p.ev(`(()=>{ const issues = {}, rollups = {}; [1, 2].forEach(e=>{ const children = []; for (let i = 0; i < 70; i++){ const k = "ABC-" + (e * 1000 + i); children.push(k); issues[k] = {summary:"Story " + k, status:i < 30 ? "Done" : "To Do", category:i < 30 ? "done" : "todo", type:"Story", epic:"ABC-" + e, points:1, sprint:"Sprint 1", sprintId:11, sprintStart:"2026-10-05", sprintEnd:"2026-10-16", sprintState:"active"}; } issues["ABC-" + e] = {summary:"Epic " + e, status:"In Progress", category:"inprogress", type:"Epic"}; rollups["ABC-" + e] = {children, total:70, done:30}; });
      JIRA = {issues, rollups, sprints:[{id:11, name:"Sprint 1", start:"2026-10-05", end:"2026-10-16", state:"active"}], releases:[], generatedAt:new Date().toISOString()}; dropJiraMemos(); UI.planTab = "cards"; goWs("plan"); render(); })()`);
    const n = () => p.$$("#cardsWs .cvcard").length;
    ok("C1 a full Cards page opens one row, with 50 cards", n() === 50 && p.$$(".cvrow.shut").length === 1, n()); ok("C2 …unfinished work first", p.$$('#cardsWs .cvcell[data-col="done"] .cvcard').length === 10, p.$$('#cardsWs .cvcell[data-col="done"] .cvcard').length);
    if (p.$(".cvall")) p.$(".cvall").click(); ok("C3 Show all draws the rest of the row", n() === 70, n());
    if (p.$$(".cvrowb")[1]) p.$$(".cvrowb")[1].click(); ok("C4 pressing a closed row opens it", n() === 120 && !p.$(".cvrow.shut"), n());
    if (p.$$(".cvrowb")[1]) p.$$(".cvrowb")[1].click(); ok("C5 a closed row still takes a card dropped on it", p.$$(".cvrow.shut .cvcell").length > 0);
    ok("C6 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  console.log(R.join("\n")); const f = R.filter(x=>x.startsWith("FAIL")).length;
  console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
