// Verpakking (kartonnen kop over de vacuümzak) voor de Dongoworsten.
// Plat formaat 110 × 140 mm, geplooid in het midden: voorkant onder, achterkant boven (180° gedraaid).
// Alleen rechte sneden. 3 mm afloop. Maakt per worst een drukklare PDF en voorbeeldafbeeldingen.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const B = 110, H = 70, AF = 3; // breedte, hoogte per vlak, afloop (mm)

const WORSTEN = [
  {
    bestand: 'naturel', naam: 'Naturel', a: '#6FB3D2', zacht: '#D9EBF2',
    zin: 'De OG-Dongoworst: net iets grover gemalen en dieper gekruid dan die van de beenhouwer.',
    tip: 'Op de BBQ of in de pan',
    ingredienten: 'Varkensvlees, kruiden, look.',
  },
  {
    bestand: 'venkel', naam: 'Venkel', a: '#7DBB6A', zacht: '#E2F0DA',
    zin: 'Met venkelzaad. Gemaakt voor een echte Italiaanse pasta.',
    tip: 'In de pasta, op de BBQ of in de pan',
    ingredienten: 'Varkensvlees, kruiden.',
  },
  {
    bestand: 'cheddar-jalapeno', naam: 'Cheddar & Jalapeño', a: '#F4B63F', zacht: '#FDF0D2',
    zin: 'Pikant door de jalapeño, zacht door de cheddar die smelt als je hem bakt.',
    tip: 'Op de BBQ, in de pan of op je nachoschotel',
    ingredienten: 'Varkensvlees, cheddar (<b>melk</b>), jalapeño, kruiden, <b>mosterdzaad</b>.',
  },
];

const logo = fs.readFileSync(path.join(__dirname, 'logo.svg'), 'utf8').replace(/<\?xml[^>]*>/, '');
const logoUrl = 'data:image/svg+xml;base64,' + Buffer.from(logo).toString('base64');

function voorkant(w) {
  return `<div class="band-boven">MET DE HAND GEDRAAID IN DAMME</div>
    <div class="band-zij" style="background:${w.a}"><span>AMBACHTELIJKE WORST</span></div>
    <div class="vlak voor">
      <div class="midden">
        <img class="logo" src="${logoUrl}" alt="">
        <div class="streep"></div>
        <p class="soort">Dongoworst</p>
        <h1 class="${w.naam.length > 10 ? 'lang' : ''}">${w.naam}</h1>
        <p class="zin">${w.zin}</p>
      </div>
      <div class="pillen"><span class="pil">2 worsten · 250 g</span><span class="pil vries">❄ Diepgevroren</span></div>
    </div>`;
}

function achterkant(w) {
  return `<div class="vul" style="background:${w.zacht}"></div><div class="vlak achter">
    <div class="kol links">
      <p class="kop">${w.naam} Dongoworst</p>
      <p><span class="lbl">Ingrediënten:</span> ${w.ingredienten}</p>
      <p class="klein">Allergenen staan in het <b>vet</b>.</p>
      <p><span class="lbl">Bewaren:</span> diepgevroren bij −18 °C. Laat ontdooien in de koelkast en bereid binnen 24 uur. Niet opnieuw invriezen.</p>
      <p><span class="lbl">Bereiden:</span> ${w.tip}. Goed doorbakken.</p>
    </div>
    <div class="kol rechts">
      <div class="vak"><span>Netto</span><strong>250 g</strong></div>
      <div class="vak in"><span>Ingevroren op</span><i></i></div>
      <div class="vak in"><span>Ten minste houdbaar tot</span><i></i></div>
      <div class="vak in"><span>Lot</span><i></i></div>
      <p class="adres"><b>Dongo Worsten</b> · Victor Coens<br>Bruggesteenweg 14, 8340 Damme<br>dongoworsten.be · @dongo_worsten</p>
    </div>
  </div>`;
}

