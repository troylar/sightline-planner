// For you asks one thing at a time and saves the answer; Share writes the week's update from the plan. Fails on 1.206.0,
// which has neither page. The plans are small and invented, and one is big.
const {JSDOM, VirtualConsole} = require("jsdom"), fs = require("fs"), path = require("path");
const html = fs.readFileSync(process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html"), "utf8").replace(/<link[^>]+fonts[^>]+>/, "");
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "sample-plan.json"), "utf8"));
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x !== "" ? "  (" + String(x).slice(0, 300) + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 110000).unref();
const wait = ms => new Promise(r=>setTimeout(r, ms));
const now = new Date(), DAY = 864e5, mon = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())); mon.setUTCDate(mon.getUTCDate() - (mon.getUTCDay() + 6) % 7);
const day = n => new Date(+mon + n * DAY).toISOString().slice(0, 10);            // n days after this week's Monday
const PLAN = (over = {}) => ({meta:{title:"Sample", start:day(-14), weeks:30, sprintWeeks:2, planId:"p-209"}, lanes:[{id:"l1", name:"Search"}, {id:"l2", name:"Billing"}],
  people:[{id:"pa", name:"Avery Stone", role:"Lead"}, {id:"pb", name:"Blake Rivera", off:[{from:day(14), to:day(18)}]}], holidays:[{date:day(9), name:"Founders Day"}], gates:[], decisions:[], risks:[], sprints:[], meetings:[],
  bars:[{id:"b1", lane:"l1", start:0, span:5, label:"Search relevance", owners:["pa"], status:"inprogress", kind:"work"}, {id:"b2", lane:"l1", start:3, span:2, label:"Usage dashboard", owners:["pb"], status:"notstarted", kind:"work"},
    {id:"b3", lane:"l2", start:5, span:2, label:"Refunds", owners:["pa"], status:"notstarted", kind:"work", dependsOn:["b2"]}, {id:"b4", lane:"l2", start:0, span:1, label:"Old invoices", owners:["pb"], status:"done", kind:"work"},
    {id:"b5", lane:"l2", start:20, span:2, label:"Gift cards", owners:[], status:"notstarted", kind:"work"}],
  milestones:[{id:"m1", what:"Search goes live", lane:"l1", at:6.2, status:"commit"}], ...over});
