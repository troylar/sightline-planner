// The switcher to the sister tools and the Ask bar's button. The tools install separately, so nothing shows until one is
// linked, the links stay in this browser, and only addresses that are safe to open become links. Fails on the build before this.
const {JSDOM, VirtualConsole} = require("jsdom"), fs = require("fs"), path = require("path");
const html = fs.readFileSync(process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html"), "utf8").replace(/<link[^>]+fonts[^>]+>/, "");
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x !== "" ? "  (" + String(x).slice(0, 300) + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 60000).unref();
const wait = ms => new Promise(r=>setTimeout(r, ms)), KEY = "sightline-other-tools";
async function open({tools, hash} = {}){
  const dom = new JSDOM(html, {runScripts:"dangerously", pretendToBeVisual:true, url:"https://local.test/" + (hash || ""), virtualConsole:new VirtualConsole(), beforeParse(w){
    if (tools !== undefined) w.localStorage.setItem(KEY, typeof tools === "string" ? tools : JSON.stringify(tools));
    w.HTMLDialogElement.prototype.showModal = function(){ this.open = true; }; w.HTMLDialogElement.prototype.close = function(){ this.open = false; };
    w.showOpenFilePicker = async()=>[]; w.showSaveFilePicker = async()=>null; w.indexedDB = undefined; w.confirm = ()=>true; w.prompt = ()=>"Tester"; w.alert = ()=>{};
    w.Element.prototype.scrollIntoView = function(){}; w.scrollTo = ()=>{}; w.HTMLCanvasElement.prototype.getContext = ()=>null;
    w.CSS = w.CSS || {}; w.CSS.escape = w.CSS.escape || (s=>s); w.errs = []; w.addEventListener("error", e=>w.errs.push(e.message)); }});
  const w = dom.window, d = w.document; await wait(250); const $ = s=>d.querySelector(s), ev = s=>w.eval(s); ev("askWhoOnStart = ()=>{}");
  return {w, d, ev, $, tiles:()=>[...d.querySelectorAll("#otherTools > *")].map(x=>x.dataset.tool).join(), shown:()=>!!$("#otherTools") && !$("#otherTools").hidden};
}
const set = (p, k, v) => { p.$("#tool-" + k).value = v; }, save = p => p.$("#dlgTools form").dispatchEvent(new p.w.Event("submit", {cancelable:true, bubbles:true}));
(async()=>{
  const sec = async (n, fn) => { try { await fn(); } catch(e){ ok(n + " ran", false, String(e && e.stack || e).slice(0, 280)); } };
  await sec("S", async()=>{
    const p = await open(), was = p.ev("JSON.stringify(S)"); ok("S1 someone with only Sightline sees no switcher", !!p.$("#otherTools") && !p.shown());
    p.$('#ezNav [data-easy="more"]').click(); p.$("#ezTools").click(); set(p, "dailies", " http://127.0.0.1:8765/now "); save(p);
    ok("S2 linking Dailies on More shows it beside Sightline, and leaves out Flightdeck", p.shown() && p.tiles() === "sightline,dailies", p.tiles());
    const a = p.$('#otherTools [data-tool="dailies"]'); ok("S3 it opens Dailies in a new tab that can't reach back", a.tagName === "A" && a.href === "http://127.0.0.1:8765/now" && a.target === "_blank" && /noopener/.test(a.rel) && a.getAttribute("aria-label") === "Open Dailies");
    ok("S4 Sightline's own square says you're here and isn't a link", p.$('#otherTools [data-tool="sightline"]').tagName === "SPAN" && p.$('#otherTools [data-tool="sightline"]').getAttribute("aria-label") === "You're in Sightline");
    ok("S5 the links are kept in this browser, never in the plan", /8765/.test(p.w.localStorage.getItem(KEY)) && p.ev("JSON.stringify(S)") === was && !p.$("#dlgTools"));
    p.$("#ezTools").click(); set(p, "dailies", ""); save(p); ok("S6 clearing the last link takes the switcher away", !p.shown());
    ok("S7 no page errors", !p.w.errs.length, p.w.errs.join(" | "));
  });
  await sec("B", async()=>{
    const p = await open(); p.$('#ezNav [data-easy="more"]').click(); p.$("#ezTools").click(); const kept = [];
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "dailies", "https://user:pw@example.com/", "file:///tmp/run.sh"]){ set(p, "dailies", bad); save(p); if (!p.$("#dlgTools") || !p.$("#toolsMsg").textContent || p.shown()) kept.push(bad); }
    ok("B1 an address that isn't a page to open is refused with a reason", !kept.length, kept.join(" | "));
    set(p, "dailies", "file:///home/avery/dailies.html"); save(p); ok("B2 an HTML file's address works", p.tiles() === "sightline,dailies" && p.$('#otherTools [data-tool="dailies"]').href === "file:///home/avery/dailies.html");
    const x = await open({tools:{dailies:"javascript:alert(1)", flightdeck:"https://example.com/"}}); ok("B3 a bad address already in storage never becomes a link", x.tiles() === "sightline,flightdeck", x.tiles());
    const y = await open({tools:"{oops"}); ok("B4 unreadable storage shows no switcher and no error", !!y.$("#otherTools") && !y.shown() && !y.w.errs.length, y.w.errs.join(" | "));
    const f = await open({tools:{dailies:"https://example.com/"}, hash:"#ws=timeline"}); ok("B5 the switcher is on the full planner's pages too", f.shown() && !f.d.body.classList.contains("simple"));
  });
  await sec("Q", async()=>{
    const p = await open(); p.ev("S = normalize({meta:{title:'Sample', start:'2026-01-05', weeks:12, planId:'p-202'}, lanes:[{id:'l1', name:'Search'}], bars:[{id:'b1', lane:'l1', start:0, span:5, label:'Search relevance'}]}, false); goWs('upcoming'); render()"); ok("Q1 with no assistant here, the bar's button says Copy", p.$("#ezAskGo").textContent === "Copy" && p.$('label[for="ezAskIn"]').textContent === "Ask your assistant", p.$("#ezAskGo").textContent);
    p.ev("AM = {dir:{}, name:'helper', planId:S.meta.planId}; render()"); ok("Q2 …and Send once one is connected", p.$("#ezAskGo").textContent === "Send", p.$("#ezAskGo").textContent);
    p.ev("AM = null; render()"); ok("Q3 …and Copy again when it's disconnected", p.$("#ezAskGo").textContent === "Copy", p.$("#ezAskGo").textContent);
  });
  console.log(R.join("\n")); const bad = R.filter(x=>x.startsWith("FAIL")).length; console.log(`\n${R.length - bad}/${R.length} passed`); process.exit(bad ? 1 : 0);
})();
