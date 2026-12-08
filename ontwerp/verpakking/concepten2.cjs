// Ronde 2: vijf richtingen tussen ambachtelijk, jong en chique. Logo én smaak duidelijk. Alleen rechte sneden.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const svg64 = (s) => 'data:image/svg+xml;base64,' + Buffer.from(s).toString('base64');
const logoSvg = fs.readFileSync(path.join(__dirname, 'logo.svg'), 'utf8').replace(/<\?xml[^>]*>/, '');
const logo = svg64(logoSvg);
const INK = '#141615', PINK = '#E95D7C';
// kraftkarton: bruine kleur met fijne vezelstructuur
const kraft = `background-color:#C8A27C;background-image:url("${svg64(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><filter id="f"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .35  0 0 0 0 .22  0 0 0 0 .1  0 0 0 .35 0"/></filter><rect width="300" height="300" filter="url(#f)"/></svg>`)}")`;

const W = [
  { nr: 'Nº 01', naam: 'Naturel', a: '#4E97BA', z: '#D9EBF2', zin: 'Grof gemalen, diep gekruid' },
  { nr: 'Nº 02', naam: 'Venkel', a: '#5E9E4C', z: '#E2F0DA', zin: 'Met venkelzaad' },
  { nr: 'Nº 03', naam: 'Cheddar & Jalapeño', kort: 'Cheddar & Jalapeño', a: '#E0A126', z: '#FDF0D2', zin: 'Pikant, met cheddar' },
];

const C = [
  {
    titel: 'F · Kraft & stempel', uitleg: 'Bruin kraftkarton, gedrukt in alleen zwart en de smaakkleur. Groot logo, de smaak als ronde stempel. Ambachtelijk en goedkoop om te drukken.',
    css: `.F{${kraft}}
      .F img{position:absolute;left:7mm;top:9mm;width:52mm;mix-blend-mode:multiply}
      .F .lijn{position:absolute;left:7mm;right:7mm;bottom:12mm;border-top:.4mm solid ${INK}}
      .F .onder{position:absolute;left:7mm;right:7mm;bottom:6mm;display:flex;justify-content:space-between;font-size:2.4mm;font-weight:700;letter-spacing:.14em;text-transform:uppercase}
      .F .stempel{position:absolute;right:9mm;top:9mm;width:34mm;height:34mm;border-radius:50%;border:.8mm solid var(--a);outline:.35mm solid var(--a);outline-offset:-2mm;color:var(--a);display:grid;place-content:center;text-align:center;transform:rotate(-8deg);mix-blend-mode:multiply}
      .F .stempel b{font-family:Fraunces,serif;font-style:italic;font-weight:700;font-size:7mm;line-height:.95;display:block}
      .F .stempel small{font-size:2mm;font-weight:800;letter-spacing:.18em;text-transform:uppercase;display:block;margin:1.2mm 0}
      .F .lang b{font-size:5mm}`,
    html: (w) => `<img src="${logo}"><div class="stempel ${w.kort ? 'lang' : ''}"><small>${w.nr}</small><b>${w.naam.replace(' & ', '<br>&amp; ')}</b><small>Dongoworst</small></div><div class="lijn"></div><div class="onder"><span>Met de hand gedraaid</span><span>2 st · 250 g</span><span>Diepgevroren</span></div>`,
  },
  {
    titel: 'G · Zwart & chique', uitleg: 'Diep zwart karton met het kleurige logo, de smaak in een sierlijke schreefletter en een fijne lijn in de smaakkleur. Premium, mooi als cadeau.',
    css: `.G{background:${INK};color:#F4EFE8}
      .G .kader{position:absolute;inset:4mm;border:.3mm solid var(--a)}
      .G img{position:absolute;left:50%;top:9mm;width:40mm;transform:translateX(-50%)}
      .G h1{position:absolute;left:0;right:0;top:33mm;text-align:center;font-family:Fraunces,serif;font-weight:400;font-style:italic;font-size:11mm;line-height:1;color:var(--a)}
      .G .lang h1{font-size:8mm;top:34.5mm}
      .G .sub{position:absolute;left:0;right:0;top:47mm;text-align:center;font-size:2.4mm;font-weight:700;letter-spacing:.3em;text-transform:uppercase}
      .G .onder{position:absolute;left:0;right:0;bottom:8mm;text-align:center;font-size:2.3mm;letter-spacing:.12em;color:#B9B3AA}`,
    html: (w) => `<div class="kader"></div><div class="${w.kort ? 'lang' : ''}"><img src="${logo}"><h1>${w.naam}</h1></div><p class="sub">Dongoworst · ${w.nr}</p><p class="onder">2 worsten · 250 g · diepgevroren · Damme</p>`,
  },
  {
    titel: 'H · Crème & schreef', uitleg: 'Gebroken wit karton, veel rust. Het logo bovenaan, de smaak groot in een moderne schreefletter, één dunne gekleurde streep. Jong maar verfijnd.',
    css: `.H{background:#F6F1E8}
      .H img{position:absolute;left:7mm;top:7mm;width:32mm}
      .H .nr{position:absolute;right:7mm;top:9mm;font-family:Fraunces,serif;font-size:4mm;font-style:italic}
      .H h1{position:absolute;left:7mm;right:7mm;bottom:15mm;font-family:Fraunces,serif;font-weight:600;font-size:14mm;line-height:.9;letter-spacing:-.02em}
      .H .lang h1{font-size:9mm}
      .H .balk{position:absolute;left:0;right:0;bottom:0;height:9mm;background:var(--a);display:flex;align-items:center;justify-content:space-between;padding:0 7mm;color:#fff;font-size:2.4mm;font-weight:800;letter-spacing:.16em;text-transform:uppercase}`,
    html: (w) => `<img src="${logo}"><span class="nr">${w.nr}</span><div class="${w.kort ? 'lang' : ''}"><h1>${w.naam}</h1></div><div class="balk"><span>Dongoworst</span><span>2 st · 250 g · diepvries</span></div>`,
  },
  {
    titel: 'I · Kleur & handschrift', uitleg: 'Zachte kleur per smaak, het logo groot in het midden en de smaak in handschrift erover, alsof Victor het zelf schreef. Jong en persoonlijk.',
    css: `.I{background:var(--z)}
      .I img{position:absolute;left:50%;top:8mm;width:58mm;transform:translateX(-50%)}
      .I h1{position:absolute;left:0;right:0;top:36mm;text-align:center;font-family:Caveat,cursive;font-weight:700;font-size:15mm;line-height:1;color:var(--a);transform:rotate(-4deg)}
      .I .lang h1{font-size:11mm;top:38mm}
      .I .onder{position:absolute;left:7mm;right:7mm;bottom:5mm;display:flex;justify-content:space-between;font-size:2.3mm;font-weight:700;letter-spacing:.14em;text-transform:uppercase}`,
    html: (w) => `<img src="${logo}"><div class="${w.kort ? 'lang' : ''}"><h1>${w.naam}</h1></div><div class="onder"><span>Met de hand gedraaid</span><span>2 st · 250 g · diepvries</span></div>`,
  },
  {
    titel: 'J · Kraft & kleurband', uitleg: 'Kraftkarton met een brede band in de smaakkleur over de volle hoogte, zoals een papieren wikkel. Logo op het karton, de smaak rechtop op de band.',
    css: `.J{${kraft}}
      .J .band{position:absolute;right:12mm;top:0;bottom:0;width:30mm;background:var(--a);mix-blend-mode:multiply}
      .J .bandtekst{position:absolute;right:12mm;top:0;bottom:0;width:30mm;display:grid;place-items:center;color:#fff}
      .J .bandtekst b{writing-mode:vertical-rl;transform:rotate(180deg);font-family:Fraunces,serif;font-style:italic;font-weight:700;font-size:10mm;line-height:1;white-space:nowrap}
      .J .lang .bandtekst b{font-size:6.6mm}
      .J img{position:absolute;left:7mm;top:10mm;width:44mm;mix-blend-mode:multiply}
      .J .tekst{position:absolute;left:7mm;bottom:7mm;font-size:2.4mm;font-weight:700;letter-spacing:.14em;text-transform:uppercase;line-height:1.6}`,
    html: (w) => `<div class="band"></div><div class="${w.kort ? 'lang' : ''}"><div class="bandtekst"><b>${w.naam}</b></div></div><img src="${logo}"><p class="tekst">Dongoworst ${w.nr.replace('Nº ', 'Nº&nbsp;')}<br>Met de hand gedraaid<br>2 st · 250 g · diepvries</p>`,
  },
];

