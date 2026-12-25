// Decisions, Risks, Milestones, Gates, Team, List and Cards in a real browser: nothing runs off the side of a phone, names
// can be read, and a plan with a lot in it stays a few screens long. The plan here is invented.
const path = require("path");
let pw; try { pw = require(process.env.PLAYWRIGHT || "playwright"); } catch(e){ console.log("FAIL  Playwright isn't installed. Run npm ci, then npx playwright install chromium (or set PLAYWRIGHT)."); console.log("\n0/1 passed"); process.exit(1); }
const HTML = process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html");
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x ? "  (" + x + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 170000).unref();
const LONG = "Decide which payment provider the new checkout uses, who signs the contract and when it starts";
const make = big => { const k = big ? 10 : 1, rep = (n, fn) => Array.from({length:n}, (_, i)=>fn(i)), P = rep(4 * k, i=>({id:"p" + i, name:["Avery Stone","Blake Rivera","Casey Nguyen","Morgan Lee"][i % 4] + (i > 3 ? " " + i : ""), role:"Backend"}));
  return {meta:{title:"Sample", start:"2026-09-21", weeks:20, sprintWeeks:2, planId:"p-l", autoSchedule:false}, lanes:rep(8, i=>({id:"l" + i, name:"Workstream " + i})), people:P,
    bars:rep(40 * k, i=>({id:"b" + i, lane:"l" + i % 8, start:i % 9, span:4, label:"Item " + i, owners:["p" + i % 4], status:i % 3 ? "inprogress" : "done"})),
    decisions:rep(12 * k, i=>({id:"d" + i, text:LONG + " " + i, state:i % 3 ? "open" : "decided", owners:["p0"], due:"2026-11-1" + i % 9, item:""})), risks:rep(12 * k, i=>({id:"r" + i, sev:["high","med","low"][i % 3], text:LONG + " " + i, owners:["p1"], item:""})),
    milestones:rep(6 * k, i=>({id:"m" + i, what:"Milestone " + i, at:5 + i % 12, lane:"l0", status:["commit","gated","unconfirmed"][i % 3], owners:["p2"]})), gates:rep(3 * k, i=>({id:"g" + i, gate:"Security review " + i, date:"2026-11-20", owners:["p3"]})), holidays:[], sprints:[{id:"s0", name:"S0", weeks:20}]}; };
(async()=>{
  const b = await pw.chromium.launch(), errs = [];
  try {
    for (const [name, w, h, big, theme] of [["phone", 390, 844, false, "light"], ["phone, ten times", 390, 844, true, "dark"], ["desktop, ten times", 1440, 900, true, "light"]]){
      const p = await (await b.newContext({viewport:{width:w, height:h}})).newPage(); p.on("pageerror", e=>errs.push(String(e))); await p.clock.install({time:new Date("2026-10-15T12:00:00")});
      await p.addInitScript(t=>localStorage.setItem("timeline-planner-theme", t), theme); await p.goto("file://" + HTML); await p.waitForTimeout(250); await p.clock.runFor(300);
      await p.evaluate(t=>{ askWhoOnStart = ()=>{}; S = normalize(JSON.parse(t), false); resetHistory(); setMe("p0"); goWs("projects"); render(); }, JSON.stringify(make(big))); await p.clock.runFor(300);
      const at = () => p.evaluate(()=>({over:document.scrollingElement.scrollWidth - innerWidth, screens:document.scrollingElement.scrollHeight / innerHeight}));
      for (const tab of ["decisions", "risks", "milestones", "gates", "team"]){
        await p.evaluate(t=>{ UI.planTab = t; goWs("plan"); render(); }, tab); await p.clock.runFor(200); const m = await at();
        ok(`${name}: ${tab} stays inside the window`, m.over <= 0, String(m.over));
        if (tab === "team"){ if (w < 700){ const n = await p.evaluate(()=>Math.min(...[...document.querySelectorAll('#t-team .teamtbl input[aria-label="Name"], #t-team input[aria-label="Name"]')].map(e=>e.clientWidth))); ok(`${name}: every name has room to be read`, n >= 150, n + "px"); if (big) ok(`${name}: 40 people fit in ten screens`, m.screens <= 10, m.screens.toFixed(1)); } continue; }
        const first = p.locator(`#t-${tab} button.ezp`).first(); if (!(await first.count())){ ok(`${name}: ${tab} has lines to press`, false); continue; }
        await first.click(); await p.clock.runFor(200); const o = await at(), cut = await p.evaluate(()=>[...document.querySelectorAll(".planedit :is(input:not([type=date]),textarea,select)")].filter(e=>e.getClientRects().length && (e.getBoundingClientRect().right > innerWidth || e.clientWidth < 60)).length);
        ok(`${name}: an open ${tab} line and its fields fit`, o.over <= 0 && !cut && await p.locator(".planedit:visible").count() === 1, `${o.over}px, ${cut} cut`);
      }
      await p.evaluate(()=>{ sel = null; goWs("list"); render(); }); await p.clock.runFor(200); const l = await at();
      ok(`${name}: the List stays inside the window`, l.over <= 0, l.over + "px"); if (big) ok(`${name}: 400 items take a few screens`, l.screens <= (w < 700 ? 12 : 6), l.screens.toFixed(1));
      if (w < 700){
        const cut = sel => p.evaluate(q=>{ const t = document.querySelector(q); if (!t) return q + " isn't there"; const c = [...t.querySelectorAll("tbody :is(td,th)")].filter(e=>e.getClientRects().length); let box = t.parentElement;
          return (c.length ? "" : "no cells") + c.filter(e=>e.getBoundingClientRect().right > innerWidth + 1).length + " cut, " + (box.scrollWidth - box.clientWidth) + " sideways, " + Math.min(...c.map(e=>parseFloat(getComputedStyle(e).fontSize))) + "px"; }, sel);
        const good = s => /^0 cut, (0|-\d+) sideways, (1[4-9]|2\d)px$/.test(s);
        await p.evaluate(()=>{ S.meetings = Array.from({length:6}, (_, i)=>({id:"mt" + i, title:"Meeting about something " + i, date:"2026-10-20", time:"09:30", end:"10:00", attendees:["p0", "p1", "p2"], recur:{freq:"weekly", every:1}})); S.bars.forEach(x=>{ x.effort = {low:1, likely:2, high:4}; }); S.lanes.forEach((l, i)=>{ l.members = ["p" + i % 4]; }); S = normalize(S, false); goWs("list"); render(); }); await p.clock.runFor(200);
        const a = await cut("#listTable"); ok(`${name}: every column of Every task can be read without going sideways`, good(a), a);
        await p.evaluate(()=>goPart("set-meetings")); await p.clock.runFor(200); const c = await cut("#t-meetings table"); ok(`${name}: ...and Meetings`, good(c), c);
        await p.evaluate(()=>goPart("cap-forecast")); await p.clock.runFor(200); const f = await cut("#fcItems"), g = await cut("#fcLoad"); ok(`${name}: ...and the Forecast's two tables`, good(f) && good(g), f + " | " + g);
      }
    }
    ok("no page errors", !errs.length, errs.slice(0, 3).join(" | "));
  } catch(e){ ok("no crash", false, String(e && e.stack || e).slice(0, 300)); }
  await b.close(); console.log(R.join("\n")); const f = R.filter(x=>x.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
