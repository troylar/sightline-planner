// The parts shared with the sister tools, in a real browser: every page's header and second menu fit a 375px phone, every
// button is one of the family, windows and panels close with the same round button, a row's remove button is quiet and on
// its row's middle, and Find opens in the middle.
// Fails on 1.214.0. Ten times the usual work, with long names. Invented plans.
const path = require("path");
let pw; try { pw = require(process.env.PLAYWRIGHT || "playwright"); } catch(e){ console.log("FAIL  Playwright isn't installed. Run npm ci, then npx playwright install chromium (or set PLAYWRIGHT)."); console.log("\n0/1 passed"); process.exit(1); }
const HTML = process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html");
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x !== "" ? "  (" + String(x).slice(0, 400) + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 280000).unref();

const WHO = ["Avery Stone-Harrington Featherington", "Blake Rivera", "Casey Nguyen", "Morgan Lee"];
const make = () => ({meta:{title:"A sample plan with a very long name for every team in every country we work in", start:"2026-09-21", weeks:40, sprintWeeks:2, planId:"p-t"},
  lanes:Array.from({length:12}, (_, i)=>({id:"l" + i, name:["Search and discovery for partner organizations and resellers","Billing","Mobile app","Sign-in and accounts"][i % 4] + (i > 3 ? " " + i : "")})),
  people:Array.from({length:40}, (_, i)=>({id:"p" + i, name:WHO[i % 4] + (i > 3 ? " " + i : ""), off:i % 5 ? [] : [{from:"2026-10-19", to:"2026-10-23"}]})),
  bars:Array.from({length:120}, (_, i)=>({id:"b" + i, lane:"l" + i % 12, start:i % 8, span:2 + i % 5, label:(i % 3 ? "Item " : "Move every customer to the new checkout and payment page ") + i, owners:["p" + i % 40], status:["notstarted","inprogress","done"][i % 3], kind:"work", ...(i % 9 === 4 ? {dependsOn:["b" + (i - 1)]} : {})})),
  milestones:[{id:"m1", what:"Everyone can pay with saved cards in every country we sell in", at:5.5, lane:"l1", status:"commit"}],
  meetings:[{id:"mt1", title:"Daily standup", lane:"l0", start:"2026-09-21", repeat:{freq:"weekly", days:[1,3]}, skip:["2026-09-23"]}],
  decisions:[{id:"d1", text:"Which provider do we use for every payment page in every country we sell in?", owners:["p0"], decider:"p0", due:"2026-10-12", state:"open", item:"b1"}],
  gates:[], risks:[{id:"r1", text:"The provider may not be ready in time", owners:["p1"], state:"open", level:"high"}]});

// every place a page can be reached from the menu
const PARTS = ["boards","theplan","foryou","more","share","upcoming","projects","tab-list","team","cap-load","cap-forecast","set-team","tab-today","tab-standup","work-cards","work-sort","work-add","work-proposals","tab-timeline","delivery-milestones","delivery-gates","delivery-decisions","delivery-only-decisions","delivery-risks","set-calendar","set-days","set-meetings","set-types","delivery-status","tab-roadmap","updates-notes","delivery-activity","delivery-changes","delivery-snapshots","set-home","set-details","set-tags","set-cards","set-guide","set-jira"];
// windows and panels, with what closes each
const WINDOWS = [["Help", "openHelp()"], ["What's new", "document.getElementById('whatsNew').click()"], ["Jira status", "document.getElementById('dlgJira').showModal()"], ["Find", "openFind()"],
  ["the recap", "openRecap()"], ["release notes for customers", "openCustomerNotes()"], ["Dailies", "openActivity()"], ["planning skills", "openPlanningSkills()"],
  ["the side menu", "goPart('tab-today'); showNav(true)"], ["a project's details", "goWs('theplan'); tpPick('b1')"], ["an item's details", "openTimeline('chart'); select('bar', 'b1')"]];

// One family: 22px corners, solid or a 2px outline, 44px to press. Pictures, rows and menus you press are not buttons in
// this sense, and neither is the full chart, which this change leaves alone. Two kinds are circles of 44px: CLOSE, the
// outlined button that closes a window or panel, and ROWX, the quiet one that removes (or moves) one row of a table or
// list: no outline until the pointer or the keyboard is on it.
const FAMILY = ".btn,.ezbtn,.sdbtn,.seg button,.tpseg button,.qchip,.tchip,.rn-chip,.qst,.qopen,.fyans", LINKS = ".linkish,.ezlink", CLOSE = ".winx", ROWX = ".x";
const NOT_BUTTONS = "#ezNav button,.menu button:not(.winx),.top .tools button,.top .chip,#addMenu button,#helpNav button,li > button,.bdrib,.bdwk,.bdrib *,.bdwk *,.bdwho *,.bdcard,.bdlook,.bdrow,.bdttl,.bdtab,.late,.now,.dial,.ezit,.ezp,.tpnm,.tplook,.tptile,.tpdt,.tpsp,.rn-item,.fhit,.fytile,.ps,.nm,.ps *,.nm *,.lgopen,.shl,.snh,.snk,.snhome,.snpinx,.ox,.oopt,.vact,#gantt *,.gantt *,#side *:not(.winx),.sidestar,.lg-tg,.tlg button";

