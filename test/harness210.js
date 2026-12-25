// Boards: the plan in pictures, and boards people make themselves. Every picture's facts come from the plan, a board never
// changes it, and what a browser kept is checked before it's used. Fails on 1.208.0, which has no boards. The plans are invented.
const {JSDOM, VirtualConsole} = require("jsdom"), fs = require("fs"), path = require("path");
const html = fs.readFileSync(process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html"), "utf8").replace(/<link[^>]+fonts[^>]+>/, "");
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "sample-plan.json"), "utf8"));
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x !== "" ? "  (" + String(x).slice(0, 300) + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 110000).unref();
const wait = ms => new Promise(r=>setTimeout(r, ms));
const now = new Date(), DAY = 864e5, mon = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())); mon.setUTCDate(mon.getUTCDate() - (mon.getUTCDay() + 6) % 7);
const day = n => new Date(+mon + n * DAY).toISOString().slice(0, 10);            // n days after this week's Monday
const PLAN = (over = {}) => ({meta:{title:"Sample", start:day(-14), weeks:30, sprintWeeks:2, planId:"p-210"}, lanes:[{id:"l1", name:"Search"}, {id:"l2", name:"Billing"}],
  people:[{id:"pa", name:"Avery Stone", role:"Lead"}, {id:"pb", name:"Blake Rivera", off:[{from:day(7), to:day(11)}]}], holidays:[{date:day(9), name:"Founders Day"}], gates:[], decisions:[], risks:[], sprints:[{id:"s1", name:"Sprint 1", weeks:4}], meetings:[],
  bars:[{id:"b1", lane:"l1", start:0, span:1, label:"Search relevance", owners:["pa"], status:"inprogress", kind:"work"}, {id:"b2", lane:"l1", start:3, span:2, label:"Usage dashboard", owners:["pb"], status:"notstarted", kind:"work"},
    {id:"b3", lane:"l2", start:2, span:2, label:"Refunds", owners:["pa"], status:"inprogress", kind:"work"}, {id:"b5", lane:"l2", start:20, span:2, label:"Gift cards", owners:[], status:"notstarted", kind:"work"}],
  milestones:[{id:"m1", what:"Search goes live", lane:"l1", at:6.2, status:"commit"}], ...over});
