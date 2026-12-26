// Parts shared with the sister tools: the phone's actions under More, one way back in place of the pinned row, Find on every
// page, when each project ends, and one definition for each count. Fails on 1.214.0. The plan is small and invented.
const {JSDOM, VirtualConsole} = require("jsdom"), fs = require("fs"), path = require("path");
const html = fs.readFileSync(process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html"), "utf8").replace(/<link[^>]+fonts[^>]+>/, "");
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x !== "" ? "  (" + String(x).slice(0, 300) + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 110000).unref();
const wait = ms => new Promise(r=>setTimeout(r, ms));

const P = (id, lane, label, start, span, owner, status, over = {}) => ({id, lane, label, start, span, owners:owner ? [owner] : [], status, kind:"work", ...over});
const PLAN = () => ({meta:{title:"Sample", start:"2026-09-21", weeks:16, sprintWeeks:2, planId:"p-216"}, lanes:[{id:"l1", name:"Search"}, {id:"l2", name:"Billing"}],
  people:[{id:"p0", name:"Avery Stone"}, {id:"p1", name:"Blake Rivera"}],
  bars:[P("checkout", "l1", "New checkout", 1, 2, "p0", "notstarted"), P("dark", "l1", "Dark theme", 1, 4, "p1", "notstarted"),
    P("pay", "l2", "Payment page", 2, 4, "p1", "inprogress", {dependsOn:["checkout"]}), P("free", "l2", "Gift cards", 2, 3, "", "inprogress"), P("later", "l2", "Invoices", 8, 3, "p0", "notstarted")],
  decisions:[{id:"d1", text:"Pick the card processor", state:"open", owners:["p0"], decider:"p0", due:"2026-10-12", item:"pay"}], risks:[], gates:[], milestones:[]});

async function open({ui, phone, ws = "boards"} = {}){
  const dom = new JSDOM(html, {runScripts:"dangerously", pretendToBeVisual:true, url:"https://local.test/", virtualConsole:new VirtualConsole(), beforeParse(w){
    if (ui) w.localStorage.setItem("timeline-planner-ui", JSON.stringify(ui));
    const D = w.Date, stamp = +new D("2026-10-15T12:00:00"); w.Date = class extends D { constructor(...a){ super(...(a.length ? a : [stamp])); } static now(){ return stamp; } };
    w.matchMedia = q => ({matches:!!phone && /max-width/.test(q), media:q, addEventListener(){}, removeEventListener(){}, addListener(){}, removeListener(){}});
    w.HTMLDialogElement.prototype.showModal = function(){ this.open = true; }; w.HTMLDialogElement.prototype.close = function(){ this.open = false; };
    w.showOpenFilePicker = async()=>[]; w.showSaveFilePicker = async()=>null; w.indexedDB = undefined; w.confirm = ()=>true; w.alert = ()=>{};
    w.Element.prototype.scrollIntoView = function(){}; w.scrollTo = ()=>{}; w.HTMLCanvasElement.prototype.getContext = ()=>null;
    w.CSS = w.CSS || {}; w.CSS.escape = w.CSS.escape || (s=>s); }});
  const w = dom.window, d = w.document, ev = s=>w.eval(s); await wait(250);
  w.__p = JSON.stringify(PLAN()); w.__ws = ws;
  ev("askWhoOnStart = ()=>{}; stopAuto(); S = normalize(JSON.parse(__p), false); resetHistory(); setMe('p0'); UI.todayScope = 'team'; UI.noWelcome = true; goWs(__ws); render();");
  const $ = s=>d.querySelector(s), $$ = s=>[...d.querySelectorAll(s)];
  return {w, d, ev, $, $$, text:s=>($(s) || {}).textContent || "", click:async s=>{ $(s).click(); await wait(60); }};
}

