// Richting I uitgewerkt: kaartje 100 mm breed (vacuümzak is 10 cm), 2 × 70 mm hoog, geplooid in het midden.
// Maakt: letterkeuze (zes lettertypes voor de smaaknaam), voor- en achterkant per smaak, het platte vel.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const logo = 'data:image/svg+xml;base64,' + Buffer.from(fs.readFileSync(path.join(__dirname, 'logo.svg'), 'utf8').replace(/<\?xml[^>]*>/, '')).toString('base64');
const INK = '#141615';
const B = 100, H = 70, AF = 3;                 // mm
const ST = { w: 89, h: 36 };                     // sticker

const W = [
  { naam: 'Naturel', a: '#4E97BA', z: '#D9EBF2' },
  { naam: 'Venkel', a: '#5E9E4C', z: '#E2F0DA' },
  { naam: 'Cheddar & Jalapeño', a: '#E0A126', z: '#FDF0D2', lang: true },
];
// [naam, css-familie, grootte kort, grootte lang, gewicht, kleine verschuiving]
const LETTERS = [
  ['Caveat', 'Caveat', 15, 11, 700],
  ['Kalam', 'Kalam', 12, 8.4, 700],
  ['Gochi Hand', "'Gochi Hand'", 13, 9, 400],
  ['Permanent Marker', "'Permanent Marker'", 11, 7.4, 400],
  ['Yellowtail', 'Yellowtail', 14, 9.6, 400],
  ['Dancing Script', "'Dancing Script'", 14, 9.6, 700],
];
const FONTS = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Caveat:wght@700&family=Kalam:wght@700&family=Gochi+Hand&family=Permanent+Marker&family=Yellowtail&family=Dancing+Script:wght@700&display=swap';

const CSS = `*{box-sizing:border-box;margin:0;padding:0}
body{font-family:"Bricolage Grotesque",sans-serif;color:${INK};-webkit-print-color-adjust:exact;print-color-adjust:exact}
.v{position:relative;width:${B}mm;height:${H}mm;overflow:hidden;background:var(--z)}
.v .logo{position:absolute;left:50%;top:7mm;width:54mm;transform:translateX(-50%)}
.v h1{position:absolute;left:0;right:0;top:35.5mm;text-align:center;line-height:1;color:var(--a);transform:rotate(-4deg);white-space:nowrap}
.v .onder{position:absolute;left:6mm;right:6mm;bottom:5mm;display:flex;justify-content:space-between;align-items:flex-end;font-size:2.3mm;font-weight:700;letter-spacing:.12em;text-transform:uppercase;line-height:1.35}
.v .onder span:last-child{text-align:right}
.a{position:relative;width:${B}mm;height:${H}mm;overflow:hidden;background:var(--z);font-size:2.5mm;line-height:1.35}
.a .kop{position:absolute;left:5.5mm;right:5.5mm;top:4mm;display:flex;justify-content:space-between;align-items:center}
.a .kop img{width:19mm}
.a .kop b{font-size:3.4mm;font-weight:800;color:var(--a);text-align:right;line-height:1.1}
.a .bewaar{position:absolute;left:5.5mm;right:5.5mm;top:15mm;font-size:2.4mm}
.a .sticker{position:absolute;left:${(B - ST.w) / 2}mm;top:19mm;width:${ST.w}mm;height:${ST.h}mm}
.a .sticker .pl{display:none}.proef .a .sticker .pl{display:inline}
.proef .a .sticker{background:repeating-linear-gradient(45deg,#fff 0 2mm,#f3f3f3 2mm 4mm);outline:.3mm dashed #999;display:grid;place-items:center;color:#777;font-weight:700}
.a .adres{position:absolute;left:5.5mm;right:5.5mm;bottom:5mm;font-size:2.2mm;text-align:center;white-space:nowrap}
`;

const voor = (w, [, fam, k, l, gw]) => `<div class="v" style="--a:${w.a};--z:${w.z}">
  <img class="logo" src="${logo}">
  <h1 style="font-family:${fam};font-size:${w.lang ? l : k}mm;font-weight:${gw}">${w.naam}</h1>
  <div class="onder"><span>Met de hand gedraaid in Damme</span><span>2 worsten · 250 g</span></div></div>`;

const achter = (w) => `<div class="a" style="--a:${w.a};--z:${w.z}">
  <div class="kop"><img src="${logo}"><b>${w.naam}<br><span style="color:${INK};font-size:2.4mm;letter-spacing:.14em">DONGOWORST</span></b></div>
  <div class="sticker"><span class="pl">sticker 89 × 36 mm</span></div>
  <p class="adres"><b>Dongo Worsten</b> · Bruggesteenweg 14, 8340 Damme · dongoworsten.be</p></div>`;

const pagina = (body, extra = '') => `<!doctype html><html lang="nl"><head><meta charset="utf-8"><link rel="stylesheet" href="${FONTS}"><style>${CSS}${extra}</style></head><body>${body}</body></html>`;

