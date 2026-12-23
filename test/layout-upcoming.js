// The simple pages in a real browser (jsdom has no layout): nothing runs off the side at any width, items in a row never
// overlap, names stay inside their bars, the menu and the page's top line fit, the Ask bar doesn't cover what you picked,
// and text is readable against its background, light and dark. run.sh runs it when Playwright is installed, and CI always
// does. By hand: node test/layout-upcoming.js. The plan is small and invented, dated around today.
const path = require("path");
let pw; try { pw = require(process.env.PLAYWRIGHT || "playwright"); } catch(e){ console.log("FAIL  Playwright isn't installed. Run npm ci, then npx playwright install chromium (or set PLAYWRIGHT)."); console.log("\n0/1 passed"); process.exit(1); }
const HTML = process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html");
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x ? "  (" + x + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 170000).unref();
const now = new Date(), DAY = 864e5, mon = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())); mon.setUTCDate(mon.getUTCDate() - (mon.getUTCDay() + 6) % 7);
const day = n => new Date(+mon + n * DAY).toISOString().slice(0, 10), names = ["Search relevance", "Single sign-on for every customer workspace", "Usage dashboard", "Billing", "Release readiness and the long list that goes with it", "API v2", "Import", "Export", "Audit log", "Alerts"];
const plan = sprints => ({meta:{title:"Sample", start:day(-14), weeks:14, sprintWeeks:2, firstSprint:0, planId:"p-lay"}, lanes:[{id:"l1", name:"Search"}],
  people:["Avery Stone","Blake Rivera","Casey Nguyen","Morgan Lee"].map((name, i)=>({id:"p" + i, name, role:"Engineer", off:[{from:day(2 + i * 6), to:day(4 + i * 7)}]})),
  holidays:[{date:day(3), name:"Founders Day"},{date:day(9), name:"Company day off"},{date:day(25), name:"Spring break"}],
  bars:names.map((label, i)=>({id:"b" + i, lane:"l1", start:i % 5, span:.6 + i % 4 * 1.7, label, owners:["p" + i % 4], status:"inprogress", kind:"work", ...(i === 1 ? {blocked:{reason:"waiting on a test account", since:day(-3)}} : {})})),
  milestones:[2.3,2.5,4.4,6.8].map((at, i)=>({id:"m" + i, what:["Search goes live","Beta opens to everyone","Pricing page","Launch"][i], lane:"l1", at, status:"commit"})), gates:[], decisions:[], risks:[],
  sprints:[0,1,2,3,4,5,6].map(i=>({id:"s" + i, name:sprints ? "Sprint " + (40 + i) : "S" + i, weeks:2, goal:""})), meetings:[{id:"mt", title:"Standup", date:day(-14), time:"09:30", end:"09:45", recur:{freq:"daily", weekdays:true, every:1}}, {id:"m2", title:"Demo day", date:day(4), time:"14:00", end:"15:00", recur:{freq:"weekly", every:1}}]});
