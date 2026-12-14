// 修复：1) 2P 必杀键无效  2) 客机不能选角
const fs = require('fs');
const G = 'D:/computerwork/projects/game/site/game.js';
const N = 'D:/computerwork/projects/game/site/net.js';
let g = fs.readFileSync(G, 'utf8');
let n = fs.readFileSync(N, 'utf8');
const must = (s, a) => { if (!s.includes(a)) throw new Error('未匹配: ' + a.slice(0, 60)); };

/* ── game.js ── */
// 1. 客机按键改为镜像进 held/pressed，走与本地玩家相同的输入路径
must(g, ` const remote=(typeof NETROLE!=='undefined'&&NETROLE==='host'&&p.i===1&&NETC&&NETC.open&&typeof NETPEER!=='undefined'&&NETPEER);
 const down=k=>cpu?aiKeys.includes(k):(remote?NETKEYS.has(keys[1][k]):held.has(keys[p.i][k]));
 const tap=k=>cpu?aiTap.includes(k):(remote?NETKEYS.has(keys[1][k]):pressed.has(keys[p.i][k]));`);
g = g.replace(` const remote=(typeof NETROLE!=='undefined'&&NETROLE==='host'&&p.i===1&&NETC&&NETC.open&&typeof NETPEER!=='undefined'&&NETPEER);
 const down=k=>cpu?aiKeys.includes(k):(remote?NETKEYS.has(keys[1][k]):held.has(keys[p.i][k]));
 const tap=k=>cpu?aiTap.includes(k):(remote?NETKEYS.has(keys[1][k]):pressed.has(keys[p.i][k]));`,
` const down=k=>cpu?aiKeys.includes(k):held.has(keys[p.i][k]);
 const tap=k=>cpu?aiTap.includes(k):pressed.has(keys[p.i][k]);`);

// 2. 清键时保留客机正按住的键，避免开局后 2P 需要重新按键
must(g, 'function clearKeys(){held.clear();pressed.clear()}');
g = g.replace('function clearKeys(){held.clear();pressed.clear()}',
`function clearKeys(){
 held.clear();pressed.clear();
 if(typeof NETKEYS!=='undefined')for(const k of NETKEYS)held.add(k);
}`);

/* ── net.js ── */
// 3. 收到客机按键：镜像到 held/pressed，选角时驱动本地选角逻辑
must(n, `    case 'k':
      window.NETKEYS = new Set(d.d || []);
      break;`);
n = n.replace(`    case 'k':
      window.NETKEYS = new Set(d.d || []);
      break;`,
`    case 'k': {
      const next = new Set(d.d || []);
      const prev = window.NETKEYS;
      if (role === 'host') {
        for (const k of prev) if (!next.has(k)) held.delete(k);
        for (const k of next) {
          if (prev.has(k)) continue;
          held.add(k);
          if (typeof phase !== 'undefined' && phase === 'play') pressed.add(k);
          if (typeof phase !== 'undefined' && phase === 'select') guestSelectKey(k);
        }
      }
      window.NETKEYS = next;
      break;
    }`);

// 4. 选角键转发 + 选角画面同步
must(n, '/* ── 房主：50Hz 快照 ── */');
n = n.replace('/* ── 房主：50Hz 快照 ── */',
`/* ── 选角：客机按键只驱动 2P ── */
const SEL_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'Digit1', 'Digit3']);
function guestSelectKey(k) {
  if (!SEL_KEYS.has(k)) return;
  if (typeof selectInput !== 'function') return;
  selectInput(k);
}

/* ── 选角画面同步（房主 → 客机）── */
let selSent = false;
setInterval(() => {
  if (role !== 'host' || !peerIn) return;
  if (typeof phase === 'undefined') return;
  if (phase === 'select') {
    raw({ t: 'sel', d: { p: draft.slice(), v: viewOff.slice(), r: ready.slice() } });
    selSent = true;
  } else if (selSent) {
    selSent = false;
    raw({ t: 'selend', ph: phase });
  }
}, 66);

/* ── 房主：50Hz 快照 ── */`);

// 5. 客机接收选角状态
must(n, `    case 'x':
      _sound(d.n);
      break;`);
n = n.replace(`    case 'x':
      _sound(d.n);
      break;`,
`    case 'x':
      _sound(d.n);
      break;
    case 'sel':
      if (role !== 'guest' || !d.d) break;
      draft = d.d.p.slice();
      viewOff = d.d.v.slice();
      ready = d.d.r.slice();
      if (!beforeSelect) beforeSelect = { paused: false, phase: 'home', tick: 0, line: 0 };
      if (phase !== 'select') { phase = 'select'; sync(); }
      else syncSelect();
      break;
    case 'selend':
      if (role !== 'guest') break;
      _setup(true);
      window.NETLAST = null;
      sync();
      break;`);

// 6. 客机选角界面禁用鼠标点击（避免本地状态与房主不一致）
must(n, 'body.netguest #start,body.netguest #mode,body.netguest #choose,body.netguest #peek,body.netguest #rightPeek{pointer-events:none;opacity:.32}');
n = n.replace('body.netguest #start,body.netguest #mode,body.netguest #choose,body.netguest #peek,body.netguest #rightPeek{pointer-events:none;opacity:.32}',
'body.netguest #start,body.netguest #mode,body.netguest #choose,body.netguest #peek,body.netguest #rightPeek{pointer-events:none;opacity:.32}\nbody.netguest #selection{pointer-events:none}');

fs.writeFileSync(G, g);
fs.writeFileSync(N, n);
console.log('补丁已应用');
