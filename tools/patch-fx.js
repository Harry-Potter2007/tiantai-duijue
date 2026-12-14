// 补充：震屏、提示文字同步 + 音效转发
const fs = require('fs');
const G = 'D:/computerwork/projects/game/site/game.js';
const N = 'D:/computerwork/projects/game/site/net.js';
let g = fs.readFileSync(G, 'utf8');
let n = fs.readFileSync(N, 'utf8');

function must(s, a) { if (!s.includes(a)) throw new Error('未匹配: ' + a.slice(0, 50)); }

// 1) 快照增加震屏与提示文字
must(g, '  sc:score,rd:round,wn:win,rv:round>0,');
g = g.replace('  sc:score,rd:round,wn:win,rv:round>0,',
  '  sc:score,rd:round,wn:win,rv:round>0,sk:Math.round(shake*100),');

must(g, '   fl:Math.round(q.flash*100),dh:q.dash?[q.dash.d,Math.round(q.dash.t*1000)]:0})),');
g = g.replace('   fl:Math.round(q.flash*100),dh:q.dash?[q.dash.d,Math.round(q.dash.t*1000)]:0})),',
  '   fl:Math.round(q.flash*100),dh:q.dash?[q.dash.d,Math.round(q.dash.t*1000)]:0,\n' +
  '   nt:q.note||"",nt2:Math.round(q.noteT*100)})),');

// 2) 还原震屏与提示
must(g, ' if(o.sc)score=o.sc.slice();if(o.rd)round=o.rd;if(o.wn!==undefined)win=o.wn;');
g = g.replace(' if(o.sc)score=o.sc.slice();if(o.rd)round=o.rd;if(o.wn!==undefined)win=o.wn;',
  ' if(o.sc)score=o.sc.slice();if(o.rd)round=o.rd;if(o.wn!==undefined)win=o.wn;\n if(o.sk!==undefined)shake=o.sk/100;');

must(g, '  p.guard=!!d.gd;p.speed=d.sp||0;p.walk=(d.wk||0)/100;p.land=(d.ln||0)/100;p.flash=(d.fl||0)/100;');
g = g.replace('  p.guard=!!d.gd;p.speed=d.sp||0;p.walk=(d.wk||0)/100;p.land=(d.ln||0)/100;p.flash=(d.fl||0)/100;',
  '  p.guard=!!d.gd;p.speed=d.sp||0;p.walk=(d.wk||0)/100;p.land=(d.ln||0)/100;p.flash=(d.fl||0)/100;\n' +
  '  p.note=d.nt||"";p.noteT=(d.nt2||0)/100;');

// 3) 音效转发：房主把 sound(id) 同步给客机
must(n, '/* ── 房主：30Hz 快照 ── */');
n = n.replace('/* ── 房主：30Hz 快照 ── */', `/* ── 音效转发（房主 → 客机）── */
const _sound = window.sound;
let sfxBudget = 8;
setInterval(() => { sfxBudget = 8; }, 100);
window.sound = function (id) {
  _sound(id);
  if (role === 'host' && peerIn && ws && ws.readyState === 1 && sfxBudget > 0) {
    sfxBudget--; raw({ t: 'x', n: id });
  }
};

/* ── 房主：30Hz 快照 ── */`);

must(n, "    case 'm':\n      applyMatch(d.d);\n      break;");
n = n.replace("    case 'm':\n      applyMatch(d.d);\n      break;",
  "    case 'm':\n      applyMatch(d.d);\n      break;\n    case 'x':\n      _sound(d.n);\n      break;");

fs.writeFileSync(G, g);
fs.writeFileSync(N, n);
console.log('已补充震屏/提示/音效同步');
