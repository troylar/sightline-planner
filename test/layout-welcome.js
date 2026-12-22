// The Timeline a new person sees, in a real browser (jsdom has no layout): the welcome and its buttons are inside the
// part of the chart on screen, and centered in it, at every window width, light and dark. run.sh runs it when Playwright
// is installed, and CI always does. By hand: node test/layout-welcome.js. No plan is loaded.
const path = require("path");
let pw; try { pw = require(process.env.PLAYWRIGHT || "playwright"); } catch(e){ console.log("FAIL  Playwright isn't installed. Run npm ci, then npx playwright install chromium (or set PLAYWRIGHT)."); console.log("\n0/1 passed"); process.exit(1); }
const HTML = process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html");
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x ? "  (" + x + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 90000).unref();
const where = () => { const w = document.querySelector(".welcome"), sc = document.querySelector("#gscroll"); if (!w || !sc) return null;
  const s = sc.getBoundingClientRect(), l = Math.max(0, s.left), r = Math.min(innerWidth, s.left + sc.clientWidth), parts = [...w.querySelectorAll("h2, .btn")].map(e=>e.getBoundingClientRect());
  const h = w.querySelector("h2").getBoundingClientRect(); return {n:parts.length, inside:parts.every(b=>b.width > 0 && b.left >= l - 1 && b.right <= r + 1 && b.top >= 0 && b.bottom <= innerHeight), off:Math.round((h.left + h.right) / 2 - (l + r) / 2), top:Math.round(h.top)}; };
(async()=>{
  const b = await pw.chromium.launch();
  try {
    const errs = [];
    for (const theme of ["light", "dark"]) for (const width of [600, 900, 1280, 1440, 1920, 2560]){
      const ctx = await b.newContext({viewport:{width, height:900}}), page = await ctx.newPage(); page.on("pageerror", e=>errs.push(String(e)));
      await page.addInitScript(t=>localStorage.setItem("timeline-planner-theme", t), theme); await page.goto("file://" + HTML + "#ws=timeline"); await page.waitForTimeout(250);
      const a = await page.evaluate(where);
      ok(`W1 ${theme} ${width}px: the welcome and its buttons are on screen, in the middle of the chart`, !!a && a.n >= 2 && a.inside && Math.abs(a.off) <= 24, JSON.stringify(a));
      if (width === 1440){ await page.setViewportSize({width:1000, height:900}); await page.waitForTimeout(500); const c = await page.evaluate(where);
        ok(`W2 ${theme}: …and still are after the window is made smaller`, !!c && c.inside && Math.abs(c.off) <= 24, JSON.stringify(c)); }
      await ctx.close();
    }
    ok("no page errors", !errs.length, errs.slice(0, 2).join(" | "));
  } catch(e){ ok("ran without throwing", false, String(e && e.stack || e).slice(0, 300)); }
  await b.close();
  console.log(R.join("\n")); const f = R.filter(r=>r.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