const CSS = `
@page { size: ${B + 2 * AF}mm ${2 * H + 2 * AF}mm; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${B + 2 * AF}mm; height: ${2 * H + 2 * AF}mm; font-family: "Bricolage Grotesque", sans-serif; color: #141615; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.vel { position: relative; width: ${B + 2 * AF}mm; height: ${2 * H + 2 * AF}mm; background: #fff; overflow: hidden; }
.helft { position: absolute; left: 0; width: ${B + 2 * AF}mm; height: ${H + AF}mm; overflow: hidden; }
.helft.boven { top: 0; transform: rotate(180deg); }   /* gedraaid: afloop zit onderaan */
.helft.onder { top: ${H + AF}mm; }                    /* afloop zit onderaan */
.vlak { position: absolute; left: ${AF}mm; top: 0; width: ${B}mm; height: ${H}mm; }
.vul { position: absolute; inset: 0; }
.band-boven { position: absolute; left: 0; right: 0; top: 0; height: 7mm; background: #141615; color: #fff; font-weight: 800; font-size: 2.6mm; letter-spacing: .14em; display: grid; place-items: center; padding-right: ${7 + AF}mm; }
.band-zij { position: absolute; top: 0; bottom: 0; right: 0; width: ${7 + AF}mm; border-left: .6mm solid #141615; display: flex; align-items: center; justify-content: center; padding: 7mm ${AF}mm ${AF}mm 0; }
.band-zij span { writing-mode: vertical-rl; font-weight: 800; font-size: 2.3mm; letter-spacing: .16em; }
.midden { position: absolute; left: 6mm; right: 13mm; top: 10.5mm; text-align: center; display: grid; justify-items: center; }
.logo { width: 38mm; display: block; }
.streep { width: 10mm; height: .7mm; background: #141615; margin: 1.4mm 0 1.2mm; }
.soort { font-weight: 800; font-size: 2.4mm; letter-spacing: .22em; text-transform: uppercase; }
h1 { font-weight: 800; font-size: 10mm; line-height: .95; letter-spacing: -.01em; text-transform: uppercase; margin-top: .8mm; white-space: nowrap; }
h1.lang { font-size: 6.8mm; }
.zin { font-size: 2.6mm; max-width: 72mm; line-height: 1.3; margin-top: 1.6mm; font-weight: 500; }
.pillen { position: absolute; left: 6mm; right: 13mm; bottom: 5mm; display: flex; justify-content: center; gap: 2mm; }
.pil { border: .55mm solid #141615; border-radius: 99mm; padding: .8mm 2.4mm; font-weight: 800; font-size: 2.4mm; background: #fff; white-space: nowrap; }
.pil.vries { background: #D9EBF2; }
.achter { display: grid; grid-template-columns: 1.35fr 1fr; gap: 4mm; padding: 6mm 6mm 5mm; font-size: 2.75mm; line-height: 1.3; }
.achter p + p { margin-top: 1.5mm; }
.achter .kop { font-weight: 800; font-size: 4mm; line-height: 1.1; margin-bottom: 2.2mm; }
.achter .lbl { font-weight: 800; }
.achter .klein { font-size: 2.4mm; color: #4A5357; }
.kol.rechts { display: grid; gap: 1.4mm; align-content: start; }
.vak { border: .45mm solid #141615; border-radius: 1.6mm; background: #fff; padding: .9mm 1.6mm; display: flex; justify-content: space-between; align-items: center; gap: 2mm; min-height: 5.6mm; }
.vak span { font-weight: 700; font-size: 2.4mm; }
.vak strong { font-size: 3.4mm; }
.vak.in { flex-direction: column; align-items: stretch; gap: 0; }
.vak.in i { display: block; height: 4.4mm; }
.adres { font-size: 2.4mm; margin-top: .6mm; }
.plooi { position: absolute; top: ${H + AF}mm; width: ${AF - .5}mm; height: 0; border-top: .2mm solid #000; z-index: 5; }
.plooi.l { left: 0; } .plooi.r { right: 0; }
`;

function html(w, { mockup = false } = {}) {
  return `<!doctype html><html lang="nl"><head><meta charset="utf-8">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&display=swap">
  <style>${CSS}</style></head><body>
  <div class="vel">
    <div class="helft boven">${achterkant(w)}</div>
    <div class="helft onder">${voorkant(w)}</div>
    <span class="plooi l"></span><span class="plooi r"></span>
  </div></body></html>`;
}

(async () => {
  const uit = path.join(__dirname, 'uit');
  fs.mkdirSync(uit, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ deviceScaleFactor: 4, viewport: { width: 420, height: 560 } });
  for (const w of WORSTEN) {
    fs.writeFileSync(path.join(uit, `${w.bestand}.html`), html(w));
    await p.goto('file://' + path.join(uit, `${w.bestand}.html`));
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    await p.pdf({ path: path.join(uit, `dongo-verpakking-${w.bestand}.pdf`), width: `${B + 2 * AF}mm`, height: `${2 * H + 2 * AF}mm`, printBackground: true });
    await p.locator('.helft.onder').screenshot({ path: path.join(uit, `voor-${w.bestand}.png`) });
    await p.locator('.vel').screenshot({ path: path.join(uit, `plat-${w.bestand}.png`) });
  }
  await b.close();
})();