async function open({ui, hash, plan, jira, ws = "foryou", me = "pa"} = {}){
  const dom = new JSDOM(html, {runScripts:"dangerously", pretendToBeVisual:true, url:"https://local.test/" + (hash || ""), virtualConsole:new VirtualConsole(), beforeParse(w){
    if (ui) w.localStorage.setItem("timeline-planner-ui", JSON.stringify(ui));
    w.HTMLDialogElement.prototype.showModal = function(){ this.open = true; }; w.HTMLDialogElement.prototype.close = function(){ this.open = false; };
    w.showOpenFilePicker = async()=>[]; w.showSaveFilePicker = async()=>null; w.indexedDB = undefined; w.confirm = ()=>true; w.prompt = ()=>"Tester"; w.alert = ()=>{}; w.URL.createObjectURL = ()=>"blob:x"; w.URL.revokeObjectURL = ()=>{};
    w.HTMLAnchorElement.prototype.click = function(){}; w.Element.prototype.scrollIntoView = function(){}; w.scrollTo = ()=>{}; w.HTMLCanvasElement.prototype.getContext = ()=>null;
    w.CSS = w.CSS || {}; w.CSS.escape = w.CSS.escape || (s=>s); w.errs = []; w.addEventListener("error", e=>w.errs.push(e.message)); }});
  const w = dom.window, d = w.document, ev = s=>w.eval(s); await wait(250);
  ev("window.__later = n => { const D = Date; window.Date = class extends D { constructor(...a){ if (a.length) super(...a); else super(D.now() + n * 864e5); } static now(){ return D.now() + n * 864e5; } }; }");      // a page left open until another day
  if (plan){ w.__p = JSON.stringify(plan); w.__ws = ws; w.__me = me; w.__clip = []; w.__j = jira ? JSON.stringify(jira) : ""; ev("askWhoOnStart = ()=>{}; S = normalize(JSON.parse(__p), false); resetHistory(); setMe(__me); copyText = (t, what) => { __clip.push(t); return Promise.resolve(true); }; if (__j) JIRA = parseJiraStatus(__j); goWs(__ws); render();"); }
  const $ = s=>d.querySelector(s), $$ = s=>[...d.querySelectorAll(s)];
  return {w, d, ev, $, $$, text:s=>($(s) || {}).textContent || "", row:id=>$(`[data-tprow="${id}"]`), when:id=>($(`[data-tprow="${id}"] .tpwhen`) || {}).textContent, press:(el, key, o = {})=>el.dispatchEvent(new w.KeyboardEvent("keydown", {key, bubbles:true, cancelable:true, ...o})),
    drag:(sel, days)=>{ const el = $(sel), bar = el.closest("[data-tpbar]"), n = w.eval("tpView().N"); bar.parentElement.getBoundingClientRect = ()=>({width:n * 10, height:40, left:0, top:0, right:n * 10, bottom:40}); const at = (t, x, k)=>k.dispatchEvent(new w.MouseEvent(t, {bubbles:true, cancelable:true, button:0, clientX:x, clientY:5}));
      at("pointerdown", 100, el); at("pointermove", 100 + days * 5, d); at("pointermove", 100 + days * 10, d); at("pointerup", 100 + days * 10, d); }};
}
const LATE = () => PLAN({bars:[{id:"b1", lane:"l1", start:0, span:1, label:"Search relevance", owners:["pa"], status:"inprogress", kind:"work"}, {id:"b2", lane:"l1", start:0, span:1.2, label:"Usage dashboard", owners:["pb"], status:"inprogress", kind:"work"},
  {id:"b3", lane:"l2", start:6, span:2, label:"Refunds", owners:["pa"], status:"notstarted", kind:"work", dependsOn:["b2"]}, {id:"b4", lane:"l2", start:3, span:2, label:"Gift cards", owners:[], status:"notstarted", kind:"work"}]});
