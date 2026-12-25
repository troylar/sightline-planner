// Opens every page of the built app on the very full plan (everything.js), times it, and looks for layout trouble.
//   node test/perf/pages.js [--html dist.html] [--runs 3] [--cpu 1] [--width 1366] [--height 768] [--theme light] [--only tab-today,projects]
//                           [--shots dir] [--full] [--out pages.json] [--compare pages.json]
const fs = require("fs"), path = require("path");
const {everything} = require("./everything.js");
const {pw, openPage} = require("./run.js");
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf("--" + k); return i < 0 ? d : args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : true; };
const PAGES = ["upcoming","projects","tab-list","team","cap-load","cap-forecast","set-team","more","tab-today","tab-standup","work-cards","work-sort","work-add","work-proposals","tab-timeline","days","delivery-milestones","delivery-gates","delivery-decisions","delivery-only-decisions","delivery-risks","set-calendar","set-days","set-meetings","set-types","delivery-status","tab-roadmap","updates-notes","delivery-activity","delivery-changes","delivery-snapshots","set-home","set-details","set-tags","set-cards","set-guide","set-jira"];

async function loadEverything(page, g){
  await page.evaluate(({plan, status, issues}) => { const P = __perf; window.askWhoOnStart = () => {}; try { UI.noWelcome = true; } catch(e){}
    return (async () => { const h = P.fileHandle("plan.json", plan); await adopt(h, true); await readJiraDir(P.dirHandle("jira", {"status.json":status, "issues.json":issues}), true); setMe(S.people[0].id); if (!file.holdLock) await startEditing(); useJiraSprints(); render(); })(); },
    {plan:JSON.stringify(g.plan), status:JSON.stringify(g.status), issues:JSON.stringify(g.issues)}); }
const open = id => { if (["upcoming","projects","team","more"].includes(id)) goWs(id); else if (id === "days"){ goWs("timeline"); setZoom("days"); } else if (id === "tab-timeline"){ goWs("timeline"); setZoom("weeks"); } else goPart(id); };
// what a person would trip over: things past the right edge, words cut with nowhere to read them, tiny buttons, tiny text
const look = () => { const W = document.documentElement.clientWidth, seen = [...document.querySelectorAll("body *")].filter(x => x.checkVisibility && x.checkVisibility({opacityProperty:true, visibilityProperty:true})), scrolls = x => { for (let p = x.parentElement; p && p !== document.body; p = p.parentElement){ const o = getComputedStyle(p); if (/auto|scroll|hidden|clip/.test(o.overflowX)) return true; } return false; };
  const name = x => (x.id ? "#" + x.id : x.tagName.toLowerCase() + "." + String(x.className.baseVal ?? x.className).split(" ").slice(0, 2).join(".")) + " " + (x.textContent || x.getAttribute("aria-label") || "").trim().slice(0, 40), top = a => { const m = new Map(); a.forEach(n => { const k = n.replace(/ .*/s, ""); const v = m.get(k) || {n:0, eg:n}; v.n++; m.set(k, v); }); return [...m.values()].sort((x, y) => y.n - x.n).slice(0, 8).map(v => `${v.n}x ${v.eg}`); };
  const out = {over:[], cut:[], small:[], tiny:[]};
  for (const x of seen){ const b = x.getBoundingClientRect(), c = getComputedStyle(x); if (!b.width || !b.height) continue;
    if (b.right > W + 1 && !scrolls(x)) out.over.push(name(x));
    const own = [...x.childNodes].some(n => n.nodeType === 3 && n.data.trim());
    if (own && x.scrollWidth > x.clientWidth + 1 && /hidden|clip/.test(c.overflowX) && !x.title && !x.closest("[title]") && b.width > 4) out.cut.push(name(x));
    if (own && parseFloat(c.fontSize) < 12 && b.width > 4) out.tiny.push(name(x) + " " + c.fontSize);
    if (x.matches("button,a[href],select,input:not([type=hidden]),summary") && b.height < 24 && !x.closest("svg")) out.small.push(name(x)); }
  return {nodes:document.getElementsByTagName("*").length, height:document.documentElement.scrollHeight, wide:document.documentElement.scrollWidth - W, ...Object.fromEntries(Object.entries(out).map(([k, v]) => [k, {n:v.length, eg:top(v)}]))}; };

async function main(){
  const g = everything(), runs = Number(opt("runs", 3)), W = Number(opt("width", 1366)), H = Number(opt("height", 768)), shots = opt("shots", ""), only = opt("only", "") && String(opt("only")).split(","), theme = opt("theme", "light"), base = opt("compare", "") ? JSON.parse(fs.readFileSync(opt("compare"), "utf8")) : null;
  const browser = await pw.chromium.launch(), {page, errors} = await openPage(browser, Number(opt("cpu", 1)), g); await page.setViewportSize({width:W, height:H}); await page.emulateMedia({colorScheme:theme});
  if (shots) fs.mkdirSync(shots, {recursive:true});
  const t0 = Date.now(); await loadEverything(page, g); console.log("opened in", Date.now() - t0, "ms", JSON.stringify(await page.evaluate(() => ({file:!!file.handle, editing:editable(), bars:S.bars.length, jira:Object.keys(JIRA.issues).length, theme:document.documentElement.dataset.theme}))));
  const res = {};
  for (const id of PAGES.filter(p => !only || only.includes(p))){ const ms = [];
    for (let i = 0; i < runs; i++){ await page.evaluate(() => { document.querySelectorAll("dialog[open]").forEach(d => d.close()); goWs("more"); }); await page.waitForTimeout(150); ms.push(await page.evaluate(async ([id, fn]) => { const f = eval("(" + fn + ")"); return (await __perf.timed(() => f(id))).ms; }, [id, open.toString()])); await page.waitForTimeout(150); }
    ms.sort((a, b) => a - b); const redraw = await page.evaluate(async () => (await __perf.timed(() => render())).ms); await page.waitForTimeout(250);
    const x = res[id] = {ms:Math.round(ms[Math.floor(ms.length / 2)]), redraw:Math.round(redraw), ...await page.evaluate(look)};
    if (opt("detail", false)) console.log(JSON.stringify({over:x.over, cut:x.cut, small:x.small, tiny:x.tiny}, null, 1));
    if (shots) { await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({path:path.join(shots, id + ".png"), fullPage:!!opt("full", false) && x.height < 16000}); }
    console.log(id.padEnd(24), String(x.ms).padStart(6) + " ms", base && base[id] ? `(was ${base[id].ms})` : "", String(x.redraw).padStart(6) + " redraw", String(x.nodes).padStart(7) + " nodes", String(x.height).padStart(7) + " px", x.wide > 0 ? "SIDEWAYS " + x.wide : "", ["over","cut","small","tiny"].filter(k => x[k].n).map(k => k + " " + x[k].n).join(", ")); }
  if (errors.length) console.log("page errors:", [...new Set(errors)].slice(0, 5));
  if (opt("out", "")) fs.writeFileSync(opt("out"), JSON.stringify(res, null, 1));
  await browser.close(); process.exit(errors.length ? 1 : 0); }
module.exports = {PAGES, loadEverything};
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
