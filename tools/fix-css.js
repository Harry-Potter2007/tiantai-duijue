// 重写 net.js 中的样式块（修复游戏全局 button 规则污染）
const fs = require('fs');
const FILE = 'D:/computerwork/projects/game/site/net.js';
let s = fs.readFileSync(FILE, 'utf8');
const start = s.indexOf('const CSS = `');
const end = s.indexOf('`;', start);
if (start < 0 || end < 0) throw new Error('CSS 块未找到');

const css = `const CSS = \`
#netbtn{position:fixed;right:14px;bottom:14px;z-index:120;display:flex!important;align-items:center;gap:7px;
 padding:9px 14px;border:2px solid #5b7fb8;border-radius:9px;background:linear-gradient(#26354f,#151d31);
 color:#a8d8ff;font:600 14px/1 "Microsoft YaHei",sans-serif;letter-spacing:1px;cursor:pointer;
 box-shadow:0 4px 14px #0009;transition:.15s}
#netbtn:hover{background:linear-gradient(#33496b,#1d2942);color:#d8f1ff;border-color:#7fb0e8}
#netbtn.on{border-color:#5ce07f;color:#8bf0a6}
#netbtn .dot{width:7px;height:7px;border-radius:50%;background:#5a6a80}
#netbtn.on .dot{background:#5ce07f;box-shadow:0 0 8px #5ce07f}
#netpanel,#netpanel *{position:static!important;float:none;box-sizing:border-box;font-family:"Microsoft YaHei",sans-serif}
#netpanel{position:fixed!important;right:14px;bottom:62px;z-index:121;width:296px;display:none;
 padding:15px 16px 13px;border:2px solid #4b6fa8;border-radius:12px;background:#0c1224f5;
 color:#dbe8ff;font:13px/1.65 "Microsoft YaHei",sans-serif;box-shadow:0 10px 34px #000c}
#netpanel.show{display:block}
#netpanel h3{margin:0 0 11px;font-size:15px;color:#9adcff;letter-spacing:3px;font-weight:600}
#netpanel .seg{color:#8ba0c2;font-size:12px;letter-spacing:1px;margin:12px 0 6px}
#netpanel input{display:block;width:100%;padding:9px 10px;border:1px solid #35507a;border-radius:8px;background:#070d1a;
 color:#cfe6ff;font:600 15px/1 monospace;letter-spacing:3px;text-align:center;text-transform:uppercase;outline:none}
#netpanel input:focus{border-color:#6b9fd8;box-shadow:0 0 0 2px #2a4a78}
#netpanel button{display:block;width:100%;padding:9px 10px;margin-top:8px;border:1px solid #4b6fa8;border-radius:8px;
 background:#18233c;color:#cfe6ff;font:13px/1.5 "Microsoft YaHei",sans-serif;cursor:pointer;transition:.15s;text-align:center}
#netpanel button:hover{background:#22314f;border-color:#7aa6d8;color:#eaf6ff}
#netpanel button.primary{background:linear-gradient(#2f6fd0,#1f4c96);border-color:#5b93e0;color:#fff;font-weight:600}
#netpanel button.primary:hover{filter:brightness(1.15)}
#netpanel button.ghost{background:transparent;border-color:#3a4a68;color:#93a6c4;font-size:12px}
#netpanel .code{display:flex;align-items:center;justify-content:center;margin:8px 0 4px;
 padding:12px 0 12px 9px;border:1px dashed #6b8ec4;border-radius:9px;background:#070d1a;
 font:700 26px/1 monospace;letter-spacing:9px;color:#ffd75a;user-select:all}
#netpanel .stat{font-size:12px;color:#8ea8cc;min-height:17px;margin-top:9px;display:flex;justify-content:space-between;gap:8px}
#netpanel .tip{font-size:11.5px;color:#8ba0c2;margin-top:2px;text-align:center}
#nethint{position:fixed!important;left:50%;top:18px;transform:translate(-50%,-14px);z-index:130;
 padding:9px 20px;border-radius:20px;background:#0d1526f2;border:1px solid #4b6fa8;color:#d6ecff;
 font:600 13px/1 "Microsoft YaHei",sans-serif;letter-spacing:.5px;opacity:0;pointer-events:none;
 transition:opacity .25s,transform .25s;box-shadow:0 6px 20px #000a;white-space:nowrap}
#nethint.show{opacity:1;transform:translate(-50%,0)}
#nethint.warn{border-color:#e08a4b;color:#ffd3a8}
body.netguest #start,body.netguest #mode,body.netguest #choose,body.netguest #peek,body.netguest #rightPeek{pointer-events:none;opacity:.32}
\`;`;

s = s.slice(0, start) + css + s.slice(end + 2);
fs.writeFileSync(FILE, s);
console.log('CSS 已重写，长度', s.length);
