// 生成 index.html：外置字体 + 引入脚本 + 访问统计
const fs = require('fs');
const path = require('path');
const OUT = 'D:/computerwork/projects/game/site';
let head = fs.readFileSync(path.join('D:/computerwork/projects/game/tools', '_head.html'), 'utf8');

const m = head.match(/src:url\(data:font\/woff2;base64,([A-Za-z0-9+/=]+)\)/);
if (!m) throw new Error('找不到内嵌字体');
fs.writeFileSync(path.join(OUT, 'font.woff2'), Buffer.from(m[1], 'base64'));
head = head.replace(m[0], 'src:url(font.woff2) format("woff2")');

const analytics = '<script async src="https://cdn.jsdelivr.net/npm/@tencent-ai/workbuddy-analytics@latest/lib/analytics.global.js"></script>\n';
head = head.replace('</head>', analytics + '</head>');

const html = head + `
<script src="game.js"></script>
<script src="net.js"></script>
</body>
</html>
`;
fs.writeFileSync(path.join(OUT, 'index.html'), html);
console.log('index.html', (html.length / 1024).toFixed(0) + 'KB', ' font.woff2', (fs.statSync(path.join(OUT, 'font.woff2')).size / 1024).toFixed(0) + 'KB');