const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Fraunces:ital,opsz,wght@0,9..144,400..700;1,9..144,400..700&family=Caveat:wght@700&display=swap">
<style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:"Bricolage Grotesque",sans-serif;color:${INK};background:#EFE9E1;padding:10mm;width:390mm}
.rij{margin-bottom:9mm}.rij h2{font-size:7mm;font-weight:800}.rij .u{font-size:3.6mm;margin:1mm 0 3.5mm;max-width:330mm;color:#4A5357}
.drie{display:flex;gap:6mm}.v{position:relative;width:110mm;height:70mm;overflow:hidden;box-shadow:0 1.5mm 4mm rgba(0,0,0,.15)}
${C.map((c) => c.css).join('\n')}</style></head><body>
${C.map((c, i) => `<section class="rij" id="c${i}"><h2>${c.titel}</h2><p class="u">${c.uitleg}</p><div class="drie">${W.map((w) => `<div class="v ${'FGHIJ'[i]}" style="--a:${w.a};--z:${w.z}">${c.html(w)}</div>`).join('')}</div></section>`).join('')}
</body></html>`;

(async () => {
  const uit = path.join(__dirname, 'richtingen'); fs.mkdirSync(uit, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 2 });
  await p.setContent(html); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
  await p.screenshot({ path: path.join(uit, 'ronde-2.png'), fullPage: true });
  for (let i = 0; i < C.length; i++) await p.locator(`#c${i}`).screenshot({ path: path.join(uit, `richting-${'FGHIJ'[i]}.png`) });
  await b.close();
})();
