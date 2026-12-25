// The plan in a real browser: nothing runs off the side of a phone, every word is 15px or more, a full plan stays a few screens
// long and draws quickly, and dragging a bar tries the move without changing the plan. The plan here is invented.
const path = require("path");
let pw; try { pw = require(process.env.PLAYWRIGHT || "playwright"); } catch(e){ console.log("FAIL  Playwright isn't installed. Run npm ci, then npx playwright install chromium (or set PLAYWRIGHT)."); console.log("\n0/1 passed"); process.exit(1); }
const HTML = process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html");
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x ? "  (" + x + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 170000).unref();
const make = n => ({meta:{title:"Sample", start:"2026-09-21", weeks:40, sprintWeeks:2, planId:"p-t"}, lanes:Array.from({length:n > 50 ? 24 : 4}, (_, i)=>({id:"l" + i, name:["Search and discovery","Billing","Mobile app","Sign-in and accounts"][i % 4] + (i > 3 ? " " + i : "")})),
  people:Array.from({length:n > 50 ? 60 : 4}, (_, i)=>({id:"p" + i, name:["Avery Stone","Blake Rivera","Casey Nguyen","Morgan Lee"][i % 4] + (i > 3 ? " " + i : "")})), holidays:[{date:"2026-10-28", name:"Founders Day"}], gates:[], decisions:[], risks:[], sprints:[{id:"s0", name:"S0", weeks:40}],
  bars:Array.from({length:n}, (_, i)=>({id:"b" + i, lane:"l" + i % (n > 50 ? 24 : 4), start:2 + i % 6, span:3 + i % 5, label:(i % 3 ? "Item " : "Move every customer to the new checkout and payment page ") + i, owners:["p" + i % 4], status:i % 3 ? "inprogress" : "notstarted", dependsOn:i === 7 ? ["b1"] : []})),
  milestones:Array.from({length:8}, (_, i)=>({id:"m" + i, what:"Everyone can use release number " + i, at:4 + i % 5, lane:"l0", status:"commit", owners:["p2"]}))});
(async()=>{
  const b = await pw.chromium.launch(), errs = [];
  try {
    for (const [name, w, h, n, theme] of [["phone", 375, 812, 12, "light"], ["phone, 400 projects", 375, 812, 400, "dark"], ["desktop", 1366, 860, 12, "dark"], ["desktop, 400 projects", 1366, 860, 400, "light"]]){
      const p = await (await b.newContext({viewport:{width:w, height:h}})).newPage(); p.on("pageerror", e=>errs.push(String(e))); await p.clock.setFixedTime(new Date("2026-10-15T12:00:00"));
      await p.addInitScript(t=>localStorage.setItem("timeline-planner-theme", t), theme); await p.goto("file://" + HTML); await p.waitForTimeout(400);
      await p.evaluate(t=>{ askWhoOnStart = ()=>{}; S = normalize(JSON.parse(t), false); resetHistory(); setMe("p0"); goWs("theplan"); render(); }, JSON.stringify(make(n)));
      const look = () => p.evaluate(()=>{ const out = {over:document.scrollingElement.scrollWidth - innerWidth, screens:document.scrollingElement.scrollHeight / innerHeight, tiny:[], off:[], small:[]};
        for (const x of document.querySelectorAll("#theplanWs *")){ const r = x.getBoundingClientRect(); if (!r.width || !r.height) continue; const c = getComputedStyle(x), nm = (x.id || String(x.className)) + " " + (x.textContent || "").slice(0, 20);
          if ([...x.childNodes].some(k=>k.nodeType === 3 && k.data.trim()) && parseFloat(c.fontSize) < 15) out.tiny.push(nm); if (r.right > innerWidth + 1) out.off.push(nm); if (x.matches("button,input,select,a[href]") && r.height < 24) out.small.push(nm); } return out; });
      for (const by of ["team", "person", "date"]){ await p.evaluate(k=>tpSetBy(k), by); const m = await look(); ok(`${name}: by ${by} fits, and every word is 15px or more`, m.over <= 0 && !m.off.length && !m.tiny.length && !m.small.length, [m.over, m.off[0], m.tiny[0], m.small[0]].filter(Boolean).join(" | "));
        if (n > 50) ok(`${name}: by ${by} is a few screens`, m.screens <= (w < 700 ? 6 : 3), m.screens.toFixed(1)); }
      await p.evaluate(()=>{ tpSetBy("team"); }); if (n > 50){ await p.locator(".tpgh button").first().click(); const ms = await p.evaluate(()=>{ const xs = []; for (let i = 0; i < 5; i++){ const t = performance.now(); render(); document.body.offsetHeight; xs.push(performance.now() - t); } return xs.sort((a, c)=>a - c)[2]; }); ok(`${name}: a draw takes under a third of a second`, ms < 333, Math.round(ms) + " ms"); }
      await p.locator(".tprow .tpnm").first().click(); const o = await look(), cd = await p.locator("#tpCard").boundingBox(); ok(`${name}: an open project fits`, o.over <= 0 && !o.tiny.length && cd.x >= 0 && cd.x + cd.width <= w + 1, `${cd.x} ${cd.width} ${o.tiny[0] || ""}`);
      for (const k of ["who", "start", "status", "after", "lane"]){ await p.locator(`[data-tpw="${k}"]`).click(); const e = await look(); if (e.over > 0 || e.off.length || e.tiny.length) ok(`${name}: changing ${k} fits`, false, [e.over, e.off[0], e.tiny[0]].join(" | ")); }
      await p.locator("#tpCardX").click();
      if (n < 50){ const bar = p.locator('[data-tpbar="b1"]'); await bar.evaluate(e=>e.scrollIntoView({block:"center"})); const r = await bar.boundingBox(), before = await p.evaluate(()=>JSON.stringify(S.bars)), x = r.x + Math.min(r.width / 2, 40), y = r.y + r.height / 2;
        await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 30, y, {steps:3}); await p.mouse.move(x + 60, y, {steps:3}); const tip = await p.locator(".tptip").textContent(); await p.mouse.up();
        const said = await p.locator(".tpkeep").textContent(), same = await p.evaluate(t=>JSON.stringify(S.bars) === t, before), kb = await p.locator("#tpKeep").boundingBox(); ok(`${name}: a drag says where it lands, and only tries it`, /^Starts /.test(tip) && /would run/.test(said) && same, `${tip} | ${said}`);
        ok(`${name}: Keep it is on screen and easy to press`, kb.y + kb.height <= h && kb.height >= 40, `${kb.y} ${kb.height}`); await p.locator("#tpKeep").click(); await p.waitForFunction(()=>!!tpKept); ok(`${name}: and keeps it`, await p.evaluate(t=>JSON.stringify(S.bars) !== t, before)); }
      await p.close();
    }
    ok("no page errors", !errs.length, errs.slice(0, 3).join(" | "));
  } catch(e){ ok("no crash", false, String(e && e.stack || e).slice(0, 300)); }
  await b.close(); console.log(R.join("\n")); const f = R.filter(x=>x.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
