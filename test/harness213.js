// Pressing anything in a picture goes in to what it's made of, step by step, and Back comes out. A date on The plan shows its projects,
// and every menu has the pages' look. Fails on 1.211.0, where a press opened a plain list of text. The plans are invented.
const {JSDOM, VirtualConsole} = require("jsdom"), fs = require("fs"), path = require("path");
const html = fs.readFileSync(process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html"), "utf8").replace(/<link[^>]+fonts[^>]+>/, "");
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x !== "" ? "  (" + String(x).slice(0, 300) + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 110000).unref();
const wait = ms => new Promise(r=>setTimeout(r, ms));
const now = new Date(), DAY = 864e5, mon = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())); mon.setUTCDate(mon.getUTCDate() - (mon.getUTCDay() + 6) % 7);
const day = n => new Date(+mon + n * DAY).toISOString().slice(0, 10);            // n days after this week's Monday
const PLAN = (over = {}) => ({meta:{title:"Sample", start:day(-14), weeks:30, sprintWeeks:2, planId:"p-213"}, lanes:[{id:"l1", name:"Search"}, {id:"l2", name:"Billing"}],
  people:[{id:"pa", name:"Avery Stone", role:"Lead"}, {id:"pb", name:"Blake Rivera", off:[{from:day(7), to:day(11)}]}], holidays:[{date:day(9), name:"Founders Day"}], gates:[], decisions:[], risks:[], sprints:[{id:"s1", name:"Sprint 1", weeks:4}], meetings:[],
  bars:[{id:"b1", lane:"l1", start:0, span:1, label:"Search relevance", owners:["pa"], status:"inprogress", kind:"work", tasks:[{id:"t1", label:"Rank by date", owners:["pb"], status:"inprogress"}, {id:"t2", label:"Synonym list", owners:["pa"], status:"done", done:true}]},
    {id:"b2", lane:"l1", start:3, span:2, label:"Usage dashboard", owners:["pb"], status:"notstarted", kind:"work"}, {id:"b3", lane:"l2", start:2, span:2, label:"Refunds", owners:["pa"], status:"inprogress", kind:"work"},
    {id:"b5", lane:"l2", start:20, span:2, label:"Gift cards", owners:[], status:"notstarted", kind:"work"}],
  milestones:[{id:"m1", what:"Search goes live", lane:"l1", at:6.2, status:"commit"}], ...over});
