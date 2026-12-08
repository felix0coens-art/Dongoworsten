// Vijf richtingen voor de voorkant (110 x 70 mm), elk voor de drie smaken. Alleen rechte sneden.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const logo = 'data:image/svg+xml;base64,' + Buffer.from(fs.readFileSync(path.join(__dirname, 'logo.svg'), 'utf8').replace(/<\?xml[^>]*>/, '')).toString('base64');

// Een eigen worst in de stijl van het logo: roze, dikke zwarte rand, wit glimlicht, touwtje aan het eind.
const worst = 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120">
  <path d="M28 96 C60 30 130 18 186 44" fill="none" stroke="#141615" stroke-width="44" stroke-linecap="round"/>
  <path d="M28 96 C60 30 130 18 186 44" fill="none" stroke="#E95D7C" stroke-width="35" stroke-linecap="round"/>
  <path d="M40 74 C66 40 110 30 146 34" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>
  <path d="M12 112 L4 100 L20 98 Z" fill="#E95D7C" stroke="#141615" stroke-width="3.5" stroke-linejoin="round" transform="rotate(-20 14 106)"/>
</svg>`).toString('base64');

const W = [
  { nr: '01', naam: 'Naturel', a: '#6FB3D2', z: '#D9EBF2', zin: 'Grof gemalen, diep gekruid.' },
  { nr: '02', naam: 'Venkel', a: '#7DBB6A', z: '#E2F0DA', zin: 'Met venkelzaad, voor in de pasta.' },
  { nr: '03', naam: 'Cheddar & Jalapeño', kort: 'Cheddar<br>& Jalapeño', a: '#F4B63F', z: '#FDF0D2', zin: 'Pikant, met smeltende cheddar.' },
];
const INK = '#141615', PINK = '#E95D7C';

const C = [
  {
    titel: 'A · Kleurvlak', uitleg: 'Volle kleur per smaak, dikke zwarte rand en schaduw zoals de knoppen op de website. Naam groot linksonder.',
    css: `.A{background:var(--a);padding:5mm}
      .A .kaart{position:absolute;inset:5mm 7mm 7mm 5mm;background:#fff;border:.9mm solid ${INK};border-radius:4mm;box-shadow:2mm 2mm 0 ${INK};padding:4.5mm 5mm}
      .A img{width:30mm}.A h1{position:absolute;left:5mm;bottom:4mm;font-size:9mm;line-height:.9;font-weight:800;letter-spacing:-.02em}
      .A .lang h1{font-size:7mm}.A .tag{position:absolute;right:4mm;top:4mm;background:${PINK};border:.6mm solid ${INK};border-radius:99mm;padding:.8mm 2.6mm;font-weight:800;font-size:2.6mm}
      .A .zinA{font-size:2.8mm;font-weight:500;margin-top:2.5mm}.A .gw{position:absolute;right:5mm;bottom:4.5mm;font-weight:700;font-size:2.6mm;text-align:right;line-height:1.2}`,
    html: (w) => `<div class="kaart ${w.kort ? 'lang' : ''}"><img src="${logo}"><span class="tag">Dongoworst</span><p class="zinA">${w.zin}</p><h1>${w.kort || w.naam}</h1><p class="gw">2 worsten<br>250 g · diepvries</p></div>`,
  },
  {
    titel: 'B · Slagersticket', uitleg: 'Zoals een oud prijs- of slagerskaartje: genummerde smaken (Nº 01, 02, 03), lijnen en vakjes. Ambachtelijk, zonder franjes.',
    css: `.B{background:var(--z);padding:3.5mm}
      .B .rand{position:absolute;inset:3.5mm;border:.7mm solid ${INK};outline:.3mm solid ${INK};outline-offset:-1.6mm;padding:4mm 5mm;display:grid;grid-template-rows:auto 1fr auto}
      .B .kop{display:flex;justify-content:space-between;align-items:center;border-bottom:.5mm solid ${INK};padding-bottom:2mm}
      .B img{width:24mm}.B .nr{font-weight:800;font-size:3mm;letter-spacing:.1em}
      .B .mid{display:flex;align-items:center;gap:4mm}.B .groot{font-size:16mm;font-weight:800;line-height:1;color:var(--a);-webkit-text-stroke:.5mm ${INK}}
      .B h1{font-size:7.5mm;line-height:.95;font-weight:800;text-transform:uppercase}.B .lang h1{font-size:5.6mm}
      .B .voet{display:flex;justify-content:space-between;border-top:.5mm solid ${INK};padding-top:1.6mm;font-size:2.4mm;font-weight:700;letter-spacing:.08em;text-transform:uppercase}`,
    html: (w) => `<div class="rand ${w.kort ? 'lang' : ''}"><div class="kop"><img src="${logo}"><span class="nr">AMBACHTELIJKE WORST</span></div>
      <div class="mid"><span class="groot">${w.nr}</span><h1>${w.kort || w.naam}</h1></div>
      <div class="voet"><span>2 worsten · 250 g</span><span>Damme</span><span>Diepgevroren</span></div></div>`,
  },
  {
    titel: 'C · Grote letters', uitleg: 'Alleen typografie: het woord DONGO reuzegroot en afgesneden over de hele breedte, de smaak in een zwart blok.',
    css: `.C{background:#fff}
      .C .reus{position:absolute;left:-3mm;top:-7mm;font-size:41mm;font-weight:800;letter-spacing:-.04em;color:var(--a);line-height:1}
      .C .blok{position:absolute;left:0;bottom:9mm;background:${INK};color:#fff;padding:2.2mm 5mm 2.2mm 6mm;font-size:7mm;font-weight:800;line-height:1}
      .C .lang .blok{font-size:5.6mm}
      .C .sub{position:absolute;left:6mm;bottom:3.2mm;font-size:2.5mm;font-weight:700}
      .C img{position:absolute;right:4mm;bottom:3mm;width:22mm}`,
    html: (w) => `<div class="${w.kort ? 'lang' : ''}"><div class="reus">DONGO</div><div class="blok">${w.naam}</div><p class="sub">Dongoworst · 2 st. · 250 g · diepgevroren</p><img src="${logo}"></div>`,
  },
  {
    titel: 'D · Luifelstrepen', uitleg: 'Brede strepen zoals de luifel van een slagerij of frietkot, in de kleur van de smaak, met een wit etiket in het midden.',
    css: `.D{background:repeating-linear-gradient(90deg,var(--a) 0 9.17mm,#fff 9.17mm 18.33mm)}
      .D .et{position:absolute;left:14mm;right:14mm;top:9mm;bottom:9mm;background:#fff;border:.8mm solid ${INK};border-radius:3mm;display:grid;justify-items:center;align-content:center;gap:1.2mm;text-align:center}
      .D img{width:30mm}.D h1{font-size:7mm;font-weight:800;line-height:1;text-transform:uppercase}.D .lang h1{font-size:5.4mm}
      .D p{font-size:2.4mm;font-weight:700;letter-spacing:.08em;text-transform:uppercase}`,
    html: (w) => `<div class="et ${w.kort ? 'lang' : ''}"><img src="${logo}"><h1>${w.naam}</h1><p>2 worsten · 250 g · diepgevroren</p></div>`,
  },
  {
    titel: 'E · Grote worst', uitleg: 'De roze worst uit het logo groot en schuin over de kaart, half van de rand af. Speels en meteen herkenbaar als Dongo.',
    css: `.E{background:var(--z)}
      .E .worst{position:absolute;right:-28mm;top:22mm;width:92mm;transform:rotate(-8deg)}.E .lg{width:24mm;display:block;margin-bottom:1.5mm}
      .E .tekst{position:absolute;left:6mm;top:6mm;width:60mm}
      .E .kl{font-size:2.6mm;font-weight:800;letter-spacing:.2em;text-transform:uppercase}
      .E h1{font-size:10mm;font-weight:800;line-height:.92;letter-spacing:-.02em;margin-top:1.2mm}.E .lang h1{font-size:7.4mm}
      .E p.zin{font-size:2.7mm;margin-top:2mm;font-weight:500}
      .E .pil{position:absolute;left:6mm;bottom:5mm;background:#fff;border:.6mm solid ${INK};border-radius:99mm;padding:.9mm 2.8mm;font-weight:800;font-size:2.6mm}`,
    html: (w) => `<img class="worst" src="${worst}"><div class="tekst ${w.kort ? 'lang' : ''}"><img class="lg" src="${logo}"><h1>${w.kort || w.naam}</h1><p class="zin">${w.zin}</p></div><span class="pil">2 worsten · 250 g · ❄ diepvries</span>`,
  },
];

const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&display=swap">
<style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:"Bricolage Grotesque",sans-serif;color:${INK};background:#EFE9E1;padding:10mm;width:390mm}
.rij{margin-bottom:9mm}.rij h2{font-size:7mm;font-weight:800}.rij .u{font-size:3.6mm;margin:1mm 0 3.5mm;max-width:300mm;color:#4A5357}
.drie{display:flex;gap:6mm}.v{position:relative;width:110mm;height:70mm;overflow:hidden;box-shadow:0 1.5mm 4mm rgba(0,0,0,.15)}
${C.map((c) => c.css).join('\n')}</style></head><body>
${C.map((c, i) => `<section class="rij" id="c${i}"><h2>${c.titel}</h2><p class="u">${c.uitleg}</p><div class="drie">${W.map((w) => `<div class="v ${'ABCDE'[i]}" style="--a:${w.a};--z:${w.z}">${c.html(w)}</div>`).join('')}</div></section>`).join('')}
</body></html>`;

(async () => {
  const uit = path.join(__dirname, 'richtingen'); fs.mkdirSync(uit, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 2 });
  await p.setContent(html); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(uit, 'vijf-richtingen.png'), fullPage: true });
  for (let i = 0; i < C.length; i++) await p.locator(`#c${i}`).screenshot({ path: path.join(uit, `richting-${'ABCDE'[i]}.png`) });
  await b.close();
})();