const look = () => { const de = document.documentElement, W = de.clientWidth, box = e => e.getBoundingClientRect(), vis = e => { const r = box(e); return r.width > 0 && r.height > 0; };
  const tracks = [...document.querySelectorAll("#ezTl .t")], hits = [], out = [], cut = [];
  tracks.forEach(t=>{ const T = box(t), xs = [...t.querySelectorAll(".ezit")].map(e=>({e, r:box(e)}));
    xs.forEach(({e, r})=>{ if (r.left < T.left - 1 || r.right > W + 1) out.push(e.textContent); const lb = e.querySelector(".lb"), l = lb && box(lb); if (e.classList.contains("full") && l.right > r.right + 1) cut.push(e.textContent); });
    xs.forEach((a, i)=>xs.slice(i + 1).forEach(b=>{ if (a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1) hits.push(a.e.textContent + " / " + b.e.textContent); })); });
  // small targets, and text too close in color to what's behind it
  const root = document.querySelector("#ws-" + UI.ws), small = [...root.querySelectorAll("button, input")].filter(vis).filter(e=>box(e).height < 24 || (box(e).width < 12)).map(e=>e.textContent || e.id);
  const rgb = s => (s.match(/[\d.]+/g) || []).map(Number), lum = c => { const f = c.slice(0, 3).map(v=>{ v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126*f[0] + .7152*f[1] + .0722*f[2]; };
  const bgOf = e => { for (let x = e; x; x = x.parentElement){ const c = rgb(getComputedStyle(x).backgroundColor); if (c.length === 3 || c[3] === 1) return c; } return [255,255,255]; };
  const faint = [...document.querySelectorAll(`#ws-${UI.ws} *, .top *`)].filter(e=>vis(e) && !e.disabled && [...e.childNodes].some(n=>n.nodeType === 3 && n.data.trim())).filter(e=>{ const a = lum(rgb(getComputedStyle(e).color)), b = lum(bgOf(e)); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05) < 4.4; }).map(e=>e.textContent.slice(0, 30));
  return {side:de.scrollWidth - W, hits, out, cut, small, faint, h1:!!root.querySelector("h1") && box(root.querySelector("h1")).right <= W + 1, nav:[...document.querySelectorAll("#ezNav button")].filter(b=>vis(b) && box(b).right <= W + 1).length, rows:tracks.length, font:document.fonts.check('700 20px "Rethink Sans"')}; };
(async()=>{
  const b = await pw.chromium.launch();
  try {
    const errs = [];
    for (const theme of ["light", "dark"]) for (const width of [390, 768, 1024, 1440, 2560]){
      const ctx = await b.newContext({viewport:{width, height:900}, reducedMotion:"reduce"}), page = await ctx.newPage(); page.on("pageerror", e=>errs.push(String(e))); page.on("console", m=>{ if (m.type() === "error") errs.push(m.text()); });
      await page.addInitScript(t=>localStorage.setItem("timeline-planner-theme", t), theme); await page.goto("file://" + HTML); await page.waitForTimeout(250);
      const w = await page.evaluate(()=>{ const xs = [...document.querySelectorAll("#ezOpenPlan, #ezNewPlan, #ezLocal")].map(e=>e.getBoundingClientRect()); return {n:xs.length, inside:xs.every(r=>r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight)}; });
      ok(`L1 ${theme} ${width}px: a first open shows its ways to start, on screen`, w.n === 3 && w.inside, JSON.stringify(w));
      for (const sp of [true, false]){
        await page.evaluate(p=>{ askWhoOnStart = ()=>{}; stopAuto(); S = normalize(p, false); sel = null; goWs("upcoming"); render(); }, plan(sp)); await page.waitForTimeout(150);
        const a = await page.evaluate(look); ok(`L2 ${theme} ${width}px ${sp ? "with" : "without"} sprints: every item is on screen, and none overlap or spill out of their bar`, a.rows > 4 && a.side <= 0 && !a.hits.length && !a.out.length && !a.cut.length && a.h1 && a.nav === 4 && a.font, JSON.stringify(a)); }
      for (const ws of ["upcoming", "projects", "team", "more"]){ await page.evaluate(k=>{ goWs(k); }, ws); await page.waitForTimeout(80); const a = await page.evaluate(look);
        ok(`L3 ${theme} ${width}px ${ws}: nothing runs off the side, and its text can be read and its buttons hit`, a.side <= 0 && a.h1 && a.nav === 4 && !a.faint.length && !a.small.length, JSON.stringify({side:a.side, faint:a.faint, small:a.small, h1:a.h1, nav:a.nav})); }
      await page.evaluate(()=>{ goWs("upcoming"); window.scrollTo(0, 0); }); await page.locator("#ezTl .ezit.look").first().click(); await page.waitForTimeout(150);
      const c = await page.evaluate(()=>{ const i = document.querySelector(".ezitem").getBoundingClientRect(), k = document.querySelector(".ezask"), a = k.getBoundingClientRect(), stuck = getComputedStyle(k).position === "sticky"; return {top:Math.round(i.top), bottom:Math.round(i.bottom), limit:Math.round(stuck ? Math.min(a.top, innerHeight) : innerHeight)}; });
      ok(`L4 ${theme} ${width}px: what you pick opens in full view, clear of the Ask bar`, c.top >= 0 && c.bottom <= c.limit + 1, JSON.stringify(c));
      if (width === 1440){ // ten times the projects: the keyboard never lands behind the Ask bar, and a finished bar's held name keeps its color
        await page.evaluate(p=>{ const one = p.bars[0]; p.bars = Array.from({length:60}, (_, i)=>({...one, id:"k" + i, label:"Project " + i, start:0, span:i % 3 ? 9 : 6, status:i % 3 ? "inprogress" : "done"})); S = normalize(p, false); sel = null; goWs("projects"); render(); window.scrollTo(0, 0); }, plan(true)); await page.waitForTimeout(100);
        const hid = []; for (let i = 0; i < 60; i++){ await page.keyboard.press("Tab"); const n = await page.evaluate(()=>{ const e = document.activeElement, a = document.querySelector("#ws-projects .ezask"), r = e.getBoundingClientRect(), k = a.getBoundingClientRect(); return !a.contains(e) && e.closest("#ws-projects") && r.bottom > k.top + 1 ? e.textContent.slice(0, 30) : ""; }); if (n) hid.push(n); }
        ok(`L5 ${theme}: what the keyboard reaches is never behind the Ask bar`, !hid.length, hid.join(" | "));
        const w = await page.evaluate(async()=>{ goWs("timeline"); await new Promise(r=>setTimeout(r, 300)); const g = document.querySelector(".gscroll"); g.scrollLeft = 260; await new Promise(r=>setTimeout(r, 300)); const xs = [...document.querySelectorAll(".bar.st-done.pinl > .bin")]; return {n:xs.length, over:xs.filter(e=>getComputedStyle(e).zIndex === "1").length}; });
        ok(`L6 ${theme}: a finished bar's name held at the edge is drawn over the bar's wash`, w.n > 0 && w.over === w.n, JSON.stringify(w)); }
      await ctx.close();
    }
    ok("no page errors, and nothing the page's own rules block", !errs.length, errs.slice(0, 2).join(" | "));
  } catch(e){ ok("ran without throwing", false, String(e && e.stack || e).slice(0, 300)); }
  await b.close();
  console.log(R.join("\n")); const f = R.filter(r=>r.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
