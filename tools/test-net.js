// 联机协议端到端测试：房主创建 → 客机加入 → 按键上行 → 快照下行
const BASE = process.argv[2] || 'http://127.0.0.1:3210';
const WS_URL = BASE.replace(/^http/, 'ws') + '/ws';

function client(name) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(WS_URL);
    const box = { ws, msgs: [], name };
    ws.onmessage = e => { const d = JSON.parse(e.data); box.msgs.push(d); };
    ws.onopen = () => res(box);
    ws.onerror = e => rej(new Error(name + ' 连接失败'));
  });
}
const wait = ms => new Promise(r => setTimeout(r, ms));
const last = (box, t) => [...box.msgs].reverse().find(m => m.t === t);

(async () => {
  // HTTP 检查
  for (const p of ['/', '/game.js', '/net.js', '/assets/00.webp', '/audio/zhu.mp3', '/healthz']) {
    const r = await fetch(BASE + p);
    console.log(String(r.status).padEnd(4), (r.headers.get('content-type') || '').padEnd(26), p,
      r.headers.get('content-encoding') ? '[gzip]' : '');
  }

  const host = await client('host');
  host.ws.send(JSON.stringify({ t: 'create' }));
  await wait(120);
  const room = last(host, 'room');
  if (!room) throw new Error('未收到房间号');
  console.log('\n房主房间号:', room.code);

  const guest = await client('guest');
  guest.ws.send(JSON.stringify({ t: 'join', code: room.code }));
  await wait(150);
  console.log('客机加入结果:', JSON.stringify(last(guest, 'joined') || last(guest, 'err')));
  console.log('房主收到 peer:', JSON.stringify(last(host, 'peer')));

  // 客机按键上行
  guest.ws.send(JSON.stringify({ t: 'k', d: ['ArrowRight', 'Digit1'] }));
  await wait(100);
  console.log('房主收到按键:', JSON.stringify(last(host, 'k')));

  // 房主快照下行
  const snap = { t: 's', d: { t: 1, ph: 'play', ck: 60000, ct: 0, p: [{ hp: 200, pw: 35, x: 400, y: 0, f: 1, a: null, ag: 0, st: 0, fz: 0, sl: 0, be: 0, ra: 0, ri: 0, do: 0, pi: 0, cu: 0, tr: 200, sc: 0 }, { hp: 180, pw: 50, x: 1000, y: 0, f: -1, a: 'punch', ag: 100, st: 0, fz: 0, sl: 0, be: 0, ra: 0, ri: 0, do: 0, pi: 0, cu: 0, tr: 180, sc: 0 }], s: [], r: [] } };
  host.ws.send(JSON.stringify(snap));
  await wait(100);
  const got = last(guest, 's');
  console.log('客机收到快照:', got ? '是, 血量=' + got.d.p.map(p => p.hp).join('/') : '否');

  // 开局通知
  host.ws.send(JSON.stringify({ t: 'm', d: { picks: [0, 2], names: ['望前臣', '奶龙'], score: [0, 0], round: 1 } }));
  await wait(100);
  console.log('客机收到开局:', JSON.stringify(last(guest, 'm')));

  // 延迟测量
  guest.ws.send(JSON.stringify({ t: 'ping', s: 1 }));
  await wait(80);
  console.log('pong:', JSON.stringify(last(guest, 'pong')));

  // 客机断开 → 房主应收到 peer left
  guest.ws.close();
  await wait(200);
  console.log('客机断开后房主:', JSON.stringify(last(host, 'peer')));

  // 房主断开 → 客机重连应提示房间不存在
  const g2 = await client('guest2');
  g2.ws.send(JSON.stringify({ t: 'join', code: room.code }));
  await wait(150);
  console.log('再进原房间:', JSON.stringify(last(g2, 'joined') || last(g2, 'err')));
  g2.ws.close();
  host.ws.close();
  await wait(100);
  console.log('\n测试结束');
  process.exit(0);
})().catch(e => { console.error('测试失败:', e.message); process.exit(1); });
