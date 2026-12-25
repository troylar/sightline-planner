// Back and Forward keep your place: the page, the chart and the details panel come back scrolled where you left them, on
// the Timeline, the List and Today, and between two items. Laid out in a real browser: jsdom has no scrolling.
// run.sh runs it when Playwright is installed, and CI always does. By hand: node test/back-place.js. Playwright comes from node_modules,
// or from PLAYWRIGHT=/path/to/node_modules/playwright. The plan is fixtures/sample-plan.json; every name is invented.
const fs = require("fs"), path = require("path");
let pw; try { pw = require(process.env.PLAYWRIGHT || "playwright"); } catch(e){ console.log("FAIL  Playwright isn't installed. Run npm ci, then npx playwright install chromium (or set PLAYWRIGHT)."); console.log("\n0/1 passed"); process.exit(1); }
const HTML = process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html");
const FIX = fs.readFileSync(path.join(__dirname, "fixtures", "sample-plan.json"), "utf8");
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x ? "  (" + x + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 90000).unref();
const near = (a, b) => Math.abs(a - b) <= 3;

(async()=>{
  const b = await pw.chromium.launch();
  try {
    const errs = [], page = await b.newPage({viewport:{width:1400, height:700}}); page.on("pageerror", e=>errs.push(String(e)));
    await page.goto("file://" + HTML + "#ws=timeline"); await page.waitForTimeout(300);
    await page.evaluate(FIX=>{ askWhoOnStart = ()=>{}; whoAmI = (x, cb)=>cb && cb(); stopAuto(); S = normalize(JSON.parse(FIX), false); file.handle = null;
      // enough rows and weeks that the chart, the list and the page all have room to scroll
      for (let i = 0; i < 30; i++) S.bars.push({...clone(S.bars[0]), id:"bx" + i, label:"Extra initiative " + i, tasks:[], jira:"", epics:[]});
      goWs("timeline"); render(); }, FIX);
    await page.waitForTimeout(300);
    const at = () => page.evaluate(()=>{ const g = $("#gscroll"), s = $("#side"); return {ws:UI.ws, sel:sel && sel.id, gx:g ? g.scrollLeft : 0, gy:g ? g.scrollTop : 0, sy:s ? s.scrollTop : 0, wy:Math.round(scrollY)}; });
    const settle = () => page.waitForTimeout(450);
    // Back restores on its own schedule, later on a busy machine: wait up to 3s for the place, then check what is there
    const until = async f => { const t0 = Date.now(); let v = await at(); while (!f(v) && Date.now() - t0 < 3000){ await page.waitForTimeout(50); v = await at(); } return v; };

    // Timeline: an initiative open, the chart scrolled across and down, the panel scrolled; go to the List and come back
    await page.evaluate(()=>select("bar", S.bars[0].id)); await settle();
    await page.evaluate(()=>{ const g = $("#gscroll"); g.scrollLeft = 300; g.scrollTop = 120; $("#side").scrollTop = 150; }); await settle();
    const t0 = await at();
    ok("B0 the chart and the panel have room to scroll", t0.gx === 300 && t0.gy > 60 && t0.sy > 60, JSON.stringify(t0));
    await page.evaluate(()=>goWs("list")); await settle();
    await page.goBack(); await settle(); const t1 = await until(v=>v.ws === "timeline" && v.sel === t0.sel && near(v.gx, t0.gx) && near(v.gy, t0.gy) && near(v.sy, t0.sy));
    ok("B1 Back to the Timeline: the same initiative is open", t1.ws === "timeline" && t1.sel === t0.sel, JSON.stringify(t1));
    ok("B2 Back to the Timeline: the chart is scrolled where it was, across and down", near(t1.gx, t0.gx) && near(t1.gy, t0.gy), JSON.stringify([t0, t1]));
    ok("B3 Back to the Timeline: the details panel is scrolled where it was", near(t1.sy, t0.sy), JSON.stringify([t0.sy, t1.sy]));

    // Forward to the List, scroll the page, go to Today, come back
    await page.goForward(); await settle();
    await page.evaluate(()=>window.scrollTo(0, 260)); await settle(); const l0 = await at();
    await page.evaluate(()=>goWs("today")); await settle();
    await page.goBack(); await settle(); const l1 = await until(v=>v.ws === "list" && near(v.wy, l0.wy));
    ok("B4 the List has room to scroll the page", l0.ws === "list" && l0.wy > 150, JSON.stringify(l0));
    ok("B5 Back to the List: the page is scrolled where it was", l1.ws === "list" && near(l1.wy, l0.wy), JSON.stringify([l0, l1]));
    await page.goForward(); await settle(); const d1 = await at();
    ok("B6 Forward to Today: it opens at its own place (the top), not the List's", d1.ws === "today" && d1.wy < 40, JSON.stringify(d1));

    // Between two items on the Timeline: open one, scroll, open another (which scrolls to it), Back
    await page.evaluate(()=>{ goWs("timeline"); }); await settle();
    await page.evaluate(()=>select("bar", S.bars[1].id)); await settle();
    await page.evaluate(()=>{ const g = $("#gscroll"); g.scrollLeft = 120; g.scrollTop = 40; }); await settle(); const i0 = await at();
    await page.evaluate(()=>goTo("bar", "bx28")); await settle(); const i1 = await at();
    await page.goBack(); await settle(); const i2 = await until(v=>v.sel === i0.sel && near(v.gx, i0.gx) && near(v.gy, i0.gy));
    ok("B7 Back from the second item: the first is open and the chart is where it was", i2.sel === i0.sel && near(i2.gx, i0.gx) && near(i2.gy, i0.gy), JSON.stringify([i0, i1, i2]));

    // The glide to the second item can land after Back has put the chart back (seen on slow machines): the place still wins
    await page.evaluate(()=>{ const g = $("#gscroll"); g.scrollLeft = 120; g.scrollTop = 40; }); await settle(); const g0 = await at();
    await page.evaluate(()=>{ goTo("bar", "bx28"); addEventListener("popstate", ()=>setTimeout(()=>{ $("#gscroll").scrollTop = 9999; }, 60), {once:true}); }); await settle();
    await page.goBack(); await settle(); const g1 = await until(v=>v.sel === g0.sel && near(v.gx, g0.gx) && near(v.gy, g0.gy));
    ok("B25 a scroll that lands just after Back doesn't move the chart off its place", g1.sel === g0.sel && near(g1.gx, g0.gx) && near(g1.gy, g0.gy), JSON.stringify([g0, g1]));

    // Back right after a scroll: the step you left still keeps it (Forward returns to it)
    await page.evaluate(()=>{ const g = $("#gscroll"); g.scrollLeft = 200; g.scrollTop = 60; }); await settle();
    await page.evaluate(()=>goWs("list")); await settle();
    await page.evaluate(()=>window.scrollTo(0, 300)); await page.waitForTimeout(60);
    await page.goBack(); await settle(); await page.goForward(); await settle(); const q1 = await at();
    ok("B10 Back within a moment of scrolling: Forward still returns to that scroll", q1.ws === "list" && near(q1.wy, 300), JSON.stringify(q1));

    // A step whose chart kept its place without scrolling (another initiative selected on the same chart) still remembers it
    await page.goBack(); await settle();
    await page.evaluate(()=>{ UI.zoomN = 0; UI.zoomSp = null; fitKey = ""; render(); }); await settle();   // Fit: coming back re-fits the chart unless the step kept its place
    await page.evaluate(()=>select("bar", S.bars[2].id)); await settle();
    await page.evaluate(()=>{ const g = $("#gscroll"); g.scrollLeft = 330; g.scrollTop = 90; }); await settle();
    await page.evaluate(()=>select("bar", S.bars[3].id)); await settle(); const k0 = await at();
    await page.evaluate(()=>goWs("list")); await settle(); await page.goBack(); await settle(); const k1 = await at();
    ok("B11 a step that never scrolled keeps the chart where it was on screen", k1.sel === k0.sel && near(k1.gx, k0.gx) && near(k1.gy, k0.gy), JSON.stringify([k0, k1]));

    // Two Backs in quick succession: the second step's place wins, not the first one's still settling
    await page.evaluate(()=>{ const g = $("#gscroll"); g.scrollLeft = 410; g.scrollTop = 30; }); await settle(); const r0 = await at();
    await page.evaluate(()=>goWs("list")); await settle(); await page.evaluate(()=>window.scrollTo(0, 280)); await settle();
    await page.evaluate(()=>{ place.gscroll = [99999, 99999]; savePlace(); }); await settle();   // a place this step can't reach, so it's still settling at the second Back
    await page.evaluate(()=>goWs("today")); await settle();
    await page.evaluate(()=>history.back()); await page.waitForTimeout(40); await page.evaluate(()=>history.back()); await page.waitForTimeout(1300); const r1 = await at();
    await page.evaluate(()=>goWs("list")); await settle(); await page.goBack(); await settle(); const r2 = await at();
    ok("B12 two quick Backs land where the earlier page was, not where the one in between was, and it stays that way", r1.ws === "timeline" && near(r1.gx, r0.gx) && near(r1.gy, r0.gy) && near(r2.gx, r0.gx) && near(r2.gy, r0.gy), JSON.stringify([r0, r1, r2]));

    // A linked chain on screen, Find something outside it with the keyboard and press Enter, then one Back: the chain,
    // its zoom and the chart's scroll are back, and so is what was hidden
    await page.evaluate(()=>{ goWs("timeline"); setHiddenQuiet(["gate"]); select("bar", "c3"); render(); }); await settle();
    await page.click("#f-linked"); await settle();
    await page.evaluate(()=>{ const g = $("#gscroll"); g.scrollTop = 40; }); await settle();
    const chainAt = async () => ({...await at(), linked:await page.evaluate(()=>JSON.stringify(UI.filter.linked)), n:await page.evaluate(()=>zoomN()), hid:await page.evaluate(()=>hiddenKinds().join())});
    const c0 = await chainAt();
    await page.evaluate(()=>document.activeElement && document.activeElement.blur && document.activeElement.blur());
    await page.keyboard.press("/"); await page.waitForTimeout(100); await page.keyboard.type("Extra initiative 5"); await page.waitForTimeout(100);
    const tag = await page.evaluate(()=>$("#findList .fhit.on .fout")?.textContent || "");
    await page.keyboard.press("Enter"); await settle();
    const v1 = await chainAt(), strip = await page.evaluate(()=>{ const s = $("#backStrip"); if (!s) return null; const r = s.getBoundingClientRect(), p = s.parentElement.getBoundingClientRect(); return {w:r.width, fits:r.right <= p.right + 1 && s.scrollWidth <= s.clientWidth + 1, text:s.textContent}; });
    ok("B13 Find marks the result outside the chain, and Enter shows it with a way back above the chart that fits", tag === "Outside linked work" && v1.sel === "bx5" && !!strip && strip.fits && /Back to where I was/.test(strip.text), JSON.stringify([tag, v1.sel, strip]));
    await page.goBack(); await settle(); const c1 = await chainAt();
    ok("B14 one Back puts the chain, its zoom, the chart's scroll and the selection back", c1.linked === c0.linked && c1.n === c0.n && c1.sel === c0.sel && near(c1.gy, c0.gy) && near(c1.gx, c0.gx), JSON.stringify([c0, c1]));
    ok("B15 …and what was hidden, and the visit's strip goes", c1.hid === "gate" && !(await page.$("#backStrip")), c1.hid);
    await page.evaluate(()=>{ setHiddenQuiet([]); linkedOff(); render(); }); await settle();


    // The place stays out of the address: a copied link opens clean
    const hash = await page.evaluate(()=>location.hash);
    ok("B8 the address doesn't carry scroll positions", !/scroll|place|gx=|wy=/.test(hash), hash);
    ok("B9 no page errors", !errs.length, errs.slice(0, 2).join(" | "));
    await page.close();
    // While the details panel floats over the right of the page (narrower than 1400px), every action in the strips that
    // carry a way back stays out from under it, whole: in the linked-work strip and in a visit's strip, light and dark
    for (const scheme of ["light", "dark"]) for (const vw of [1300, 1180, 1100, 900]){
      const p2 = await b.newPage({viewport:{width:vw, height:900}, colorScheme:scheme}); p2.on("pageerror", e=>errs.push(String(e)));
      await p2.goto("file://" + HTML + "#ws=timeline"); await p2.waitForTimeout(250);
      await p2.evaluate(FIX=>{ askWhoOnStart = ()=>{}; whoAmI = (x, cb)=>cb && cb(); stopAuto(); localStorage.clear(); S = normalize(JSON.parse(FIX), false); file.handle = null;
        for (let i = 0; i < 30; i++) S.bars.push({...clone(S.bars[0]), id:"bx" + i, label:"Extra initiative " + i, tasks:[], jira:"", epics:[]});
        goWs("timeline"); select("bar", "c3"); render(); }, FIX); await p2.waitForTimeout(300);
      await p2.click("#f-linked"); await p2.waitForTimeout(400);
      const clear = ids => p2.evaluate(ids=>ids.map(id=>{ const e = document.getElementById(id); if (!e) return id + " absent"; const r = e.getBoundingClientRect();
        const hit = (x, y) => { const t = document.elementFromPoint(x, y); return t === e || e.contains(t); };
        return hit(r.left + r.width / 2, r.top + r.height / 2) && hit(r.right - 2, r.top + r.height / 2) ? "" : id + " covered by " + ((t=>t && (t.id || t.className || t.tagName))(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))); }).filter(Boolean), ids);
      const linkedBad = await clear(["showBack", "showAll"]);
      await p2.evaluate(()=>{ const a = document.activeElement; a && a.blur && a.blur(); }); await p2.keyboard.press("/"); await p2.waitForTimeout(100);
      await p2.keyboard.type("Extra initiative 5"); await p2.waitForTimeout(120); await p2.keyboard.press("Enter"); await p2.waitForTimeout(900);
      await p2.evaluate(()=>scrollTo(0, 0)); await p2.waitForTimeout(150);
      const visitBad = await clear(["backGo", "backKeep"]), panel = await p2.evaluate(()=>!!document.body.classList.contains("hasSel") && getComputedStyle($("#side")).position === "fixed");
      ok(`B16 ${vw}px ${scheme}: with the details panel floating, Back to where I was, Keep this view and Show all work are all clear of it`, panel && !linkedBad.length && !visitBad.length, JSON.stringify({panel, linkedBad, visitBad}));
      // The late-work warning and the hidden line stay clear of it too: no link or button in them, nor any line of one that wraps, runs under the panel
      await p2.evaluate(()=>{ linkedOff(); setHiddenQuiet(["gate"]); select("bar", "c3"); render(); scrollTo(0, 0); }); await p2.waitForTimeout(300);
      const warnBad = await p2.evaluate(()=>{ const side = $("#side").getBoundingClientRect(), els = [...document.querySelectorAll("#banners .banner.warn button, #banners .banner.warn b, #hiddenStrip button, #hiddenStrip b")].filter(e=>e.getClientRects().length);
        const under = r => r.right > side.left && r.left < side.right && r.bottom > side.top && r.top < side.bottom;
        return {n:els.length, warn:!!$("#banners .banner.warn"), hs:!$("#hiddenStrip").hidden, bad:els.filter(e=>[...e.getClientRects()].some(under)).map(e=>e.textContent.slice(0, 24))}; });
      ok(`B18 ${vw}px ${scheme}: with the details panel floating, the late-work warning and the hidden line are all clear of it`, warnBad.warn && warnBad.hs && warnBad.n > 3 && !warnBad.bad.length, JSON.stringify(warnBad));
      await p2.close(); }
    // Off the Timeline the details panel floats at any width: on a wide window in the List, the hidden line stays clear (the warning is only on the Timeline) of it too
    { const p3 = await b.newPage({viewport:{width:1500, height:900}}); p3.on("pageerror", e=>errs.push(String(e)));
      await p3.goto("file://" + HTML + "#ws=timeline"); await p3.waitForTimeout(250);
      const w = await p3.evaluate(FIX=>{ askWhoOnStart = ()=>{}; whoAmI = (x, cb)=>cb && cb(); stopAuto(); localStorage.clear(); S = normalize(JSON.parse(FIX), false); file.handle = null;
        goWs("list"); setHiddenQuiet(["gate"]); render(); select("bar", "c3"); render(); scrollTo(0, 0);
        const s = $("#side"), side = s.getBoundingClientRect(), els = [...document.querySelectorAll("#banners .banner.warn button, #banners .banner.warn b, #hiddenStrip button, #hiddenStrip b")].filter(e=>e.getClientRects().length);
        const under = r => r.right > side.left && r.left < side.right && r.bottom > side.top && r.top < side.bottom;
        return {floating:s.classList.contains("floating") && getComputedStyle(s).position === "fixed", n:els.length, bad:els.filter(e=>[...e.getClientRects()].some(under)).map(e=>e.textContent.slice(0, 24))}; }, FIX);
      ok("B19 1500px, the List: with the details panel floating, the hidden line is clear of it", w.floating && w.n > 0 && !w.bad.length, JSON.stringify(w));
      await p3.close(); }
    // A chart that draws late (a busy machine): Back keeps trying to put the scroll back for longer than a second
    { const p4 = await b.newPage({viewport:{width:1400, height:700}}); p4.on("pageerror", e=>errs.push(String(e)));
      await p4.goto("file://" + HTML + "#ws=timeline"); await p4.waitForTimeout(250);
      await p4.evaluate(FIX=>{ askWhoOnStart = ()=>{}; whoAmI = (x, cb)=>cb && cb(); stopAuto(); localStorage.clear(); S = normalize(JSON.parse(FIX), false); file.handle = null;
        for (let i = 0; i < 30; i++) S.bars.push({...clone(S.bars[0]), id:"bx" + i, label:"Extra initiative " + i, tasks:[], jira:"", epics:[]});
        goWs("timeline"); render(); select("bar", S.bars[1].id); }, FIX);
      await p4.waitForTimeout(450);
      await p4.evaluate(()=>{ const g = $("#gscroll"); g.scrollLeft = 300; g.scrollTop = 120; }); await p4.waitForTimeout(450);
      const s0 = await p4.evaluate(()=>[$("#gscroll").scrollLeft, $("#gscroll").scrollTop]);
      await p4.evaluate(()=>goWs("list")); await p4.waitForTimeout(450);
      await p4.evaluate(()=>{ const st = document.createElement("style"); st.id = "late"; st.textContent = "#gscroll *{display:none !important}"; document.head.append(st); });
      await p4.goBack(); await p4.waitForTimeout(1600);
      await p4.evaluate(()=>$("#late").remove());
      const t0 = Date.now(); let s1 = [0, 0];
      while (Date.now() - t0 < 2000){ s1 = await p4.evaluate(()=>{ const g = $("#gscroll"); return g ? [g.scrollLeft, g.scrollTop] : [0, 0]; }); if (near(s1[0], s0[0]) && near(s1[1], s0[1])) break; await p4.waitForTimeout(50); }
      ok("B20 Back onto a chart that draws 1.6s late: the chart is still scrolled where it was", s0[0] === 300 && s0[1] > 60 && near(s1[0], s0[0]) && near(s1[1], s0[1]), JSON.stringify([s0, s1]));
      // …and opening another item while it's still trying leaves that item's place alone
      await p4.evaluate(()=>goWs("list")); await p4.waitForTimeout(450);
      await p4.evaluate(()=>{ const st = document.createElement("style"); st.id = "late"; st.textContent = "#gscroll *{display:none !important}"; document.head.append(st); });
      await p4.goBack(); await p4.waitForTimeout(1200);
      await p4.evaluate(()=>goTo("bar", "bx28")); await p4.waitForTimeout(100);
      await p4.evaluate(()=>$("#late").remove()); await p4.waitForTimeout(900);
      const n1 = await p4.evaluate(()=>({at:[$("#gscroll").scrollLeft, $("#gscroll").scrollTop], sel:sel && sel.id}));
      ok("B21 opening another item while Back is still putting the chart back: the chart is not pulled back to the old place", n1.sel === "bx28" && !(near(n1.at[0], s0[0]) && near(n1.at[1], s0[1])), JSON.stringify({s0, n1}));
      await p4.close(); }
    // Back straight after opening an item (or J, or .), before the chart has scrolled to it: that scroll doesn't land afterwards
    { const p5 = await b.newPage({viewport:{width:1400, height:700}}); p5.on("pageerror", e=>errs.push(String(e)));
      await p5.clock.install({time:new Date("2026-10-28T12:00:00")});   // B24's . goes to the sprint we're in: one inside the sample plan
      await p5.goto("file://" + HTML + "#ws=timeline"); await p5.waitForTimeout(250);
      await p5.evaluate(FIX=>{ askWhoOnStart = ()=>{}; whoAmI = (x, cb)=>cb && cb(); stopAuto(); localStorage.clear(); S = normalize(JSON.parse(FIX), false); file.handle = null;
        for (let i = 0; i < 30; i++) S.bars.push({...clone(S.bars[0]), id:"bx" + i, label:"Extra initiative " + i, tasks:[], jira:"", epics:[]});
        goWs("timeline"); render(); select("bar", S.bars[1].id); }, FIX);
      await p5.waitForTimeout(450);
      // On a machine slow enough that Back runs before the scroll to what you opened: the timers that scroll are held 300ms,
      // Back runs, then they fire
      const slow = ([fn, ...args]) => p5.evaluate(([fn, args]) => { const st = window.setTimeout; window.setTimeout = (f, ms, ...x) => st(f, 300, ...x);
        try { window[fn](...args); } finally { window.setTimeout = st; } history.back(); }, [fn, args]);
      const late = async (label, act) => {
        await p5.evaluate(()=>{ goTo("bar", "bx28"); }); await p5.waitForTimeout(450);
        await p5.evaluate(()=>{ const g = $("#gscroll"); g.scrollLeft = 0; g.scrollTop = 0; }); await p5.waitForTimeout(450);
        await p5.evaluate(()=>select("bar", "bx3")); await p5.waitForTimeout(450);   // steps with the chart at the top, to go Back onto
        await p5.evaluate(()=>select("bar", "bx28")); await p5.waitForTimeout(450);
        const a0 = await p5.evaluate(()=>[$("#gscroll").scrollLeft, $("#gscroll").scrollTop]);
        await slow(act); await p5.waitForTimeout(1500);
        const a1 = await p5.evaluate(()=>({at:[$("#gscroll").scrollLeft, $("#gscroll").scrollTop], sel:sel && sel.id}));
        ok(label, near(a1.at[0], a0[0]) && near(a1.at[1], a0[1]), JSON.stringify({a0, a1})); };
      await late("B22 Back before the chart has scrolled to the item just opened: the chart stays where Back put it", ["goTo", "bar", "bx29"]);
      await late("B23 Back before J has scrolled to the next item: the chart stays where Back put it", ["stepItem", 1]);
      await late("B24 Back before . has scrolled to today: the chart stays where Back put it", ["jumpToday"]);
      await p5.close(); }
    ok("B17 no page errors on the narrow windows", !errs.length, errs.slice(0, 2).join(" | "));

  } catch(e){ ok("ran without throwing", false, String(e && e.stack || e).slice(0, 300)); }
  finally { await b.close(); }
  console.log(R.join("\n")); const f = R.filter(x=>x.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