(async () => {
  const uit = path.join(__dirname, 'richting-i'); fs.mkdirSync(uit, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 });
  const toon = async (html, bestand, sel = 'body') => {
    await p.setContent(html); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
    await p.locator(sel).screenshot({ path: path.join(uit, bestand) });
  };
  // 1. Letterkeuze
  const rijen = LETTERS.map((L, i) => `<section><h2>${i + 1} · ${L[0]}</h2><div class="drie">${W.map((w) => voor(w, L)).join('')}</div></section>`).join('');
  await toon(pagina(`<main class="proef">${rijen}</main>`, `body{background:#EFE9E1}main{padding:8mm;width:340mm}section{margin-bottom:7mm}h2{font-size:6mm;font-weight:800;margin-bottom:2.5mm}.drie{display:flex;gap:6mm}.v{box-shadow:0 1.5mm 4mm rgba(0,0,0,.15)}`), 'letterkeuze.png', 'main');
  // 2. Voor- en achterkant naast elkaar (met lettertype 1 als voorbeeld)
  const paren = W.map((w) => `<div class="paar">${voor(w, LETTERS[0])}${achter(w)}</div>`).join('');
  await toon(pagina(`<main class="proef"><p class="t">Voorkant en achterkant · het gestreepte vak is de plaats voor de sticker van 89 × 36 mm (wordt niet gedrukt)</p>${paren}</main>`, `body{background:#EFE9E1}main{padding:8mm;width:230mm}.t{font-size:3.6mm;margin-bottom:4mm;color:#4A5357}.paar{display:flex;gap:6mm;margin-bottom:6mm}.v,.a{box-shadow:0 1.5mm 4mm rgba(0,0,0,.15)}`), 'voor-en-achter.png', 'main');
  // 3. Drukklare PDF per smaak: plat vel met 3 mm afloop. Achterkant boven (180° gedraaid), voorkant onder.
  const KEUZE = LETTERS[1]; // Kalam
  const vel = (w) => `<div class="vel" style="--z:${w.z}">
      <div class="helft boven">${achter(w)}</div>
      <div class="helft onder">${voor(w, KEUZE)}</div>
      </div>`;
  const M = 7; // marge voor snij- en plooitekens
  const PB = B + 2 * AF + 2 * M, PH = 2 * H + 2 * AF + 2 * M;
  const VEL = `@page{size:${PB}mm ${PH}mm;margin:0}html,body{width:${PB}mm;height:${PH}mm;background:#fff}
    .blad{position:relative;width:${PB}mm;height:${PH}mm}
    .blad .vel{position:absolute;left:${M}mm;top:${M}mm}
    .tk{position:absolute;background:#000}
    .vel{position:relative;width:${B + 2 * AF}mm;height:${2 * H + 2 * AF}mm;background:var(--z);overflow:hidden}
    .helft{position:absolute;left:0;width:${B + 2 * AF}mm;height:${H + AF}mm;background:var(--z)}
    .helft.boven{top:0;transform:rotate(180deg)}.helft.onder{top:${H + AF}mm}
    .helft>div{position:absolute;left:${AF}mm;top:0}
    `;
  // snijtekens op de snijlijn (eindformaat), in de witte marge; plooitekens gestippeld
  const tekens = () => {
    const L = M + AF, R = M + AF + B, T = M + AF, O = M + AF + 2 * H, F = M + AF + H, d = .25, len = 5, gap = 1;
    const h = (x, y, w) => `<i class="tk" style="left:${x}mm;top:${y - d / 2}mm;width:${w}mm;height:${d}mm"></i>`;
    const v = (x, y, hh) => `<i class="tk" style="left:${x - d / 2}mm;top:${y}mm;width:${d}mm;height:${hh}mm"></i>`;
    const stip = (x, y, w) => `<i class="tk" style="left:${x}mm;top:${y - d / 2}mm;width:${w}mm;height:${d}mm;background:repeating-linear-gradient(90deg,#000 0 1mm,transparent 1mm 2mm)"></i>`;
    return [h(0, T, len + .5), h(PB - len - .5, T, len + .5), h(0, O, len + .5), h(PB - len - .5, O, len + .5),
      v(L, 0, len + .5), v(R, 0, len + .5), v(L, PH - len - .5, len + .5), v(R, PH - len - .5, len + .5),
      stip(0, F, len + .5), stip(PB - len - .5, F, len + .5)].join('');
  };
  for (const w of W) {
    const naam = w.naam.toLowerCase().replace(/ & /g, '-').replace('ñ', 'n');
    await p.setContent(pagina(`<div class="blad">${vel(w)}${tekens()}</div>`, VEL)); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
    await p.pdf({ path: path.join(uit, `dongo-verpakking-${naam}.pdf`), width: `${PB}mm`, height: `${PH}mm`, printBackground: true });
  }
  // 4. Overzicht van de gekozen versie: voor- en achterkant per smaak
  const paren2 = W.map((w) => `<div class="paar">${voor(w, KEUZE)}${achter(w)}</div>`).join('');
  await toon(pagina(`<main class="proef">${paren2}</main>`, `body{background:#EFE9E1}main{padding:8mm;width:230mm}.paar{display:flex;gap:6mm;margin-bottom:6mm}.v,.a{box-shadow:0 1.5mm 4mm rgba(0,0,0,.15)}`), 'gekozen.png', 'main');
  // 5. Losse vlakken (voor de voorbeeldfoto's), zonder proef-markeringen
  await p.setViewportSize({ width: 600, height: 400 });
  for (const w of W) {
    const naam = w.naam.toLowerCase().replace(/ & /g, '-').replace('ñ', 'n');
    await p.setContent(pagina(`<div style="display:inline-flex;flex-direction:column">${voor(w, KEUZE)}${achter(w)}</div>`));
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    await p.locator('.v').screenshot({ path: path.join(uit, `vlak-voor-${naam}.png`) });
    await p.locator('.a').screenshot({ path: path.join(uit, `vlak-achter-${naam}.png`) });
  }
  await b.close();
})();
