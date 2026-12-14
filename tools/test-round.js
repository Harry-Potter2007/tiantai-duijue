// 回合流程测试：KO → 结算 → 再来一局，验证客机全程跟随
const CDP = 'http://localhost:9222';
const SITE = 'http://127.0.0.1:3210/';
const wait = ms => new Promise(r => setTimeout(r, ms));
async function newTab(url) { const r = await fetch(CDP + '/json/new?' + encodeURIComponent(url), { method: 'PUT' }); return r.json(); }
class Page {
  constructor(i) { this.info = i; this.id = 0; this.pending = new Map(); }
  async connect() {
    this.ws = new WebSocket(this.info.webSocketDebuggerUrl);
    await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && this.pending.has(m.id)) { this.pending.get(m.id)(m); this.pending.delete(m.id); } };
    await this.send('Runtime.enable');
    await this.send('Page.enable').catch(() => { });
    await this.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => { });
    return this;
  }
  send(m, p) { const id = ++this.id; return new Promise(res => { this.pending.set(id, res); this.ws.send(JSON.stringify({ id, method: m, params: p })); }); }
  async eval(e) { const r = await this.send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
  async until(e, ms = 15000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await this.eval(e)) return true; await wait(150); } throw new Error('超时 ' + e); }
}
(async () => {
  const a = await new Page(await newTab(SITE)).connect();
  await a.until("typeof loaded!=='undefined'&&loaded", 20000);
  await a.eval("document.getElementById('netbtn').click()");
  await a.eval("document.getElementById('npCreate').click()");
  await a.until("window.NETROLE==='host'", 8000);
  const code = await a.eval("document.getElementById('npCodeShow').textContent");
  const b = await new Page(await newTab(SITE + '?room=' + code)).connect();
  await b.until("typeof loaded!=='undefined'&&loaded", 20000);
  await b.until("window.NETROLE==='guest'", 12000);
  await a.eval("launchMatch(); sync()");
  await b.until("phase==='play'", 10000);
  await wait(600);

  const size = await a.eval("JSON.stringify(netSnap()).length");
  console.log('单帧快照字节数:', size, ' 30Hz ≈', (size * 30 / 1024).toFixed(1), 'KB/s');

  // 房主把 1P 血量打空触发 KO
  await a.eval("players[0].hp=0");
  await a.until("phase==='ko'", 5000);
  console.log('房主进入 KO ✔');
  await b.until("phase==='ko'", 5000);
  console.log('客机进入 KO ✔');
  // 第二回合再 KO 一次，比分到 2 才进结算
  await a.until("phase==='play'", 12000);
  await b.until("phase==='play'", 12000);
  console.log('第二回合开始 ✔ round=' + await a.eval('round'));
  await wait(500);
  await a.eval('players[0].hp=0');
  await a.until("phase==='result'", 12000);
  await b.until("phase==='result'", 8000);
  const hs = await a.eval("JSON.stringify([score,win,round])");
  const gs = await b.eval("JSON.stringify([score,win,round])");
  console.log('结算 房主:', hs, ' 客机:', gs, hs === gs ? '✔ 一致' : '✘ 不一致');

  // 再来一局
  await a.eval("launchMatch(); sync()");
  await b.until("round===2||phase==='intro'", 8000);
  const hr = await a.eval("JSON.stringify([score,round,phase])");
  const gr = await b.eval("JSON.stringify([score,round,phase])");
  console.log('第二局 房主:', hr, ' 客机:', gr);

  // 房主返回首页
  await a.eval("setup(true); sync()");
  await b.until("phase==='home'", 6000);
  console.log('客机跟随返回首页 ✔');

  console.log('客机错误:', await b.eval("(window.__errs||[]).join(' | ')") || '无');
  console.log('房主错误:', await a.eval("(window.__errs||[]).join(' | ')") || '无');
  process.exit(0);
})().catch(e => { console.error('✘', e.message); process.exit(1); });