async function open({plan, me = "pa", ws = "boards"} = {}){
  const dom = new JSDOM(html, {runScripts:"dangerously", pretendToBeVisual:true, url:"https://local.test/", virtualConsole:new VirtualConsole(), beforeParse(w){
    w.HTMLDialogElement.prototype.showModal = function(){ this.open = true; }; w.HTMLDialogElement.prototype.close = function(){ this.open = false; this.dispatchEvent(new w.Event("close")); };
    w.showOpenFilePicker = async()=>[]; w.showSaveFilePicker = async()=>null; w.indexedDB = undefined; w.confirm = ()=>true; w.prompt = ()=>"Tester"; w.alert = ()=>{}; w.URL.createObjectURL = ()=>"blob:x"; w.URL.revokeObjectURL = ()=>{};
    w.HTMLAnchorElement.prototype.click = function(){}; w.Element.prototype.scrollIntoView = function(){}; w.scrollTo = ()=>{}; w.HTMLCanvasElement.prototype.getContext = ()=>null;
    w.CSS = w.CSS || {}; w.CSS.escape = w.CSS.escape || (s=>s); w.errs = []; w.addEventListener("error", e=>w.errs.push(e.message)); }});
  const w = dom.window, d = w.document, ev = s=>w.eval(s); await wait(250);
  w.__p = JSON.stringify(plan || PLAN()); w.__me = me; ev(`askWhoOnStart = ()=>{}; S = normalize(JSON.parse(__p), false); resetHistory(); setMe(__me); goWs("${ws}"); render();`);
  const $ = s=>d.querySelector(s), $$ = s=>[...d.querySelectorAll(s)];
  return {w, d, ev, $, $$, text:s=>($(s) || {}).textContent || "", board:id=>ev(`bdGo(${JSON.stringify(id)})`), key:(el, key)=>el.dispatchEvent(new w.KeyboardEvent("keydown", {key, bubbles:true, cancelable:true}))};
}
(async()=>{
  const sec = async (n, fn) => { try { await fn(); } catch(e){ ok(n + " ran", false, String(e && e.stack || e).slice(0, 280)); } };
  const at = p => p.ev("bdPath.join('>')"), body = p => p.text(".bdbody"), press = (p, s, re) => { const x = p.$$(s).find(e=>re.test(e.textContent)); if (!x) throw new Error("nothing to press: " + re); x.focus(); x.click(); };
  await sec("D", async()=>{
    const p = await open(), was = p.ev("serialize(planOfRecord(S), 'p.json')");
    press(p, ".dial", /Search/); ok("D1 a ring goes in to its team, as a picture and not a list in a window", at(p) === "team:l1" && p.text("#bdInH") === "Search" && p.$$(".bdbody .dial").length === 2 && !p.$("dialog[open]"), body(p));
    ok("D2 only that team's projects, each with where it stands in a word", /Search relevance/.test(body(p)) && /days? late/.test(body(p)) && !/Refunds/.test(body(p)), body(p));
    ok("D3 the way back is there, and you're told where you are", !!p.$("#bdBack") && /Team/.test(p.text(".bdway")) && p.d.activeElement.id === "bdInH");
    press(p, ".bdbody .dial", /Search relevance/); ok("D4 then the project: how much is done, and the work in it", at(p) === "team:l1>bar:b1" && /1 of 2 done/.test(body(p)) && /Rank by date/.test(body(p)) && /Synonym list/.test(body(p)), body(p));
    press(p, ".bdbody button", /Rank by date/); ok("D5 then one piece of work, with who has it", at(p) === "team:l1>bar:b1>task:t1" && p.text("#bdInH") === "Rank by date" && /Blake Rivera/.test(body(p)), body(p));
    ok("D6 the address holds the way, so a link opens the same place", /[?&#]at=/.test(p.w.location.hash) && p.ev("bdSteps(new URLSearchParams(location.hash.slice(1)).get('at')).join('>')") === at(p), p.w.location.hash);
    p.$("#bdBack").click(); ok("D7 Back comes out one step, to what you pressed", at(p) === "team:l1>bar:b1" && /Rank by date/.test(p.d.activeElement.textContent), p.d.activeElement.textContent);
    p.key(p.$("#bdInH"), "Escape"); ok("D8 so does Esc", at(p) === "team:l1", at(p));
    p.$(".bdway .ezlink").click(); ok("D9 the first name in the trail goes to the board", at(p) === "" && p.$$(".bdt").length > 2 && !p.$("#bdBack"));
    ok("D10 looking changes nothing in the plan", p.ev("serialize(planOfRecord(S), 'p.json')") === was); ok("D11 no errors", !p.w.errs.length, p.w.errs.join());
  });
  await sec("K", async()=>{
    const p = await open(), dead = []; let n = 0; p.ev(`UI.boards = [{id:"all", n:"All", t:Object.keys(BD_P).filter(k=>k !== "todo" && k !== "q").map(k=>({k, z:BD_P[k].S.at(-1)}))}]`); p.board("all");
    const keys = new Set(p.$$(".bdt [data-bd]").map(x=>x.dataset.bd)); for (const k of keys){ p.board("all"); const x = p.$(`.bdt [data-bd="${k}"]`); if (!x) continue; const t = x.textContent; x.click(); n++; if (!at(p) || body(p).length < 12 || p.$("dialog[open]")) dead.push(k + " " + t.slice(0, 20)); }
    ok("K1 everything you can press on every picture goes in to something", n > 20 && !dead.length, dead.join(" | ") || n);
    for (const [s, re] of [["person:pb", /Blake Rivera/], ["date:ms:m1", /Search goes live/], ["week:" + day(0), /This week/], ["late", /late/i], ["teams", /2 teams/]]){ p.board("team"); p.ev(`bdIn(${JSON.stringify(s)})`); ok(`K2 ${s.split(":")[0]} has a page of its own`, re.test(p.text("#bdInH")) && at(p) === s, p.text("#bdInH") + " " + at(p)); }
    p.board("team"); p.ev(`bdPath = ["team:l1", "bar:gone"]; render()`); ok("K3 a step to something deleted falls back to the one before it", at(p) === "team:l1" && p.text("#bdInH") === "Search", at(p));
    p.ev(`bdPath = ["team:nope"]; render()`); ok("K4 and with nothing left, to the board", at(p) === "" && p.$$(".bdt").length > 2);
    p.ev(`bdPath = bdSteps("evil:1/__proto__:x/constructor/pic:toString"); render()`); ok("K5 a made-up address opens the board, not an error", at(p) === "" && p.$$(".bdt").length > 2, at(p)); ok("K6 no errors", !p.w.errs.length, p.w.errs.join());
    const x = await open({plan:PLAN({lanes:[{id:"l1", name:"<img src=x onerror=alert(1)>"}, {id:"l2", name:"a/b % c"}]})}); x.$$(".dial")[0].click(); ok("K7 a name from the plan is only ever text", !x.$(".bdbody img") && /<img/.test(x.text("#bdInH")), x.text("#bdInH"));
    const many = Array.from({length:400}, (_, i)=>({id:"x" + i, lane:"l1", start:2, span:2, label:"Item " + i, owners:["pa"], status:"inprogress", kind:"work"})), y = await open({plan:PLAN({bars:many})}); y.$$(".dial")[0].click();
    ok("K8 a team with 400 projects shows a few, and says how many there are", y.$$(".bdbody .dial").length <= 6 && y.$$('.bdbody [data-bd^="in:"]').length < 60 && / of 39\d/.test(body(y)), y.$$('.bdbody [data-bd^="in:"]').length + " " + body(y).slice(-120));
  });
  await sec("P", async()=>{
    const p = await open({ws:"theplan"}); p.ev(`tpPickX(bdFindDate(bdFacts(), "ms", "m1"))`); const t = p.text("#tpDateWork"); ok("P1 a date on The plan shows the projects behind it", /Search finishes these by then/.test(t) && /Search relevance/.test(t) && !/Refunds/.test(t), t);
    p.$("#tpDateWork button").click(); ok("P2 and each one opens", /Search relevance|Usage dashboard/.test(p.text("#tpCardH")), p.text("#tpCardH"));
  });
  await sec("M", async()=>{
    const p = await open(), rows = s => p.$$(`${s} button,${s} label.mi`).filter(x=>!x.closest(".tsrow") && !x.querySelector("input")), bare = s => rows(s).filter(x=>!x.querySelector("svg.mic") || (x.querySelector(".ml") || {textContent:""}).textContent.trim().length < 3).map(x=>x.id || x.textContent);
    ok("M1 every row in File has a drawing beside its words", rows("#fileMenu").length > 7 && !bare("#fileMenu").length, bare("#fileMenu").join() || rows("#fileMenu").length);
    ok("M2 so does every row in your own menu", rows("#meMenu").length > 4 && !bare("#meMenu").length, bare("#meMenu").join() || rows("#meMenu").length);
    p.$("#theme").click(); ok("M3 and keeps it when its words change", !!p.$("#theme svg.mic") && /^Theme: Light/.test(p.text("#theme").trim()) && !!p.$("#identityBtn svg.mic") && /^You: Avery Stone$/.test(p.text("#identityBtn").trim()), p.text("#theme"));
    p.ev("whoAmI(null, ()=>{}, true)"); await wait(20); ok("M4 choosing who you are shows the same faces as the pages", p.$$("#addMenu .bdf").length === 2 && !p.$("#addMenu .ini"), p.text("#addMenu"));
    ok("M5 no errors", !p.w.errs.length, p.w.errs.join());
  });
  console.log(R.join("\n")); const f = R.filter(x=>x.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