(async()=>{
  const b = await pw.chromium.launch(), errs = [];
  const open = async (w, h, day = "2026-10-15") => { const p = await (await b.newContext({viewport:{width:w, height:h}, reducedMotion:"reduce", hasTouch:w < 700})).newPage(); p.on("pageerror", e=>errs.push(String(e)));
    await p.clock.setFixedTime(new Date(day + "T12:00:00")); await p.goto("file://" + HTML); await p.waitForTimeout(400);
    await p.evaluate(t=>{ askWhoOnStart = ()=>{}; stopAuto(); S = normalize(JSON.parse(t), false); resetHistory(); setMe("p0"); UI.todayScope = "team"; UI.noWelcome = true; goWs("boards"); render(); }, JSON.stringify(make())); return p; };
  const go = async (p, id) => { await p.evaluate(id=>{ sel = null; if (["boards","theplan","foryou","more","share","upcoming","projects","team"].includes(id)) goWs(id); else if (id === "cap-load" || id === "cap-forecast") goCap(id.slice(4)); else document.getElementById(id).click(); render(); window.scrollTo(0, 0); }, id); await p.waitForTimeout(40); };
  const stray = (p, where) => p.evaluate(([where, FAMILY, LINKS, CLOSE, ROWX, NOT])=>{ const out = [];
    for (const e of document.querySelectorAll("button, [role=button], a.btn, a.ezbtn")){
      if (!e.checkVisibility({visibilityProperty:true}) || !e.getBoundingClientRect().width || e.closest("[inert],.bdmini")) continue;
      const s = getComputedStyle(e), r = e.getBoundingClientRect(), say = `${where}: ${e.id || e.className || (e.textContent || "").trim().slice(0, 20)} <${e.parentElement.className || e.parentElement.id}>`+(e.id||e.className?"":` in ${e.parentElement.className || e.parentElement.id}`), tall = r.height >= 43.5;
      const circle = tall && r.width >= 43.5 && s.borderTopLeftRadius === "50%", ring = s.borderTopStyle === "solid" && s.borderTopWidth === "2px" && !/rgba\(0, 0, 0, 0\)|transparent/.test(s.borderTopColor);
      if (e.matches(CLOSE)){ const split = document.body.classList.contains("split"), square = split && tall && r.width >= 43.5 && s.borderTopLeftRadius === "6px" && s.borderTopStyle === "solid" && parseFloat(s.borderTopWidth) >= 1;      // square like every other button there
        if (split ? !square : !circle || !ring) out.push(say + " isn't the outlined close"); continue; }
      if (e.matches(ROWX)){ const shape = document.body.classList.contains("split") ? tall && r.width >= 43.5 && s.borderTopLeftRadius === "6px" : circle; if (!shape || ring && !e.matches(":hover,:focus-visible")) out.push(say + " isn't a quiet 44px row button"); continue; }
      if (e.matches(FAMILY)){ const solid = !/rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor), line = s.borderTopStyle === "solid" && s.borderTopWidth === "2px", bare = e.closest(".top");
        const split = document.body.classList.contains("split");      // screens in the Split look have 6px corners and quiet tools (DESIGN.md)
        if (!tall || s.borderTopLeftRadius !== (split ? "6px" : "22px") || !(solid || line || bare || split)) out.push(`${say} h=${Math.round(r.height)} r=${s.borderTopLeftRadius} b=${s.borderTopStyle} ${s.borderTopWidth}`); continue; }
      if (e.matches(NOT)) continue;
      if (e.matches(LINKS)){ if (!tall) out.push(`${say} h=${Math.round(r.height)}`); continue; }
      out.push(say + " is outside the family");
    }
    return out; }, [where, FAMILY, LINKS, CLOSE, ROWX, NOT_BUTTONS]);
  try {
    for (const [name, w, h] of [["phone", 375, 812], ["desktop", 1366, 860]]){
      const p = await open(w, h), wide = [], tall = [], pinned = [], noFind = [], odd = [], twice = [];
      for (const id of PARTS){
        await go(p, id);
        const m = await p.evaluate(()=>{ const vis = e => e.checkVisibility({visibilityProperty:true}) && e.getBoundingClientRect().width > 0, off = [...document.querySelectorAll(".top *, #pageTop .pgbar *")].filter(vis).filter(e=>!e.closest(".menu,.vh,[hidden]")).filter(e=>{ const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; }).map(e=>e.id || e.className);
          const bar = document.querySelector("#pageTop .pgbar"), top = document.querySelector(".top").getBoundingClientRect(), brand = document.querySelector(".top .brand, .top h1, .top .logo"), nav = document.querySelector("#ezNav").getBoundingClientRect(), f = document.querySelector("#findBtn");
          return {over:document.scrollingElement.scrollWidth - innerWidth, off, side:bar && vis(bar) ? bar.scrollWidth - bar.clientWidth : 0, h:Math.round(top.height), navTop:nav.top, find:!!f && vis(f) && !!f.closest(".top") && /Find/.test(f.textContent) && f.getBoundingClientRect().height >= 43.5,
            findTop:f && vis(f) ? f.getBoundingClientRect().top : 999, twice:[...document.querySelectorAll("[id]")].map(e=>e.id).filter((id, i, a)=>a.indexOf(id) !== i), tabs:!!document.querySelector("#pgTabs"), back:!bar || !vis(bar) || !!bar.querySelector("#pgToMore")}; });
        if (m.over > 0 || m.off.length || m.side > 1) wide.push(`${id} ${m.over} ${m.off[0] || ""} ${m.side}`);
        if (w < 700 && (m.h > 120 || !(m.findTop < m.navTop))) tall.push(`${id} ${m.h}`);
        if (m.twice.length) twice.push(`${id} ${m.twice[0]}`); if (m.tabs || !m.back) pinned.push(id); if (!m.find) noFind.push(id);
        odd.push(...await stray(p, id));
      }
      ok(`${name}: every page's header and second menu fits, nothing runs off the side`, !wide.length, wide.slice(0, 4).join(" | "));
      if (w < 700) ok("phone: the header is two rows, the name and Find, then the menu", !tall.length, tall.slice(0, 4).join(" | "));
      ok(`${name}: no page has a row of pinned pages, and every full page leads back to More`, !pinned.length, pinned.slice(0, 6).join());
      ok(`${name}: every page has a Find button in the header`, !noFind.length, noFind.slice(0, 6).join());
      ok(`${name}: no id is used twice on a page`, !twice.length, twice.slice(0, 4).join(" | "));
      if (w > 700){
        await p.evaluate(()=>{ document.querySelectorAll("dialog[open]").forEach(d=>d.close()); closeFind(); showNav(false); });
        const rows = [];
        for (const id of ["set-team", "set-meetings", "set-types"]){
          await go(p, id);
          rows.push(...await p.evaluate(id=>{ const xs = [...document.querySelectorAll("td > button.x")].filter(e=>e.checkVisibility() && e.getBoundingClientRect().width > 0); if (!xs.length) return [`${id} has no row button`];
            return xs.slice(0, 8).flatMap(e=>{ e.scrollIntoView({block:"center"}); const tr = e.closest("tr").getBoundingClientRect(), r = e.getBoundingClientRect(), off = r.top + r.height / 2 - tr.top - tr.height / 2, link = e.previousElementSibling?.matches(".linkish") ? e.previousElementSibling.getBoundingClientRect() : null, under = [r.top + 2, r.bottom - 2].map(y=>document.elementFromPoint(r.left + r.width / 2, y)).find(h=>h !== e), bad = [];
              if (Math.abs(off) > 1.5) bad.push(`${Math.round(off)}px off the row's middle`); if (tr.height > 46.5) bad.push(`row ${Math.round(tr.height)}px tall`); if (link && r.left - link.right < 11.5) bad.push(`${Math.round(r.left - link.right)}px from the link`); if (under !== undefined) bad.push(`covered by ${under ? under.tagName + "." + under.className : "nothing on screen"}`);
              return bad.length ? [`${id} ${e.getAttribute("aria-label").slice(0, 30)}: ${bad.join(", ")}`] : []; }); }, id));
        }
        ok("desktop: a row's remove button is on its row's middle, clear of the link beside it, and keeps rows low", !rows.length, rows.slice(0, 4).join(" | "));
        await go(p, "set-team");
        const ringed = () => p.evaluate(()=>!/rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(document.querySelector("#t-team td > button.x")).borderTopColor));
        await p.mouse.move(0, 0); await p.waitForTimeout(200); const rest = await ringed();
        await p.hover("#t-team td > button.x"); await p.waitForTimeout(250); const over = await ringed(); await p.mouse.move(0, 0);
        await p.evaluate(()=>document.querySelector("#t-team td > button.x").previousElementSibling.focus()); await p.keyboard.press("Tab"); await p.waitForTimeout(250);
        const keyed = await p.evaluate(()=>document.activeElement.matches("#t-team td > button.x")) && await ringed();
        ok("desktop: its outline shows under the pointer and from the keyboard, and not before", !rest && over && keyed, `at rest ${rest}, pointer ${over}, keyboard ${keyed}`);
      }
      // windows and panels
      const shut = [];
      for (const [what, how] of WINDOWS){
        await p.evaluate(()=>{ document.querySelectorAll("dialog[open]").forEach(d=>d.close()); closeFind(); showNav(false); goWs("boards"); });
        await p.evaluate(x=>{ (0, eval)(x); }, how); await p.waitForTimeout(80);
        const c = await p.evaluate(what=>{ const vis = e => e.checkVisibility({visibilityProperty:true}) && e.getBoundingClientRect().width > 0;
          const box = [...document.querySelectorAll("dialog[open]")].pop() || (what === "the side menu" ? document.querySelector("#navToggle").closest("nav, aside, div:not(.snbar)") : what === "a project's details" ? document.querySelector("#theplanWs") : document.querySelector("#side")); if (!box) return ["no window"];
          const closers = [...box.querySelectorAll("button")].filter(vis).filter(e=>!e.matches(".ox,.x")).filter(e=>/^close\b/i.test(e.getAttribute("aria-label") || "") || /^(close|×|✕)$/i.test(e.textContent.trim()));
          if (!closers.length) return ["nothing closes it"];
          return closers.filter(e=>{ const r = e.getBoundingClientRect(); return !(e.matches(".winx") && r.width >= 43.5 && r.height >= 43.5 && getComputedStyle(e).borderTopLeftRadius === (document.body.classList.contains("split") ? "6px" : "50%")); }).map(e=>(e.id || e.textContent.trim()) + " isn't the shared one"); }, what);
        if (c.length) shut.push(`${what}: ${c[0]}`);
        odd.push(...await stray(p, what));
      }
      ok(`${name}: windows and panels close with the one shared button`, !shut.length, shut.join(" | "));
      await p.evaluate(()=>{ document.querySelectorAll("dialog[open]").forEach(d=>d.close()); closeFind(); showNav(false); });
      for (const [what, how] of [["the start window", "openStartWith()"], ["other tools", "openOtherTools()"], ["pasting changes", "openPasteChanges()"], ["capture", "openCapture()"], ["a new project", "openNewProject()"], ["your menu", "if (document.getElementById('meBtn').checkVisibility()) document.getElementById('meBtn').click(); else { goWs('more'); document.getElementById('ph-meBtn').click(); }"]]){
        await p.evaluate(()=>{ document.querySelectorAll("dialog[open]").forEach(d=>d.close()); goWs("boards"); });
        await p.evaluate(x=>{ try { (0, eval)(x); } catch(e){} }, how); await p.waitForTimeout(60); odd.push(...await stray(p, what)); await p.keyboard.press("Escape");
      }
      ok(`${name}: every button is one of the family`, !odd.length, `${odd.length}: ${[...new Set(odd.map(x=>x.replace(/^[^:]+: /, "")))].slice(0, 6).join(" | ")}`);
      // Find in the middle
      await p.evaluate(()=>{ document.querySelectorAll("dialog[open]").forEach(d=>d.close()); closeFind(); goWs("boards"); window.scrollTo(0, 0); document.activeElement.blur(); });
      await p.keyboard.press("/"); await p.waitForTimeout(100);
      const f = await p.evaluate(()=>{ const e = document.querySelector("#findPop"), r = e.getBoundingClientRect(); return {tag:e.tagName, l:r.left, r:innerWidth - r.right, t:r.top, w:r.width, typing:document.activeElement.id}; });
      ok(`${name}: Find opens as a window in the middle, ready to type`, f.tag === "DIALOG" && Math.abs(f.l - f.r) <= 2 && f.l >= 0 && f.t >= 0 && f.typing === "findIn", JSON.stringify(f));
      await p.keyboard.press("Escape"); await p.waitForTimeout(60); ok(`${name}: Esc closes it`, await p.evaluate(()=>!document.querySelector("#findPop").checkVisibility()));
      if (w < 700){
        await p.evaluate(()=>goWs("boards")); await p.waitForTimeout(60);
        const bar = await p.evaluate(()=>[...document.querySelectorAll(".bdtabs > *")].filter(e=>e.checkVisibility() && e.getBoundingClientRect().width > 0).map(e=>{ const r = e.getBoundingClientRect(); return {t:e.textContent.trim(), top:Math.round(r.top), h:r.height, w:r.width, cut:e.scrollWidth - e.clientWidth, over:r.right - innerWidth}; }));
        ok("phone: the board tabs and actions take two lines, 44px each, with no word cut", bar.length >= 7 && new Set(bar.map(b=>b.top)).size === 2 && bar.every(b=>b.h >= 43.5 && b.w >= 43.5 && b.cut <= 1 && b.over <= 0), bar.map(b=>`${b.t}@${b.top}`).join(" "));
        await p.evaluate(()=>goWs("more")); await p.waitForTimeout(60);
        const finds = () => p.evaluate(()=>[...document.querySelectorAll("button, a")].filter(e=>e.checkVisibility({visibilityProperty:true}) && e.getBoundingClientRect().width > 0 && /\bfind\b/i.test(e.textContent)).map(e=>e.id || e.textContent.trim()));
        const plain = await finds(); await p.evaluate(()=>{ document.getElementById("present").click(); goWs("more"); }); await p.waitForTimeout(80); const shown = await finds();
        await p.evaluate(()=>{ document.getElementById("present").click(); goWs("more"); }); await p.waitForTimeout(80);
        ok("phone: More offers Find once, the header's, also while presenting", plain.join() === "findBtn" && shown.join() === "findBtn", `${plain.join()} / ${shown.join()}`);
        const acts = await p.evaluate(()=>[...document.querySelectorAll("#phoneActs button")].filter(e=>e.checkVisibility()).map(e=>({t:e.textContent.trim(), h:e.getBoundingClientRect().height})));
        const hidden = await p.evaluate(()=>["addBtn","undo","redo","fileMenuBtn","meBtn"].filter(id=>document.getElementById(id).checkVisibility()));
        ok("phone: Add, Undo, Redo, File and you are under More, in words, and not in the header", ["Add","Undo","Redo","File"].every(x=>acts.some(a=>a.t === x)) && acts.every(a=>a.h >= 43.5) && !hidden.length, JSON.stringify(acts) + hidden.join());
        const chip = await p.evaluate(()=>{ const e = document.querySelector("#sourceShort"); if (!e) return null; const r = e.getBoundingClientRect(); return {t:e.textContent, on:r.width > 0 && r.right <= innerWidth, cut:e.scrollWidth - e.clientWidth}; });
        ok("phone: whether it's saved is in the header, in words that fit", !!chip && chip.on && chip.cut <= 1 && /\w/.test(chip.t), JSON.stringify(chip));
        for (const [what, id, menu] of [["File", "#ph-fileMenuBtn", "#fileMenu"], ["your menu", "#ph-meBtn", "#meMenu"], ["Add", "#ph-addBtn", "#addMenu"]]){
          await p.evaluate(()=>goWs("more")); if (!await p.$(id)){ ok(`phone: ${what} opens from More, all on the screen`, false, "no button"); continue; }
          await p.click(id); await p.waitForTimeout(100);
          const r = await p.evaluate(m=>{ const e = document.querySelector(m), r = e.getBoundingClientRect(); return {w:r.width, l:r.left, r:r.right, t:r.top, b:r.bottom}; }, menu);
          ok(`phone: ${what} opens from More, all on the screen`, r.w > 0 && r.l >= 0 && r.r <= w && r.t >= 0 && r.b <= h + 1, JSON.stringify(r)); await p.keyboard.press("Escape");
        }
      }
      await p.context().close();
    }
    // the Split look: the Timeline and one project
    for (const [name, w, h] of [["phone", 400, 860], ["desktop", 1080, 900]]){
      const p = await open(w, h); await p.evaluate(()=>openTimeline("projects")); await p.waitForTimeout(300);
      const t = await p.evaluate(()=>{ const box = e => e.getBoundingClientRect(), tools = [...document.querySelectorAll("#pgTools > *")].map(box), h1 = box(document.querySelector("#pageTop h1")), back = box(document.querySelector("#pgToMore")), cs = getComputedStyle(document.body);
        const centers = [...document.querySelectorAll("#tlRows .tlrow")].flatMap(r=>{ const a = r.querySelector(".pt i.b:not(.stuck)"), z = r.querySelector(".ft i.b"); return a && z ? [Math.abs(box(a).top + box(a).height / 2 - box(z).top - box(z).height / 2)] : []; });
        const by = getComputedStyle(document.querySelector("#tlBy")).backgroundImage, weeks = getComputedStyle(document.querySelector("#tlWeeks")).backgroundImage;
        return {tools:tools.map(r=>({t:Math.round(r.top), l:r.left})), h1r:h1.right, h1b:h1.bottom, h1t:h1.top, back:{l:back.left, b:back.bottom}, pad:cs.paddingLeft + cs.paddingTop, n:centers.length, off:Math.max(0, ...centers), arrows:[by, weeks].every(x=>x.includes("gradient"))}; });
      ok(`${name}: the Timeline has no outer margin, and the way back is top left, above the headline`, t.pad === "0px0px" && t.back.l <= 24 && t.back.b <= t.h1t + 1, JSON.stringify([t.pad, t.back, t.h1t]));
      ok(`${name}: the Timeline's four buttons are one row, ${w < 700 ? "under" : "beside"} the headline`, t.tools.length === 4 && new Set(t.tools.map(x=>x.t)).size === 1 && (w < 700 ? t.tools[0].t >= t.h1b : t.tools[0].l > t.h1r && t.tools[0].t < t.h1b + 20), JSON.stringify(t.tools));
      ok(`${name}: the two menus have their arrow`, t.arrows);
      ok(`${name}: a project's past and ahead bars share one center line`, t.n > 0 && t.off < 1.1, `${t.n} rows, ${t.off}`);
      await p.evaluate(()=>{ goWs("boards"); bdPath = []; bdIn("bar:" + ezProjects().find(b=>effStatus(b) === "inprogress" && ezStart(b) < todayDay() && !b.owners?.length || effStatus(b) === "inprogress" && ezStart(b) < todayDay()).id); }); await p.waitForTimeout(300);
      const q = await p.evaluate(()=>{ const box = e => e.getBoundingClientRect(), left = s => { const e = document.querySelector(s); return e ? Math.round(box(e).left) : null; }, had = document.querySelector(".prj .pbar .had"), label = document.querySelector(".prj .strip .pbar span"), tag = box(document.querySelector(".prj .ptag"));
        return {edges:[left("#bdBack"), left(".prj h1"), left(".prj .pr.strip ~ .pr .bdsay0") ?? left(".prj .bdsay0"), left(".prj .col h3")], had:box(had).left, label:box(label).left, labelr:box(label).right, line:box(document.querySelector(".prj .strip>div:first-child")).right,
          covered:[...document.querySelectorAll(".prj .pbar i")].some(i=>{ const r = box(i); return r.left < tag.right && r.right > tag.left && r.top < tag.bottom - 1 && r.bottom > tag.top + 1; })}; });
      ok(`${name}: the start date sits where its bar does, on the past side, and the date tag covers no bar`, q.label >= 0 && (Math.abs(q.label - q.had) < 2 || q.label < q.had && Math.abs(q.labelr - q.line) < 16) && q.labelr <= q.line + 1 && !q.covered, JSON.stringify(q));
      if (w < 700) ok("phone: the project page has one left edge", new Set(q.edges.filter(x=>x != null)).size === 1 && q.edges[0] === 14, q.edges.join());
      await p.evaluate(()=>{ const b = ezProjects().find(x=>effStatus(x) === "inprogress"); b.owners = []; (b.tasks || []).forEach(t=>t.owners = []); render(); goWs("boards"); bdPath = []; bdIn("bar:" + b.id); }); await p.waitForTimeout(300);
      const one = await p.evaluate(()=>{ const s = [...document.querySelectorAll(".prj section.one")].find(x=>/No owner yet/.test(x.textContent)); if (!s) return null; const mid = e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; }; return Math.abs(mid(s.querySelector("h3")) - mid(s.querySelector("p"))); });
      ok(`${name}: "Who's on it" with no owner is one line`, one != null && one < 6, one);
      if (w < 700){ await p.context().close(); continue; }     // a phone's chart is too narrow to show a bar under the line
      await p.evaluate(()=>openTimeline("chart")); await p.waitForTimeout(400);
      const line = await p.evaluate(()=>{ const t = [...document.querySelectorAll("#gantt .today")].find(e=>e.getBoundingClientRect().height > 20); if (!t) return null; const x = t.getBoundingClientRect().left + 1.5; let over = 0, n = 0;
        t.style.pointerEvents = "auto"; for (const bar of document.querySelectorAll("#gantt .bar")){ const r = bar.getBoundingClientRect(); if (r.left < x - 2 && r.right > x + 2 && r.top > 60 && r.bottom < innerHeight){ n++; if (document.elementFromPoint(x, r.top + r.height / 2) === t) over++; } } t.style.pointerEvents = ""; return {n, over}; });
      ok(`${name}: on the full chart today's line passes behind the bars`, !!line && line.n > 0 && !line.over, JSON.stringify(line));
      await p.context().close();
    }
    // the review of PR 215: each fix, as drawn
    for (const [name, w, h] of [["phone", 400, 860], ["desktop", 1080, 900], ["wide", 1920, 1080]]){
      const p = await open(w, h);
      const tile = await p.evaluate(()=>{ S.milestones.push({id:"m-long", what:"Loyalty rewards, gift cards and the new checkout for every storefront", lane:S.lanes[0].id, at:(todayDay() + 6 - isoToDay(S.meta.start)) / 7, status:"commit"}); render(); goWs("boards"); [...document.querySelectorAll(".bdtab")][2].click(); const e = document.querySelector(".bdt .bdrow:has(.bdcal):has(.nm1)"); if (!e) return null;
        const box = s => e.querySelector(s).getBoundingClientRect(), cal = box(".bdcal"), nm = box(".nm1"), sub = e.querySelector(".sub"); return {below:nm.top >= cal.bottom - 1, wide:nm.width >= e.getBoundingClientRect().width - 2, lines:sub ? Math.round(sub.getBoundingClientRect().height / parseFloat(getComputedStyle(sub).lineHeight)) : 1, over:e.scrollWidth - e.clientWidth}; });
      ok(`${name}: the next big date keeps its name on a line of its own, and "days to go" on one`, !!tile && tile.below && tile.wide && tile.lines === 1 && tile.over <= 0, JSON.stringify(tile));
      for (const id of ["tab-today", "delivery-status", "set-team"]){
        const back = await p.evaluate(x=>{ document.getElementById(x).click(); window.scrollTo(0, 0); return {back:document.querySelector("#pageTop .pgback").getBoundingClientRect().bottom, head:document.querySelector("#pageTop h1").getBoundingClientRect().top}; }, id);
        ok(`${name}: ${id}: the way back is above the headline`, back.back <= back.head + 1, JSON.stringify(back));
      }
      const said = await p.evaluate(()=>{ const seen = []; for (const [id, sel] of [["delivery-status", ".jhead h2"], ["tab-roadmap", ".rmhead h2 > span"]]){ document.getElementById(id).click(); const e = document.querySelector(sel); seen.push(!!e && e.getBoundingClientRect().width <= 2); }
        const frames = []; for (const id of ["cap-load", "cap-forecast", "work-cards", "delivery-status", "set-jira", "tab-roadmap"]){ if (id.startsWith("cap-")) goCap(id.slice(4)); else document.getElementById(id).click(); for (const e of document.querySelectorAll("#ws-plan .sections>.panel, #ws-people>.panel, #ws-roadmap>.panel")) if (e.checkVisibility() && parseFloat(getComputedStyle(e).borderLeftWidth)) frames.push(id); } return {seen, frames}; });
      ok(`${name}: Status update and Roadmap don't say their name twice`, said.seen.every(Boolean), JSON.stringify(said.seen));
      ok(`${name}: no outer frame under the headline`, !said.frames.length, said.frames.join());
      if (w === 1080) for (const editing of [false, true]){
        const bar = await p.evaluate(on=>{ if (on){ locked = false; file.holdLock = true; } openTimeline("chart"); render(); const xs = [...document.querySelectorAll(".top .tools .btn")].filter(e=>e.checkVisibility() && e.getBoundingClientRect().width).map(e=>e.getBoundingClientRect()).sort((a, b)=>a.left - b.left);
          return {n:xs.length, rows:new Set(xs.map(r=>Math.round(r.top))).size, gap:Math.min(...xs.slice(1).map((r, i)=>r.left - xs[i].right))}; }, editing);
        ok(`${name}: the top bar's tools are one line with space between them${editing ? ", while editing too" : ""}`, bar.n >= 4 && bar.rows === 1 && bar.gap >= 3.5, JSON.stringify(bar));
      }
      await p.context().close();
    }
    // the second review of PR 215
    for (const [name, w, h] of [["phone", 400, 860], ["desktop", 1080, 900], ["wide", 1920, 1080]]){
      const p = await open(w, h);
      for (const scheme of ["light", "dark"]){
        await p.emulateMedia({colorScheme:scheme});
        const bar = await p.evaluate(()=>{ goWs("theplan"); const id = ezProjects().find(b=>effStatus(b) === "notstarted").id; tpTry(id, "Moved", s=>act("initiative.move", {id, start:12}, s)); renderEasy();
          const rgb = v => { const c = document.createElement("canvas").getContext("2d"); c.fillStyle = v; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; };
          const lum = d => d.slice(0, 3).map(v=>{ v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((s, v, i)=>s + v * [.2126, .7152, .0722][i], 0), ratio = (a, b) => { const [hi, lo] = [lum(rgb(a)), lum(rgb(b))].sort((x, y)=>y - x); return (hi + .05) / (lo + .05); };
          const paint = e => { for (; e; e = e.parentElement){ const c = getComputedStyle(e).backgroundColor; if (rgb(c)[3] === 255) return c; } return "#fff"; };
          const low = sel => Math.min(99, ...[...document.querySelectorAll(sel)].map(e=>ratio(getComputedStyle(e).color, paint(e))));
          const ring = sel => { const box = document.querySelector(sel), e = box && box.querySelector("button, input"); if (!e) return 0; e.focus({focusVisible:true}); return ratio(getComputedStyle(e).outlineColor, paint(box)); };
          const out = {n:document.querySelectorAll("#theplanWs .tpkeep button").length, text:low("#theplanWs .tpkeep p, #theplanWs .tpkeep p b, #theplanWs .tpkeep .ezbtn"), ring:ring("#theplanWs .tpkeep")}; tpBack(); out.ask = low("#theplanWs .ezask label, #theplanWs .ezask input, #theplanWs .ezask .ezbtn"); out.askRing = ring("#theplanWs .ezask"); return out; });
        ok(`${name} ${scheme}: the try-a-change bar and the ask bar read at 4.5 to 1, and their focus rings show`, bar.n >= 2 && bar.text >= 4.5 && bar.ask >= 4.5 && bar.ring >= 3 && bar.askRing >= 3, JSON.stringify(bar));
      }
      for (const id of ["tab-today", "tab-standup", "tab-roadmap", "cap-load", "delivery-decisions"]){
        const at = await p.evaluate(x=>{ if (x === "cap-load") goCap("load"); else document.getElementById(x).click(); window.scrollTo(0, 0); const b = document.querySelector("#pageTop .pgbar > .pick button, #pageTop .pgside button"), h1 = document.querySelector("#pageTop h1"); return b && {button:Math.round(b.getBoundingClientRect().left), head:Math.round(h1.getBoundingClientRect().left)}; }, id);
        ok(`${name}: ${id}: the switches start where the headline does`, !!at && Math.abs(at.button - at.head) <= 1, JSON.stringify(at));
      }
      await p.context().close();
    }
    // the Timeline's dates each stand on their own Monday: a Monday, a Friday, a Sunday and across the year end
    for (const day of ["2026-10-12", "2026-10-16", "2026-10-18", "2026-12-31", "2027-01-03"]) for (const [name, w, h] of [["phone", 400, 860], ["desktop", 1080, 900]]){
      const p = await open(w, h, day), bad = []; let seen = 0;
      for (const old of [false, true]) for (const weeks of [4, 12, 26]){
        if (old && weeks === 4) await p.evaluate(()=>{ window.jiraHealth = ()=>({handOld:true}); JIRA = {generatedAt:new Date(Date.now() - 864e5).toISOString(), missing:[], issues:{}, rollups:{}, sprints:[], versions:[]}; });
        const got = await p.evaluate(n=>{ UI.tlWeeks = n; openTimeline("projects"); renderEasy(); const t = todayDay(), marks = [...document.querySelectorAll("#tlRows .tlax span:not(.tltag)")], boxes = [...document.querySelectorAll("#tlRows .tlax span")].map(e=>e.getBoundingClientRect()).filter(r=>r.width).sort((a, b)=>a.left - b.left);
          return {n:marks.length, wrong:marks.flatMap(e=>{ const m = /([+-]) (\d+) \*/.exec(e.style.left), k = m ? (m[1] === "-" ? -1 : 1) * Number(m[2]) : NaN; return dow(t + k) === 1 && e.textContent === fmtDay(t + k) ? [] : [`${e.textContent} at ${k}`]; }), over:boxes.slice(1).filter((r, i)=>r.left < boxes[i].right - 1).length, cut:boxes.filter(r=>r.left < 0).length}; }, weeks);
        seen += got.n; if (got.wrong.length || got.over || (w < 500 && got.cut)) bad.push({old, weeks, ...got});
      }
      ok(`${name}, today ${day}: every Timeline date stands on its own Monday, none on top of another or cut off on a phone, also beside the wider "As of" tag`, seen > 8 && !bad.length, JSON.stringify(bad));
      await p.context().close();
    }
    // framed fields that drop the shadow ring still show one from the keyboard
    {
      const p = await open(1080, 900);
      for (const scheme of ["light", "dark"]){
        await p.emulateMedia({colorScheme:scheme});
        const bad = [];
        for (const [page, sel] of [["theplan", "#tpFind"], ["share", "#shNote"], ["theplan", ".tpedit input"], ["theplan", ".tpedit select.ezbtn"], ["theplan", ".fyform input"], ["theplan", ".fyadd textarea"], ["theplan", ".shedit input"], ["theplan", ".shpick input"], ["theplan", ".bdname select"], ["theplan", ".bdpickone select"], ["theplan", "input.bdsay"]]){
          const real = sel[0] === "#";
          await p.evaluate(([page, sel, real])=>{ goWs(page); document.getElementById("probe")?.remove();
            if (real) return;
            const [c, t] = sel.split(" "), m = /^(\w+)((?:\.\w+)*)$/.exec(t || c), f = document.createElement(m[1]); f.className = m[2].split(".").join(" ");
            const box = document.createElement("div"); box.id = "probe"; box.className = "ez bd tp";
            if (t){ const w = document.createElement("div"); w.className = c.slice(1); w.append(f); box.append(w); } else box.append(f);
            document.body.prepend(box); }, [page, sel, real]);
          const got = await p.evaluate(s=>{ const e = document.querySelector(s.startsWith("#") ? s : "#probe " + s); if (!e) return "missing"; e.focus({focusVisible:true}); const c = getComputedStyle(e); return c.outlineStyle !== "none" && parseFloat(c.outlineWidth) >= 2 ? "" : "no ring"; }, sel);
          if (got) bad.push(`${sel}: ${got}`);
        }
        ok(`${scheme}: Find a project, the Share note and the other framed fields show a focus ring`, !bad.length, bad.join("; "));
      }
      await p.context().close();
    }
    ok("no page errors", !errs.length, errs.slice(0, 3).join(" | "));
  } catch(e){ ok("no crash", false, String(e && e.stack || e).slice(0, 400)); }
  await b.close(); console.log(R.join("\n")); const f = R.filter(x=>x.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