const DEC = {id:"d1", text:"Which provider do we use?", owners:["pa"], decider:"pa", due:day(-1), state:"open", item:"b1"};
(async()=>{
  const sec = async (n, fn) => { try { await fn(); } catch(e){ ok(n + " ran", false, String(e && e.stack || e).slice(0, 280)); } };
  const H = p => p.text("#fyH"), L = x => x.matches(".fyans") ? x.lastElementChild.textContent : x.textContent, A = p => p.$$(".fyq .fyacts > *, .fyq .fymore > *").map(L), hit = async (p, t) => { const b = p.$$("#foryouWs button, #shareWs button").find(x=>L(x) === t || x.getAttribute("aria-label") === t); if (!b) throw new Error("no button " + t + " in " + A(p)); b.click(); await wait(60); };
  await sec("Q", async()=>{
    const P = LATE(); P.decisions = [DEC]; const p = await open({plan:P}), was = p.ev("JSON.stringify(planOfRecord(S))");
    ok("Q1 the page asks one thing, and it's the most pressing", H(p) === DEC.text && p.$$(".fyq").length === 1 && /waiting/.test(p.text(".fyk")), H(p));
    ok("Q2 the headline and the count on the menu agree", p.text(".tpslab h1") === "2 things need you" && p.text('[data-easy="foryou"] i') === "2", p.text(".tpslab h1"));
    p.$("#fyIn").value = "Use the second one"; p.$("#fyIn").dispatchEvent(new p.w.Event("input")); p.ev("render()"); ok("Q3 what you're typing survives a refresh", p.$("#fyIn").value === "Use the second one");
    p.$(".fyform").dispatchEvent(new p.w.Event("submit", {bubbles:true, cancelable:true})); await wait(80);
    ok("Q4 the answer is kept with the question, as decided", p.ev("S.decisions[0].state") === "decided" && p.ev("S.decisions[0].text") === "Which provider do we use? Decided: Use the second one", p.ev("JSON.stringify(S.decisions[0])"));
    ok("Q5 then it says so and asks the next one, with the focus on it", /^Decided/.test(p.text(".fysaid")) && H(p) === "When will Search relevance be done?" && p.d.activeElement.id === "fyH", H(p));
    p.$("#fyUndo").click(); await wait(60); ok("Q6 Put it back puts it back", p.ev("JSON.stringify(planOfRecord(S))") === was && H(p) === DEC.text, H(p));
    ok("Q7 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  await sec("L", async()=>{
    const p = await open({plan:LATE(), ui:{todayScope:"team"}});
    ok("L1 late work that holds up something else comes first, and says what waits", H(p) === "When will Usage dashboard be done?" && /It was due/.test(p.text(".fyq")) && /Refunds waits for it/.test(p.text(".fyq")), p.text(".fyq").slice(0, 200));
    const before = p.ev('barEndDay(barById("b2"))'), give = A(p)[0], held = p.ev('JSON.stringify(planOfRecord(S))'); ok("L2 the date is on the button, and what else moves is under it", /^Give it until /.test(give) && /Nothing else moves|also moves/.test(p.text(".fyq")), give);
    ok("L3 working that out changes nothing", p.ev('JSON.stringify(planOfRecord(S))') === held);
    await hit(p, give); ok("L4 the button does what it says", p.ev('barEndDay(barById("b2"))') > before && give.endsWith(p.ev('fmtDay(barEndDay(barById("b2")))')), give + " / " + p.ev('fmtDay(barEndDay(barById("b2")))'));
    await hit(p, "It's done"); ok("L5 done is done", p.ev('barById("b1").status') === "done");
    ok("L6 a project starting soon with no one on it asks who takes it, freest person first", H(p) === "Who takes Gift cards?" || /start/.test(H(p)), H(p));
    for (let i = 0; i < 4 && H(p) !== "Who takes Gift cards?"; i++) await hit(p, "Not now");
    ok("L7 with names to press", A(p).includes("Avery Stone") && A(p).includes("Blake Rivera"), A(p).join()); await hit(p, "Blake Rivera"); ok("L8 that puts them on it", p.ev('barById("b4").owners.join()') === "pb");
  });
  await sec("P", async()=>{
    const p = await open({plan:LATE()}); ok("P1 just yours: someone else's late work isn't asked", H(p) === "When will Search relevance be done?" && p.text(".tpslab h1") === "1 thing needs you", H(p));
    const was = p.ev("JSON.stringify(planOfRecord(S))"); await hit(p, "Not now"); ok("P2 Not now changes nothing in the plan", p.ev("JSON.stringify(planOfRecord(S))") === was && p.text(".tpslab h1") === "Nothing needs you");
    ok("P3 and is easy to take back", p.text("#fyLaterGo") === "Bring back the one you put off"); p.$("#fyLaterGo").click(); ok("P4 it comes back", /Search relevance/.test(H(p)));
    await hit(p, "Not now"); p.ev("__later(1); dropJiraMemos(); render()"); ok("P5 and by itself tomorrow", /Search relevance/.test(H(p)), H(p));
    await hit(p, "The whole team"); ok("P6 the whole team's questions are one press away", +p.text('[data-easy="foryou"] i') > 1);
    await hit(p, "Ask Blake: copy a question for Blake Rivera").catch(()=>{}); ok("P7 a question for someone is copied, ready to send", p.w.__clip.length === 1 && /Usage dashboard was due .*When do you think/.test(p.w.__clip[0]), p.w.__clip.join());
  });
  await sec("S", async()=>{
    const P = LATE(); P.bars[0].start = 1; P.bars[0].span = 5; P.bars[0].blocked = {reason:"waiting on test data", since:day(-3)}; const p = await open({plan:P});
    ok("S1 stuck work asks if it's moving", H(p) === "Search relevance is stuck. Is it moving again?" && /waiting on test data/.test(p.text(".fyq")), H(p)); await hit(p, "Yes, it's moving"); ok("S2 yes clears it", !p.ev('barById("b1").blocked'));
    const Q = LATE(); Q.bars = [{id:"b1", lane:"l1", start:0, span:6, label:"Search relevance", owners:["pa"], status:"atrisk", kind:"work"}]; const q = await open({plan:Q});
    ok("S3 at risk is asked about too", H(q) === "Is Search relevance still at risk?", H(q)); await hit(q, "Yes, still"); ok("S4 yes isn't asked again tomorrow", (q.ev("__later(1); render()"), !q.$("[data-fyq]")) && q.ev('barById("b1").status') === "atrisk", H(q));
  });
  await sec("J", async()=>{
    const P = LATE(); P.bars[0].jira = "ABC-1"; P.meta.jiraBase = "https://jira.example.com/browse/"; const p = await open({plan:P, jira:{kind:"sightline-jira-status", generated:new Date().toISOString(), version:1, rollups:{}, issues:{"ABC-1":{summary:"Search relevance", status:"In Progress", category:"inprogress", type:"Story", sprint:"Sprint 41", sprintId:6, sprintState:"active", sprintStart:day(-14), sprintEnd:day(-3)}}, sprints:[]}});
    ok("J1 a date Jira owns can't be moved here: it opens Jira instead", /dates come from Jira/.test(p.text(".fyq")) && !A(p).some(x=>/^Give it until|It's done/.test(x)) && A(p).includes("Open ABC-1 in Jira"), H(p) + A(p));
  });
  await sec("M", async()=>{
    const P = PLAN({bars:Array.from({length:40}, (_, i)=>({id:"x" + i, lane:"l1", start:0, span:1, label:"Job " + i, owners:["pa"], status:"inprogress", kind:"work"})), decisions:Array.from({length:12}, (_, i)=>({...DEC, id:"d" + i, item:"", text:`Question ${i}?`}))}); const p = await open({plan:P});
    ok("M1 forty late projects are one question, not forty", p.text(".tpslab h1") === "13 things need you" && p.ev("fyQ().filter(q=>q.id === 'lates').length") === 1, p.text(".tpslab h1"));
    ok("M2 seven at a sitting", p.text(".fyn") === "1 of 7 for now"); for (let i = 0; i < 7; i++) await hit(p, "Not now");
    ok("M3 then it stops, and says the rest can wait", H(p) === "That's the 7 that mattered most" && /6 more can wait/.test(p.text(".fyq")) && p.text("#fyMore") === "Answer 6 more", H(p)); p.$("#fyMore").click(); ok("M4 or goes on", !!p.$("[data-fyq]"));
    for (let i = 0; i < 9 && !/40 projects/.test(H(p)); i++) await hit(p, "Not now"); await hit(p, "Go through them one at a time"); ok("M5 the late ones can be gone through too", /^When will Job \d+ be done/.test(H(p)), H(p));
  });
  await sec("O", async()=>{
    const P = LATE(); P.own = Array.from({length:10}, (_, i)=>({id:"o" + i, text:"Thing " + i, owner:"pa"})); const p = await open({plan:P});
    ok("O1 your own list is beside it, five at first", p.$$(".fylist li").length === 5 && p.text('[data-fyall="own"]') === "Show all 10"); p.$('[data-fyown="o0"] button').click(); await wait(60); ok("O2 checking one off closes it", !!p.ev('S.own.find(o=>o.id === "o0").closed'));
    p.$("#fyAdd").value = "Call the bank"; p.$(".fyadd").dispatchEvent(new p.w.Event("submit", {bubbles:true, cancelable:true})); await wait(60); ok("O3 and one line adds one", p.ev('S.own.some(o=>o.text === "Call the bank" && o.owner === "pa")'));
    p.$('[data-fyon="b1"]').click(); ok("O4 a project you're on opens on The plan", p.ev("UI.ws") === "theplan" && p.text("#tpCardH") === "Search relevance");
  });
  await sec("N", async()=>{
    const p = await open({plan:LATE()}); p.ev("goWs('more')"); ok("N1 the count stays in the menu on every page", p.text('[data-easy="foryou"] i') === "1"); p.ev('barById("b1").status = "done"; render()'); await wait(400); ok("N1b and catches up after a change", !p.$('[data-easy="foryou"] i'), p.text('[data-easy="foryou"]')); p.ev('barById("b1").status = "inprogress"; render()');
    p.ev("goWs('more')"); p.$('#ezMore [data-page="share"]').click(); ok("N2 Share is first under More", p.ev("UI.ws") === "share" && p.$('#ezNav [aria-current="page"]').dataset.easy === "more"); p.$("#shOwn").click(); ok("N3 from Share you can write one from scratch", p.ev("curPart()") === "delivery-status" && p.$('#ezNav [aria-current="page"]').dataset.easy === "more"); p.ev("goWs('foryou')"); p.$("#fyToday").click(); ok("N4 and from For you, see it all at once", p.ev("curPart()") === "tab-today");
    ok("N5 For you can be the page you start with", p.ev('START_WITH.some(x=>x[0] === "foryou")')); p.ev("goWs('foryou'); present = true; render()"); ok("N6 while presenting, nothing can be answered, or counted", !p.$(".fyform") && !A(p).some(x=>/^Give|done/.test(x)) && !p.$('[data-easy="foryou"] i'), A(p).join());
    ok("N7 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  await sec("H", async()=>{
    const P = LATE(); P.decisions = [{...DEC, due:day(5)}]; const p = await open({plan:P, ws:"share"}); p.$('[data-shon="next"]').click(); p.$('[data-shon="ask"]').click(); const was = p.ev("JSON.stringify(planOfRecord(S))"), line = t => p.$$(".shl").find(x=>x.textContent.includes(t)), T = () => p.ev("shText(shDoc())");
    ok("H1 the update is written: what's late, what's next, what's to decide", /Search relevance is \d+ days? late \(Avery\)/.test(T()) && /Starting next\n- Gift cards, starts/.test(T()) && /To decide\n- Which provider/.test(T()), T());
    line("Usage dashboard is").click(); ok("H2 press a line to change it", p.d.activeElement.id === "shIn"); p.$("#shIn").value = "The dashboard lands next week"; p.$(".shedit").dispatchEvent(new p.w.Event("submit", {bubbles:true, cancelable:true})); ok("H3 your words are used, and the plan isn't changed", /The dashboard lands next week/.test(T()) && !/Usage dashboard is/.test(T()) && p.ev("JSON.stringify(planOfRecord(S))") === was);
    line("Search relevance is").click(); p.$("#shDrop").click(); ok("H4 a line can be left out", !/Search relevance is/.test(T()) && p.text("#shBack") === "Put back the line you left out"); p.$("#shBack").click(); ok("H5 and put back", /Search relevance is/.test(T()) && /dashboard lands/.test(T()));
    p.ev('barById("b2").span = 1.4; dropJiraMemos(); render()'); ok("H6 a line you wrote says when the plan has changed since", /The plan has changed since/.test(line("dashboard lands").textContent), line("dashboard lands").textContent);
    line("dashboard lands").click(); p.$("#shPlan").click(); ok("H7 and can go back to the plan's words", /Usage dashboard is \d+ days? late/.test(T()));
    p.$("#shNote").value = "A good week."; p.$("#shNote").dispatchEvent(new p.w.Event("input")); p.$("#shCopy").click(); await wait(40); ok("H8 Copy takes your words first, then the rest", p.w.__clip[0].split("\n")[2] === "A good week." && /Needs a look\n- /.test(p.w.__clip[0]) && /^Copied/.test(p.text(".fysaid")), p.w.__clip[0]);
    p.$("#shSave").click(); await wait(100); const r = p.ev("JSON.stringify(S.reports[0] || null)"); ok("H9 Save keeps it with the other status updates", r !== "null" && /A good week/.test(r) && /days? late/.test(JSON.parse(r).sections.risk) && /^Saved/.test(p.text(".fysaid")), r);
    p.ev("__later(7); dropJiraMemos(); render()"); ok("H10 next week starts fresh", !/A good week/.test(T()));
  });
  await sec("W", async()=>{
    const P = LATE(); P.bars[0].blocked = {reason:"Blake Rivera is out", since:day(-3)}; const p = await open({plan:P, ws:"share"}); await hit(p, "Leaders"); const T = () => p.ev("shText(shDoc())"); ok("W1 leaders get it shorter, without who's on what", !/\((Avery|Blake)/.test(T()) && /Not going to plan/.test(T()), T());
    await hit(p, "Customers"); ok("W2 customers get nothing until you pick it", !/Search|Usage|Refunds|Gift/.test(T()) && p.$("#shCopy").disabled && !p.$("#shSave"), T());
    p.$('[data-shpick="b3"]').click(); ok("W3 then only that, by month, with no names, dates or status", /^What's coming\n\n[A-Z][a-z]+( \d+)?\n- Refunds\n$/.test(T()), T()); p.$(".shl").click(); p.$("#shIn").value = "Faster refunds"; p.$(".shedit").dispatchEvent(new p.w.Event("submit", {bubbles:true, cancelable:true})); ok("W4 in words customers know", /- Faster refunds/.test(T()) && !/- Refunds/.test(T()));
    p.$('[data-shpick="b2"]').click(); ok("W4b a late one is coming soon, not promised for this month", /Coming soon\n- Usage dashboard\n/.test(T()), T());
    p.ev("render()"); await hit(p, "Team"); ok("W5 each reader has their own", !/Faster refunds/.test(T())); ok("W6 text from the plan is only ever text", (p.ev('barById("b3").label = "<img src=x onerror=alert(1)>"; dropJiraMemos(); render(); shSet("customers")'), !p.$("#shareWs img") && !/<img/.test(p.ev("shHtml(shDoc())"))));
    ok("W7 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  await sec("B", async()=>{
    const p = await open({ws:"share", plan:PLAN({lanes:Array.from({length:14}, (_, i)=>({id:"l" + i, name:"Group " + i})), bars:Array.from({length:400}, (_, i)=>({id:"x" + i, lane:"l" + i % 14, start:i % 9, span:2 + i % 5, label:"Job " + i, owners:["pa"], status:i % 3 ? "inprogress" : "notstarted", kind:"work"}))})});
    const n = p.ev("shText(shDoc())").split("\n").filter(Boolean).length; ok("B1 four hundred projects still make a page someone will read", n <= 50 && /By workstream\n- Group/.test(p.ev("shText(shDoc())")) && /and \d+ more/.test(p.ev("shText(shDoc())")), n);
    await hit(p, "Leaders"); const m = p.ev("shText(shDoc())").split("\n").filter(Boolean).length; ok("B2 and a shorter one for leaders", m <= 30, m);
    const e = await open({plan:PLAN({bars:[], milestones:[], holidays:[], people:[{id:"pa", name:"Avery Stone"}]}), ws:"share", ui:{noWelcome:true}}); ok("B3 an empty plan says what to do", e.text("#shareWs").length > 10 && !e.$(".shsheet")); ok("B4 it never says printed or sticky", !/printed|sticky/i.test(p.text("#shareWs")));
  });
  console.log(R.join("\n")); const f = R.filter(x=>x.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
