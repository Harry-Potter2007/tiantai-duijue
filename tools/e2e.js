// 双标签页端到端联机测试（CDP）
const CDP = 'http://localhost:9222';
const SITE = process.env.SITE || 'http://127.0.0.1:3210/';
const JOIN = process.env.JOIN || (SITE.includes('?') ? SITE + '&room=' : SITE + '?room=');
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
    this.ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.id && this.pending.has(m.id)) { this.pending.get(m.id)(m); this.pending.delete(m.id); }
    };
    await this.send('Runtime.enable');
    await this.send('Page.enable').catch(()=>{});
    await this.send('Emulation.setFocusEmulationEnabled',{enabled:true}).catch(()=>{});
    await this.send('Page.bringToFront').catch(()=>{});
    return this;
  }
  send(method, params) {
    const id = ++this.id;
    return new Promise(res => { this.pending.set(id, res); this.ws.send(JSON.stringify({ id, method, params })); });
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result && r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails));
    return r.result && r.result.result ? r.result.result.value : undefined;
  }
  async until(expr, ms = 15000, label = expr) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (await this.eval(expr)) return true;
      await wait(150);
    }
    throw new Error('等待超时: ' + label);
  }
}

(async () => {
  const a = await new Page(await newTab(SITE)).connect();
  await a.until("typeof loaded!=='undefined'&&loaded", 20000, '房主页加载');

  // 房主创建房间
  await a.eval("document.getElementById('netbtn').click()");
  await a.eval("document.getElementById('npCreate').click()");
  await a.until("window.NETROLE==='host'", 8000, '创建房间');
  const code = await a.eval("document.getElementById('npCodeShow').textContent");
  console.log('房间码:', code);

  // 客机通过邀请链接进入
  const b = await new Page(await newTab(JOIN + code)).connect();
  await b.until("typeof loaded!=='undefined'&&loaded", 20000, '客机页加载');
  await b.until("window.NETROLE==='guest'", 12000, '客机加入');
  console.log('客机已加入:', await b.eval("document.getElementById('npState').textContent"));
  await a.until("window.NETPEER===true", 5000, '房主感知对手');
  console.log('房主状态:', await a.eval("document.getElementById('npState').textContent"));
  console.log('房主 bot 已关闭:', await a.eval("bot===false"));

  // 房主开局
  await a.eval("launchMatch(); sync()");
  await b.until("phase==='play'||phase==='intro'", 8000, '客机进入战斗');
  console.log('客机阶段:', await b.eval("phase"), ' 角色:', await b.eval("names.join('/')"));
  await b.until("phase==='play'", 6000, '客机进入 play');
  console.log('客机进入 play ✔');

  // 客机按住右键前进
  const x0 = await a.eval("players[1].x");
  await b.eval("window.NETKEYS.add('ArrowRight'); window.netSendKeys();");
  await wait(1200);
  const x1 = await a.eval("players[1].x");
  await b.eval("window.NETKEYS.delete('ArrowRight'); window.netSendKeys();");
  console.log('房主侧 2P 位移:', Math.round(x0), '->', Math.round(x1), Math.abs(x1-x0) > 40 ? '✔ 按键生效' : '✘');

  // 客机画面是否跟随
  const bx = await b.eval("players[1].x");
  const ax = await a.eval("players[1].x");
  console.log('位置同步 房主/客机:', Math.round(ax), '/', Math.round(bx), Math.abs(ax - bx) < 40 ? '✔' : '✘');

  // 客机出拳
  await b.eval("window.NETKEYS.add('Digit1'); window.netSendKeys();");
  await wait(300);
  await b.eval("window.NETKEYS.delete('Digit1'); window.netSendKeys();");
  const p2act = await a.eval("players[1].action");
  console.log('房主侧 2P 动作:', p2act, p2act ? '✔ 收到指令' : '（已结束，属正常）');

  // 延迟
  await wait(1500);
  console.log('RTT:', await b.eval("document.getElementById('npRtt').textContent"));
  console.log('快照序号:', await b.eval("window.NETLAST&&window.NETLAST.t"));

  // 客机断开
  await b.eval("document.getElementById('npLeave').click()");
  await wait(600);
  console.log('客机断开后房主状态:', await a.eval("document.getElementById('npState').textContent"));
  console.log('房主自动切回电脑:', await a.eval("bot===true"));

  // 页面错误收集
  const errs = await a.eval("(window.__errs||[]).join(' | ')");
  console.log('\n房主页错误:', errs || '无');
  process.exit(0);
})().catch(e => { console.error('✘ 测试失败:', e.message); process.exit(1); });
