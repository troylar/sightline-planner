// Two people saving close together through a sync service. Each has their own copy of the file on their own disk; the
// service later settles two crossed saves by keeping one, and the other person's file is replaced on their disk, long after
// the page's own second look. The change that lost is put back beside the winner's, a clash keeps a copy, a file that only
// went back to an older version asks first, and replacing the file on purpose stays replaced.
// Synthetic plan: fixtures/sample-plan.json. The sync service and the file handles are simulated.
const {JSDOM, VirtualConsole} = require("jsdom"), fs = require("fs"), path = require("path");
const html = fs.readFileSync(process.env.SIGHTLINE_HTML || path.join(__dirname, "..", "dist", "sightline.html"), "utf8").replace(/<link[^>]+fonts[^>]+>/, "");
const FIX = fs.readFileSync(path.join(__dirname, "fixtures", "sample-plan.json"), "utf8");
const R = []; const ok = (n, c, x = "") => R.push(`${c ? "PASS" : "FAIL"}  ${n}${x ? "  (" + String(x).slice(0, 400) + ")" : ""}`);
setTimeout(()=>{ console.log(R.join("\n")); console.log("TIMEOUT"); process.exit(1); }, 200000).unref();
const wait = ms => new Promise(r=>setTimeout(r, ms));
function disk(text){ const h = {name:"sample-plan.json", _text:text, writes:0,
  async getFile(){ const t = h._text; return {size:t.length, lastModified:Date.now(), text:async()=>t}; },
  async createWritable(){ let b = ""; return {write:async x=>{ b += x; }, close:async()=>{ h._text = b; h.writes++; }}; },
  async queryPermission(){ return "granted"; }, async requestPermission(){ return "granted"; }}; return h; }