(async()=>{
  const sec = async (n, fn) => { try { await fn(); } catch(e){ ok(n + " ran", false, String(e && e.stack || e).slice(0, 280)); } };

  await sec("D dates", async()=>{
    const p = await open(); [...p.$$("#boardsWs button")].find(b=>/Finishing soon/.test(b.textContent)).click(); await wait(80);
    const card = name => (p.$$("#boardsWs button").find(b=>b.textContent.includes(name)) || {}).textContent || "";
    ok("D1 a project past its start says when it ends first, and that it should have started second", /Ends Oct 23.*Should have started Sep 28/.test(card("Dark theme")), card("Dark theme"));
    ok("D2 a late project says when it was due, and how late", /Was due Oct 9.*6 days late/.test(card("New checkout")), card("New checkout"));
    ok("D3 nothing that's already past is said to start", !/(?<!have )Starts? Sep|(?<!have )Starts Oct [1-9](?!\d)/.test(p.text("#boardsWs")), p.text("#boardsWs").slice(0, 300));
    ok("D4 one that hasn't started yet says both", /Ends Dec 4.*Starts Nov 16/.test(card("Invoices")) || !card("Invoices"), card("Invoices"));
  });

  await sec("C counts", async()=>{
    const p = await open({ws:"today"});
    for (const scope of ["team", "me"]){
      p.ev(`UI.todayScope = "${scope}"; render()`);
      const badge = p.ev("todayCounts()"), head = p.ev("todayHead().title");
      ok(`C1 Today's badge and headline are the same number (${scope})`, parseInt(head, 10) === badge && badge > 0, `${badge} / ${head}`);
      ok(`C2 and it's named by what it counts (${scope})`, /late, stuck or due today$/.test(head), head);
    }
    p.ev("goWs('boards')"); await wait(60);
    const boards = p.text("#boardsWs");
    ok("C3 Boards calls them by The plan's name", /needs? a look/.test(boards) && !/to look at(?!\s*›)\b/.test(boards.replace(/Things to look at/g, "")), boards.slice(0, 250));
    [...p.$$("#boardsWs button")].find(b=>/Things to look at/.test(b.textContent)).click(); await wait(80);
    ok("C4 the list behind it says how many are which", /\d+ projects? needs? a look, \d+ (has|have) no one on (it|them)/.test(p.text("#boardsWs")), p.text("#boardsWs").slice(0, 200));
  });

  await sec("M second menu", async()=>{
    const pins = ["tab-standup", "delivery-milestones"], p = await open({ui:{navPins:pins}, ws:"today"});
    ok("M1 no row of pinned pages under a page", !p.$("#pgTabs") && !p.$$("#pageTop [id^='pg-']").length, p.text(".pgbar"));
    ok("M2 there's a way back to More", /More/.test(p.text("#pgToMore")), p.text(".pgbar"));
    await p.click("#pgToMore"); ok("M3 and it goes there", p.ev("UI.ws") === "more", p.ev("UI.ws"));
    const first = p.$("#ezMore > section"), listed = p.$$("#ezPinned [data-pinpage]").map(b=>b.dataset.pinpage);
    ok("M4 pinned pages come first, in the order saved", !!first && first.id === "ezPinned" && listed.join() === pins.join(), listed.join());
    const all = p.ev("MAIN_NAV.pages.map(b=>b.id)"), there = new Set(p.$$("#ezMore [data-page]").map(b=>b.dataset.page));
    ok("M5 every page is still on More", all.every(id=>there.has(id)), all.filter(id=>!there.has(id)).join());
    await p.click('#ezPinned [data-pinpage="delivery-milestones"]'); ok("M6 a pinned page opens in one press", p.ev("curPart()") === "delivery-milestones", p.ev("curPart()"));
    ok("M7 the saved choice is as it was", JSON.stringify(JSON.parse(p.w.localStorage.getItem("timeline-planner-ui")).navPins) === JSON.stringify(pins), p.w.localStorage.getItem("timeline-planner-ui").slice(0, 200));
    p.ev("goWs('more')"); await p.click("#ezPinsGo"); ok("M8 pins can still be changed from More", p.ev("UI.ws") === "settings" && p.d.body.classList.contains("navopen") || p.ev("!MAIN_NAV.nav.hidden"));
  });

  await sec("H phone actions", async()=>{
    const p = await open({phone:true, ws:"more"});
    const acts = p.$$("#phoneActs button").map(b=>b.textContent.trim());
    ok("H1 More has Add, Undo, Redo, File and you, in words", ["Add", "Undo", "Redo", "File"].every(x=>acts.includes(x)) && acts.some(x=>/Avery Stone/.test(x)), acts.join(" | "));
    await p.click("#ph-addBtn"); ok("H2 Add opens the Add menu", !p.$("#addMenu").hidden);
    p.d.dispatchEvent(new p.w.KeyboardEvent("keydown", {key:"Escape", bubbles:true})); await wait(60);
    await p.click("#ph-fileMenuBtn"); ok("H3 File opens the File menu", !p.$("#fileMenu").hidden);
    ok("H4 Undo is off with nothing to undo", p.$("#ph-undo").disabled);
    p.ev("commit(()=>{ S.bars[0].label = 'Faster checkout'; })"); await wait(60);
    ok("H5 and on after a change", !p.$("#ph-undo").disabled); await p.click("#ph-undo");
    ok("H6 and it undoes it", p.ev("S.bars[0].label") === "New checkout", p.ev("S.bars[0].label"));
    ok("H7 the save state has short words for a phone", /^(Saved|Not saved|Not shared|Editing|Read only|Working…|Reconnect file)$/.test(p.text("#sourceShort")), p.text("#sourceShort"));
  });

  await sec("S save", async()=>{
    const p = await open({phone:true, ws:"more"});
    p.ev("checkWritable(null)"); await wait(60);
    ok("H8 a save that didn't happen is said on the page, not only in the hidden status line", p.$$("#banners .banner.bad").some(b=>/Not saved/.test(b.textContent)), p.text("#banners"));
  });

  await sec("F find", async()=>{
    const p = await open({ws:"boards"});
    for (const ws of ["boards", "theplan", "foryou", "more", "today"]){ p.ev(`goWs("${ws}")`); await wait(40);
      const b = p.$(".top #findBtn"); ok(`F1 a Find button is in the top bar on ${ws}`, !!b && !b.hidden && /Find/.test(b.textContent) && !b.closest("[hidden]"), b ? b.textContent : "none"); }
    p.$("#findBtn").focus(); await p.click("#findBtn");
    ok("F2 it opens a window", p.$("#findPop").tagName === "DIALOG" && p.$("#findPop").open && !p.$("#findPop").hidden, p.$("#findPop").tagName);
    const inp = p.$("#findIn"); inp.value = "Dark"; inp.dispatchEvent(new p.w.Event("input", {bubbles:true})); await wait(80);
    ok("F3 with the same results", /Dark theme/.test(p.text("#findList")), p.text("#findList").slice(0, 160));
    await p.click("#findClose"); ok("F4 one button closes it and focus goes back to Find", p.$("#findPop").hidden && p.d.activeElement === p.$("#findBtn"), p.d.activeElement.id);
    p.d.body.focus(); p.d.body.dispatchEvent(new p.w.KeyboardEvent("keydown", {key:"/", bubbles:true})); await wait(80);
    ok("F5 the / key still opens it", !p.$("#findPop").hidden && p.$("#findPop").open);
  });

  console.log(R.join("\n")); const f = R.filter(x=>x.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
