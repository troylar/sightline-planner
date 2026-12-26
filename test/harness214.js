// The plan in pictures: blocks in their workstream's color with the name in them, days away on a line of their own, a calendar by
// date, and a side panel of six pictures. Fails on 1.212.0, where it was lines of text. The plans are invented.
const {JSDOM, VirtualConsole} = require("jsdom"), fs = require("fs"), path = require("path");
const html = fs.readFileSync(process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html"), "utf8").replace(/<link[^>]+fonts[^>]+>/, "");
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x !== "" ? "  (" + String(x).slice(0, 300) + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 110000).unref();
const wait = ms => new Promise(r=>setTimeout(r, ms));
const now = new Date(), DAY = 864e5, mon = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())); mon.setUTCDate(mon.getUTCDate() - (mon.getUTCDay() + 6) % 7);
const day = n => new Date(+mon + n * DAY).toISOString().slice(0, 10);            // n days after this week's Monday
const PLAN = (over = {}) => ({meta:{title:"Sample", start:day(-14), weeks:30, sprintWeeks:2, planId:"p-214"}, lanes:[{id:"l1", name:"Search"}, {id:"l2", name:"Billing"}],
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
const say = (p, s) => p.$$(s).map(x=>x.textContent).join("|");
(async()=>{
  const sec = async (n, fn) => { try { await fn(); } catch(e){ ok(n + " ran", false, String(e && e.stack || e).slice(0, 280)); } };
  await sec("T", async()=>{
    const P = PLAN(); P.bars[0].span = 1; P.bars.push({id:"b6", lane:"l2", start:0, span:1, label:"Tax rates", owners:["pb"], status:"inprogress", kind:"work"}); const p = await open({plan:P}), was = p.ev("serialize(planOfRecord(S), 'p.json')");
    ok("T1 the headline counts, and never lists names", p.text(".tpslab h1") === "2 projects are late" && !p.$(".tpslab .sub"), p.text(".tpslab"));
    const L = p.$$(".tplook"); ok("T2 each one that needs a look is a picture, its name and a few words", L.length >= 2 && L.every(x=>x.querySelector(".p svg") && x.textContent.length < 90) && /Search relevance\d+ days? late/.test(say(p, ".tplook")), say(p, ".tplook"));
    const ink = id => p.row(id).style.getPropertyValue("--c"), look = id => p.$(`[data-tpneed="${id}"] .p`).style.getPropertyValue("--c");
    ok("T3 a project has its workstream's color, in the picture and in what needs a look", ink("b1") !== ink("b6") && ink("b1") === ink("b2") && look("b1") === ink("b1") && look("b6") === ink("b6"), [ink("b1"), ink("b2"), ink("b6")].join(" "));
    ok("T4 late is a shape and a word, never only a color", /\d+ days late/.test(p.when("b1")) && !!p.row("b1").querySelector(".tptag svg"), p.when("b1")); ok("T5 looking changes nothing in the plan", p.ev("serialize(planOfRecord(S), 'p.json')") === was); ok("T6 no errors", !p.w.errs.length, p.w.errs.join());
  });
  await sec("B", async()=>{
    const p = await open({plan:PLAN()}), b = p.row("b1"); ok("B1 a name that fits is in its block, with who has it", !!b.querySelector(".tpbar .tpnm .n") && b.querySelector(".tpbar .bdf")?.textContent === "AS", b.textContent);
    p.ev(`barById("b1").label = "A name far too long for the block that it has to be in, however wide this page is, so it has to go somewhere else and still be read"; barById("b1").span = 3; render()`);
    ok("B2 one that doesn't is beside it, whole for a screen reader", !p.row("b1").querySelector(".tpbar .n") && /still be read/.test(p.row("b1").querySelector(".tpnm").getAttribute("aria-label")), p.row("b1").textContent);
    p.ev(`innerWidth = 375; render()`); ok("B3 on a phone every name has a line of its own over its block", p.$$(".tprow").length > 2 && p.$$(".tprow").every(x=>x.querySelector(".tplab.over .n")), p.$$(".tplab.over").length);
  });
  await sec("P", async()=>{
    const p = await open({plan:PLAN()}); p.ev(`tpSetBy("person")`); const a = p.$$(".tpaway"); ok("P1 days away are a line of their own, with the word, not hatching over the work", a.length === 1 && /Away/.test(a[0].textContent) && !p.$(".tpover") && /Blake Rivera/.test(a[0].closest(".tpg").textContent), say(p, ".tpaway"));
    const face = p.ev(`bdFaceInk(personById("pb"))[0]`); ok("P2 a person has one color, here and in the panel", a[0].closest(".tpg").style.getPropertyValue("--c") === face, face);
    const many = Array.from({length:40}, (_, i)=>({id:"x" + i, lane:i % 4 ? "l1" : "l2", start:2 + i % 3, span:2, label:"Item " + i, owners:["pa"], status:"inprogress", kind:"work"})), y = await open({plan:PLAN({bars:many})}), g = y.$$(".tpg")[0], hs = [...g.querySelectorAll(".tpc")].map(x=>[+x.textContent.match(/^\d+/)[0], parseInt(x.style.getPropertyValue("--h"))]);
    ok("P3 a folded workstream is a block for each week, taller with more going on", hs.length > 2 && hs.every(([n, k])=>hs.every(([m, l])=>n <= m || k >= l)) && hs.some(([n])=>n === 30), JSON.stringify(hs)); ok("P4 and what the number means is under the picture", /Projects that week/.test(y.text(".tpkey")), y.text(".tpkey"));
  });
  await sec("D", async()=>{
    const bars = [...PLAN().bars, ...Array.from({length:6}, (_, i)=>({id:"y" + i, lane:"l2", start:3, span:2, label:"Extra " + i, owners:["pa"], status:"notstarted", kind:"work"}))], p = await open({plan:PLAN({bars})}); p.ev(`tpSetBy("date")`); const w = p.$$(".tpwk")[1];
    ok("D1 by date is a calendar: a week is Monday to Friday", p.$$(".tpwk").length > 3 && p.$$(".tpwk").every(x=>x.querySelectorAll(".tpday").length === 5) && /Mon.*Tue.*Wed.*Thu.*Fri/.test(w.textContent), w.textContent);
    ok("D2 a full day shows a few and counts the rest", [...w.querySelectorAll(".tpday")].every(x=>x.querySelectorAll(".tpli").length <= 3) && /\d+ more/.test(w.textContent), w.textContent); w.querySelector("[data-tpall]").click(); ok("D3 and the week opens to all of them", p.$$(".tpwk")[1].querySelectorAll(".tpli").length === 8, p.$$(".tpwk")[1].querySelectorAll(".tpli").length);
    ok("D4 a day off, a start and an end each say so", /Founders Day/.test(w.textContent) && /Usage dashboard starts/.test(p.text("#tpPic")) && /Usage dashboard ends/.test(p.text("#tpPic"))); ok("D5 no errors", !p.w.errs.length, p.w.errs.join());
  });
  await sec("C", async()=>{
    const P = PLAN(); P.bars[0].start = 3; P.bars[0].tasks = Array.from({length:60}, (_, i)=>({id:"t" + i, label:"Piece " + i, owners:["pb"], start:day(14), days:3, status:i < 20 ? "done" : i < 40 ? "inprogress" : "notstarted", done:i < 20})); P.lanes[0].name = "<img src=x onerror=alert(1)>"; const p = await open({plan:P}); p.ev(`tpPick("b1")`);
    ok("C1 the panel is six pictures with a word or two each, not sentences", p.$$(".tptile").length === 6 && !p.$(".tpsay") && p.$$(".tptile").every(x=>x.querySelector(".p > *") && x.querySelector("b").textContent && x.querySelector("small").textContent), say(p, ".tptile"));
    ok("C2 each one is a button that says what it changes", p.$$("button.tptile").every(x=>/Change it$/.test(x.getAttribute("aria-label"))) && p.$('[data-tpw="who"]').getAttribute("aria-label") === "On it: Blake Rivera. Change it", p.$('[data-tpw="who"]').getAttribute("aria-label")); p.$('[data-tpw="end"]').click(); ok("C3 and opens the way to change it", !!p.$("#tpDay") && p.$('[data-tpw="end"]').getAttribute("aria-expanded") === "true" && p.d.activeElement.dataset.tpw === "end");
    ok("C4 the work in it is squares and counts, not a list", p.$$(".tpsq i").length <= 48 && /20.*Working/.test(say(p, "[data-tpwork]")) && !p.$("[data-tpin]"), say(p, "[data-tpwork]")); p.$('[data-tpwork="going"]').click(); ok("C5 press a count for its first few", p.$$("[data-tpin]").length === 6 && p.d.activeElement.dataset.tpwork === "going", p.$$("[data-tpin]").length);
    p.$("#tpWorkAll").click(); ok("C6 and the rest has its own page", p.ev("UI.ws") === "boards" && p.ev("bdPath.join('>')") === "bar:b1", p.ev("UI.ws + ' ' + bdPath.join('>')")); p.ev(`goWs("theplan"); if (tpSel !== "b1") tpPick("b1")`); ok("C7 a name from the plan is only ever text", !p.$("#tpCard img") && !p.$("#tpPic img") && /<img/.test(p.text('[data-tpw="lane"]')), p.text('[data-tpw="lane"]')); ok("C8 no errors", !p.w.errs.length, p.w.errs.join());
    const q = await open({plan:PLAN()}); q.ev(`present = true; tpPick("b2")`); ok("C9 when you can only look, the pictures aren't buttons", q.$$("div.tptile").length === 6 && !q.$("button.tptile"), q.$$(".tptile").length);
  });
  console.log(R.join("\n")); const f = R.filter(x=>x.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
