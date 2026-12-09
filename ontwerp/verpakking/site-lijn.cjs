// Rustige voorkant: groot logo, smaaknaam in de omlijnde witte letter van de homepage, één regel onderaan.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const logo = 'data:image/svg+xml;base64,' + Buffer.from(fs.readFileSync(path.join(__dirname, 'logo.svg'), 'utf8').replace(/<\?xml[^>]*>/, '')).toString('base64');
const INK = '#141615', PINK = '#E95D7C';
const W = [
  { naam: 'Naturel', a: '#4E97BA', z: '#D9EBF2', fs: 15 },
  { naam: 'Venkel', a: '#5E9E4C', z: '#E2F0DA', fs: 15 },
  { naam: 'Cheddar &amp;<br>Jalapeño', a: '#E0A126', z: '#FDF0D2', fs: 10.5 },
];
const voor = (w, schaduw) => `<div class="v" style="--g:${w.z};--s:${schaduw === 'roze' ? PINK : w.a}">
  <img class="logo" src="${logo}">
  <h1 style="font-size:${w.fs}mm">${w.naam}</h1>
  <p class="onder">Met de hand gedraaid in Damme <span>·</span> 2 worsten · 250 g</p></div>`;
const CSS = `*{box-sizing:border-box;margin:0;padding:0}
body{font-family:"Bricolage Grotesque",sans-serif;color:${INK};background:#EFE9E1;padding:8mm;width:340mm}
section{margin-bottom:8mm}h2{font-size:6mm;font-weight:800}.u{font-size:3.4mm;color:#4A5357;margin:1mm 0 3mm}
.drie{display:flex;gap:6mm}
.v{width:100mm;height:70mm;background:var(--g);box-shadow:0 1.5mm 4mm rgba(0,0,0,.15);display:flex;flex-direction:column;align-items:center;padding:6mm 6mm 5mm}
.logo{height:17mm}
h1{flex:1;display:flex;align-items:center;text-align:center;font-weight:800;line-height:.95;letter-spacing:-.03em;color:#fff;
  -webkit-text-stroke:.75mm ${INK};paint-order:stroke fill;text-shadow:0 1.1mm 0 var(--s)}
.onder{font-size:2.6mm;font-weight:600;letter-spacing:.02em}.onder span{margin:0 1mm}`;
const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&display=swap">
<style>${CSS}</style></head><body>
<section><h2>A · Roze schaduw, precies zoals op de site</h2><p class="u">Witte letters met zwarte rand en roze schaduw, zoals "met de hand" op de homepage.</p>
<div class="drie">${W.map((w) => voor(w, 'roze')).join('')}</div></section>
<section><h2>B · Schaduw in de smaakkleur</h2><p class="u">Dezelfde letter, maar de schaduw in blauw, groen of geel. Zo blijft elke smaak herkenbaar aan zijn kleur.</p>
<div class="drie">${W.map((w) => voor(w, 'smaak')).join('')}</div></section>
</body></html>`;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 700 }, deviceScaleFactor: 2 });
  await p.setContent(html); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(__dirname, 'richting-i', 'site-lijn.png'), fullPage: true });
  await b.close();
})();
