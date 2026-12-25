// Boards a team shares: kept in the plan, so everyone who opens it has them. Changing one saves once, at Finished, and never over a
// teammate's change. Fails on 1.209.0, where a board only lives in one browser. The plans are invented.
const {JSDOM, VirtualConsole} = require("jsdom"), fs = require("fs"), path = require("path");
const html = fs.readFileSync(process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html"), "utf8").replace(/<link[^>]+fonts[^>]+>/, "");
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "sample-plan.json"), "utf8"));
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x !== "" ? "  (" + String(x).slice(0, 300) + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 110000).unref();
const wait = ms => new Promise(r=>setTimeout(r, ms));
const now = new Date(), DAY = 864e5, mon = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())); mon.setUTCDate(mon.getUTCDate() - (mon.getUTCDay() + 6) % 7);
const day = n => new Date(+mon + n * DAY).toISOString().slice(0, 10);            // n days after this week's Monday
const PLAN = (over = {}) => ({meta:{title:"Sample", start:day(-14), weeks:30, sprintWeeks:2, planId:"p-211"}, lanes:[{id:"l1", name:"Search"}, {id:"l2", name:"Billing"}],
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
// One plan file on a pretend disk, open in as many copies as asked: each is a person with their own browser.
const disk = v => ({v}), handle = t => ({name:"plan.json", async getFile(){ const x = t.v; return {size:x.length, lastModified:1, text:async()=>x}; }, async createWritable(){ let b = ""; return {write:async x=>{ b += x; }, close:async()=>{ t.v = b; }}; }, async queryPermission(){ return "granted"; }, async requestPermission(){ return "granted"; }, async isSameEntry(){ return false; }});
async function onFile(t, me, over){ const p = await open({plan:JSON.parse(t.v), me, ...over}); p.w.__hd = handle(t); await p.ev("adopt(__hd, true)"); await wait(50); p.ev(`stopAuto(); setMe(${JSON.stringify(me)}); goWs("boards")`); return p; }
(async()=>{
  const sec = async (n, fn) => { try { await fn(); } catch(e){ ok(n + " ran", false, String(e && e.stack || e).slice(0, 280)); } };
  const go = (p, s) => { const x = p.$(s); if (!x) throw new Error("no " + s); x.click(); }, name = (p, v) => { const i = p.$("#bdName"); i.value = v; i.dispatchEvent(new p.w.Event("input", {bubbles:true})); };
  const share = async p => { go(p, "#bdShareGo"); go(p, "#bdTeam"); await wait(150); }, said = p => p.text(".bdsaid"), team = p => JSON.parse(p.ev("JSON.stringify(S.boards || [])"));
  await sec("T", async()=>{
    const p = await open(); go(p, "#bdShareGo"); ok("T1 Share offers the team, and says who has the board", !!p.$("#bdTeam") && /Only you have this board/.test(p.text("#bdShare"))); go(p, "#bdTeam"); await wait(150);
    ok("T2 the board is in the plan, with who shared it", team(p).length === 1 && team(p)[0].n === "Team" && team(p)[0].t.length === 7 && team(p)[0].added.by === "pa", JSON.stringify(team(p)).slice(0, 200)); ok("T3 it says so", /Everyone who opens this plan/.test(said(p)), said(p));
    ok("T4 it's there once, marked as shared in words and a picture", p.names().filter(x=>/^Team/.test(x)).join() === "Team, shared" && !!p.$('#boardsWs [aria-pressed="true"] svg'), p.names().join());
    go(p, "#bdShareGo"); ok("T5 Share names who shared it, and can stop", /Avery Stone shared it/.test(p.text("#bdShare")) && !!p.$("#bdAlone") && !p.$("#bdTeam")); p.$("#bdShare").close();
    ok("T6 a plan with a shared board names boards1, so a copy that doesn't know it opens the plan to read", p.ev("featuresIn(S).includes('boards1') && KNOWN_FEATURES.includes('boards1')") && p.ev("(()=>{ const q = JSON.parse(serialize(planOfRecord(S), 'p.json')); return q.meta.features.includes('boards1'); })()"));
    p.ev("undo()"); await wait(60); ok("T7 undoing the sharing leaves your own board", team(p).length === 0 && p.names().includes("Team"), p.names().join());
    const q = await open(); ok("T8 a plan with no shared board doesn't name it", !q.ev("featuresIn(S).includes('boards1')"));
    const r = await open(); r.ev("present = true; render(); bdToTeam()"); await wait(60); ok("T9 nothing is shared while presenting", team(r).length === 0);
  });
  await sec("C", async()=>{
    const p = await open(); await share(p); const was = JSON.stringify(team(p)); go(p, "#bdEditGo"); name(p, "Our team"); go(p, "[data-bdmv]:not([disabled])");
    ok("C1 while you change a shared board, the plan keeps the old one", JSON.stringify(team(p)) === was && p.names().includes("Our team, shared") && /once you press Finished/.test(p.text(".bdname")), p.names().join());
    go(p, "[data-bd=undo]"); ok("C2 Undo changes leaves it as it was", JSON.stringify(team(p)) === was && p.names().includes("Team, shared"));
    go(p, "#bdEditGo"); name(p, "Our team"); p.ev("window.__q = 0; const f0 = quickSave; quickSave = (...a)=>{ __q++; return f0(...a); }"); go(p, "#bdEditGo"); await wait(150); ok("C3 Finished saves it once, for everyone", team(p)[0].n === "Our team" && team(p)[0].edited && p.ev("__q") === 1 && /Saved for everyone/.test(said(p)), said(p) + p.ev("__q"));
    go(p, "#bdEditGo"); go(p, "#bdEditGo"); await wait(100); ok("C4 Finished with nothing changed saves nothing", p.ev("__q") === 1 && !p.ev("bdEdit"));
    go(p, "#bdEditGo"); ok("C5 removing a shared board says it's for everyone", /for everyone/.test(p.text("[data-bd=remove]"))); go(p, "[data-bd=remove]"); await wait(150); ok("C6 it's gone from the plan and from the row", team(p).length === 0 && !p.names().some(x=>/Our team/.test(x)) && /for everyone/.test(said(p)), p.names().join());
    go(p, "[data-bd=putback]"); await wait(150); ok("C7 Put it back shares it again", team(p)[0]?.n === "Our team" && p.ev("bdCur().n") === "Our team");
    go(p, "#bdShareGo"); go(p, "#bdAlone"); await wait(150); ok("C8 Stop sharing makes it only yours", team(p).length === 0 && p.names().filter(x=>/Our team/.test(x)).join() === "Our team" && p.kept().boards.filter(b=>b.n === "Our team").length === 1, p.names().join());
    const q = await open(); await share(q); q.ev(`S.boards[0].t.push({k:"future", z:"3x3", id:"z"})`); q.ev("render()"); go(q, "#bdEditGo"); name(q, "Newer"); go(q, "#bdEditGo"); await wait(150); ok("C9 a picture only a newer copy knows isn't drawn, and isn't lost", team(q)[0].n === "Newer" && team(q)[0].t.some(x=>x.k === "future" && x.z === "3x3") && !q.w.errs.length, JSON.stringify(team(q)).slice(0, 250));
  });
  await sec("F", async()=>{
    const seed = await open(); const t = disk(seed.ev("serialize(planOfRecord(S), 'plan.json')")); const a = await onFile(t, "pa"), b = await onFile(t, "pb");
    await share(a); ok("F1 sharing writes the plan file", JSON.parse(t.v).boards?.length === 1, said(a)); b.ev("goWs('boards')"); b.board("off"); await share(b); const L = JSON.parse(t.v).boards || [];
    ok("F2 a teammate sharing another board keeps the first", L.map(x=>x.n).sort().join() === "Team,Time off", L.map(x=>x.n).join() + said(b)); ok("F3 and the teammate now has both", b.names().filter(x=>/shared/.test(x)).length === 2, b.names().join());
    const id = L.find(x=>x.n === "Team").id; a.board(id); b.board(id); go(a, "#bdEditGo"); go(b, "#bdEditGo"); name(b, "Blake's way"); go(b, "#bdEditGo"); await wait(200); name(a, "Avery's way"); go(a, "#bdEditGo"); await wait(200);
    const M = JSON.parse(t.v).boards; ok("F4 two people changing the same board: the first saved stays shared", M.find(x=>x.id === id).n === "Blake's way", M.map(x=>x.n).join()); ok("F5 and the other is kept, just for them, and told why", a.ev("bdCur().n") === "Avery's way, mine" && !a.ev("!!bdCur().s") && /teammate changed this board/.test(said(a)), a.names().join() + said(a));
    a.board(id); go(a, "#bdEditGo"); name(a, "Again"); b.board(id); go(b, "#bdEditGo"); go(b, "[data-bd=remove]"); await wait(200); go(a, "#bdEditGo"); await wait(200); ok("F6 changing one a teammate removed keeps yours", !JSON.parse(t.v).boards.some(x=>x.id === id) && a.ev("bdCur().n") === "Again, mine" && /removed this board/.test(said(a)), a.names().join() + said(a));
    ok("F7 no errors", !a.w.errs.length && !b.w.errs.length, a.w.errs.concat(b.w.errs).join());
  });
  await sec("N", async()=>{
    const many = Array.from({length:40}, (_, i)=>({id:"s" + i, n:"Shared " + i, t:[{k:"weeks", z:"2x1"}]})), p = await open({plan:PLAN({boards:many})});
    ok("N1 with forty shared boards the row still keeps seven and a list of all", p.names().length === 7 && p.text('[data-bd="all"]') === "All 44 boards", p.names().join() + p.text('[data-bd="all"]')); go(p, '[data-bd="all"]'); ok("N2 the list says which are shared", p.$$("#bdEvery li").filter(x=>/Shared with the team/.test(x.textContent)).length === 40); p.$("#bdEvery").close();
    go(p, "#bdShareGo"); go(p, "#bdTeam"); await wait(100); ok("N3 past forty it says why, and keeps yours", team(p).length === 40 && /40 shared boards/.test(said(p)) && p.names().includes("Team"), said(p));
    const q = await open({plan:PLAN({boards:[{id:"x", n:"<img src=x>".repeat(9), t:[{k:"weeks", z:"2x1"}, {k:"<b>", z:"1x1"}, {k:"who", z:"huge"}, null, 7]}, {id:"y", n:"No pictures"}, "junk", null, {id:"z", n:"", t:[]}]})}); ok("N4 what a plan file says is checked, and shown as text", team(q).map(x=>x.n.length + ":" + x.t.length).join() === "40:1,5:0" && !q.$("#boardsWs img") && !q.w.errs.length, JSON.stringify(team(q)));
    const u = await open({plan:PLAN({boards:Array.from({length:41}, (_, i)=>({...many[0], id:"u" + i}))})}); ok("N5 one past the limit, from two people sharing at once, isn't lost", team(u).length === 41);
  });
  console.log(R.join("\n")); const f = R.filter(x=>x.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
