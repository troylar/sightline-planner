// The small dialogs and the panel's first click in a real browser (jsdom has no layout and doesn't move focus on a press).
// A field keeps the click that leaves another one, letters typed after it go in that field, and each dialog fits a phone.
// run.sh runs it when Playwright is installed, and CI always does. The plan is small and invented.
const path = require("path");
let pw; try { pw = require(process.env.PLAYWRIGHT || "playwright"); } catch(e){ console.log("FAIL  Playwright isn't installed. Run npm ci, then npx playwright install chromium (or set PLAYWRIGHT)."); console.log("\n0/1 passed"); process.exit(1); }
const HTML = process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html");
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x ? "  (" + x + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 170000).unref();
const LONG = "Single sign-on for every customer workspace and the long list of things that goes with it";
const plan = {meta:{title:"Sample", start:"2026-09-21", weeks:12, sprintWeeks:2, planId:"p-q", autoSchedule:false}, lanes:Array.from({length:12}, (_, i)=>({id:"l" + i, name:"Workstream " + i})),
  people:["Avery Stone","Blake Rivera","Casey Nguyen","Morgan Lee"].map((name, i)=>({id:"p" + i, name})), bars:Array.from({length:40}, (_, i)=>({id:"b" + i, lane:"l" + i % 12, start:i ? 1 : 0, span:3, label:i % 2 ? LONG + " " + i : "Item " + i, ...(i ? {dependsOn:["b0"]} : {})})),
  milestones:[], gates:[], holidays:[], sprints:[{id:"s0", name:"S0", weeks:12}]};
(async()=>{
  const b = await pw.chromium.launch(), errs = [];
  const open = async (width, height, theme) => { const ctx = await b.newContext({viewport:{width, height}}), p = await ctx.newPage(); p.on("pageerror", e=>errs.push(String(e))); await p.clock.install({time:new Date("2026-10-15T12:00:00")});
    await p.addInitScript(t=>localStorage.setItem("timeline-planner-theme", t), theme || "light"); await p.goto("file://" + HTML); await p.waitForTimeout(250); await p.clock.runFor(300); await p.evaluate(t=>{ askWhoOnStart = ()=>{}; S = normalize(JSON.parse(t), false); resetHistory(); setMe("p0"); goWs("projects"); render(); }, JSON.stringify(plan)); await p.clock.runFor(400); return p; };
  try {
    const add = async (p, t) => { if (await p.locator("#addBtn").isVisible()) await p.locator("#addBtn").click(); else { await p.evaluate(()=>goWs("more")); await p.locator("#ph-addBtn").click(); }      // a phone keeps Add under More
      await p.locator("#addMenu button", {hasText:t}).first().click(); await p.clock.runFor(200); };
    const press = async (p, q, at) => { const e = p.locator(q); await e.scrollIntoViewIfNeeded(); const r = await e.boundingBox(); await p.mouse.move(r.x + (at ? at.x : r.width / 3), r.y + (at ? at.y : r.height / 2)); await p.mouse.down(); await p.clock.runFor(60); await p.mouse.up(); await p.clock.runFor(200); };
    const on = p => p.evaluate(()=>[document.activeElement.id || document.activeElement.tagName, document.activeElement.value || ""].join("|"));
    const p = await open(1440, 1100); await p.evaluate(()=>{ openTimeline("chart"); }); await p.clock.runFor(400); await add(p, "Initiative"); await p.clock.runFor(300);
    await p.keyboard.type("Trial project"); await press(p, "#f-owner"); await p.keyboard.type("Blake"); await p.clock.runFor(200);
    ok("F1 after typing a title, the first click on Owner is kept and gets what you type", await on(p) === "f-owner|Blake", await on(p));
    ok("F2 …and the title is kept", await p.evaluate(()=>S.bars.at(-1).label) === "Trial project");
    await p.keyboard.press("Enter"); await p.clock.runFor(200); await p.evaluate(()=>{ document.querySelectorAll("#side details").forEach(d=>{ d.open = true; }); });
    await press(p, "#f-span"); await p.keyboard.press("ControlOrMeta+A"); await p.keyboard.type("4"); await press(p, "#f-start"); ok("F3 a changed number is kept too, and so is the click after it", await p.evaluate(()=>S.bars.at(-1).span) === 4 && (await on(p)).startsWith("f-start|"), await on(p));
    await press(p, "#side .sidehead", {x:3, y:3}); await p.keyboard.type("b"); ok("F4 after a press on an empty part of the panel, a letter isn't a shortcut", !(await on(p)).startsWith("q-breason"), await on(p));
    await p.evaluate(()=>select("bar", "b2")); await p.clock.runFor(200); await press(p, '#gantt [data-key="bar:b3"]'); await p.keyboard.press("b"); await p.clock.runFor(100); ok("F5 after pressing an item on the chart, the letter shortcuts work", (await on(p)).startsWith("q-breason"), await on(p));
    for (const [w, h, theme] of [[1440, 900, "light"], [390, 844, "dark"], [320, 640, "light"]]){
      const q = await open(w, h, theme), fits = id => q.evaluate(id=>{ const d = document.querySelector(id), r = d.getBoundingClientRect(), vis = e=>e.getBoundingClientRect().width > 0;
        return {in:r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, side:d.scrollWidth - d.clientWidth, small:[...d.querySelectorAll(".sdbtn,.sdfield>input,select,textarea,.opick")].filter(vis).filter(e=>e.getBoundingClientRect().height < 44).map(e=>e.id || e.textContent),
          tiny:[...d.querySelectorAll("*")].filter(e=>vis(e) && !e.matches(".ini") && [...e.childNodes].some(n=>n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14).map(e=>e.textContent.slice(0, 20))}; }, id);
      const good = f => f.in && f.side <= 0 && !f.small.length && !f.tiny.length;
      await add(q, "Project"); await q.locator("#np-owner").click(); await q.clock.runFor(200); let f = await fits("#dlgProject"); ok(`D1 ${w}px ${theme}: the new project form fits`, good(f), JSON.stringify(f));
      await q.keyboard.press("Escape"); ok(`D2 ${w}px: Esc closes the names first, not the form`, await q.locator("#dlgProject").count() === 1); await q.keyboard.press("Escape"); const shut = await q.locator("#dlgProject").waitFor({state:"detached", timeout:3000}).then(()=>true, ()=>false); ok(`D3 ${w}px: …then the form, adding nothing`, shut && await q.evaluate(()=>S.bars.length) === 40);
      await add(q, "Holiday"); f = await fits("#dlgHoliday"); ok(`D4 ${w}px ${theme}: the holiday form fits`, good(f), JSON.stringify(f)); await q.keyboard.press("Escape");
      await q.evaluate(()=>openSetup()); f = await fits("#dlgSetup"); ok(`D5 ${w}px ${theme}: the setup steps fit`, good(f), JSON.stringify(f)); await q.keyboard.press("Escape");
      await q.evaluate(()=>openMoveReview()); await q.locator("#moveAll").click(); f = await fits("#dlgMove"); ok(`D6 ${w}px ${theme}: the review fits with every item and long names`, good(f), JSON.stringify(f));
    }
    ok("E1 no page errors", !errs.length, errs.join(" | "));
  } catch(e){ ok("the browser run finished", false, String(e && e.stack || e).slice(0, 400)); }
  await b.close(); console.log(R.join("\n")); const f = R.filter(x=>x.startsWith("FAIL")).length;
  console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
