// 诊断：必杀期间房主/客机是否还在跑
const CDP = 'http://localhost:9222';
const SITE = 'http://127.0.0.1:3210/';
const JOIN = SITE + '?room=';
const wait = ms => new Promise(r => setTimeout(r, ms));
async function newTab(u) { const r = await fetch(CDP + '/json/new?' + encodeURIComponent(u), { method: 'PUT' }); return r.json(); }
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
  async until(e, ms = 15000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await this.eval(e)) return true; await wait(150); } throw new Error('超时 ' + e); }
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
  await wait(1000);

  for (let i = 0; i < 5; i++) {
    const host = await a.eval("JSON.stringify({ph:phase,paused,clock:Math.round(clock),tick:Math.round(tick),ws:NETC.open,peer:NETPEER})");
    const guest = await b.eval("JSON.stringify({ph:phase,paused,clock:Math.round(clock),t:window.NETLAST&&window.NETLAST.t})");
    console.log('房主', host);
    console.log('客机', guest);
    await wait(700);
  }
  process.exit(0);
})().catch(e => { console.error('✘', e.message); process.exit(1); });
