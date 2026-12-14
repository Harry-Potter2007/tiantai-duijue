// 截取房主与客机在对战中的实际画面
const CDP = 'http://localhost:9222';
const SITE = 'http://127.0.0.1:3210/';
const fs = require('fs');
const wait = ms => new Promise(r => setTimeout(r, ms));

async function newTab(url) {
  const r = await fetch(CDP + '/json/new?' + encodeURIComponent(url), { method: 'PUT' });
  return r.json();
}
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
  send(method, params) { const id = ++this.id; return new Promise(res => { this.pending.set(id, res); this.ws.send(JSON.stringify({ id, method, params })); }); }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    return r.result && r.result.result ? r.result.result.value : undefined;
  }
  async until(expr, ms = 15000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await this.eval(expr)) return true; await wait(150); } throw new Error('超时 ' + expr); }
  async shot(file) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(file, Buffer.from(r.result.data, 'base64'));
  }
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
  await wait(900);

  // 客机走位 + 出拳，让画面动起来
  await b.eval("window.NETKEYS.add('ArrowLeft');window.netSendKeys()");
  await wait(500);
  await b.eval("window.NETKEYS.delete('ArrowLeft');window.NETKEYS.add('Digit1');window.netSendKeys()");
  await wait(180);
  await a.shot('D:/computerwork/projects/game/shots/host.png');
  await b.shot('D:/computerwork/projects/game/shots/guest.png');
  await b.eval("window.NETKEYS.delete('Digit1');window.netSendKeys()");

  console.log('房主血量:', await a.eval("players.map(p=>Math.round(p.hp)).join('/')"));
  console.log('客机血量:', await b.eval("players.map(p=>Math.round(p.hp)).join('/')"));
  console.log('客机动作:', await b.eval("players[1].action+'/'+players[0].action"));
  console.log('客机错误:', await b.eval("(window.__errs||[]).join(' | ')") || '无');
  process.exit(0);
})().catch(e => { console.error('失败:', e.message); process.exit(1); });
