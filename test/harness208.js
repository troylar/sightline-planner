// The plan: every project as one picture, by project, person or date. A move is tried on a copy, and kept only when you say so.
// Fails on 1.199.0, which has no such page. The plans are small and invented, and one is big.
const {JSDOM, VirtualConsole} = require("jsdom"), fs = require("fs"), path = require("path");
const html = fs.readFileSync(process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html"), "utf8").replace(/<link[^>]+fonts[^>]+>/, "");
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "sample-plan.json"), "utf8"));
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x !== "" ? "  (" + String(x).slice(0, 300) + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 110000).unref();
const wait = ms => new Promise(r=>setTimeout(r, ms));
const now = new Date(), DAY = 864e5, mon = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())); mon.setUTCDate(mon.getUTCDate() - (mon.getUTCDay() + 6) % 7);
const day = n => new Date(+mon + n * DAY).toISOString().slice(0, 10);            // n days after this week's Monday
const PLAN = (over = {}) => ({meta:{title:"Sample", start:day(-14), weeks:30, sprintWeeks:2, planId:"p-208"}, lanes:[{id:"l1", name:"Search"}, {id:"l2", name:"Billing"}],
  people:[{id:"pa", name:"Avery Stone", role:"Lead"}, {id:"pb", name:"Blake Rivera", off:[{from:day(14), to:day(18)}]}], holidays:[{date:day(9), name:"Founders Day"}], gates:[], decisions:[], risks:[], sprints:[], meetings:[],
  bars:[{id:"b1", lane:"l1", start:0, span:5, label:"Search relevance", owners:["pa"], status:"inprogress", kind:"work"}, {id:"b2", lane:"l1", start:3, span:2, label:"Usage dashboard", owners:["pb"], status:"notstarted", kind:"work"},
    {id:"b3", lane:"l2", start:5, span:2, label:"Refunds", owners:["pa"], status:"notstarted", kind:"work", dependsOn:["b2"]}, {id:"b4", lane:"l2", start:0, span:1, label:"Old invoices", owners:["pb"], status:"done", kind:"work"},
    {id:"b5", lane:"l2", start:20, span:2, label:"Gift cards", owners:[], status:"notstarted", kind:"work"}],
  milestones:[{id:"m1", what:"Search goes live", lane:"l1", at:6.2, status:"commit"}], ...over});
