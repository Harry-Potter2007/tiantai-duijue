// 拆分单文件游戏为工程结构：head / game.js / 素材
const fs = require('fs');
const path = require('path');
const SRC = 'D:/computerwork/projects/game/天台对决-狂暴版-猪肠姜.html';
const OUT = 'D:/computerwork/projects/game/site';
const src = fs.readFileSync(SRC, 'utf8');

const gameStart = src.indexOf("<script>\n'use strict';");
if (gameStart < 0) throw new Error('找不到主脚本起点');
const jsStart = gameStart + '<script>'.length;
const peerTag = '<script src="https://unpkg.com/peerjs@1.5.2/dist/peerjs.min.js"></script>';
const peerIdx = src.indexOf(peerTag);
if (peerIdx < 0) throw new Error('找不到 peerjs 标签');

const head = src.slice(0, gameStart);            // <head> + body 标记
let game = src.slice(jsStart, peerIdx);          // 主脚本（含 files / voiceFiles 巨行）
const tail = src.slice(peerIdx + peerTag.length); // 旧联机脚本 + </body></html>

// 1. 抽出图片
const filesLineMatch = game.match(/const files=\[[\s\S]*?\];/);
if (!filesLineMatch) throw new Error('找不到 files 数组');
const uris = filesLineMatch[0].match(/data:image\/png;base64,[A-Za-z0-9+/=]+/g);
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });
uris.forEach((u, i) => {
  fs.writeFileSync(path.join(OUT, 'assets', String(i).padStart(2, '0') + '.png'),
    Buffer.from(u.split(',')[1], 'base64'));
});
console.log('图片导出:', uris.length);

// 2. 抽出音频
const voiceMatch = game.match(/const voiceFiles=\{[\s\S]*?\};/);
if (!voiceMatch) throw new Error('找不到 voiceFiles');
const vobj = JSON.parse('{' + voiceMatch[0].replace(/^const voiceFiles=\{/, '').replace(/\};$/, '') + '}');
fs.mkdirSync(path.join(OUT, 'audio'), { recursive: true });
const voiceMap = {};
for (const [id, b64] of Object.entries(vobj)) {
  const buf = Buffer.from(b64, 'base64');
  const ext = buf.slice(0, 3).toString() === 'ID3' ? 'mp3' : 'mp3';
  fs.writeFileSync(path.join(OUT, 'audio', id + '.' + ext), buf);
  voiceMap[id] = 'audio/' + id + '.' + ext;
}
console.log('音频导出:', Object.keys(vobj).join(','));

// 3. 生成新 game.js：替换素材引用 + 音频加载
const filesReplacement = `const files=Array.from({length:${uris.length}},(_,i)=>'assets/'+String(i).padStart(2,'0')+'.webp');`;
game = game.replace(filesLineMatch[0], filesReplacement);
const voiceReplacement = 'const voiceFiles=' + JSON.stringify(voiceMap) + ';';
game = game.replace(voiceMatch[0], voiceReplacement);

// 音频解码改为 fetch
const oldDecode = `   for(const [id,data] of Object.entries(voiceFiles))
    ac.decodeAudioData(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer)
      .then(b=>voiceBuffers[id]=b).catch(e=>console.warn('配音解码失败',id,e));`;
const newDecode = `   for(const [id,url] of Object.entries(voiceFiles))
    fetch(url).then(r=>r.arrayBuffer()).then(b=>ac.decodeAudioData(b))
      .then(b=>voiceBuffers[id]=b).catch(e=>console.warn('配音解码失败',id,e));`;
if (!game.includes(oldDecode)) throw new Error('音频解码片段未匹配');
game = game.replace(oldDecode, newDecode);

// 4. 移除旧的 peerjs 联机脚本（tail 中 <script> 之后到 </body> 前）
const tailStart = tail.indexOf('<script>');
const tailEnd = tail.lastIndexOf('</script>');
const afterNet = tail.slice(tailEnd + '</script>'.length);
fs.writeFileSync(path.join(OUT, 'game.js'), game);
fs.writeFileSync(path.join(OUT, '_head.html'), head);
fs.writeFileSync(path.join(OUT, '_after.html'), afterNet);
console.log('head', head.length, 'game.js', game.length, 'tail', afterNet.length);
