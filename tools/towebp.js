// 批量转 WebP
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const DIR = 'D:/computerwork/projects/game/site/assets';
const Q = Number(process.argv[2] || 85);
(async () => {
  const pngs = fs.readdirSync(DIR).filter(f => f.endsWith('.png')).sort();
  let before = 0, after = 0;
  const t0 = Date.now();
  for (const f of pngs) {
    const src = path.join(DIR, f);
    const dst = src.replace(/\.png$/, '.webp');
    before += fs.statSync(src).size;
    await sharp(src).webp({ quality: Q, effort: 6, alphaQuality: 92 }).toFile(dst);
    after += fs.statSync(dst).size;
  }
  console.log(`q=${Q}  ${(before / 1048576).toFixed(1)}MB -> ${(after / 1048576).toFixed(1)}MB  ${((after / before) * 100).toFixed(1)}%  ${((Date.now() - t0) / 1000).toFixed(1)}s`);
})();