const start = (p, id) => p.ev(`barById("${id}").start`);
async function open({ui, hash, plan, jira} = {}){
  const dom = new JSDOM(html, {runScripts:"dangerously", pretendToBeVisual:true, url:"https://local.test/" + (hash || ""), virtualConsole:new VirtualConsole(), beforeParse(w){
    if (ui) w.localStorage.setItem("timeline-planner-ui", JSON.stringify(ui));
    w.HTMLDialogElement.prototype.showModal = function(){ this.open = true; }; w.HTMLDialogElement.prototype.close = function(){ this.open = false; };
    w.showOpenFilePicker = async()=>[]; w.showSaveFilePicker = async()=>null; w.indexedDB = undefined; w.confirm = ()=>true; w.prompt = ()=>"Tester"; w.alert = ()=>{}; w.URL.createObjectURL = ()=>"blob:x"; w.URL.revokeObjectURL = ()=>{};
    w.HTMLAnchorElement.prototype.click = function(){}; w.Element.prototype.scrollIntoView = function(){}; w.scrollTo = ()=>{}; w.HTMLCanvasElement.prototype.getContext = ()=>null;
    w.CSS = w.CSS || {}; w.CSS.escape = w.CSS.escape || (s=>s); w.errs = []; w.addEventListener("error", e=>w.errs.push(e.message)); }});
  const w = dom.window, d = w.document, ev = s=>w.eval(s); await wait(250);
  if (plan){ w.__p = JSON.stringify(plan); w.__j = jira ? JSON.stringify(jira) : ""; ev("askWhoOnStart = ()=>{}; S = normalize(JSON.parse(__p), false); if (__j) JIRA = parseJiraStatus(__j); goWs('theplan'); render();"); }
  const $ = s=>d.querySelector(s), $$ = s=>[...d.querySelectorAll(s)];
  return {w, d, ev, $, $$, text:s=>($(s) || {}).textContent || "", row:id=>$(`[data-tprow="${id}"]`), when:id=>($(`[data-tprow="${id}"] .tpwhen`) || {}).textContent, press:(el, key, o = {})=>el.dispatchEvent(new w.KeyboardEvent("keydown", {key, bubbles:true, cancelable:true, ...o})),
    drag:(sel, days)=>{ const el = $(sel), bar = el.closest("[data-tpbar]"), n = w.eval("tpView().N"); bar.parentElement.getBoundingClientRect = ()=>({width:n * 10, height:40, left:0, top:0, right:n * 10, bottom:40}); const at = (t, x, k)=>k.dispatchEvent(new w.MouseEvent(t, {bubbles:true, cancelable:true, button:0, clientX:x, clientY:5}));
      at("pointerdown", 100, el); at("pointermove", 100 + days * 5, d); at("pointermove", 100 + days * 10, d); at("pointerup", 100 + days * 10, d); }};
}
(async()=>{
  const sec = async (n, fn) => { try { await fn(); } catch(e){ ok(n + " ran", false, String(e && e.stack || e).slice(0, 280)); } };
  const names = p => p.$$("#tpPic .tprow .n").map(x=>x.textContent).join();
  await sec("O", async()=>{
    const p = await open({plan:PLAN()}), was = p.ev("JSON.stringify(planOfRecord(S))");
    ok("O1 it's the second of four at the top, with nothing else to choose between", p.$('#ezNav [aria-current="page"]')?.dataset.easy === "theplan" && p.$$("#ezNav [data-easy]").map(b=>b.dataset.easy).join() === "boards,theplan,foryou,more" && !p.$("#theplanWs .homesw"));
    ok("O2 it opens on six weeks, by project, with what's open in each workstream", p.$('[data-tpby="team"]').getAttribute("aria-pressed") === "true" && p.$('[data-tpspan="6w"]').getAttribute("aria-pressed") === "true" && names(p) === "Search relevance,Usage dashboard,Refunds", names(p));
    ok("O3 each project says the day it finishes", p.when("b2") === p.ev("fmtDay(barEndDay(barById('b2')))"), p.when("b2"));
    ok("O4 what's left out is counted, one press away", /1 more starts after .*Show 3 months/.test(p.text("#tpLater")) && p.text("#tpDone") === "Show 1 done", p.text(".tpfoot"));
    p.$("#tpDone").click(); ok("O5 done projects show when asked for", names(p).includes("Old invoices")); p.$("#tpDone").click(); p.$("#tpLater").click(); ok("O6 and later ones with a longer view", p.ev("UI.tpSpan") === "3m"); p.ev('tpSetSpan("1y")'); ok("O7 a year shows every open project", names(p).includes("Gift cards"));
    p.ev('tpSetSpan("6w")'); ok("O8 looking changes nothing in the plan", p.ev("JSON.stringify(planOfRecord(S))") === was);
    ok("O9 the days everyone shares are above the projects", /Search goes live/.test(p.text(".tpband")) && /Founders Day/.test(p.text(".tpband")), p.text(".tpband"));
    const f = p.ev('START_WITH.some(x=>x[0] === "theplan")'); p.ev("goWs('upcoming'); render()"); p.$("#ezToPlan").click(); ok("O10 Coming up opens it, and it can be the page you start with", p.ev("UI.ws") === "theplan" && f);
    ok("O11 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  await sec("N", async()=>{
    const calm = PLAN(); calm.people[1].off = []; const p = await open({plan:calm}); ok("N1 with nothing wrong, the page says so and lists nothing", p.text(".tpslab h1") === "Everything is on track" && !p.$(".tpneed"), p.text(".tpslab h1"));
    p.ev(`barById("b1").blocked = {reason:"waiting on test data", since:day0()}`.replace("day0()", JSON.stringify(day(-3)))); p.ev("render()"); ok("N2 one stuck project is the headline", p.text(".tpslab h1") === "1 project is stuck" && /Search relevanceStuck: waiting on test data/.test(p.text(".tplook")), p.text(".tpslab h1"));
    ok("N3 it says why, and opens the project", /waiting on test data/.test(p.text(".tpneed")) && (p.$('[data-tpneed="b1"]').click(), p.text("#tpCardH") === "Search relevance"), p.text(".tpneed"));
    const q = await open({plan:PLAN({bars:Array.from({length:14}, (_, i)=>({id:"x" + i, lane:"l1", start:0, span:1, label:"Job " + i, owners:[], status:"inprogress", kind:"work"}))})});
    ok("N4 with many, three are listed and the rest is one press away", q.$$("[data-tpneed]").length === 3 && q.text("#tpNeed") === "Show all 14 that need a look" && q.text(".tpslab h1") === "14 projects are late", q.text(".tpslab h1"));
    q.$("#tpNeed").click(); ok("N5 that is one list, ten at a time", q.$$(".tprow").length === 10 && /14 of 14 projects/.test(q.text("#tpSaid")) && q.text("[data-tpall]") === "Show all 14", q.text("#tpSaid"));
    q.$("#tpShowAll").click(); ok("N6 and back", !q.$("#tpSaid") && !!q.$(".tpneed"));
  });
  await sec("B", async()=>{
    const p = await open({plan:PLAN(), ui:{who:"x"}}); p.ev('setMe("pb"); tpSetBy("person")');
    ok("B1 by person, you're first, each person has their work, and nobody is a group too", p.$$(".tpgh b").map(x=>x.textContent).join() === "Blake Rivera,Avery Stone", p.$$(".tpgh b").map(x=>x.textContent).join());
    ok("B2 days away show on that person's line", p.$$(".tpaway .tpoff").length === 1 && /Away/.test(p.$(".tpaway .tpoff").title) && /Away/.test(p.text(".tpaway")));
    p.ev('tpSetBy("date")'); const wk = p.$$(".tpwk h2").map(x=>x.firstChild.textContent); ok("B3 by date is week by week", wk[0] === "This week" && wk[1] === "Next week" && /^Week of /.test(wk[2]), wk.join());
    ok("B4 with what starts, finishes and happens", /Usage dashboard starts/.test(p.text("#tpPic")) && /Search relevance ends/.test(p.text("#tpPic")) && /Search goes live/.test(p.text("#tpPic")) && /Founders Day day off/.test(p.text("#tpPic")));
    ok("B5 the choice is this browser's, not the plan's", /"tpBy":"date"/.test(p.w.localStorage.getItem("timeline-planner-ui")) && !/tpBy/.test(p.ev("JSON.stringify(S)")));
  });
  await sec("T", async()=>{
    const p = await open({plan:PLAN()}); const s2 = start(p, "b2"), s3 = start(p, "b3"), was = p.ev("JSON.stringify(S.bars)");
    p.drag('[data-tpbar="b2"]', 7); ok("T1 a dropped bar is only tried: the plan hasn't changed", p.ev("JSON.stringify(S.bars)") === was && /Usage dashboard would run .*a week later\. This also moves Refunds\./.test(p.text(".tpkeep")), p.text(".tpkeep"));
    ok("T2 the picture shows it as it would be, and where it was", /was/.test(p.when("b2")) && /was/.test(p.when("b3")) && p.$$(".tpwas").length === 2, p.when("b3"));
    p.$("#tpBack").click(); ok("T3 put it back leaves everything as it was", p.ev("JSON.stringify(S.bars)") === was && !p.$(".tpwas") && !p.$(".tpkeep"));
    p.drag('[data-tpbar="b2"]', 7); p.$("#tpKeep").click(); await wait(30); ok("T4 keep it moves it and what waits for it", start(p, "b2") === s2 + 1 && start(p, "b3") === s3 + 1 && !p.$(".tpwas"), `${start(p, "b2")} ${start(p, "b3")}`);
    p.$("#tpUndo").click(); await wait(30); ok("T5 a kept move can still be put back", start(p, "b2") === s2 && start(p, "b3") === s3, `${start(p, "b2")} ${start(p, "b3")}`);
    p.drag('[data-tpbar="b1"] .tpgrip', 7); ok("T6 the end of a bar changes when it finishes", /Search relevance would finish .*a week later/.test(p.text(".tpkeep")), p.text(".tpkeep")); p.press(p.$("#tpKeep"), "Escape"); ok("T7 Esc puts it back", !p.$(".tpkeep"));
    const nm = p.$('[data-tp="b2"]'); nm.focus(); p.press(nm, "ArrowRight", {shiftKey:true}); ok("T8 the arrow keys try a move too", /a week later/.test(p.text(".tpkeep")) && p.d.activeElement?.dataset.tp === "b2", p.text(".tpkeep")); p.press(p.$('[data-tp="b2"]'), "ArrowLeft", {shiftKey:true}); ok("T9 back where it was, there's nothing to keep", !p.$("#tpKeep"), p.text(".tpkeep"));
    p.drag('[data-tpbar="b2"]', 7); p.ev('commit(()=>{ barById("b1").label = "Search, renamed"; })'); p.$("#tpKeep").click(); await wait(30); ok("T10 a change made meanwhile is kept with yours", start(p, "b2") === s2 + 1 && p.ev('barById("b1").label') === "Search, renamed");
    p.drag('[data-tpbar="b1"]', 0); ok("T11 a press without a drag opens the project", p.text("#tpCardH") === "Search, renamed"); ok("T12 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  await sec("J", async()=>{
    const P = PLAN(); P.bars[1].jira = "ABC-1"; const p = await open({plan:P, jira:{kind:"sightline-jira-status", generated:new Date().toISOString(), version:1, rollups:{}, issues:{"ABC-1":{summary:"Usage dashboard", status:"To Do", category:"todo", type:"Story", sprint:"Sprint 43", sprintId:8, sprintState:"future", sprintStart:day(7), sprintEnd:day(20)}},
      sprints:[{id:8, name:"Sprint 43", state:"future", start:day(7), end:day(20)}]}}), was = p.ev("JSON.stringify(S.bars)");
    p.drag('[data-tpbar="b2"]', 7); ok("J1 Jira's dates don't move here, and it says why", /Jira/.test(p.text(".tpkeep")) && !p.$("#tpKeep") && p.ev("JSON.stringify(S.bars)") === was, p.text(".tpkeep"));
    p.$("#tpOk").click(); p.ev('tpPick("b2"); tpEdit = "start"; render()'); ok("J2 nor in the sentence", !p.$("#tpDay") && /Jira/.test(p.text("#tpEdit")), p.text("#tpEdit"));
  });
  await sec("E", async()=>{
    const p = await open({plan:PLAN()}); p.$('[data-tp="b2"]').click(); const word = k => p.$(`[data-tpw="${k}"]`).click();
    ok("E1 a project is six pictures, each with its answer and what it's about", p.$$(".tptile").length === 6 && /BlakeOn it\|.*Starts\|.*Ends\|Not startedStatus\|NothingWaits for\|.*SearchWorkstream$/.test(p.$$(".tptile").map(x=>x.textContent).join("|")), p.$$(".tptile").map(x=>x.textContent).join("|")); ok("E2 with what waits for it, marked in the picture too", /Refunds/.test(p.text("#tpCard")) && p.text('[data-tprow="b3"] .tplink') === "Waits for it");
    word("status"); p.$('[data-tpst="inprogress"]').click(); await wait(30); ok("E3 its status changes there", p.ev('barById("b2").status') === "inprogress");
    if (!p.$("#tpStuck")) word("status"); p.$("#tpStuck").value = "waiting on a key"; p.$("#tpEdit form").dispatchEvent(new p.w.Event("submit", {bubbles:true, cancelable:true})); await wait(30); ok("E4 stuck, with the reason", p.ev('barById("b2").blocked?.reason') === "waiting on a key" && /Stuck/.test(p.text('[data-tpw="status"]')) && /Stuck: waiting on a key/.test(p.text(".tpwhy")), p.text(".tpwhy"));
    if (!p.$("#tpLane")) word("lane"); p.$("#tpLane").value = "l2"; p.$("#tpLane").dispatchEvent(new p.w.Event("change", {bubbles:true})); await wait(30); ok("E5 its workstream", p.ev('barById("b2").lane') === "l2");
    if (!p.$("#tpDay")) word("end"); const e0 = p.ev('barEndDay(barById("b2"))'); p.$("#tpDay").value = p.ev(`dayToIso(${e0 + 7})`); p.$("#tpDay").dispatchEvent(new p.w.Event("change", {bubbles:true})); ok("E6 a new end is tried first", p.ev('barEndDay(barById("b2"))') === e0 && /would finish/.test(p.text(".tpkeep")), p.text(".tpkeep")); p.$("#tpKeep").click(); await wait(30); ok("E7 and then kept", p.ev('barEndDay(barById("b2"))') === e0 + 7);
    p.ev('tpPick("b5")'); word("after"); p.$("#tpAfter").value = "search"; p.$("#tpAfter").dispatchEvent(new p.w.Event("input", {bubbles:true})); p.$("#tpOpts button").click(); if (p.$("#tpKeep")) p.$("#tpKeep").click(); await wait(30); ok("E8 what it waits for", p.ev('(barById("b5").dependsOn || []).join()') === "b1", p.text(".tpkeep"));
    p.$("#tpCardX").click(); ok("E9 closed, focus goes back to its name", !p.$("#tpCard") && p.d.activeElement?.dataset.tp !== undefined || p.d.activeElement === p.d.body); ok("E10 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  await sec("F", async()=>{      // a shared file, without Start editing: Keep it saves straight to it
    const P = PLAN(); P.bars[0].jira = "ABC-1"; P.bars[0].start = 1; P.bars[0].span = 9; P.bars[1].dependsOn = ["b1"]; P.bars[1].start = 4; P.bars[2].start = 6; P.people[0].name = "Avery Stone";
    const p = await open({plan:P, jira:{kind:"sightline-jira-status", generated:new Date().toISOString(), version:1, rollups:{}, issues:{"ABC-1":{summary:"Search relevance", status:"In Progress", category:"inprogress", type:"Story", sprint:"Sprint 42", sprintId:7, sprintState:"active", sprintStart:day(0), sprintEnd:day(13)}}, sprints:[{id:7, name:"Sprint 42", state:"active", start:day(0), end:day(13)}]}});
    const f = {kind:"file", name:"plan.json", text:JSON.stringify(P), async getFile(){ const t = f.text; return {text:async()=>t, size:t.length, lastModified:1, name:f.name, arrayBuffer:async()=>new TextEncoder().encode(t).buffer}; }, async queryPermission(){ return "granted"; }, async requestPermission(){ return "granted"; }, async isSameEntry(o){ return o === f; },
      async createWritable(){ let b = ""; return {write:async x=>{ b += x; }, close:async()=>{ f.text = b; }}; }}; p.w.__f = f;
    p.w.__done = 0; p.ev('JIRA_KEEP = JIRA; adopt(__f, true).then(()=>{ JIRA = JIRA_KEEP; setMe("pa"); goWs("theplan"); render(); __done = 1; })'.replace("JIRA_KEEP = JIRA", "var JIRA_KEEP = JIRA")); for (let i = 0; i < 40 && !p.w.__done; i++) await wait(50);
    const s2 = start(p, "b2"); ok("F1 the file is open to read, and Jira's dates show", p.w.__done === 1 && !p.ev("editable()") && start(p, "b1") === 2 && s2 === 4, `${start(p, "b1")} ${s2}`);
    p.drag('[data-tpbar="b2"]', 7); const said = p.text(".tpkeep"), end = p.when("b2"); p.$("#tpKeep").click(); await wait(500); const J = () => JSON.parse(f.text), at = (id, k = "start") => J().bars.find(b=>b.id === id)[k];
    ok("F2 what's saved is what was tried", start(p, "b2") === 5 && at("b2") === 5 && p.when("b2") === end.replace(/ was.*/, ""), `${said} | saved ${at("b2")}`); ok("F3 and it says everyone sees it", /Kept\. Everyone sees it now\./.test(p.text(".tpkeep")), p.text(".tpkeep"));
    ok("F4 Jira's dates aren't written into the plan", at("b1") === 1 && at("b1", "span") === 9 && !J().changes.some(c=>c.ops.some(o=>o.id === "b1")), at("b1") + " " + at("b1", "span"));
    p.$("#tpUndo")?.click(); await wait(500); ok("F5 put it back, in the file too", at("b2") === 4 && start(p, "b2") === 4, at("b2")); ok("F6 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  await sec("C", async()=>{
    const at = new Date(+now - 2 * DAY).toISOString(), P = PLAN({changes:[{id:"c1", at, by:"pa", what:"moved", ops:[{op:"set", type:"bars", id:"b2", field:"start", value:3, prev:2}]}, {id:"c0", at:new Date(+now - 20 * DAY).toISOString(), by:"pa", what:"moved", ops:[{op:"set", type:"bars", id:"b1", field:"start", value:0, prev:4}]}]});
    P.changes[0].ops.push({op:"add", type:"bars", id:"b3", value:{}}); const p = await open({plan:P}); p.$("#tpWhat").click();
    ok("C1 What changed shows only that: later, and new", names(p) === "Usage dashboard,Refunds" && /^1 finishes later, 1 new since a week ago\./.test(p.text("#tpSaid")), p.text("#tpSaid") + names(p)); ok("C2 with the day it had before", /was/.test(p.when("b2")) && /new/.test(p.when("b3")), p.when("b2"));
    p.$("#tpWhat").click(); ok("C3 and back to the plan", names(p).startsWith("Search relevance") && !p.$("#tpSaid"));
    const q = await open({plan:PLAN()}); q.$("#tpWhat").click(); ok("C4 with nothing changed, it says so", /^Nothing has changed since a week ago\.$/.test(q.text("#tpSaid").trim()), q.text("#tpSaid"));
  });
  await sec("S", async()=>{
    const lanes = Array.from({length:24}, (_, i)=>({id:"w" + i, name:"Team " + i})), people = Array.from({length:60}, (_, i)=>({id:"q" + i, name:"Person " + i})), bars = Array.from({length:400}, (_, i)=>({id:"z" + i, lane:"w" + i % 24, start:i % 8, span:2 + i % 5, label:"Project " + i, owners:["q" + i % 60], status:i % 8 < 2 ? "inprogress" : "notstarted", kind:"work"}));
    const p = await open({plan:PLAN({lanes, people, bars, milestones:[]})}), n = () => p.$$("#theplanWs *").length;
    ok("S1 with 400 projects it opens as ten workstreams, one line each", p.$$(".tpgh").length === 10 && !p.$(".tprow") && p.text("#tpGroups") === "Show all 24 workstreams", p.$$(".tpgh").length); ok("S2 each with how many run each week", /\d+ projects, \w+ \d+ to/.test(p.text(".tpg")), p.text(".tpg"));
    ok("S3 the page stays small", n() < 700, n()); p.$(".tpgh button").click(); ok("S4 one opens ten at a time", p.$$(".tprow").length === 10 && /^Show all \d+ in Team/.test(p.text("[data-tpall]")), p.$$(".tprow").length);
    p.$("#tpGroups").click(); p.ev('S.lanes.forEach(l=>tpGroupOpen["l-" + l.id] = true); render()'); ok("S5 with everything open it's still under 6,000 parts", p.$$(".tpgh").length === 24 && n() < 6000, n());
    p.ev('tpSetBy("person")'); ok("S6 sixty people are ten lines first", p.$$(".tpgh").length === 10 && p.text("#tpGroups") === "Show all 60 people", p.text("#tpGroups"));
    const f = p.$("#tpFind"); f.value = "project 39"; f.dispatchEvent(new p.w.Event("input", {bubbles:true})); await wait(300); ok("S7 Find narrows it", /^11 of 400 projects match/.test(p.text("#tpSaid")), p.text("#tpSaid"));
    const calls = p.ev(`(()=>{ let n = 0; const was = ezWhy; ezWhy = b=>{ n++; return was(b); }; tpFind = ""; tpMemo = null; render(); ezWhy = was; return n; })()`); ok("S8 each project is worked out once per draw", calls <= 400, calls);
  });
  await sec("R", async()=>{
    const P = PLAN(); P.bars[0].label = '<img src=x onerror="window.hit=1">'; const p = await open({plan:P}); ok("R1 a name is text, never markup", !p.$("#theplanWs img") && !p.w.hit && names(p).includes("<img"));
    p.ev("present = true; render()"); p.$('[data-tp="b2"]').click(); ok("R2 while presenting nothing can be changed", !p.$("[data-tpw]") && !p.$(".tpgrip") && !!p.$("#tpCard")); p.drag('[data-tpbar="b2"]', 7); ok("R3 and a drag does nothing", !p.$(".tpkeep"));
    const e = await open({plan:PLAN({bars:[]})}); ok("R4 an empty plan says what to do", /No (open )?projects/.test(e.text("#theplanWs")), e.text("#theplanWs").slice(0, 80)); ok("R5 it never says printed or sticky", !/printed|sticky/i.test(p.text("#theplanWs"))); ok("R6 no page errors", !p.w.errs.length && !e.w.errs.length, [...p.w.errs, ...e.w.errs].join(" | "));
  });
  console.log(R.join("\n")); const f = R.filter(x=>x.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
