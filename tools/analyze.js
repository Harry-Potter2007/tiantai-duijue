// 分析单文件游戏内嵌素材：尺寸、体积
const fs = require('fs');
const src = fs.readFileSync(process.argv[2] || 'D:/computerwork/projects/game/天台对决-狂暴版-猪肠姜.html', 'utf8');
const line = src.split('\n').find(l => l.startsWith('const files=['));
const uris = line.match(/data:image\/png;base64,[A-Za-z0-9+/=]+/g);
let total = 0;
const rows = [];
uris.forEach((u, i) => {
  const b64 = u.split(',')[1];
  const buf = Buffer.from(b64.slice(0, 400), 'base64');
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  const bytes = Math.floor(b64.length * 3 / 4);
  total += bytes;
  rows.push({ i, w, h, mb: +(bytes / 1048576).toFixed(2) });
});
rows.sort((a, b) => b.mb - a.mb);
console.log('图片数:', uris.length, '合计 MB:', (total / 1048576).toFixed(1));
console.table(rows.slice(0, 15));
const dims = {};
rows.forEach(r => { const k = `${r.w}x${r.h}`; dims[k] = (dims[k] || 0) + 1; });
console.log('尺寸分布:', dims);
