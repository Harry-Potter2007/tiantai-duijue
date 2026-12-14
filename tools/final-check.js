// 线上最终验收：客机画面 + 邀请链接
const CDP = 'http://localhost:9222';
const SITE = process.env.SITE;
const JOIN = SITE.includes('?') ? SITE + '&room=' : SITE + '?room=';
const fs = require('fs');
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
  async until(e, ms = 25000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await this.eval(e)) return true; await wait(200); } throw new Error('超时 ' + e); }
  async shot(f) { const r = await this.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(f, Buffer.from(r.result.data, 'base64')); }
}
(async () => {
  const a = await new Page(await newTab(SITE)).connect();
  await a.until("typeof loaded!=='undefined'&&loaded");
  await a.eval("document.getElementById('netbtn').click()");
  await a.eval("document.getElementById('npCreate').click()");
  await a.until("window.NETROLE==='host'");
  const code = await a.eval("document.getElementById('npCodeShow').textContent");
  console.log('房间码:', code);

  // 邀请链接内容
  const link = await a.eval("(()=>{const u=new URL(location.href);u.searchParams.set('room',document.getElementById('npCodeShow').textContent);return u.toString()})()");
  console.log('邀请链接:', link);

  const b = await new Page(await newTab(JOIN + code)).connect();
  await b.until("typeof loaded!=='undefined'&&loaded");
  await b.until("window.NETROLE==='guest'", 15000);
  await wait(600);
  await b.shot('D:/computerwork/projects/game/shots/guest-wait.png');

  await a.eval("launchMatch(); sync()");
  await b.until("phase==='play'", 15000);
  await wait(700);
  // 客机出招，制造画面变化
  await b.eval("window.NETKEYS.add('ArrowLeft');window.netSendKeys()");
  await wait(420);
  await b.eval("window.NETKEYS.delete('ArrowLeft');window.NETKEYS.add('Digit2');window.netSendKeys()");
  await wait(160);
  await b.shot('D:/computerwork/projects/game/shots/guest-play.png');
  await b.eval("window.NETKEYS.delete('Digit2');window.netSendKeys()");

  console.log('客机 RTT:', await b.eval("document.getElementById('npRtt').textContent"));
  console.log('客机错误:', await b.eval("(window.__errs||[]).join(' | ')") || '无');
  console.log('房主错误:', await a.eval("(window.__errs||[]).join(' | ')") || '无');
  process.exit(0);
})().catch(e => { console.error('✘', e.message); process.exit(1); });