async function open(hd, who, sayg){
  const dom = new JSDOM(html, {runScripts:"dangerously", pretendToBeVisual:true, url:"https://local.test/", virtualConsole:new VirtualConsole(), beforeParse(w){
    w.HTMLDialogElement.prototype.showModal = function(){ this.open = true; }; w.HTMLDialogElement.prototype.close = function(){ this.open = false; };
    w.indexedDB = undefined; w.confirm = ()=>true; w.prompt = ()=>"Tester"; w.alert = ()=>{}; w.URL.createObjectURL = ()=>"blob:x"; w.URL.revokeObjectURL = ()=>{};
    w.HTMLAnchorElement.prototype.click = function(){}; w.Element.prototype.scrollIntoView = function(){}; w.HTMLCanvasElement.prototype.getContext = ()=>null;
    w.CSS = w.CSS || {}; w.CSS.escape = s=>s; w.errs = []; w.addEventListener("error", e=>w.errs.push(e.message)); }});
  const w = dom.window, ev = s=>w.eval(s); await wait(120); w.__h = hd;
  ev("askWhoOnStart = ()=>{}; whoAmI = (x, cb)=>cb && cb(); window._dl = []; download = (t, n) => { _dl.push({n, t}); return true; }; startAuto = ()=>{};");
  await ev("adopt(__h, true)"); await wait(30); ev(`stopAuto(); setMe(S.people[${who}].id); ${sayg ? 'localStorage.setItem(SAYG_KEY, "1"); render();' : ""}`);
  return {w, ev, hd, J:s=>JSON.parse(ev(`JSON.stringify(${s})`) || "null"), banner:()=>(w.document.querySelector("#banners") || {}).textContent || "", status:()=>w.document.querySelector("#status").textContent, click:id=>{ const b = w.document.querySelector(id); if (b) b.click(); return !!b; }};
}
const bars = JSON.parse(FIX).bars, b0 = bars[0].id, b1 = bars[1].id;
const chart = (t, id) => (JSON.parse(t).bars.find(b=>b.id === id) || {}).chartName;
const name = (p, id, v) => p.ev(`quickSave("chart name", s=>{ s.bars.find(b=>b.id === ${JSON.stringify(id)}).chartName = ${JSON.stringify(v)}; })`);
// A plan someone has already saved with this Sightline, so there's a version both people saw.
async function seeded(){ const h = disk(FIX), p = await open(h, 0); await name(p, bars[2].id, "Seen by both"); p.w.close(); return h._text; }
// The page looks at the file again 1.5s after a save, on its own. Let that look finish before anything else touches the file:
// short waits after it, so a busy machine that runs both timers late still finishes the look first.
const settled = async () => { await wait(1800); for (let i = 0; i < 12; i++) await wait(50); };
const crossed = async (seed, sayg) => { const A = await open(disk(seed), 0, sayg), B = await open(disk(seed), 1, sayg); return {A, B}; };
// The service replaces the file on their disk. The page looks at its own saves a few seconds later; until: what to wait for
// beyond that, since a busy machine takes longer. Without it, the check is that nothing happens.
const arrives = async (p, text, until) => { p.hd._text = text; await p.ev("refresh(true)"); await wait(4300); for (let i = 0; until && !until() && i < 150; i++) await wait(100); };
const T = [];
(async()=>{
  try {
    const seed = await seeded();
    T.push((async()=>{ // quick updates
      const {A, B} = await crossed(seed); await name(A, b0, "From A"); await name(B, b1, "From B"); await settled();
      await arrives(B, A.hd._text, ()=>/Put back what/.test(B.status()));
      ok("C1 a quick update that lost to a crossed save is put back beside the teammate's", chart(B.hd._text, b0) === "From A" && chart(B.hd._text, b1) === "From B", [chart(B.hd._text, b0), chart(B.hd._text, b1)]);
      ok("C2 …and says so, with nothing to download", /Put back what you saved \(chart name\)/.test(B.status()) && !B.J("_dl").length, B.status());
      const n = B.hd.writes, back = B.hd._text; await arrives(A, back); await wait(1500);
      ok("C3 …once: the teammate's copy accepts it and neither side writes again", B.hd.writes === n && A.hd.writes === 1 && A.hd._text === back, [n, B.hd.writes, A.hd.writes]);
      ok("C4 no page errors", !A.w.errs.length && !B.w.errs.length, [...A.w.errs, ...B.w.errs].join(" | "));
    })());
    T.push((async()=>{ // Save as you go on both sides, several saves each
      const {A, B} = await crossed(seed, true); const edit = (p, id, f, v) => p.ev(`commit(s=>{ s.bars.find(b=>b.id === ${JSON.stringify(id)})[${JSON.stringify(f)}] = ${JSON.stringify(v)}; })`);
      edit(A, b0, "chartName", "A one"); edit(B, b1, "chartName", "B one"); await wait(1600);
      edit(B, b1, "chartName", "B two"); B.ev(`commit(s=>{ s.risks.push({id:"risk-b", sev:"low", text:"Added by B", item:""}); })`); await wait(1700);
      await arrives(B, A.hd._text, ()=>/Put back what/.test(B.status())); await wait(800);
      const P = JSON.parse(B.hd._text);
      ok("S1 with Save as you go on for both, all of the losing side's saves are put back", chart(B.hd._text, b0) === "A one" && chart(B.hd._text, b1) === "B two" && P.risks.filter(x=>x.id === "risk-b").length === 1, [chart(B.hd._text, b0), chart(B.hd._text, b1), P.risks.length]);
    })());
    T.push((async()=>{ // the same field
      const {A, B} = await crossed(seed); await name(A, b0, "From A"); await name(B, b0, "From B"); await settled(); const n = B.hd.writes; await arrives(B, A.hd._text, ()=>/also changed/.test(B.banner()));
      const dl = B.J("_dl").filter(x=>/mine/.test(x.n));
      ok("K1 when both changed the same thing, the teammate's stands and mine is downloaded", chart(B.hd._text, b0) === "From A" && B.hd.writes === n && dl.length === 1 && chart(dl[0].t, b0) === "From B", [chart(B.hd._text, b0), dl.length]);
      ok("K2 …with a notice that says so", /A teammate changed one item you had also changed/.test(B.banner()) && B.click("#savesClashDismiss") && !/also changed/.test(B.banner()), B.banner());
    })());
    T.push((async()=>{ // Start editing … Save, with the lock
      const {A, B} = await crossed(seed); await name(A, b0, "From A");
      await B.ev("startEditing()"); B.ev(`commit(s=>{ s.bars.find(b=>b.id === ${JSON.stringify(b1)}).chartName = "From B"; })`); await B.ev("save()"); await wait(300);
      B.ev(`commit(s=>{ s.bars.find(b=>b.id === ${JSON.stringify(b1)}).chartNote = undefined; s.bars.find(b=>b.id === ${JSON.stringify(bars[2].id)}).chartName = "Still typing"; })`);
      B.hd._text = A.hd._text; await B.ev("refresh(true)"); await wait(500);
      if (!B.J("file.holdLock")){ await B.ev("startEditing()"); } await wait(4500);
      ok("E1 a crossed Save while editing comes back too, beside what I was still changing", B.J(`S.bars.find(b=>b.id === ${JSON.stringify(b1)}).chartName`) === "From B" && B.J(`S.bars.find(b=>b.id === ${JSON.stringify(bars[2].id)}).chartName`) === "Still typing", B.status());
      await B.ev("save()"); await wait(200);
      ok("E2 …and the next Save shares it with the teammate's change", chart(B.hd._text, b0) === "From A" && chart(B.hd._text, b1) === "From B" && chart(B.hd._text, bars[2].id) === "Still typing", [chart(B.hd._text, b0), chart(B.hd._text, b1), B.status()]);
    })());
    T.push((async()=>{ // rolled back, nobody else saved
      const {B} = await crossed(seed); await name(B, b1, "From B"); await settled(); const n = B.hd.writes, asks = ()=>/isn't in the shared file/.test(B.banner()); await arrives(B, seed, asks);
      ok("O1 a file that went back to an older version isn't changed on its own: it asks", B.hd.writes === n && /One of your saves isn't in the shared file anymore/.test(B.banner()) && /chart name/.test(B.banner()), B.banner());
      const had = B.click("#savesPutBack"); for (let i = 0; i < 50 && asks(); i++) await wait(100);
      ok("O2 …Put them back does it, and the notice goes away", had && chart(B.hd._text, b1) === "From B" && !/isn't in the shared file/.test(B.banner()), chart(B.hd._text, b1));
      await settled(); await arrives(B, seed, asks); const n2 = B.hd.writes, had2 = B.click("#savesDismiss"); await arrives(B, seed.replace(/\n/, "\n ")); 
      ok("O3 …and Leave the file as it is drops it for good", had2 && B.hd.writes === n2 && !/isn't in the shared file/.test(B.banner()), B.banner());
    })());
    T.push((async()=>{ // the teammate had my change and changed it on purpose
      const {A, B} = await crossed(seed); await name(B, b1, "From B"); await settled(); await A.ev("0"); A.hd._text = B.hd._text; await A.ev("refresh(true)"); await name(A, b1, bars[1].chartName || ""); const n = B.hd.writes; await arrives(B, A.hd._text);
      ok("D1 a teammate who had my change and undid it is left alone", B.hd.writes === n && chart(B.hd._text, b1) !== "From B" && !/isn't in the shared file/.test(B.banner()), chart(B.hd._text, b1));
    })());
    T.push((async()=>{ // Overwrite with mine keeps the file's list of changes
      const {A, B} = await crossed(seed); await A.ev("startEditing()"); A.ev(`commit(s=>{ s.bars.find(b=>b.id === ${JSON.stringify(b0)}).chartName = "From A"; })`);
      await name(B, b1, "From B"); await settled(); const theirs = B.hd._text; A.hd._text = theirs;
      A.ev(`showConflict(parseText(${JSON.stringify(theirs)}), ${JSON.stringify(theirs)}, "test")`); [...A.w.document.querySelectorAll("#banners button")].find(x=>/Overwrite with mine/.test(x.textContent)).click(); await wait(400);
      const over = A.hd._text, n = B.hd.writes; await arrives(B, over);
      ok("D2 a file a teammate chose to overwrite stays overwritten", chart(over, b0) === "From A" && chart(over, b1) !== "From B" && B.hd.writes === n && B.hd._text === over, [chart(over, b1), n, B.hd.writes]);
    })());
    T.push((async()=>{ // closed before the file arrived, opened again later
      const {A, B} = await crossed(seed); await name(A, b0, "From A"); await name(B, b1, "From B"); const kept = B.w.localStorage.getItem("sightline-my-saves") || "[]"; B.w.close();
      const h = disk(seed), C = await open(h, 1); C.w.localStorage.setItem("sightline-my-saves", kept); await arrives(C, A.hd._text, ()=>/Put back what/.test(C.status()));
      ok("R1 it works after closing the plan and opening it again", chart(h._text, b0) === "From A" && chart(h._text, b1) === "From B", chart(h._text, b1));
    })());
    T.push((async()=>{ // always losing: it stops
      const {A, B} = await crossed(seed); await name(A, b0, "From A"); await name(B, b1, "From B"); await settled();
      if (B.ev("typeof mySaves") === "function") B.ev("putMySaves(mySaves().map(x=>({...x, tries:PUTBACK_TRIES})))"); const n = B.hd.writes; await arrives(B, A.hd._text, ()=>/stay saved/.test(B.banner()));
      ok("G1 after five tries it stops, keeps a copy and says so", B.hd.writes === n && /didn't stay saved/.test(B.banner()) && /put back 5 times/.test(B.banner()) && B.J("_dl").some(x=>/mine/.test(x.n) && chart(x.t, b1) === "From B"), B.banner());
    })());
    const res = await Promise.allSettled(T); res.filter(x=>x.status === "rejected").forEach(x=>ok("ran without throwing", false, x.reason && x.reason.stack));
  } catch(e){ ok("ran without throwing", false, e && e.stack); }
  console.log(R.join("\n")); const f = R.filter(r=>r.startsWith("FAIL")).length; console.log(`\n${R.length - f}/${R.length} passed`); process.exit(f ? 1 : 0);
})();
