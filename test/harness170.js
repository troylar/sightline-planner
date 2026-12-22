// Linked work: pick an item and show only it and what's linked to it, what it waits for all the way back and what
// waits for it all the way on, never sideways. It's a viewer's filter: the plan doesn't change. The sample plan's
// dependency chains (c1 -> c3 -> c4 -> c5 -> c6, c3 -> u4 -> u5, m3 -> c4); every name is invented.
const {JSDOM, VirtualConsole} = require("jsdom"), fs = require("fs"), path = require("path");
const html = fs.readFileSync(process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html"), "utf8").replace(/<link[^>]+fonts[^>]+>/, "");
const FIX = fs.readFileSync(path.join(__dirname, "fixtures", "sample-plan.json"), "utf8");
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x ? "  (" + x + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 60000).unref();
const wait = ms => new Promise(r=>setTimeout(r, ms));
(async()=>{
  const dom = new JSDOM(html, {runScripts:"dangerously", pretendToBeVisual:true, url:"https://local.test/#ws=timeline", virtualConsole:new VirtualConsole(), beforeParse(w){
    w.indexedDB = undefined; w.confirm = ()=>true; w.alert = ()=>{}; w.prompt = ()=>""; w.Element.prototype.scrollIntoView = ()=>{};
    w.HTMLCanvasElement.prototype.getContext = ()=>null; w.CSS = w.CSS || {}; w.CSS.escape = s=>s; w.errs = []; w.addEventListener("error", e=>w.errs.push(e.message)); }});
  const w = dom.window, d = w.document, ev = s=>w.eval(s), J = s=>JSON.parse(ev(`JSON.stringify(${s})`));
  const X = s => { try { return ev(s); } catch(e){ return undefined; } };
  try {
    await wait(150); w.FIX = FIX;
    ev(`askWhoOnStart = ()=>{}; whoAmI = (x, cb)=>cb && cb(); stopAuto(); S = normalize(JSON.parse(FIX), false); file.handle = null;
        S.milestones.find(m=>m.id === "ms6").after = ["c4"]; S.bars.find(b=>b.id === "c4").waitsFor = ["gate-3"];
        UI.filter = normFilter({}); UI.ws = "timeline"; UI.zoom = "weeks"; render();
        window.VIS = () => S.bars.filter(b=>barVisible(b)).map(b=>b.id).sort();
        window.MSV = () => S.milestones.filter(m=>msVisible(m)).map(m=>m.id).sort();
        window.GV = () => gateItems().filter(g=>gateVisible(g)).map(g=>g.id).sort();`);
    const plan0 = X("JSON.stringify(planOfRecord(S))"), all0 = J("VIS()");

    ev(`zoomPreset(2); render(); select("bar", "c3"); render();`); await wait(10);
    const z0 = X("zoomN()"), sp0 = X("UI.zoomSp");
    const btn = d.querySelector("#f-linked");
    ok("L1 an initiative's details offer Show linked work", !!btn && /Show linked work/.test(btn.textContent), btn && btn.textContent);
    btn.click(); await wait(20);
    const v = J("VIS()");
    ok("L2 it shows the initiative, what it waits for (c1) and everything that waits on it, all the way on (c4, c5, c6, u4, u5)", ["c1","c3","c4","c5","c6","u4","u5"].every(x=>v.includes(x)), v.join(","));
    ok("L3 …but not work that only shares a prerequisite (c2 also waits for c1) or what something downstream also waits for (m3)", !v.includes("c2") && !v.includes("m3") && !v.includes("m1") && !v.includes("r1"), v.join(","));
    ok("L4 …the milestone that waits on the linked work shows, and a gate only something downstream waits for doesn't (that's sideways)", J("MSV()").join() === "ms6" && J("GV()").join() === "", J("MSV()").join() + " / " + J("GV()").join());
    const chip = d.querySelector('#showStrip [data-show="linked:bar:c3"]');
    ok("L5 one chip above the chart says what it's linked to, and the status line counts the items", !!chip && /Linked to/.test(chip.textContent) && /Showing .* and the \d+ items linked to it/.test(d.querySelector("#showLive")?.textContent || "") && /Showing .* and the \d+ items linked to it/.test(d.querySelector("#status")?.textContent || ""), (chip && chip.textContent) + " | " + (d.querySelector("#showLive")?.textContent || ""));
    // What the status line counts is what's drawn: every linked item has its own mark in the chart, and the view is at Fit.
    const said = Number(((d.querySelector("#status")?.textContent || "").match(/the (\d+) items? linked/) || [])[1]);
    const drawn = [...new Set([...d.querySelectorAll("#gantt [data-sel]")].map(e=>e.dataset.sel))].filter(k=>/^(bar|task|ms|gate):/.test(k) && k !== "bar:c3");
    ok("L16 the count in the status line is the number of linked items drawn in the chart", z0 > 0 && said > 0 && said === drawn.length, `said ${said}, drawn ${drawn.join(",")}`);
    ok("L17 …because it switches to Fit, so all of them are on screen", X("zoomN()") === 0, String(X("zoomN()")));
    ok("L18 the late line says it counts the whole plan", /late in the whole plan/.test(d.querySelector(".banner.warn")?.textContent || ""), (d.querySelector(".banner.warn")?.textContent || "").slice(0, 80));
    ok("L6 picking linked work changes nothing in the plan", X("JSON.stringify(planOfRecord(S))") === plan0);

    ev(`select("ms", "ms6"); render(); showLinked("ms", "ms6");`); await wait(20);
    const vm = J("VIS()");
    ok("L7 from a milestone: everything it waits for, all the way back (c4 <- c3, m3 <- c1, m2, m1) and the gate on the way", ["c1","c3","c4","m1","m2","m3"].every(x=>vm.includes(x)) && !vm.includes("c5") && !vm.includes("u4") && J("GV()").join() === "gate-3", vm.join(",") + " / " + J("GV()").join());

    ev(`{ const b = S.bars.find(x=>x.id === "c3"), st = dayToIso(nearWeekday(wkDay(b.start))); b.tasks = [{id:"ta", label:"Contract first", start:st, days:2, owners:[], status:"notstarted"}, {id:"tb", label:"Wire it up", start:st, days:2, owners:[], status:"notstarted", dependsOn:["ta"]}, {id:"tc", label:"Unrelated docs", start:st, days:1, owners:[], status:"notstarted"}]; }
        render(); select("task", "tb"); render();`); await wait(10);
    const swap = d.querySelector("#f-linkedOnly");
    ok("L20 while linked work is shown, a card offers Add to linked work and Show only its linked work", /Add to linked work/.test(d.querySelector("#f-linked")?.textContent || "") && /Show only its linked work/.test(swap?.textContent || ""));
    swap?.click(); await wait(20);
    const tv = J(`["ta","tb","tc"].filter(id=>taskVisible(taskById(id).t))`);
    ok("L8 from a task: its own chain of tasks shows, its siblings with no link don't, and its initiative holds the row", tv.join() === "ta,tb" && J("VIS()").includes("c3") && J("VIS()").includes("c1"), tv.join() + " / " + J("VIS()").join(","));

    d.querySelector('#showStrip .linkchip')?.click(); await wait(20);
    ok("L9 the chip's × shows everything again, at the zoom and sprint you had", J("VIS()").join() === all0.join() && !d.querySelector("#showStrip .linkchip") && X("zoomN()") === z0 && !!sp0 && X("UI.zoomSp") === sp0, J("VIS()").length + " of " + all0.length);
    ev(`showLinked("bar", "c3");`); await wait(30); w.history.back(); await wait(80);
    ok("L10 …and so does Back", !(J("UI.filter.linked") || []).length, JSON.stringify(J("UI.filter.linked")));

    ev(`showLinked("bar", "c2");`); await wait(20); const c2a = J("VIS()");
    ev(`commit(()=>{ S.bars.find(b=>b.id === "c2").dependsOn = []; });`); await wait(20);
    ok("L19 an edit to a link redraws the linked work (c2 stops waiting for c1, so c1 goes)", c2a.includes("c1") && !J("VIS()").includes("c1"), c2a.join(",") + " / " + J("VIS()").join(","));
    ev(`linkedOff(); undo();`); await wait(20);
    ev(`S.bars.find(b=>b.id === "c1").dependsOn = ["c6"]; dropJiraMemos(); render();`);   // a loop
    const loop = X(`(()=>{ const L = linkedItems([{t:"bar", id:"c3"}]); return [...L.bars].sort().join(); })()`);
    ok("L11 a loop of links ends, with every item once", !!loop && loop.split(",").length === new Set(loop.split(",")).size, loop);
    ev(`S.bars.find(b=>b.id === "c1").dependsOn = [];`);

    ev(`select("bar", "c3"); render(); openFind(); renderFind("linked");`); await wait(10);
    const cmd = [...d.querySelectorAll("#findList .fhit.fcmd .ft")].map(x=>x.textContent);
    ok("L12 Find offers it for the selection, by name", cmd.includes("Show only what's linked to the selection"), cmd.join(" | "));
    ev(`findCmd("linked");`); await wait(20);
    ok("L13 …and runs it", J("UI.filter.linked").length === 1 && J("UI.filter.linked")[0].id === "c3");
    ok("L14 a saved view doesn't keep a linked pick (yet)", (J(`normViewDef({filter:UI.filter}).filter.linked`) || []).length === 0);
    ev(`UI.ws = "list"; render();`); await wait(20);
    const rows = [...d.querySelectorAll("#listTable tr[data-lk^='list:bar:']")].map(r=>r.dataset.lk.slice(9));
    ok("L15 the List shows the same linked work", rows.includes("c3") && rows.includes("c6") && !rows.includes("c2"), rows.join(","));

    // Several picks: the union of what's linked to each, one chip per pick, each taken off on its own.
    ev(`UI.ws = "timeline"; UI.filter = normFilter({}); render(); showLinked("bar", "c3"); select("bar", "m2"); render();`); await wait(20);
    const before2 = J("VIS()");
    d.querySelector("#f-linked")?.click(); await wait(20);
    const v2 = J("VIS()"), chips2 = [...d.querySelectorAll("#showStrip .linkchip")].map(c=>c.dataset.show);
    ok("L21 Add to linked work shows both picks' linked work together, with a chip for each", v2.includes("m2") && v2.includes("m3") && v2.includes("c6") && !before2.includes("m2") && chips2.join() === "linked:bar:c3,linked:bar:m2", v2.join(",") + " | " + chips2.join());
    ok("L22 …the status line counts the picks and the others, without repeating every title (the chips name them)", /^Showing 2 picked items and the \d+ items linked to them\./.test(d.querySelector("#status")?.textContent || ""), d.querySelector("#status")?.textContent);
    d.querySelector('#showStrip [data-show="linked:bar:c3"]')?.click(); await wait(20);
    ok("L23 taking one chip off leaves the other pick, still at Fit", J("UI.filter.linked").map(x=>x.id).join() === "m2" && X("zoomN()") === 0 && !J("VIS()").includes("c3"), JSON.stringify(J("UI.filter.linked")) + " " + J("VIS()").join(","));
    ev(`select("bar", "m2"); render();`); await wait(10);
    ok("L24 a lone pick's card doesn't offer to remove itself (the chip does that)", !d.querySelector("#f-linked"));
    ev(`["c1","c2","c4","c5"].forEach(id=>showLinked("bar", id, true)); select("bar", "u4"); render();`); await wait(20);
    const full = d.querySelector("#f-linked");
    ok("L25 five picks is the most: a sixth is refused with a reason, and the button says why", J("UI.filter.linked").length === 5 && X(`showLinked("bar", "u4", true)`) === false && /up to 5/.test(d.querySelector("#status")?.textContent || "") && full?.disabled === true, (d.querySelector("#status")?.textContent || "") + " " + (full && full.title));
    ok("L26 the same pick twice counts once, in a link too", J(`normFilter({linked:[{t:"bar",id:"c1"},{t:"bar",id:"c1"},{t:"ms",id:"ms6"}]}).linked`).length === 2);
    ev(`select("bar", "c5"); render(); openFind(); renderFind("linked");`); await wait(10);
    const cmd2 = [...d.querySelectorAll("#findList .fhit.fcmd .ft")].map(x=>x.textContent);
    ok("L27 Find offers to take a pick off", cmd2.includes("Take the selection off linked work"), cmd2.join(" | "));
    ev(`findCmd("linked-remove");`); await wait(20);
    ok("L28 …and does", !J("UI.filter.linked").some(x=>x.id === "c5") && J("UI.filter.linked").length === 4);
    ev(`select("bar", "u4"); render(); openFind(); renderFind("linked");`); await wait(10);
    ok("L29 Find offers to add the selection while there's room", [...d.querySelectorAll("#findList .fhit.fcmd .ft")].some(x=>x.textContent === "Add the selection to linked work"));
    ev(`closeFind && closeFind();`);
    // Placement: the view buttons sit together under the title, not wrapped in with + Task.
    ev(`UI.filter = normFilter({}); select("bar", "c3"); render();`); await wait(10);
    const lb = d.querySelector("#f-linked");
    ok("L30 Show only this initiative and Show linked work sit together in their own row, apart from + Task", !!lb && lb.parentElement.classList.contains("viewacts") && !!lb.parentElement.querySelector("#f-only") && ![...lb.parentElement.children].some(c=>/\+ Task/.test(c.textContent)));
    ok("L31 a gate tied to the linked work counts toward Fit", (()=>{ ev(`S.gates.find(g=>g.id === "gate-3").date = dayToIso(nearWeekday(planEndDay() - 7)); dropJiraMemos(); render(); showLinked("ms", "ms6"); dropJiraMemos();`); const F = J("fitSpan()"), g = J(`gateItems().find(g=>g.id === "gate-3")`); return !!g && g.day != null && J("GV()").includes("gate-3") && F.a0 <= g.day && F.z0 >= g.day; })(), JSON.stringify(J("fitSpan()")));
    ok("L32 the Key says what the dashed outline means", /Directly linked to the selection/.test(d.querySelector("#lgDirect")?.textContent || "") && !!d.querySelector("#legend #lgDirect i.lg-direct"));

    // Highlight: everything stays, and what isn't linked is dimmed but still works.
    ev(`linkedOff(); UI.ws = "timeline"; UI.filter = normFilter({}); sel = null; render(); showLinked("bar", "c3");`); await wait(20);
    const fitOnly = J("fitSpan()"), plan1 = X("JSON.stringify(planOfRecord(S))");
    d.querySelector("#showStrip #linkMode")?.click(); await wait(20);
    const dim = [...d.querySelectorAll("#gantt .link-dim[data-peek-type='bar']")].map(e=>e.dataset.peekId), lit = [...d.querySelectorAll("#gantt [data-peek-type='bar']:not(.link-dim)")].map(e=>e.dataset.peekId);
    ok("L33 Highlight instead keeps every initiative on screen", J("VIS()").join() === all0.join() && X("UI.filter.linkMode") === "highlight", J("VIS()").length + " of " + all0.length);
    ok("L34 …dims what isn't linked (c2, r1) and leaves the linked work bright (c1, c3, c6)", dim.includes("c2") && dim.includes("r1") && ["c1","c3","c6"].every(x=>lit.includes(x)) && !dim.some(x=>["c1","c3","c4","c5","c6","u4","u5"].includes(x)), "dim " + dim.join(","));
    ok("L44 the chip bar says Highlighting too, so it agrees with the status line", (d.querySelector("#showStrip .slabel")?.textContent || "") === "Highlighting", d.querySelector("#showStrip .slabel")?.textContent);
    ok("L35 …the chip stays, the switch says Hide the rest, and the status line says Highlighting", !!d.querySelector('#showStrip [data-show="linked:bar:c3"]') && /Hide the rest/.test(d.querySelector("#linkMode")?.textContent || "") && d.querySelector("#linkMode")?.getAttribute("aria-pressed") === "true" && /^Highlighting .* linked to it/.test(d.querySelector("#status")?.textContent || ""), d.querySelector("#status")?.textContent);
    const grp = [...d.querySelectorAll("#gantt [data-gates]")];
    ok("L43 a marker for several gates dims when none of them is linked", grp.length > 0 && grp.every(el=>el.classList.contains("link-dim") === !el.dataset.gates.split(" ").some(id=>X("linkedScope()").gates.has(id))) && grp.some(el=>el.classList.contains("link-dim")), grp.map(e=>e.dataset.gates + (e.classList.contains("link-dim") ? " dim" : "")).join(" | "));
    const c2el = d.querySelector("#gantt .link-dim[data-peek-type='bar'][data-peek-id='c2']");
    ok("L36 a dimmed initiative still takes the keyboard and a click", !!c2el && c2el.getAttribute("tabindex") === "0" && (c2el.click(), X("sel && sel.id")) === "c2");
    ok("L37 Fit still fits the linked work, not the whole plan", JSON.stringify(J("fitSpan()")) === JSON.stringify(fitOnly), JSON.stringify(J("fitSpan()")) + " vs " + JSON.stringify(fitOnly));
    ev(`UI.ws = "list"; render();`); await wait(20);
    const ldim = [...d.querySelectorAll("#listTable tr.link-dim[data-lk^='list:bar:']")].map(r=>r.dataset.lk.slice(9));
    ok("L38 the List shows every row and dims the same ones", ldim.includes("c2") && !ldim.includes("c3") && [...d.querySelectorAll("#listTable tr[data-lk='list:bar:c2']")].length === 1, ldim.join(","));
    ev(`UI.ws = "timeline"; render(); openFind(); renderFind("linked");`); await wait(10);
    ok("L39 Find offers to hide the rest while highlighting", [...d.querySelectorAll("#findList .fhit.fcmd .ft")].some(x=>x.textContent === "Hide what isn't linked"));
    ev(`closeFind(); sel = null; render(); setLinkMode("only");`); await wait(20); ev(`setLinkMode("highlight");`); await wait(20); w.history.back(); await wait(80);
    ok("L40 Back goes from Highlight to Only these", X("UI.filter.linkMode") === "only" && (J("UI.filter.linked") || []).length === 1, X("UI.filter.linkMode"));
    ok("L45 …and Showing again in Only these", (d.querySelector("#showStrip .slabel")?.textContent || "") === "Showing", String(d.querySelector("#showStrip .slabel")?.textContent) + " " + X("UI.ws") + " " + JSON.stringify(J("UI.filter.linked")));
    ev(`setLinkMode("highlight"); linkedOff();`); await wait(20);
    ok("L41 taking the last chip off clears Highlight, and nothing in the plan changed", X("UI.filter.linkMode") === "only" && !d.querySelector("#gantt .link-dim") && X("JSON.stringify(planOfRecord(S))") === plan1);
    ok("L42 a saved view keeps neither the picks nor the mode", J(`normViewDef({filter:{linked:[{t:"bar",id:"c3"}], linkMode:"highlight"}}).filter.linkMode`) === "only");
    ok("no runtime errors", w.errs.length === 0, w.errs.join(" | "));
  } catch(e){ ok("ran without throwing", false, String(e && e.stack || e).slice(0, 400)); }
  console.log(R.join("\n")); const f = R.filter(r=>r.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
