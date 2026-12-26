// For you shows why a question matters as a small picture of time, and counts the rest by kind; Share starts with the few things
// someone has to know, and the rest is a tick away. Fails on 1.213.0, which had words only. The plans are small and invented.
const {JSDOM, VirtualConsole} = require("jsdom"), fs = require("fs"), path = require("path");
const html = fs.readFileSync(process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html"), "utf8").replace(/<link[^>]+fonts[^>]+>/, "");
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "sample-plan.json"), "utf8"));
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x !== "" ? "  (" + String(x).slice(0, 300) + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 110000).unref();
const wait = ms => new Promise(r=>setTimeout(r, ms));
const now = new Date(), DAY = 864e5, mon = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())); mon.setUTCDate(mon.getUTCDate() - (mon.getUTCDay() + 6) % 7);
const day = n => new Date(+mon + n * DAY).toISOString().slice(0, 10);            // n days after this week's Monday
const PLAN = (over = {}) => ({meta:{title:"Sample", start:day(-14), weeks:30, sprintWeeks:2, planId:"p-215"}, lanes:[{id:"l1", name:"Search"}, {id:"l2", name:"Billing"}],
  people:[{id:"pa", name:"Avery Stone", role:"Lead"}, {id:"pb", name:"Blake Rivera", off:[{from:day(14), to:day(18)}]}], holidays:[{date:day(9), name:"Founders Day"}], gates:[], decisions:[], risks:[], sprints:[], meetings:[],
  bars:[{id:"b1", lane:"l1", start:0, span:5, label:"Search relevance", owners:["pa"], status:"inprogress", kind:"work"}, {id:"b2", lane:"l1", start:3, span:2, label:"Usage dashboard", owners:["pb"], status:"notstarted", kind:"work"},
    {id:"b3", lane:"l2", start:5, span:2, label:"Refunds", owners:["pa"], status:"notstarted", kind:"work", dependsOn:["b2"]}, {id:"b4", lane:"l2", start:0, span:1, label:"Old invoices", owners:["pb"], status:"done", kind:"work"},
    {id:"b5", lane:"l2", start:20, span:2, label:"Gift cards", owners:[], status:"notstarted", kind:"work"}],
  milestones:[{id:"m1", what:"Search goes live", lane:"l1", at:6.2, status:"commit"}], ...over});
