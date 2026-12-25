// For you and Share in a real browser: nothing runs off the side of a phone, every word is 15px or more, buttons are big enough
// to press, and both draw quickly with 400 projects. The plan here is invented.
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
      const plan = make(n); plan.decisions = [{id:"d1", text:"Which provider do we use for every payment page in every country we sell in, and who tells the customers who picked the other one?", owners:["p0"], decider:"p0", due:"2026-10-14", state:"open", item:"b1"}]; plan.own = Array.from({length:12}, (_, i)=>({id:"o" + i, text:"Something I said I'd do for team number " + i, owner:"p0"}));
      await p.evaluate(t=>{ askWhoOnStart = ()=>{}; S = normalize(JSON.parse(t), false); resetHistory(); setMe("p0"); UI.todayScope = "team"; goWs("foryou"); render(); }, JSON.stringify(plan));
      const look = id => p.evaluate(id=>{ const out = {over:document.scrollingElement.scrollWidth - innerWidth, tiny:[], off:[], small:[]};
        for (const x of document.querySelectorAll(id + " *")){ const r = x.getBoundingClientRect(); if (!r.width || !r.height) continue; const c = getComputedStyle(x), nm = (x.id || String(x.className)) + " " + (x.textContent || "").slice(0, 20);
          if ([...x.childNodes].some(k=>k.nodeType === 3 && k.data.trim()) && parseFloat(c.fontSize) < 15) out.tiny.push(nm); if (r.right > innerWidth + 1) out.off.push(nm); if (x.matches("button,textarea,a[href]") && r.height < 24 || x.matches(".fyq button:not(.ezlink)") && r.height < 40) out.small.push(nm); } return out; }, id);
      const fits = (what, m) => ok(`${name}: ${what} fits, and every word is 15px or more`, m.over <= 0 && !m.off.length && !m.tiny.length && !m.small.length, [m.over, m.off[0], m.tiny[0], m.small[0]].join(" "));
      let bad = null, seen = 0; for (; seen < 12; seen++){ const m = await look("#foryouWs"); if (m.over > 0 || m.off.length || m.tiny.length || m.small.length){ bad = m; break; } if (!await p.evaluate(()=>{ const x = [...document.querySelectorAll(".fyq button")].find(x=>["Not now", "Yes, we're ready", "Yes, still"].includes(x.textContent)) || document.querySelector("#fyMore"); if (x) x.click(); return !!x; })) break; }
      fits(`every question (${seen})`, bad || await look("#foryouWs"));
      const fast = k => p.evaluate(k=>{ goWs(k); const xs = []; for (let i = 0; i < 5; i++){ fyMemo = null; const t = performance.now(); render(); document.body.offsetHeight; xs.push(performance.now() - t); } return Math.round(xs.sort((a, b)=>a - b)[2]); }, k);
      if (n > 50) for (const k of ["foryou", "share"]){ const ms = await fast(k); ok(`${name}: ${k} draws quickly`, ms < 500, ms + " ms"); }
      for (const k of ["team", "leaders", "customers"]){ await p.evaluate(k=>{ goWs("share"); shSet(k); document.querySelectorAll("[data-shpick]").forEach((x, i)=>{ if (i < 3) document.querySelectorAll("[data-shpick]")[i].click(); }); }, k); await p.locator(".shl").first().click(); fits(`the update for ${k}, with a line open,`, await look("#shareWs")); await p.keyboard.press("Escape"); ok(`${name}: Esc closes the line (${k})`, await p.locator("#shIn").count() === 0 && await p.evaluate(()=>document.activeElement.matches(".shl"))); }
      await p.evaluate(()=>shSet("team")); const ink = await p.evaluate(()=>{ const c = document.querySelector("#shPic"); if (!c) return -1; const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, s = new Set(); for (let i = 0; i < d.length; i += 404) s.add(d[i] + "," + d[i + 1]); return s.size; }); ok(`${name}: the picture is drawn`, ink > 4, ink);
      await p.close();
    }
    ok("no page errors", !errs.length, errs.slice(0, 3).join(" | "));
  } catch(e){ ok("no crash", false, String(e && e.stack || e).slice(0, 300)); }
  await b.close(); console.log(R.join("\n")); const f = R.filter(x=>x.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
