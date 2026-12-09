// Drie manieren om de omlijnde letter van de website (wit, zwarte rand, roze schaduw) in de verpakking te brengen.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const logo = 'data:image/svg+xml;base64,' + Buffer.from(fs.readFileSync(path.join(__dirname, 'logo.svg'), 'utf8').replace(/<\?xml[^>]*>/, '')).toString('base64');
const INK = '#141615', PINK = '#E95D7C';
const W = [
  { naam: 'Naturel', a: '#4E97BA', z: '#D9EBF2' },
  { naam: 'Venkel', a: '#5E9E4C', z: '#E2F0DA' },
  { naam: 'Cheddar & Jalapeño', a: '#E0A126', z: '#FDF0D2', lang: true },
];
// omlijnd zoals op de website: rand ≈ 5 % van de lettergrootte, schaduw ≈ 8 %
const omlijnd = (mm, schaduw) => `color:#fff;-webkit-text-stroke:${(mm * .065).toFixed(2)}mm ${INK};paint-order:stroke fill;text-shadow:0 ${(mm * .085).toFixed(2)}mm 0 ${schaduw}`;

const V = [
  { titel: '1 · Smaaknaam omlijnd', uitleg: 'De naam van de worst in de stevige letter van de website, wit met zwarte rand en een schaduw in de smaakkleur. Kalam valt weg.',
    voor: (w) => { const mm = w.lang ? 7.4 : 11.5; return `<img class="logo" src="${logo}"><h1 style="font-family:'Bricolage Grotesque';font-weight:800;letter-spacing:-.02em;font-size:${mm}mm;top:${w.lang ? 39.5 : 38}mm;transform:none;${omlijnd(mm, w.a)}">${w.naam}</h1>
      <div class="onder"><span>Met de hand gedraaid in Damme</span><span>2 worsten · 250 g</span></div>`; } },
  { titel: '2 · "Met de hand" omlijnd', uitleg: 'Kalam blijft voor de smaak. De zin "met de hand gedraaid" wordt de blikvanger onderaan, precies zoals op de website: wit, zwarte rand, roze schaduw.',
    voor: (w) => `<img class="logo" src="${logo}" style="top:5mm;width:46mm"><h1 style="font-family:Kalam;font-weight:700;font-size:${w.lang ? 9 : 12}mm;top:${w.lang ? 29 : 27.5}mm;color:${w.a}">${w.naam}</h1>
      <p class="slogan"><span style="${omlijnd(7.2, PINK)}">met de hand</span> gedraaid</p>
      <div class="onder"><span>In Damme</span><span>2 worsten · 250 g</span></div>` },
  { titel: '3 · Kalam omlijnd', uitleg: 'Het handschrift blijft, maar krijgt de website-behandeling: witte letters met zwarte rand en een schaduw in de smaakkleur.',
    voor: (w) => { const mm = w.lang ? 10 : 14; return `<img class="logo" src="${logo}"><h1 style="font-family:Kalam;font-weight:700;font-size:${mm}mm;top:${w.lang ? 38 : 36.5}mm;${omlijnd(mm, w.a)}">${w.naam}</h1>
      <div class="onder"><span>Met de hand gedraaid in Damme</span><span>2 worsten · 250 g</span></div>`; } },
];

const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Kalam:wght@700&display=swap">
<style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:"Bricolage Grotesque",sans-serif;color:${INK};background:#EFE9E1;padding:8mm;width:340mm}
section{margin-bottom:8mm}h2{font-size:6mm;font-weight:800}.u{font-size:3.4mm;color:#4A5357;margin:1mm 0 3mm;max-width:320mm}
.drie{display:flex;gap:6mm}
.v{position:relative;width:100mm;height:70mm;overflow:hidden;background:var(--z);box-shadow:0 1.5mm 4mm rgba(0,0,0,.15)}
.v .logo{position:absolute;left:50%;top:7mm;width:54mm;transform:translateX(-50%)}
.v h1{position:absolute;left:0;right:0;text-align:center;line-height:1;transform:rotate(-4deg);white-space:nowrap}
.v .slogan{position:absolute;left:0;right:0;top:44mm;text-align:center;font-size:7.2mm;font-weight:800;letter-spacing:-.02em;line-height:1}
.v .onder{position:absolute;left:6mm;right:6mm;bottom:5mm;display:flex;justify-content:space-between;font-size:2.3mm;font-weight:700;letter-spacing:.12em;text-transform:uppercase}
</style></head><body>
${V.map((v) => `<section><h2>${v.titel}</h2><p class="u">${v.uitleg}</p><div class="drie">${W.map((w) => `<div class="v" style="--z:${w.z}">${v.voor(w)}</div>`).join('')}</div></section>`).join('')}
</body></html>`;

(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 }, deviceScaleFactor: 2 });
  await p.setContent(html); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(__dirname, 'richting-i', 'omlijnd-varianten.png'), fullPage: true });
  await b.close();
})();
