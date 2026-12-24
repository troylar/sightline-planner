// Commands: Find (/ or Ctrl+K) runs actions by name as well as finding plan items, shows each action's shortcut, offers
// only what applies right now, and every shortcut it shows is in the keyboard help. Shortcuts stay quiet while typing,
// including in rich text and while an input method is composing. The sample plan; every name is invented.
const {JSDOM, VirtualConsole} = require("jsdom"), fs = require("fs"), path = require("path");
const html = fs.readFileSync(process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html"), "utf8").replace(/<link[^>]+fonts[^>]+>/, "");
const FIX = fs.readFileSync(path.join(__dirname, "fixtures", "sample-plan.json"), "utf8");
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x ? "  (" + x + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 60000).unref();
const wait = ms => new Promise(r=>setTimeout(r, ms));
(async()=>{
  const dom = new JSDOM(html, {runScripts:"dangerously", pretendToBeVisual:true, url:"https://local.test/", virtualConsole:new VirtualConsole(), beforeParse(w){
    const RealDate = w.Date, now = new RealDate("2026-10-07T14:00:00").getTime();
    w.Date = class extends RealDate {constructor(...a){ a.length ? super(...a) : super(now); } static now(){ return now; }};
    w.HTMLDialogElement.prototype.showModal = function(){ this.open = true; }; w.HTMLDialogElement.prototype.close = function(){ this.open = false; }; w.indexedDB = undefined; w.confirm = ()=>true; w.alert = ()=>{}; w.prompt = ()=>"T"; w.Element.prototype.scrollIntoView = ()=>{};
    w.HTMLCanvasElement.prototype.getContext = ()=>null; w.CSS = w.CSS || {}; w.CSS.escape = s=>s; w.errs = []; w.addEventListener("error", e=>w.errs.push(e.message)); }});
  const w = dom.window, d = w.document, ev = s=>w.eval(s), J = s=>JSON.parse(ev(`JSON.stringify(${s})`));
  const T = s => { try { return J(s); } catch(e){ return undefined; } };
  const X = s => { try { return ev(s); } catch(e){ return undefined; } };
  const $ = s => d.querySelector(s);
  const key = (k, o = {}) => d.dispatchEvent(new w.KeyboardEvent("keydown", {key:k, bubbles:true, ...o}));
  const chips = () => [...d.querySelectorAll("#showStrip .showchip")].map(c=>c.dataset.show);
  try {
    await wait(150); w.FIX = FIX;
    ev(`askWhoOnStart = ()=>{}; whoAmI = (x, cb)=>cb && cb(); stopAuto(); S = normalize(JSON.parse(FIX), false); file.handle = null;
        window.A = S.people.find(p=>p.name === "Avery").id; window.B = S.people.find(p=>p.name === "Blake").id;
        const b = S.bars.find(x=>x.id === "m2"), st = dayToIso(nearWeekday(wkDay(b.start)));
        b.tasks = [{id:"fa", label:"Avery builds", start:st, days:4, owners:[A], status:"inprogress"}, {id:"fb", label:"Blake tests", start:st, days:3, owners:[B], status:"notstarted"}];
        const c = S.bars.find(x=>x.id === "c2"); c.owners = [A]; c.tasks = [{id:"fm", label:"Morgan's part", start:st, days:2, owners:[S.people.find(p=>p.name === "Morgan").id], status:"notstarted"}];
        S.bars.find(x=>x.id === "m5").label = '<img src=x onerror="window.pwned=1">Retire';
        UI.ws = "timeline"; UI.zoom = "weeks"; UI.focus = null; UI.filter = normFilter({}); render();
        window.VIS = () => S.bars.filter(b=>barVisible(b)).map(b=>b.id).sort();
        window.TV = id => taskVisible(taskById(id).t);`);
    const open = q => { ev(`openFind(); renderFind(${JSON.stringify(q)})`); return [...d.querySelectorAll("#findList .fhit")]; };
    const acts = q => open(q).filter(b=>b.classList.contains("fcmd")).map(b=>b.querySelector(".ft").textContent);
    ev(`UI.filter = normFilter({}); UI.zoom = "weeks"; sel = null; render();`);

    // By name, with its shortcut
    let hits = open("days");
    ok("K1 typing an action's name offers it first, marked as an action with its key", hits[0]?.classList.contains("fcmd") && hits[0].querySelector(".ft").textContent === "Days view" && hits[0].querySelector("kbd")?.textContent === "D", hits[0]?.textContent);
    d.querySelector("#findIn").dispatchEvent(new w.KeyboardEvent("keydown", {key:"Enter", bubbles:true})); await wait(20);
    ok("K2 Enter runs it, and Find closes", X("UI.zoom") === "days" && d.querySelector("#findPop").hidden);
    ok("K3 only what applies now: Days view isn't offered in Days, Weeks view is", !acts("view").includes("Days view") && acts("view").includes("Weeks view"), acts("view").join("|"));
    ev(`setZoom("weeks"); closeFind();`);

    // Actions and plan items together
    hits = open("search");
    ok("K4 plan items still come up, after any actions", hits.some(b=>!b.classList.contains("fcmd")) && hits.findIndex(b=>!b.classList.contains("fcmd")) >= hits.filter(b=>b.classList.contains("fcmd")).length);
    ok("K5 a plan item's click still goes to it", (()=>{ const b = hits.find(x=>!x.classList.contains("fcmd")); b?.click(); return !!b && X("sel") && d.querySelector("#findPop").hidden; })());

    // Selection actions appear with a selection, and act on it
    ev(`sel = null; render();`);
    ok("K6 with nothing selected, there's no Show only the selection", !acts("show only").includes("Show only the selection"));
    ev(`select("bar", "m2");`); await wait(10);
    open("show only"); d.querySelector("#findList .fcmd")?.click(); await wait(20);
    ok("K7 with an initiative selected, Show only the selection makes its chip", T("UI.filter.bars")?.join() === "m2", JSON.stringify(T("UI.filter.bars")));
    ok("K8 Show all work is offered while a filter is on, and clears it", acts("show all").includes("Show all work (clear every filter)") && (d.querySelector("#findList .fcmd")?.click(), !X("fActive()")));

    // A command that no longer applies doesn't run
    ok("K9 an action that doesn't apply right now says so instead of running", X(`runCmd("redo")`) === false && /doesn't apply/.test(d.querySelector("#status")?.textContent || ""));

    // Every shortcut shown on an action is in the keyboard help (one source can't drift from the other)
    const help = new Set(T("SHORTCUTS.flatMap(([g, rows])=>rows.flatMap(r=>r[0]))") || []);
    const bad = (T("COMMANDS.flatMap(c=>(c.keys || []).map(k=>c.id + ':' + k))") || []).filter(x=>{ const k = x.slice(x.indexOf(":") + 1); return !help.has(k) && !help.has(k.replace(/^Ctrl\+/, "")) && !(T("SHORTCUTS.flatMap(([g, rows])=>rows.map(r=>r[0].join('+')))") || []).includes(k); });
    ok("K10 every key an action shows is in the keyboard help", !bad.length, bad.join(" "));
    ok("K11 every action has a plain, US English label without em dashes", (T("COMMANDS.map(c=>c.label)") || []).every(l=>l && !/\u2014|colour|behaviour|organis/i.test(l)));

    // Typing: rich text and an input method composing keep the keys
    ev(`closeFind(); sel = null; setZoom("weeks"); const ed = document.createElement("div"); ed.setAttribute("contenteditable", "true"); ed.tabIndex = 0; ed.id = "rt"; document.body.append(ed);`);
    d.querySelector("#rt").focus(); key("d"); await wait(10);
    ok("K12 a key typed in rich text doesn't run a shortcut", d.activeElement?.id === "rt" && X("UI.zoom") === "weeks", d.activeElement?.id);
    d.activeElement?.blur(); ev(`document.querySelector("#rt").remove(); document.activeElement && document.activeElement.blur()`); key("d", {isComposing:true}); await wait(10);
    ok("K13 a key while an input method is composing doesn't run a shortcut", X("UI.zoom") === "weeks");
    key("d"); await wait(10);
    ok("K14 the same key otherwise still works", X("UI.zoom") === "days", [X("UI.zoom"), d.activeElement && d.activeElement.tagName, X("dlg.open"), X("dd.open")].join(" "));
    ev(`setZoom("weeks")`);

    // From the review: a menu opened from Find stays open, a status action never toggles back, focus lands somewhere you can see
    const click = el => el && el.dispatchEvent(new w.MouseEvent("click", {bubbles:true}));
    open("filters"); click([...d.querySelectorAll("#findList .fcmd")].find(b=>b.querySelector(".ft").textContent === "Filters")); await wait(20);
    ok("K15 clicking Filters in Find opens Filters, and it stays open", !$("#filterPop").hidden && $("#filterBtn").getAttribute("aria-expanded") === "true");
    ev(`closeFilterPop(); taskById("fa").t.status = "done"; render(); select("task", "fa");`); await wait(10);
    ok("K16 on finished work, Find offers Mark in progress but not Mark done (which would reopen it)", acts("mark the selection").includes("Mark the selection in progress") && !acts("mark the selection").includes("Mark the selection done"), acts("mark the selection").join("|"));
    ev(`taskById("fa").t.status = "inprogress"; sel = null; render();`);
    open("notes"); $("#findIn").focus(); $("#findIn").dispatchEvent(new w.KeyboardEvent("keydown", {key:"Enter", bubbles:true})); await wait(20);
    ok("K17 after an action from Find, focus is on Find's button, not the hidden search box", d.activeElement === $("#findBtn"), d.activeElement && (d.activeElement.id || d.activeElement.tagName));
    ev(`UI.notes = "all"; saveUI(); render();`);
    ev(`window.HD0 = file.handle; stopAuto(); startAuto = ()=>{}; file.handle = {name:"plan.json"}; quickDone.push({what:"x", ops:[], hd:file.handle});`);
    ok("K18 a quick update you can undo offers Undo in Find", acts("undo").includes("Undo"), acts("undo").join("|"));
    ev(`quickDone.length = 0; file.handle = HD0; closeFind(); render();`);
    ev(`window.JL0 = jiraLockOf; jiraLockOf = ()=>({status:true}); select("task", "fa");`); await wait(10);
    ok("K19 when Jira owns the selection's status, Find doesn't offer to change it, and Blocked stays", !acts("mark the selection").some(x=>/in progress|done/.test(x)) && acts("mark the selection").includes("Mark the selection blocked"), acts("mark the selection").join("|"));
    ev(`jiraLockOf = JL0; S.meta.features = ["from-a-newer-copy"];`);
    ok("K20 a plan from a newer copy (opened read-only) offers no updates on the selection", !acts("selection").some(x=>/^(Mark|Write|Add a sticky)/.test(x)), acts("selection").join("|"));
    ev(`S.meta.features = []; sel = null; render();`);
    open("view"); $("#findIn").dispatchEvent(new w.KeyboardEvent("keydown", {key:"ArrowDown", bubbles:true})); ev(`renderFind("view")`);
    const ad = $("#findIn").getAttribute("aria-activedescendant");
    const ad0 = !!$("#fhit0"); ev(`renderFind("zzzzqq")`);
    ok("K21 the highlighted result read out is always one on screen: the first after typing, none when nothing matches", ad === "fhit0" && ad0 && !$("#findIn").hasAttribute("aria-activedescendant"), String(ad));
    ev(`closeFind()`); open("days"); $("#findIn").dispatchEvent(new w.KeyboardEvent("keydown", {key:"Enter", isComposing:true, bubbles:true})); await wait(10);
    ok("K22 Enter while an input method is composing doesn't run the highlighted result", X("UI.zoom") === "weeks" && !$("#findPop").hidden);
    ev(`closeFind(); document.activeElement && document.activeElement.blur()`); key("/", {isComposing:true}); await wait(10);
    ok("K23 / while composing doesn't open Find", $("#findPop").hidden);
    ok("K24 the row commands don't claim R, which steps through groupings instead: each has its own Shift key", T(`JSON.stringify(COMMANDS.filter(c=>/^rows-/.test(c.id)).map(c=>c.keys))`) === JSON.stringify([["Shift+W"],["Shift+O"],["Shift+E"]]));
    ev(`sel = null; render();`);
    ok("K25 actions match the start of a word: \"lis\" offers Projects, every task (it was List), \"s\" doesn't", acts("lis").includes("Go to Projects: every task") && !acts("s").includes("Go to Projects: every task"), [acts("lis").join("|"), acts("s").join("|")].join(" / "));
    ok("K26 a one- or two-letter search offers at most three actions, so plan items stay in view", acts("s").length <= 3 && acts("sh").length <= 3 && open("s").some(b=>!b.classList.contains("fcmd")), acts("s").join("|"));
    ev(`closeFind()`);
    const enter = () => $("#findIn").dispatchEvent(new w.KeyboardEvent("keydown", {key:"Enter", bubbles:true}));
    ev(`UI.filter = normFilter({}); sel = null; render();`);
    const f0 = JSON.stringify(T("UI.filter")); open("s"); const hl = $("#findList .fhit.on"); enter(); await wait(20);
    ok("K27 a one-letter search highlights the first plan item, so Enter opens it and leaves the filters alone", !!hl && !hl.classList.contains("fcmd") && !!X("sel") && JSON.stringify(T("UI.filter")) === f0, [hl && hl.textContent, JSON.stringify(T("sel"))].join(" "));
    ev(`UI.filter = normFilter({}); render(); select("bar", "m2");`); await wait(10);
    open("show"); enter(); await wait(20);
    ok("K28 from three letters on, the first action is highlighted: show + Enter shows only the selection", T("UI.filter.bars")?.join() === "m2", JSON.stringify(T("UI.filter.bars")));
    ev(`UI.filter = normFilter({}); sel = null; setHiddenQuiet([]); UI.notes = "all"; render();`);
    const g1 = acts("gates"); ev(`setHiddenQuiet(["gate"]); UI.notes = "none"; render();`); const g2 = acts("gates"), n2 = acts("notes");
    ok("K29 the toggles say what they'll do now: Hide gates while shown, Show gates while hidden, and Show notes while notes are off", g1.includes("Hide gates") && g2.includes("Show gates") && n2.includes("Show notes"), [g1, g2, n2].map(x=>x.join("|")).join(" / "));
    ok("K30 either word finds a toggle: hide finds Show gates, show finds it too", acts("hide gat").includes("Show gates") && acts("show gat").includes("Show gates"), acts("hide gat").join("|"));
    ev(`setHiddenQuiet([]); UI.notes = "all"; saveUI(); closeFind(); render();`);
    // I and X are refused, not written, when Jira owns the item's status: nothing is saved or logged for Jira to undo
    ev(`window.JL0 = jiraLockOf; jiraLockOf = o => o === taskById("fa").t ? {status:true} : JL0(o); window.QS0 = quickSave; window.QSN = 0; quickSave = (...a)=>{ QSN++; return QS0(...a); };
      taskById("fa").t.status = "inprogress"; select("task", "fa"); render(); document.activeElement && document.activeElement.blur();`); await wait(10);
    key("x"); await wait(20);
    ok("K31 X on an item whose status Jira owns changes nothing and saves nothing, and says why", X(`taskById("fa").t.status`) === "inprogress" && X("QSN") === 0 && /from Jira/.test($("#status")?.textContent || ""), [X(`taskById("fa").t.status`), X("QSN"), $("#status")?.textContent].join(" | "));
    ev(`taskById("fa").t.status = "todo"; render(); select("task", "fa");`); await wait(10); key("i"); await wait(20);
    ok("K32 …and I the same", X(`taskById("fa").t.status`) === "todo" && X("QSN") === 0, [X(`taskById("fa").t.status`), X("QSN")].join(" | "));
    ev(`jiraLockOf = JL0; quickSave = QS0; taskById("fa").t.status = "inprogress"; sel = null; render();`);
    // O: change who owns the selection, from the keyboard, through the item's own owner picker
    ev(`closeFind(); UI.ws = "timeline"; render(); select("task", "fa"); render(); document.activeElement && document.activeElement.blur();`); await wait(10);
    key("o"); await wait(20);
    ok("K33 O on a selected task puts the cursor in its owner picker", d.activeElement?.id === "f-towner", d.activeElement && (d.activeElement.id || d.activeElement.tagName));
    { const inp = $("#f-towner"); if (inp){ inp.value = "Blake"; inp.dispatchEvent(new w.Event("input", {bubbles:true})); inp.dispatchEvent(new w.KeyboardEvent("keydown", {key:"Enter", bubbles:true})); } } await wait(20);
    ok("K34 …typing a name and Enter adds that person and keeps the owner already there", X(`taskById("fa").t.owners.join()`) === X("[A, B].join()"), X(`taskById("fa").t.owners.join()`));
    ev(`undo(); render();`); await wait(10);
    ok("K35 …and Undo takes it back", X(`taskById("fa").t.owners.join()`) === X("A"), X(`taskById("fa").t.owners.join()`));
    ev(`select("bar", "m2"); render(); document.activeElement && document.activeElement.blur();`); await wait(10); key("o"); await wait(20);
    ok("K36 O on an initiative whose owners come from its tasks says so and focuses nothing", !/owner/.test(d.activeElement?.id || "") && /from what's inside/.test($("#status")?.textContent || ""), $("#status")?.textContent);
    ev(`window.HD1 = file.handle; file.handle = {name:"plan.json"}; file.holdLock = null; select("task", "fa"); render(); document.activeElement && document.activeElement.blur();`); await wait(10); key("o"); await wait(20);
    ok("K37 O while you're not editing says to start editing, and Find doesn't offer it", d.activeElement?.id !== "f-towner" && /Start editing/.test($("#status")?.textContent || "") && !acts("owns").includes("Change who owns the selection"), $("#status")?.textContent);
    ev(`closeFind(); file.handle = HD1; select("task", "fa"); UI.ws = "today"; render(); document.activeElement && document.activeElement.blur(); setStatus("");`); await wait(10); key("o"); await wait(20);
    ok("K38 O on Today, where the row you're on isn't the selection, changes nothing and says where O works", d.activeElement?.id !== "f-towner" && /O works on the Timeline and the List/.test($("#status")?.textContent || ""), $("#status")?.textContent);
    ev(`UI.ws = "timeline"; render(); select("task", "fa"); render();`); await wait(10);
    ok("K39 Find offers Change who owns the selection, with its key, and the keyboard help lists O", acts("owner").includes("Change who owns the selection") && (T("SHORTCUTS.flatMap(([g, rows])=>rows.filter(r=>r[0].includes('O')).map(r=>r[1]))") || []).some(x=>/owns/.test(x)), acts("owner").join("|"));
    ev(`closeFind(); sel = null; render();`);
    // The arrow keys move an item only where dragging could: never one whose dates come from Jira
    ev(`window.JL1 = jiraLockOf; window.LB = S.bars.find(b=>isLeafBar(b) && !b.tasks?.length); jiraLockOf = o => (o === LB || o === taskById("fa").t) ? {dates:true, key:"ABC-1"} : JL1(o); window.P0 = past.length; window.B0 = [LB.start, LB.span].join(); window.T0 = [taskById("fa").t.start, taskById("fa").t.days].join(); setStatus("");`);
    ev(`const E = (k, alt) => ({key:k, altKey:!!alt, shiftKey:false, preventDefault(){}}); keyNudge(E("ArrowRight"), "bar", LB.id); keyNudge(E("ArrowLeft", true), "bar", LB.id);`); await wait(10);
    ok("K40 Right or Alt+Left on an initiative whose dates come from Jira moves nothing and adds nothing to undo, and says why", X("[LB.start, LB.span].join()") === X("B0") && X("past.length") === X("P0") && /Jira/.test($("#status")?.textContent || ""), [X("[LB.start, LB.span].join()"), X("B0"), X("past.length - P0"), $("#status")?.textContent].join(" | "));
    ev(`setStatus(""); const E = (k, alt) => ({key:k, altKey:!!alt, shiftKey:false, preventDefault(){}}); taskKey(E("ArrowRight"), "fa"); taskKey(E("ArrowLeft", true), "fa");`); await wait(10);
    ok("K41 …and the same for a task", X(`[taskById("fa").t.start, taskById("fa").t.days].join()`) === X("T0") && X("past.length") === X("P0") && /Jira/.test($("#status")?.textContent || ""), [X(`[taskById("fa").t.start, taskById("fa").t.days].join()`), X("T0"), X("past.length - P0")].join(" | "));
    ev(`jiraLockOf = JL1; const E = k => ({key:k, altKey:false, shiftKey:false, preventDefault(){}}); keyNudge(E("ArrowRight"), "bar", LB.id);`); await wait(10);
    ok("K42 …while one the plan dates still moves", X("[LB.start, LB.span].join()") !== X("B0"), [X("[LB.start, LB.span].join()"), X("B0")].join(" | "));
    ev(`undo(); sel = null; render();`);
    // Every other way of moving work leaves an item Jira dates where its sprint puts it
    ev(`S = normalize(JSON.parse(FIX), false); sel = null; UI.ws = "today"; render();`); await wait(10);
    const lateKeys = () => [...d.querySelectorAll("#today li.trow[data-tkey]")].map(r=>r.dataset.tkey).filter(k=>X(`!!workItem(${JSON.stringify(k)}) && workItem(${JSON.stringify(k)}).obj.status !== "done"`));
    const bulkN = () => +(($("#today .tbulk")?.textContent || "").match(/\d+/) || [0])[0];
    const keys = lateKeys(), n0 = bulkN(), LK = keys.find(k=>k.startsWith("bar:")) || keys[0];
    ev(`UI.ws = "timeline"; select(${JSON.stringify(LK.split(":")[0])}, ${JSON.stringify(LK.split(":")[1])}); render();`); await wait(10);
    const rf0 = !!$("#q-rf0") || !!$("#q-rf1"); ev(`UI.ws = "today"; sel = null; render();`); await wait(10);
    ev(`window.JL2 = jiraLockOf; window.LO = workItem(${JSON.stringify(LK)}).obj; jiraLockOf = o => o === LO ? {dates:true, status:false, key:"ABC-2"} : JL2(o); render();`); await wait(10);
    ok("K43 Move all on Today leaves out work whose dates come from Jira", n0 > 1 && bulkN() === n0 - 1, [n0, bulkN(), LK].join(" | "));
    ev(`S.meta.jiraBase = "https://jira.example.com/browse/"; render();`); await wait(10);
    { const a = [...d.querySelectorAll("#today a.tjira")]; ok("K49 when the plan knows the Jira site, Update it in Jira opens that issue in a new tab", a.length >= 1 && a.every(x=>x.href === "https://jira.example.com/browse/ABC-2" && x.target === "_blank" && /noopener/.test(x.rel)), a.map(x=>x.href).join(" ")); }
    { const a = d.querySelector("#today a.tjira"), arrow = a && [...a.querySelectorAll("[aria-hidden=true]")].map(x=>x.textContent.trim()).join(), said = a && [...a.childNodes].filter(n=>!(n.nodeType === 1 && n.getAttribute("aria-hidden") === "true")).map(n=>n.textContent).join("").trim();
      ok("K53 …and a screen reader hears that it opens a new tab, not the arrow", arrow === "↗" && said === "Update it in Jira (opens in a new tab)" && !!a.querySelector(".vh"), JSON.stringify([arrow, said])); }
    for (const [key, want] of [["../x?y", "https://jira.example.com/browse/..%2Fx%3Fy"], ["ABC-1#top", "https://jira.example.com/browse/ABC-1%23top"]])
      ok(`K52 an issue key like ${key} stays inside the link's path`, X(`jiraUrl(${JSON.stringify(key)})`) === want, X(`jiraUrl(${JSON.stringify(key)})`));
    ev(`S.meta.jiraBase = ""; render();`); await wait(10);
    ok("K50 …and without it, it stays plain text", !d.querySelector("#today a.tjira") && [...d.querySelectorAll("#today .tacts .hint")].some(x=>x.textContent === "Update it in Jira"));
    for (const bad of ["javascript:alert(1)//", "data:text/html,<b>x</b>", "JaVaScRiPt:alert(1)"]){
      ev(`{ const P = JSON.parse(JSON.stringify(planOfRecord(S))); P.meta.jiraBase = ${JSON.stringify(bad)}; const N = normalize(P, false); S.meta.jiraBase = N.meta.jiraBase; render(); }`); await wait(10);
      ok(`K51 a plan whose Jira site is ${bad.split(":")[0]}: never becomes a link`, X("S.meta.jiraBase") === "" && !d.querySelector("#today a.tjira") && ![...d.querySelectorAll("#today a")].some(x=>/^(javascript|data):/i.test(x.getAttribute("href") || "")), X("S.meta.jiraBase"));
    }
    ev(`S.meta.jiraBase = ""; render();`);
    ok("K48 …and says how many it leaves out and why", /^1 follows its Jira sprint$/.test($("#today .tbulkw .hint")?.textContent || ""), $("#today .tbulkw")?.textContent);
    ev(`UI.ws = "timeline"; select(${JSON.stringify(LK.split(":")[0])}, ${JSON.stringify(LK.split(":")[1])}); render();`); await wait(10);
    ok("K45 …and its details, which offer to move it when the plan dates it, don't once Jira does", rf0 && !$("#q-rf0") && !$("#q-rf1") && !$("#q-rf5"), String(rf0));
    const snap = X(`JSON.stringify([LO.start, LO.span, LO.days])`);
    ok("K44 …and moving late work never moves it, even when Jira doesn't set its status", X(`reforecast(${JSON.stringify(LK)}, 3)`) === false && X(`JSON.stringify([LO.start, LO.span, LO.days])`) === snap);
    // a holder moved with its contents: a Jira-dated initiative inside stays put, the rest moves
    ev(`{ const xs = S.bars.filter(b=>isLeafBar(b) && !(b.tasks || []).length && !b.parent); if (xs.length >= 3){ xs[1].parent = xs[0].id; xs[2].parent = xs[0].id; xs[1].lane = xs[2].lane = xs[0].lane; rollup(S); window.HB = xs[0]; } }`);
    const hasHolder = X("!!HB");
    if (hasHolder){
      ev(`window.KIDS = descendantsOf(HB.id).filter(x=>!derived(x)); window.FX = KIDS[0]; jiraLockOf = o => o === FX ? {dates:true, key:"ABC-3"} : JL2(o); window.ST = KIDS.map(x=>x.start); shiftBar(HB, 7);`);
      ok("K46 moving a holder moves what's inside it but not an initiative its Jira sprint dates", X("FX.start === ST[0] && KIDS.slice(1).every((x, i)=>x.start === ST[i + 1] + 1)"), X("JSON.stringify([ST, KIDS.map(x=>x.start)])"));
    } else ok("K46 the fixture has a holder with two dated initiatives inside", false);
    { const T = X(`(()=>{ const b = S.bars.find(b=>b.tasks && b.tasks.length >= 2); if (!b) return null; window.TB = b; return b.id; })()`);
      if (T){ ev(`window.FT = TB.tasks[0]; jiraLockOf = o => o === FT ? {dates:true, key:"ABC-4"} : JL2(o); window.TS = TB.tasks.map(t=>t.start); shiftTasks(TB, 7);`);
        ok("K47 …and the same for a task inside it", X("FT.start === TS[0] && TB.tasks.slice(1).every((t, i)=>t.start !== TS[i + 1])"), X("JSON.stringify([TS, TB.tasks.map(t=>t.start)])")); }
      else { ev(`window.TB = S.bars.find(b=>isLeafBar(b)); TB.tasks = [{id:"tq1", label:"one", start:dayToIso(nearWeekday(wkDay(TB.start))), days:2, owners:[], status:"notstarted"}, {id:"tq2", label:"two", start:dayToIso(nearWeekday(wkDay(TB.start))), days:2, owners:[], status:"notstarted"}]; window.FT = TB.tasks[0]; jiraLockOf = o => o === FT ? {dates:true, key:"ABC-4"} : JL2(o); window.TS = TB.tasks.map(t=>t.start); shiftTasks(TB, 7);`);
        ok("K47 …and the same for a task inside it", X("FT.start === TS[0] && TB.tasks.slice(1).every((t, i)=>t.start !== TS[i + 1])"), X("JSON.stringify([TS, TB.tasks.map(t=>t.start)])")); } }
    ev(`jiraLockOf = JL2; S = normalize(JSON.parse(FIX), false); sel = null; render();`);
    // Find moves the selection by a week, or to the next sprint
    ev(`closeFind(); UI.ws = "timeline"; window.MB = S.bars.find(b=>isLeafBar(b) && !(b.tasks || []).length && !derived(b) && b.start >= 1 && b.start + b.span <= S.meta.weeks - 4); select("bar", MB.id); render(); window.MB0 = MB.start; window.MP = past.length;`); await wait(10);
    const mv = acts("move the sel");
    ok("K54 Find offers a week later, a week earlier and the next sprint for a selected initiative", ["Move the selection a week later", "Move the selection a week earlier", "Move the selection to the next sprint"].every(x=>mv.includes(x)), mv.join("|"));
    ev(`closeFind(); runCmd("week-later");`); await wait(10);
    ok("K55 …a week later moves it one week, as one undo step, and says where it starts now", X("MB.start") === X("MB0 + 1") && X("past.length") === X("MP + 1") && /now starts/.test($("#status")?.textContent || ""), [X("MB.start"), X("MB0"), $("#status")?.textContent].join(" | "));
    ok("K59 …the status line ends with how to take it back", /Undo \(Ctrl\+Z\)\.$/.test($("#status")?.textContent || ""), $("#status")?.textContent);
    ok("K60 …and keyboard focus is on the moved initiative's bar, not the Find button", d.activeElement?.closest?.("#gantt [data-sel]")?.dataset.sel === "bar:" + X("MB.id"), d.activeElement && (d.activeElement.dataset?.sel || d.activeElement.id || d.activeElement.tagName));
    ev(`undo(); render(); select("bar", MB.id); render(); UI.ws = "list"; render(); select("bar", MB.id); render();`); await wait(10);
    open("week later"); ev(`findCmd("week-later")`); await wait(20);
    ok("K61 from Find in the List, focus lands on the moved item's row", d.activeElement?.dataset?.lk === "list:bar:" + X("MB.id"), d.activeElement && (d.activeElement.dataset?.lk || d.activeElement.id || d.activeElement.tagName));
    ev(`Object.defineProperty(navigator, "platform", {value:"MacIntel", configurable:true});`);
    ok("K62 on a Mac the Undo key reads ⌘Z", X("undoKey()") === "⌘Z", X("undoKey()"));
    ev(`delete navigator.platform; UI.ws = "timeline"; render();`);
    ev(`undo(); render(); select("bar", MB.id); render();`); await wait(10);
    ok("K55b …and Undo puts it back", X("barById(MB.id).start") === X("MB0"), X("barById(MB.id).start"));
    ev(`runCmd("next-sprint");`); await wait(10);
    ok("K56 …the next sprint starts it where the first sprint after its current start begins", X("wkDay(barById(MB.id).start)") === X("sprintRanges().find(r=>r.s > wkDay(MB0)).s"), [X("barById(MB.id).start"), X("MB0")].join(" | "));
    ev(`undo(); render(); window.MT = S.bars.flatMap(b=>b.tasks || []).find(t=>t.id === "fa") || null;`);
    ev(`{ const b = S.bars.find(x=>x.id !== MB.id && isLeafBar(x) && !(x.tasks || []).length && x.start >= 1); b.tasks = [{id:"tmv", label:"Moving task", start:dayToIso(nearWeekday(wkDay(b.start))), days:2, owners:[], status:"notstarted"}]; window.TB2 = b.id; render(); select("task", "tmv"); render(); window.TV0 = isoToDay(taskById("tmv").t.start); }`); await wait(10);
    ev(`runCmd("week-later");`); await wait(10);
    ok("K57 …and a task moves to the working day a week later", X(`isoToDay(taskById("tmv").t.start)`) === X("nextWork(TV0 + 7, HS())"), [X(`taskById("tmv").t.start`)].join());
    ev(`window.JL3 = jiraLockOf; window.MB = barById(MB.id); jiraLockOf = o => o === MB ? {dates:true, key:"ABC-5"} : JL3(o); select("bar", MB.id); render();`); await wait(10);
    const lockedMv = acts("move the sel");
    ev(`jiraLockOf = JL3; window.HD2 = file.handle; file.handle = {name:"plan.json"}; file.holdLock = null; render();`); await wait(10);
    const notEditing = acts("move the sel");
    ev(`file.handle = HD2; select("bar", TB2); render();`); await wait(10);
    const rolled = acts("move the sel");
    ev(`select("bar", MB.id); render();`); const openMv = acts("move the sel");
    ok("K58 …and Find doesn't offer moves for work Jira dates, while you're not editing, or for an initiative dated by its tasks", openMv.length === 3 && !lockedMv.length && !notEditing.length && !rolled.length, [openMv, lockedMv, notEditing, rolled].map(x=>x.join("|")).join(" / "));
    ev(`window.EB = S.bars.find(b=>b.id !== MB.id && !b.parked && !(b.epics || []).length && !b.jira); window.OB = S.bars.find(b=>b.id !== EB.id && b.id !== MB.id && !b.parked); OB.epics = ["ABC-77"]; select("bar", EB.id); render();
      document.querySelectorAll("#side details.pfold").forEach(f=>{ f.open = false; });`); await wait(10);
    const linkOn = acts("link a jira epic"); ev(`select("task", S.bars.flatMap(b=>b.tasks || [])[0].id); render();`); const linkTask = acts("link a jira epic");
    ok("K63 Find offers linking an epic for a selected initiative, not for a task", linkOn.length === 1 && !linkTask.length, [linkOn, linkTask].map(x=>x.join("|")).join(" / "));
    ev(`select("bar", EB.id); render(); document.querySelectorAll("#side details.pfold").forEach(f=>{ f.open = false; }); openFind(); findCmd("link-epic");`); await wait(20);
    ok("K64 …and runs it by putting the cursor in the initiative's epic box, its fold opened", d.activeElement?.id === "f-epic-add" && d.activeElement.closest("details")?.open !== false, d.activeElement && (d.activeElement.id || d.activeElement.tagName));
    const u0 = X("past.length");
    ev(`{ const i = document.getElementById("f-epic-add"); i.value = "abc-88"; i.dispatchEvent(new KeyboardEvent("keydown", {key:"Enter", bubbles:true})); }`); await wait(20);
    ok("K65 …Enter links it as one Undo, and the cursor stays for the next one", JSON.stringify(X("barById(EB.id).epics")) === '["ABC-88"]' && X("past.length") === u0 + 1 && d.activeElement?.id === "f-epic-add", [JSON.stringify(X("barById(EB.id).epics")), X("past.length"), u0, d.activeElement && d.activeElement.id].join(" | "));
    const before = X("JSON.stringify(S.bars.map(b=>[b.id, b.epics || [], b.jira || '']))");
    ev(`{ const i = document.getElementById("f-epic-add"); i.value = "ABC-77"; i.dispatchEvent(new KeyboardEvent("keydown", {key:"Enter", bubbles:true})); }`); await wait(20);
    ok("K66 …an epic already on another initiative isn't linked twice, and the status line says where it is", X("JSON.stringify(S.bars.map(b=>[b.id, b.epics || [], b.jira || '']))") === before && /ABC-77 is already on /.test($("#status")?.textContent || ""), $("#status")?.textContent);
    ev(`{ const o = barById(OB.id); o.parked = true; } render(); select("bar", EB.id); render();`); await wait(10);
    ev(`{ const i = document.getElementById("f-epic-add"); i.value = "ABC-77"; i.dispatchEvent(new KeyboardEvent("keydown", {key:"Enter", bubbles:true})); }`); await wait(20);
    ok("K68 …but an epic parked on another initiative moves here, and leaves the parked one", X("barById(EB.id).epics.includes('ABC-77')") && !X("(barById(OB.id).epics || []).includes('ABC-77')") && X("epicOwner('ABC-77', S.bars).id") === X("EB.id"), [JSON.stringify(X("barById(EB.id).epics")), JSON.stringify(X("barById(OB.id).epics")), $("#status")?.textContent].join(" | "));
    ev(`barById(EB.id).epics = Array.from({length:50}, (_, i)=>"ZZ-" + (i + 1)); render(); select("bar", EB.id); render();`); await wait(10);
    ev(`{ const i = document.getElementById("f-epic-add"); i.value = "ABC-99"; i.dispatchEvent(new KeyboardEvent("keydown", {key:"Enter", bubbles:true})); }`); await wait(20);
    ok("K67 …and a 51st epic is refused with a reason, not silently dropped", X("barById(EB.id).epics.length") === 50 && !X("barById(EB.id).epics.includes('ABC-99')") && /50 epics/.test($("#status")?.textContent || ""), $("#status")?.textContent);
    ev(`closeFind(); S = normalize(JSON.parse(FIX), false); sel = null; render();`);
    ok("no runtime errors", w.errs.length === 0, w.errs.join(" | "));
  } catch(e){ ok("ran without throwing", false, String(e && e.stack || e).slice(0, 400)); }
  console.log(R.join("\n")); const f = R.filter(r=>r.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
