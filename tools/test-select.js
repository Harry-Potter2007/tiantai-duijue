// 双浏览器实例测试：房主 9222 / 客机 9223（避免隐藏标签导致 rAF 停摆）
const CDP_A = 'http://localhost:9222';
const CDP_B = 'http://localhost:9223';
const SITE = process.env.SITE || 'http://127.0.0.1:3210/';
const JOIN = SITE.includes('?') ? SITE + '&room=' : SITE + '?room=';
const wait = ms => new Promise(r => setTimeout(r, ms));
async function newTab(base, url) { const r = await fetch(base + '/json/new?' + encodeURIComponent(url), { method: 'PUT' }); return r.json(); }
class Page {
  constructor(info) { this.info = info; this.id = 0; this.pending = new Map(); }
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
  async press(c) { await this.eval(`window.NETKEYS.add('${c}');window.netSendKeys()`); }
  async release(c) { await this.eval(`window.NETKEYS.delete('${c}');window.netSendKeys()`); }
}
(async () => {
  const a = await new Page(await newTab(CDP_A, SITE)).connect();
  await a.until("typeof loaded!=='undefined'&&loaded", 25000);
  await a.eval("document.getElementById('netbtn').click()");
  await a.eval("document.getElementById('npCreate').click()");
  await a.until("window.NETROLE==='host'");
  const code = await a.eval("document.getElementById('npCodeShow').textContent");
  console.log('房间码:', code);

  const b = await new Page(await newTab(CDP_B, JOIN + code)).connect();
  await b.until("typeof loaded!=='undefined'&&loaded", 25000);
  await b.until("window.NETROLE==='guest'", 15000);

  /* ── 选角 ── */
  await a.eval("enterSelect()");
  await b.until("phase==='select'", 8000);
  console.log('客机进入选角 ✔  draft:', await b.eval("JSON.stringify(draft)"));

  const before = await a.eval("draft[1]");
  await b.press('ArrowRight'); await wait(120); await b.release('ArrowRight');
  await wait(300);
  const after = await a.eval("draft[1]");
  console.log('客机换角色:', before, '->', after, after !== before ? '✔' : '✘');
  console.log('客机视图 draft:', await b.eval("JSON.stringify(draft)"), '房主:', await a.eval("JSON.stringify(draft)"));

  await a.eval("pick(0,(draft[0]+1)%roster.length)");
  await wait(250);
  console.log('房主换 1P 后双方 draft:', await a.eval("JSON.stringify(draft)"), '/', await b.eval("JSON.stringify(draft)"));

  await b.press('Digit1'); await wait(100); await b.release('Digit1');
  await wait(250);
  console.log('ready 房主/客机:', await a.eval("JSON.stringify(ready)"), '/', await b.eval("JSON.stringify(ready)"));

  await a.eval("confirmPick(0)");
  await b.until("phase==='play'", 15000);
  await a.until("phase==='play'", 15000);
  console.log('开局 ✔ 角色:', await a.eval("names.join('/')"), '/', await b.eval("names.join('/')"));

  /* ── 2P 必杀 ── */
  await a.eval("players[1].power=100;players[1].specialSpent=false");
  await wait(150);
  await b.press('Digit3'); await wait(120); await b.release('Digit3');
  await wait(600);
  const st = await a.eval("JSON.stringify({spent:players[1].specialSpent,cast:players[1].cast,ride:players[1].ride})");
  console.log('2P 必杀:', st);
  console.log(JSON.parse(st).spent ? '✔ 2P 必杀已释放' : '✘ 未释放');

  await wait(2500);
  console.log('客机状态:', await b.eval("JSON.stringify({ph:phase,clock:Math.round(clock),ride:players[1].ride,cast:players[1].cast,t:window.NETLAST&&window.NETLAST.t})"));
  console.log('房主状态:', await a.eval("JSON.stringify({ph:phase,clock:Math.round(clock),tick:Math.round(tick),cast:players[1].cast})"));

  const durl = await b.eval("document.querySelector('canvas').toDataURL('image/png')");
  require('fs').writeFileSync('D:/computerwork/projects/game/shots/guest-special.png', Buffer.from(durl.split(',')[1], 'base64'));

  console.log('错误 房主:', await a.eval("(window.__errs||[]).join(' | ')") || '无');
  console.log('错误 客机:', await b.eval("(window.__errs||[]).join(' | ')") || '无');
  process.exit(0);
})().catch(e => { console.error('✘', e.message); process.exit(1); });