async function open({ui, plan, me = "pa", ws = "boards"} = {}){
  const dom = new JSDOM(html, {runScripts:"dangerously", pretendToBeVisual:true, url:"https://local.test/", virtualConsole:new VirtualConsole(), beforeParse(w){
    if (ui) w.localStorage.setItem("timeline-planner-ui", JSON.stringify(ui));
    w.HTMLDialogElement.prototype.showModal = function(){ this.open = true; }; w.HTMLDialogElement.prototype.close = function(){ this.open = false; this.dispatchEvent(new w.Event("close")); };
    w.showOpenFilePicker = async()=>[]; w.showSaveFilePicker = async()=>null; w.indexedDB = undefined; w.confirm = ()=>true; w.prompt = ()=>"Tester"; w.alert = ()=>{}; w.URL.createObjectURL = ()=>"blob:x"; w.URL.revokeObjectURL = ()=>{};
    w.HTMLAnchorElement.prototype.click = function(){}; w.Element.prototype.scrollIntoView = function(){}; w.scrollTo = ()=>{}; w.HTMLCanvasElement.prototype.getContext = ()=>null;
    w.CSS = w.CSS || {}; w.CSS.escape = w.CSS.escape || (s=>s); w.errs = []; w.addEventListener("error", e=>w.errs.push(e.message)); }});
  const w = dom.window, d = w.document, ev = s=>w.eval(s); await wait(250);
  w.__p = JSON.stringify(plan || PLAN()); w.__me = me; w.__clip = []; ev(`askWhoOnStart = ()=>{}; S = normalize(JSON.parse(__p), false); resetHistory(); setMe(__me); copyText = t => { __clip.push(t); return Promise.resolve(true); }; goWs("${ws}"); render();`);
  const $ = s=>d.querySelector(s), $$ = s=>[...d.querySelectorAll(s)];
  return {w, d, ev, $, $$, text:s=>($(s) || {}).textContent || "", tiles:()=>ev("bdCur().t.map(x=>x.k + ':' + x.z).join(' ')"), names:()=>$$('#boardsWs [data-bd^="b:"]').map(x=>x.textContent), board:id=>ev(`bdGo(${JSON.stringify(id)})`), kept:()=>JSON.parse(w.localStorage.getItem("timeline-planner-ui") || "{}"),
    say:v=>{ const i = $("#bdSay"); i.value = v; i.dispatchEvent(new w.Event("input", {bubbles:true})); return $$("[data-bdpick]").filter(x=>x.checked).map(x=>x.dataset.bdpick); },
    press:(el, key, o = {})=>el.dispatchEvent(new w.KeyboardEvent("keydown", {key, bubbles:true, cancelable:true, ...o})) };
}
(async()=>{
  const sec = async (n, fn) => { try { await fn(); } catch(e){ ok(n + " ran", false, String(e && e.stack || e).slice(0, 280)); } };
  await sec("B", async()=>{
    const p = await open(), was = p.ev("JSON.stringify(planOfRecord(S))");
    ok("B1 four boards are ready, and Team is first", p.names().join() === "Team,My week,Leaders,Time off" && p.$('#boardsWs [aria-pressed="true"]').textContent === "Team", p.names().join());
    ok("B2 the first picture says how things stand, in words", p.text(".bdt.scene h2") === p.ev("tpTop(bdFacts().ix).title") && /Search relevance/.test(p.text(".bdt.scene h2")), p.text(".bdt.scene h2"));
    ok("B3 a ring for each team, with its state in a word", p.$$(".dial").length === 2 && /Search/.test(p.$$(".dial")[0].textContent) && /1 late/.test(p.$$(".dial")[0].textContent) && /On track/.test(p.$$(".dial")[1].textContent), p.$$(".dial").map(x=>x.textContent).join(" | "));
    ok("B4 the menu is Boards, The plan, For you and More", p.$$("#ezNav [data-easy]").map(x=>x.dataset.easy).join() === "boards,theplan,foryou,more");
    p.$$(".dial")[0].click(); ok("B5 a ring opens that team's projects", /Search/.test(p.text("#bdInH")) && /Search relevance/.test(p.text(".bdbody")) && !/Refunds/.test(p.text(".bdbody")), p.text(".bdbody"));
    for (const id of ["team", "mine", "leaders", "off"]){ p.board(id); const n = p.$$(".bdt").length, bad = []; for (let i = 0; i < n; i++){ const x = p.$$(".bdt")[i], b = x.querySelector('[data-bd^="w:"]'); if (!b){ if (!x.matches(".scene,.q")) bad.push(i); continue; } const t = b.textContent; b.click(); if (p.ev("UI.ws") === "boards" && p.text(".bdbody").length < 12 || p.$("dialog[open]")) bad.push(t); p.ev('goWs("boards")'); p.board(id); }
      ok(`B6 ${id}: every picture's title goes in, to something`, n > 2 && !bad.length, bad.join() || n); }
    ok("B7 looking changes nothing in the plan", p.ev("JSON.stringify(planOfRecord(S))") === was); ok("B8 no errors", !p.w.errs.length, p.w.errs.join());
    p.ev("present = true; render()"); ok("B9 while presenting, a board can't be changed", !p.$("#bdEditGo") && !p.$("#bdNewGo") && p.$$(".bdt").length > 0);
  });
  await sec("P", async()=>{
    const p = await open(); p.board("off");
    ok("P1 who's away names the person and the days", /Blake Rivera/.test(p.ev("BD_P.who.w(bdFacts()).map(x=>x.text).join('; ')")), p.ev("BD_P.who.w(bdFacts()).map(x=>x.text).join('; ')"));
    ok("P2 a late project is in what's finishing, and one that ends months out isn't", (t=>/Search relevance/.test(t) && /Refunds/.test(t) && !/Gift cards/.test(t))(p.ev("BD_P.weeks.w(bdFacts()).map(x=>x.text).join('; ')")));
    p.ev("S.bars.forEach(b=>{ b.status = 'notstarted'; b.start = 4; }); render()"); p.board("team"); ok("P3 with nothing begun, it says so instead of counting zeros", /4 projects, not started yet/.test(p.text(".bdt.scene")) && !/\b0 going/.test(p.text(".bdt.scene")), p.text(".bdt.scene .say"));
    const t = ["<img src=x onerror=1>", "Search"]; const q = await open({plan:PLAN({lanes:[{id:"l1", name:t[0]}, {id:"l2", name:t[1]}]})}); ok("P4 a team's name is text, never markup", !q.$("#boardsWs img") && q.text("#boardsWs").includes(t[0]));
    const a = await open({plan:PLAN({bars:[{id:"b2", lane:"l1", start:2, span:1.4, label:"Usage dashboard", owners:["pb"], status:"inprogress", kind:"work"}]})}); a.ev("UI.todayScope = 'team'"); a.board("mine"); ok("P5 when someone is away at the end, the question draws the two weeks", a.$$(".bdt.q .art rect").length === 10 && a.$$(".bdt.q .art text").length === 11, a.text(".bdt.q h2") + a.$$(".bdt.q .art rect").length);
  });
  await sec("M", async()=>{
    const p = await open(), was = p.ev("JSON.stringify(planOfRecord(S))"); p.$("#bdNewGo").click();
    ok("M1 typing what you want picks the pictures", p.say("Who's away in January, and what finishes then?").sort().join() === "weeks,who", p.say("Who's away in January, and what finishes then?").join());
    const egs = p.$$("#bdNew .bdchips button"); ok("M2 each of the examples finds something", egs.length > 3 && egs.every(b=>{ b.click(); return p.$$("[data-bdpick]").some(x=>x.checked); }), egs.length);
    ok("M3 words that fit nothing say so", !p.say("zebra crossing").length && /No picture fits/.test(p.text("#bdNew .bdfoot"))); p.$("#bdMake").click(); ok("M4 and nothing is made", p.names().length === 4 && /Tick at least one/.test(p.text("#bdNew .bdfoot")));
    p.say("Who's away in January, and what finishes then?"); p.$("#bdMake").click(); ok("M5 the board is named from what you typed", p.names().length === 5 && p.ev("bdCur().n") === "Who's away in January" && !p.$("#bdNew[open]"), p.ev("bdCur().n"));
    const go = s=>p.$(`#boardsWs ${s}`).click(); go("#bdEditGo"); const t0 = p.tiles(); go("[data-bdmv]:not([disabled])"); ok("M6 the arrow buttons move a picture", p.tiles() === t0.split(" ").reverse().join(" "), t0 + " to " + p.tiles());
    const z = p.tiles(); go("[data-bdsize]"); ok("M7 Size changes it", p.tiles() !== z && p.tiles().split(" ")[1] === z.split(" ")[1], p.tiles()); go("[data-bd=add]"); p.$("[data-bdpick=one]").click(); p.$("#bdAddGo").click(); ok("M8 pictures can be added", /one:/.test(p.tiles()), p.tiles());
    const n = p.$("#bdName"); n.value = "January"; n.dispatchEvent(new p.w.Event("input", {bubbles:true})); ok("M9 renaming shows at once", p.names()[4] === "January" && p.kept().boards[4].n === "January"); go("[data-bd=undo]"); ok("M10 Undo changes goes back to where you started", p.tiles() === t0 && p.names()[4] === "Who's away in January", p.tiles());
    go("#bdEditGo"); go("[data-bd=remove]"); ok("M11 a board can be removed", p.names().length === 4); go("[data-bd=putback]"); ok("M12 and put back", p.names().length === 5 && p.ev("bdCur().n") === "Who's away in January");
    ok("M13 boards are this browser's, and nothing in the plan changed", p.ev("JSON.stringify(planOfRecord(S))") === was && p.kept().boards.length === 5 && p.ev("past.length") === 0);
  });
  await sec("K", async()=>{
    const mk = i => ({id:"x" + i, n:"Board " + i, t:[{k:"weeks", z:"2x1"}]});
    const p = await open({ui:{boards:[{id:"a", n:"Mine", t:[{k:"weeks", z:"9x9"}, {k:"nothing", z:"1x1"}, {k:"constructor", z:"1x1"}, null, {k:"one", z:"1x1", id:"gone"}]}, "junk", {id:"b"}, null], boardOn:"nope"}});
    ok("K1 what the browser kept is checked: unknown pictures and sizes are left out", p.names().join() === "Mine" && p.tiles() === "weeks:2x1 one:1x1" && !p.w.errs.length, p.tiles() + p.w.errs.join()); ok("K2 a picture of a project that's gone still draws", p.$$(".bdt").length === 2);
    const q = await open({ui:{boards:Array.from({length:60}, (_, i)=>mk(i)), boardOn:"x30"}}); ok("K3 with many boards the row keeps seven, the one you're on, and a list of all", q.names().length === 8 && q.names()[7] === "Board 30" && q.text('[data-bd="all"]') === "All 40 boards", q.names().join());
    q.$('[data-bd="all"]').click(); ok("K4 and the list opens any of them", q.$$("#bdEvery li").length === 40); q.$$("#bdEvery li button")[20].click(); ok("K5 by name", q.ev("bdCur().n") === "Board 20" && !q.$("#bdEvery[open]"));
    q.$("#bdNewGo").click(); q.say("what finishes soon"); q.$("#bdMake").click(); ok("K6 past forty, it says why it can't make another", /40 boards/.test(q.text("#bdNew .bdfoot")) && q.ev("bdAll().length") === 40);
    const e = await open({ui:{boards:[]}}); ok("K7 with none left, the ready-made ones can come back", /no boards/.test(e.text("#boardsWs"))); e.$("[data-bd=ready]").click(); ok("K8 all four", e.names().length === 4);
  });
  await sec("S", async()=>{
    const p = await open(); p.$("#bdShareGo").click(); p.$("#bdText").click(); await wait(80); const t = p.ev("__clip.join()") || "";
    ok("S1 a board copies as words", p.$("#bdShare") && /Are we OK\?/.test(t) && /Search relevance/.test(t), t.slice(0, 200)); ok("S2 with a way to the weekly update", !!p.$("#bdUpdate")); p.$("#bdUpdate").click(); ok("S3 which opens Share", p.ev("UI.ws") === "share");
    const q = await open(); q.ev("UI.todayScope = 'team'"); q.board("mine"); const h0 = q.text(".bdt.q h2"); q.$('.bdt.q [data-bd="qa0"]').click(); await wait(120); ok("S4 answering on a board saves it and stays on the board", q.ev("UI.ws") === "boards" && q.text(".bdt.q h2") !== h0 && /ends|done|Saved/i.test(q.text(".bdsaid")), h0 + " > " + q.text(".bdt.q h2") + " " + q.text(".bdsaid"));
    q.$('[data-bd="qundo"]')?.click(); await wait(120); ok("S5 and Put it back asks again", q.text(".bdt.q h2") === h0, q.text(".bdt.q h2"));
  });
  await sec("X", async()=>{
    const p = await open({plan:FIX, me:""}); for (const id of ["team", "mine", "leaders", "off"]) p.board(id); ok("X1 the sample plan draws on every board, with nobody chosen", !p.w.errs.length && p.$$(".bdt").length > 0, p.w.errs.join());
    const big = PLAN({lanes:Array.from({length:40}, (_, i)=>({id:"t" + i, name:"Team " + i})), bars:Array.from({length:4000}, (_, i)=>({id:"g" + i, lane:"t" + i % 40, start:i % 20, span:2 + i % 4, label:"Item " + i, owners:["pa"], status:i % 3 ? "inprogress" : "notstarted", kind:"work"})), milestones:[]});
    const q = await open({plan:big}); ok("X2 with 40 teams, the rings that need a look come first and the rest are counted", q.$$(".dial").length <= 8 && /more teams/.test(q.text(".bdt.scene")), q.$$(".dial").length);
    ok("X3 4,000 projects don't add thousands of shapes to the page", q.$$("#boardsWs *").length < 4000, q.$$("#boardsWs *").length);
    q.ev("window.__n = 0; const f = Array.prototype.filter; Array.prototype.filter = function(...a){ if (this === S.bars) __n++; return f.apply(this, a); }; bdMemo = null; tpMemo = null; fyMemo = null; try { bdRedraw(); } finally { Array.prototype.filter = f; }"); ok("X4 one draw doesn't search the whole plan once for each project", q.ev("__n") < 100, q.ev("__n"));
  });
  console.log(R.join("\n")); const f = R.filter(x=>x.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
