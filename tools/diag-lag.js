// 诊断：客机快照到达率与延迟
const CDP = 'http://localhost:9222';
const SITE = process.env.SITE || 'http://127.0.0.1:3210/';
const JOIN = SITE.includes('?') ? SITE + '&room=' : SITE + '?room=';
const wait = ms => new Promise(r => setTimeout(r, ms));
async function newTab(url) { const r = await fetch(CDP + '/json/new?' + encodeURIComponent(url), { method: 'PUT' }); return r.json(); }
class Page {
  constructor(i) { this.info = i; this.id = 0; this.pending = new Map(); }
  async connect() {
    this.ws = new WebSocket(this.info.webSocketDebuggerUrl);
    await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && this.pending.has(m.id)) { this.pending.get(m.id)(m); this.pending.delete(m.id); } };
    await this.send('Runtime.enable');
    await this.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => { });
    return this;
  }
  send(m, p) { const id = ++this.id; return new Promise(res => { this.pending.set(id, res); this.ws.send(JSON.stringify({ id, method: m, params: p })); }); }
  async eval(e) { const r = await this.send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
  async until(e, ms = 20000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await this.eval(e)) return true; await wait(200); } throw new Error('超时 ' + e); }
}
(async () => {
  const a = await new Page(await newTab(SITE)).connect();
  await a.until("typeof loaded!=='undefined'&&loaded");
  await a.eval("document.getElementById('netbtn').click()");
  await a.eval("document.getElementById('npCreate').click()");
  await a.until("window.NETROLE==='host'");
  const code = await a.eval("document.getElementById('npCodeShow').textContent");
  const b = await new Page(await newTab(JOIN + code)).connect();
  await b.until("typeof loaded!=='undefined'&&loaded");
  await b.until("window.NETROLE==='guest'", 12000);
  await a.eval("launchMatch(); sync()");
  await b.until("phase==='play'", 12000);
  await wait(500);

  // 埋点：记录快照到达时间
  await b.eval("window.__arr=[];const _om=onMessage;");
  await b.eval(`(()=>{const old=window.__onS; window.__tickHook=true;})()`);
  await b.eval("window.__lastT=0; window.__cnt=0; window.__maxGap=0;");
  await b.eval(`(()=>{ const orig=window.NETLAST; let last=performance.now();
    Object.defineProperty(window,'__probe',{value:true});
  })()`);

  // 直接统计 NETLAST 变化
  const r = await b.eval(`new Promise(res=>{
    let n=0, last=performance.now(), maxGap=0, gaps=[], lastT=null, dtSum=0, dtN=0;
    const t0=performance.now();
    const iv=setInterval(()=>{
      const cur=window.NETLAST&&window.NETLAST.t;
      if(cur!==lastT){ n++; const now=performance.now(); if(lastT!==null){ const g=now-last; gaps.push(Math.round(g)); if(g>maxGap)maxGap=g; } last=now; lastT=cur; }
      if(performance.now()-t0>3000){ clearInterval(iv); res(JSON.stringify({frames:n, hz:+(n/3).toFixed(1), maxGap:Math.round(maxGap), avgGap:Math.round(gaps.reduce((s,x)=>s+x,0)/(gaps.length||1))})); }
    },4);
  })`);
  console.log('客机快照到达:', r);

  // 位置滞后测量
  await a.eval("window.NETKEYS=new Set(['ArrowRight'])");
  const samples = [];
  for (let i = 0; i < 8; i++) {
    await wait(120);
    const ax = await a.eval("players[1].x");
    const bx = await b.eval("players[1].x");
    samples.push({ ax: Math.round(ax), bx: Math.round(bx), d: Math.round(ax - bx) });
  }
  await a.eval("window.NETKEYS=new Set()");
  console.log('位置采样(房主/客机/差):', samples.map(s => s.ax + '/' + s.bx + '/' + s.d).join('  '));
  console.log('平均滞后像素:', Math.round(samples.reduce((s, x) => s + x.d, 0) / samples.length));
  process.exit(0);
})().catch(e => { console.error('✘', e.message); process.exit(1); });