async function open({ui, hash, plan, jira, ws = "foryou", me = "pa", at} = {}){
  const dom = new JSDOM(html, {runScripts:"dangerously", pretendToBeVisual:true, url:"https://local.test/" + (hash || ""), virtualConsole:new VirtualConsole(), beforeParse(w){
    if (ui) w.localStorage.setItem("timeline-planner-ui", JSON.stringify(ui));
    if (at) { const D = w.Date, stamp = +new D(at); w.Date = class extends D { constructor(...args){ super(...(args.length ? args : [stamp])); } static now(){ return stamp; } }; }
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
const job = (id, name, start, span, over = {}) => ({id, lane:"l1", start, span, label:name, owners:["pa"], status:"inprogress", kind:"work", ...over}), ask = (id, item, due, over = {}) => ({id, text:`Question ${id}?`, owners:["pa"], decider:"pa", due:day(due), state:"open", item, ...over});
(async()=>{
  const sec = async (n, fn) => { try { await fn(); } catch(e){ ok(n + " ran", false, String(e && e.stack || e).slice(0, 280)); } };
  const H = p => p.text("#fyH"), names = p => p.$$(".fyq .fypic li").map(x=>(x.querySelector(".nm button, .nm .n") || {}).textContent), go = async (p, s) => { p.$(s).click(); await wait(60); }, team = {ui:{todayScope:"team"}}, T = p => p.ev("shText(shDoc())"), tick = (p, k) => p.$(`[data-shon="${k}"]`).click();
  await sec("P", async()=>{
    const p = await open({plan:PLAN({bars:[job("b1", "Search relevance", 0, 1.2, {owners:["pb"]}), job("b2", "Refunds", 6, 2, {dependsOn:["b1"], status:"notstarted"})]}), ...team});
    ok("P1 the picture has the late project and what waits for it, and nothing else", names(p).join() === "Search relevance,Refunds", names(p).join());
    ok("P2 with Today, and the day it would end if you say yes", p.text(".fypic .tdl") === "Today" && p.$$(".fypic .bl.ghost").length === 1 && "Give it until " + p.text(".fypic .when") === p.$(".fyans").lastElementChild.textContent, p.text(".fypic .when"));
    ok("P3 the drawing is hidden from a screen reader, and its words are read", p.$$(".fypic .tr").every(x=>x.getAttribute("aria-hidden") === "true") && /Refunds waits for it/.test(p.text(".fyq .vh")) && /, was due/.test(p.text(".fypic li .vh")), p.text(".fyq .vh"));
    ok("P4 a short first name on the answer, the whole name when it's read out", p.$$(".fyans").some(x=>x.lastElementChild.textContent === "Ask Blake" && x.getAttribute("aria-label") === "Ask Blake: copy a question for Blake Rivera"), p.$$(".fyans").map(x=>x.textContent).join());
    await go(p, '[data-fypr="b2"]'); ok("P5 a name in the picture opens it on The plan", p.ev("UI.ws") === "theplan" && p.text("#tpCardH") === "Refunds"); ok("P6 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
    const q = await open({plan:PLAN({people:[{id:"pa", name:"Avery Stone"}, {id:"pb", name:"Blake Rivera"}, {id:"pc", name:"Blake Lee"}, {id:"pd", name:"Data team"}], bars:[job("b1", "Search relevance", 0, 1.2, {owners:["pb"]})]}), ...team});
    ok("P7 two people with one first name keep their whole names", q.$$(".fyans").some(x=>x.lastElementChild.textContent === "Ask Blake Rivera")); ok("P8 and a team isn't cut to one word", q.ev('typeof fyCall === "function" && fyCall("pd")') === "Data team");
    const x = await open({plan:PLAN({bars:[job("b1", "<img src=x onerror=alert(1)>", 0, 1.2, {owners:["pb"]})]}), ...team}); ok("P9 a name from the plan is only ever text", !x.$("#foryouWs img") && names(x)[0].startsWith("<img"), names(x).join());
    const y = await open({plan:PLAN({bars:[job("b1", "Refunds", 1, 6, {status:"atrisk"})]}), ...team}); ok("P10 Yes, still has a check on it, not a moon", H(y) === "Is Refunds still at risk?" && y.$$(".fyans").slice(0, 2).every(x=>x.querySelector("path").getAttribute("d") === y.ev("BD_I.check")), H(y));
  });
  await sec("D", async()=>{      // decisions: what's waiting for the answer decides the order
    const p = await open({plan:PLAN({bars:[job("done", "Old invoices", 0, 1, {status:"done"}), job("soon", "Saved carts", 1, 6), job("far", "Gift cards", 12, 3, {status:"notstarted"})], decisions:[ask("a", "done", -9), ask("b", "far", -8), ask("c", "", -7), ask("d", "soon", -2)]}), ...team});
    const Q = JSON.parse(p.ev('JSON.stringify(fyQ().filter(q=>q.id.startsWith("decide:")).map(q=>({id:q.id.slice(7), t:q.t, k:q.k})))'));
    ok("D1 the answer that work is waiting for now comes first, then later work, then nothing linked, and finished work last", Q.map(q=>q.id).join("") === "dbca", Q.map(q=>q.id).join(""));
    ok("D2 a finished project never waits for an answer", /Old invoices is already done/.test(Q.find(q=>q.id === "a").t) && !/waits/.test(Q.find(q=>q.id === "a").t), Q.find(q=>q.id === "a").t);
    ok("D3 it says how long the question has waited", /^\d+ days waiting$/.test(Q[0].k), Q[0].k); ok("D4 and shows what it holds up", names(p).join() === "The answer,Saved carts", names(p).join());
    p.ev('fyCur = "decide:a"; render()'); ok("D5 a finished one shows only the answer, and says so", names(p).join() === "The answer" && /already done/.test(p.$$(".fyq > p:not(.fyk):not(.vh)").map(x=>x.textContent).join()), names(p).join());
  });
  await sec("N", async()=>{
    const few = await open({plan:PLAN({bars:[job("b1", "Saved carts", 0, 1), job("b2", "Refunds", 0, 1), job("b3", "Gift cards", 0, 1)]}), ...team}); ok("N1 a few left: each is named, and one press away", few.$$("[data-fygo]").length === 2 && few.text("#fyNextH") === "Then", few.$$(".fytile").length);
    const to = few.$("[data-fygo]").dataset.fygo; await go(few, "[data-fygo]"); ok("N2 pressing one asks it now", few.$(".fyq").dataset.fyq === to && few.d.activeElement.id === "fyH");
    const kept = (q, sel) => { q.$(sel).focus(); q.ev("renderEasyKept()"); return q.d.activeElement === q.$(sel) && q.$(sel) !== null; }; few.ev("goWs('foryou')"); ok("N2b a teammate's save doesn't lose your place", kept(few, "[data-fygo]") && kept(few, "[data-fypr]") && (few.ev("goWs('share')"), kept(few, "[data-shon]")));
    const p = await open({plan:PLAN({bars:[...Array.from({length:4}, (_, i)=>job("b" + i, "Job " + i, 0, 1)), job("s", "Refunds", 1, 5, {blocked:{reason:"no data", since:day(-3)}})], decisions:Array.from({length:9}, (_, i)=>ask("q" + i, "", -2))}), ...team});
    const kinds = () => Object.fromEntries(p.$$("[data-fykind]").map(x=>[x.dataset.fykind, +x.querySelector(".n").textContent])), sum = o => Object.values(o).reduce((a, b)=>a + b, 0);
    ok("N3 many left: how many of each kind, not a list", p.$$("[data-fygo]").length === 0 && sum(kinds()) === p.ev("fyQ().length") - 1 && kinds()["To decide"] >= 8, JSON.stringify(kinds()));
    await go(p, '[data-fykind="Late"]'); ok("N4 pressing a kind asks those", /^When will Job/.test(H(p)) && p.$('[data-fykind="Late"]').getAttribute("aria-pressed") === "true" && p.d.activeElement.dataset.fykind === "Late", H(p)); await go(p, '[data-fykind="Late"]'); ok("N5 and again goes back to the most pressing", !/^When will Job/.test(H(p)), H(p));
    ok("N6 its place is said in words", /^1 of 7 for now$/.test(p.text(".fyn")), p.text(".fyn"));
    p.ev("present = true; render()"); ok("N7 while presenting there's nothing to press on to", !p.$(".fytile"));
  });
  await sec("O", async()=>{
    const p = await open({plan:PLAN({bars:Array.from({length:9}, (_, i)=>job("b" + i, "Job " + i, i ? 1 : 0, 6 + i))}), ...team}); ok("O1 what you're on is a small picture of three", p.$$(".fypic.side li").length === 3 && p.text("#fyOnAll") === "See all 9 on The plan", p.text("#fyOnAll"));
    await go(p, "#fyOnAll"); ok("O2 the rest is on The plan, just yours", p.ev("UI.ws") === "theplan" && p.$("#tpFind").value === "Avery Stone");
  });
  await sec("S", async()=>{
    const P = PLAN({bars:[job("b1", "Saved carts", 0, 1), job("b2", "Refunds", 1, 6), job("b3", "Gift cards", 5, 2, {status:"notstarted"})], decisions:[ask("a", "b2", 5)]}), p = await open({plan:P, ws:"share"}), was = p.ev("JSON.stringify(planOfRecord(S))"), heads = () => p.$$(".shsheet h3").map(x=>x.textContent).join();
    ok("S1 it starts with what someone has to know", heads() === "Needs a look", heads()); ok("S2 and the rest is listed, with how many", p.$$("[data-shon]").map(x=>x.dataset.shon + p.$(`[data-shon="${x.dataset.shon}"]`).closest("label").querySelector("small").textContent).join().startsWith("look1,on1,next1,dates"), p.$$("[data-shon]").map(x=>x.dataset.shon).join());
    tick(p, "ask"); ok("S3 a tick puts a part in, with the focus kept", /To decide/.test(heads()) && /To decide\n- Question a/.test(T(p)) && p.d.activeElement.dataset.shon === "ask", heads()); ok("S4 the plan isn't changed by it", p.ev("JSON.stringify(planOfRecord(S))") === was);
    ok("S5 the name is in bold on the page and in the pasted one, never in plain text", p.text(".shl b") === "Saved carts" && /<b>Saved carts<\/b> is \d+ days? late/.test(p.ev("shHtml(shDoc())")) && !/[*<]/.test(T(p)), T(p));
    p.ev("__later(7); dropJiraMemos(); render()"); ok("S6 what you ticked is still ticked next week", p.$('[data-shon="ask"]').checked && /To decide/.test(heads()), heads()); tick(p, "look"); ok("S7 and what you took out stays out", !/Needs a look/.test(T(p))); p.ev('shSet("leaders")'); ok("S8 each reader has their own ticks", p.$('[data-shon="look"]').checked);
    p.ev("present = true; render()"); ok("S9 presenting shows the update, not the choices", !p.$("[data-shon]") && !!p.$(".shsheet")); ok("S10 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
    const q = await open({plan:PLAN({bars:[job("b1", "Refunds", 1, 6, {owners:["pb"]}), job("b3", "Gift cards", 5, 2, {status:"notstarted"})], people:[{id:"pa", name:"Avery Stone"}, {id:"pb", name:"Blake Rivera"}]}), ws:"share"}); ok("S11 a quiet week says what's going on instead of nothing", /Going on now\n- Refunds, ends .*\(Blake\)/.test(T(q)) && /Starting next\n- Gift cards/.test(T(q)), T(q));
    const x = await open({plan:PLAN({bars:[job("b1", "<b>Refunds</b><img src=x>", 0, 1)]}), ws:"share"}); ok("S12 a name with code in it is only ever text", !x.$(".shsheet img") && x.text(".shl b") === "<b>Refunds</b><img src=x>" && !/<img/.test(x.ev("shHtml(shDoc())")), x.text(".shl"));
  });
  await sec("W", async()=>{
    const long = "Azurelianthamarindelphorionverylongname Quill of Brindle";
    const symbols = 'Quill <b title="A & B">"Ink"</b>';
    const p = await open({ws:"share", at:"2026-10-15T12:00:00", plan:PLAN({meta:{title:"Sample team plan", start:"2026-09-28", weeks:30, sprintWeeks:2, planId:"p-share-owners"}, holidays:[], milestones:[],
      people:[{id:"pa", name:"Nim Fern"}, {id:"pb", name:"Lumen Vale"}, {id:"pc", name:"Lumen Reed"}, {id:"pd", name:"Orin Flare"}, {id:"pe", name:long}, {id:"pf", name:symbols}],
      bars:[job("late", "Quick filters", 0, 1), job("dupe", "Offline maps", 1, 5, {status:"atrisk", owners:["pb", "pc"]}),
        job("none", "Saved trails", 1, 5, {status:"atrisk", owners:[]}), job("many", "Route sharing", 1, 5, {status:"atrisk", owners:["pa", "pc", "pd"]}),
        job("long", "Map labels", 1, 5, {status:"atrisk", owners:["pe"]}), job("symbols", "Map legend", 1, 5, {status:"atrisk", owners:["pf"]})]})});
    const expected = {dupe:"Offline maps is at risk (Lumen Vale and Lumen Reed)", none:"Saved trails is at risk (No owner yet)",
      many:"Route sharing is at risk (Nim, Lumen Reed and Orin)", long:`Map labels is at risk (${long})`, symbols:`Map legend is at risk (${symbols})`};
    const line = id => p.$(`[data-shl="look:${id}"]`);
    for (const [id, text] of Object.entries(expected)) ok(`W page shows the owner for ${id}`, line(id)?.textContent === text, line(id)?.textContent);
    ok("W owner markup is escaped on the page", !line("symbols")?.querySelector("b[title]") && /&lt;b title="A &amp; B"&gt;"Ink"&lt;\/b&gt;/.test(line("symbols")?.innerHTML));
    const lines = [line("late").textContent, ...Object.values(expected)];
    ok("W a late line still uses a first name", /^Quick filters is \d+ days? late \(Nim\)$/.test(lines[0]), lines[0]);
    const hasLines = text => lines.every(x=>text.split("\n").includes("- " + x));
    p.$("#shCopy").click(); await wait(40);
    ok("W the plain clipboard fallback includes the same owners", hasLines(p.w.__clip[0] || ""));
    let formats;
    p.w.Blob = Blob;
    p.w.ClipboardItem = class { constructor(data){ this.data = data; } };
    Object.defineProperty(p.w.navigator, "clipboard", {value:{write:async ([item])=>{ formats = item.data; }}});
    p.$("#shCopy").click(); await wait(40);
    ok("W rich clipboard plain text includes the same owners", hasLines(await formats["text/plain"].text()));
    const rich = new p.w.DOMParser().parseFromString(await formats["text/html"].text(), "text/html");
    const richLines = [...rich.querySelectorAll("li")].map(x=>x.textContent);
    ok("W rich clipboard HTML includes the same owners as safe text", lines.every(x=>richLines.includes(x)) && !rich.querySelector("b[title]"));
    p.$("#shSave").click(); await wait(100);
    ok("W a saved copy includes the same owners", hasLines(p.ev('S.reports[0]?.sections.risk || ""')));
  });
  await sec("B", async()=>{      // ten times more
    const p = await open({ws:"share", plan:PLAN({lanes:Array.from({length:14}, (_, i)=>({id:"l" + i, name:"Group " + i})), bars:Array.from({length:400}, (_, i)=>job("x" + i, "Job " + i, i < 6 ? 0 : 1 + i % 9, i < 6 ? 1 : 4 + i % 5, {lane:"l" + (i < 6 ? i % 2 : i % 14)}))})}), t = T(p);
    ok("B1 a big plan leads with what's late, by name", /\nLate\n- Job \d is \d+ days? late/.test(t), t.slice(0, 200)); ok("B2 then the workstreams with something late, and how many have none", /By workstream\n- Group [01]: .*late.*\n- Group [01]: .*late.*\n(- .*\n)?- and \d+ more, none late/.test(t), t.slice(-300)); ok("B3 in a page someone will read", t.split("\n").filter(Boolean).length <= 20, t.split("\n").filter(Boolean).length);
    p.ev('shSet("customers")'); const g = p.$$(".shpicks h3").map(x=>x.textContent); ok("B4 customers' choices are grouped by when", g[0] === "Late" && new Set(g).size === g.length, g.join());
  });
  console.log(R.join("\n")); const f = R.filter(x=>x.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
