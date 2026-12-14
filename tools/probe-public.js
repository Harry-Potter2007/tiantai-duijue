// 线上环境检查：页面加载 + WebSocket 升级是否可用
const CDP = 'http://localhost:9222';
const URL_ = process.argv[2];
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
  const a = await new Page(await newTab(URL_)).connect();
  await a.until("typeof loaded!=='undefined'&&loaded", 30000);
  console.log('页面加载 ✔  资源数:', await a.eval("sprites.filter(i=>i.naturalWidth>0).length+'/'+sprites.length"));

  // 直接测 WS 握手
  const probe = await a.eval(`new Promise(res=>{
    const t0=performance.now();
    let ws; try{ ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws'); }catch(e){ return res('构造失败:'+e.message) }
    const to=setTimeout(()=>res('超时 8s'),8000);
    ws.onopen=()=>{ clearTimeout(to); res('open ✔ ' + Math.round(performance.now()-t0) + 'ms'); ws.close(); };
    ws.onerror=()=>{ clearTimeout(to); res('error ✘'); };
    ws.onclose=e=>{ clearTimeout(to); res('close ✘ code='+e.code+' clean='+e.wasClean); };
  })`);
  console.log('WebSocket 探测:', probe);
  process.exit(0);
})().catch(e => { console.error('✘', e.message); process.exit(1); });
