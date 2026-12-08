// Huisstijlgids van Dongo Worsten (A4, liggend) + logo's als PNG met doorzichtige achtergrond.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const b64 = (f, t) => `data:${t};base64,` + fs.readFileSync(path.join(__dirname, f)).toString('base64');
const logo = b64('logo/dongo-logo.svg', 'image/svg+xml');
const rond = b64('logo/dongo-logo-rond.svg', 'image/svg+xml');
const story = (n) => b64(`stories/${n}`, 'image/png');
const verp = b64('verpakking/gekozen.png', 'image/png');

const KLEUR = [
  ['Inkt', '#141615', 'Tekst, randen, lijnen'], ['Worstroze', '#E95D7C', 'Het enige accent: knoppen, logo'],
  ['Zacht roze', '#FBE3E9', 'Achtergrondvlakken'], ['Hemelsblauw', '#D9EBF2', 'Achtergrondvlakken'],
  ['Mist', '#EEF5F8', 'Lichte vlakken'], ['Grijs', '#4A5357', 'Bijtekst'],
];
const SMAAK = [['Naturel', '#4E97BA', '#D9EBF2'], ['Venkel', '#5E9E4C', '#E2F0DA'], ['Cheddar & Jalapeño', '#E0A126', '#FDF0D2']];
const vak = ([n, hex, uitleg]) => `<div class="kl"><i style="background:${hex}"></i><b>${n}</b><span>${hex}</span><small>${uitleg}</small></div>`;

const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Kalam:wght@700&display=swap">
<style>@page{size:297mm 210mm;margin:0}*{box-sizing:border-box;margin:0;padding:0}
body{font-family:"Bricolage Grotesque",sans-serif;color:#141615;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.p{width:297mm;height:210mm;padding:16mm 18mm;position:relative;page-break-after:always;overflow:hidden}
h1{font-size:30mm;font-weight:800;letter-spacing:-.03em;line-height:.9}h2{font-size:12mm;font-weight:800;letter-spacing:-.02em;margin-bottom:7mm}
h3{font-size:5mm;font-weight:800;margin:6mm 0 2.5mm}p{font-size:4mm;line-height:1.45;max-width:170mm}
.nr{position:absolute;right:18mm;bottom:12mm;font-size:3.4mm;color:#4A5357}
.kl{display:grid;grid-template-columns:22mm 1fr;grid-template-rows:auto auto auto;column-gap:4mm;font-size:3.6mm}
.kl i{grid-row:1/4;width:22mm;height:22mm;border-radius:4mm;border:.8mm solid #141615}.kl span{font-family:monospace;font-size:3.6mm}.kl small{color:#4A5357;font-size:3.2mm}
.raster{display:grid;grid-template-columns:repeat(3,1fr);gap:7mm}
.knop{display:inline-block;background:#E95D7C;border:.8mm solid #141615;border-radius:99mm;padding:2.5mm 7mm;font-weight:800;font-size:5mm;box-shadow:0 1.4mm 0 #141615}
.kaart{border:.8mm solid #141615;border-radius:4mm;padding:6mm;background:#fff;box-shadow:0 1.4mm 0 #141615}
</style></head><body>

<section class="p" style="background:#D9EBF2;display:grid;align-content:center;justify-items:start;gap:8mm">
  <img src="${logo}" style="width:120mm"><h1>Huisstijl</h1><p style="font-size:5mm">Website, verpakking en Instagram-stories van Dongo Worsten. Kleuren, lettertypes, logo's en voorbeelden op één plaats.</p>
</section>

<section class="p"><h2>Logo</h2>
  <div style="display:grid;grid-template-columns:1.6fr 1fr;gap:12mm;align-items:center">
    <div style="display:grid;gap:8mm">
      <div style="background:#fff;border:.5mm solid #ddd;border-radius:4mm;padding:12mm;display:grid;place-items:center"><img src="${logo}" style="width:130mm"></div>
      <div style="display:flex;gap:8mm"><div style="flex:1;background:#D9EBF2;border-radius:4mm;padding:8mm;display:grid;place-items:center"><img src="${logo}" style="width:60mm"></div>
      <div style="flex:1;background:#FBE3E9;border-radius:4mm;padding:8mm;display:grid;place-items:center"><img src="${logo}" style="width:60mm"></div></div>
    </div>
    <div><div style="display:grid;place-items:center;margin-bottom:6mm"><img src="${rond}" style="width:55mm"></div>
      <h3>Gebruik</h3><p>Gebruik het liggende logo als het kan, het ronde logo voor kleine vierkante plaatsen (profielfoto, sticker). Zet het op wit of een lichte kleur, nooit op een drukke foto. Laat rondom minstens de hoogte van de letter O vrij. Niet uitrekken, niet hertekenen, kleuren niet aanpassen.</p>
      <p style="margin-top:3mm;color:#4A5357;font-size:3.4mm">Bestanden: map <b>logo</b> (SVG om te drukken, PNG voor sociale media).</p></div>
  </div><span class="nr">2</span></section>

<section class="p"><h2>Kleuren</h2>
  <h3 style="margin-top:0">Basis (website, stories)</h3><div class="raster">${KLEUR.map(vak).join('')}</div>
  <h3>Smaakkleuren (verpakking)</h3><div class="raster">${SMAAK.map(([n, a, z]) => `<div class="kl"><i style="background:linear-gradient(135deg,${a} 50%,${z} 50%)"></i><b>${n}</b><span>${a} · ${z}</span><small>Naam / achtergrond</small></div>`).join('')}</div>
  <span class="nr">3</span></section>

<section class="p"><h2>Lettertypes</h2>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:14mm">
    <div><p style="font-size:3.4mm;color:#4A5357">Voor alles: titels, tekst, knoppen</p><p style="font-size:16mm;font-weight:800;line-height:1;margin:3mm 0">Bricolage Grotesque</p>
      <p style="font-size:7mm;font-weight:800">Extra Bold 800 voor titels</p><p style="font-size:5mm;font-weight:400;margin-top:2mm">Regular 400 voor gewone tekst, zoals deze zin.</p>
      <p style="font-size:3.6mm;font-weight:800;letter-spacing:.16em;margin-top:3mm">KLEINE HOOFDLETTERS MET RUIMTE</p>
      <p style="font-size:3.2mm;color:#4A5357;margin-top:4mm">Gratis via fonts.google.com/specimen/Bricolage+Grotesque</p></div>
    <div><p style="font-size:3.4mm;color:#4A5357">Alleen voor de smaaknaam op de verpakking</p><p style="font-family:Kalam;font-size:18mm;line-height:1;margin:3mm 0;color:#4E97BA;transform:rotate(-4deg);transform-origin:left">Kalam</p>
      <p style="font-family:Kalam;font-size:9mm;color:#5E9E4C;transform:rotate(-4deg);transform-origin:left;margin-top:4mm">Venkel</p>
      <p style="font-size:3.2mm;color:#4A5357;margin-top:8mm">Licht schuin (−4°), in de smaakkleur. Gratis via fonts.google.com/specimen/Kalam</p></div>
  </div><span class="nr">4</span></section>

<section class="p"><h2>Vormtaal</h2>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:14mm;align-items:start">
    <div><p>Dikke inktzwarte randen, net als in het logo. Ronde hoeken. Knoppen als pil met een harde schaduw eronder. Veel witruimte, roze als enige accent.</p>
      <div style="margin-top:10mm;display:flex;gap:6mm;align-items:center"><span class="knop">In mijn mandje</span><span class="knop" style="background:#fff">2 pakken</span></div></div>
    <div class="kaart"><b style="font-size:6mm">Naturel Dongoworst</b><p style="margin-top:2mm;color:#4A5357">Pak van 2 · ± 250 g</p><p style="font-size:8mm;font-weight:800;margin-top:4mm">€ 5,00</p></div>
  </div><span class="nr">5</span></section>

<section class="p"><h2>Verpakking</h2>
  <div style="display:grid;grid-template-columns:1.25fr 1fr;gap:10mm;align-items:start"><img src="${verp}" style="width:100%">
    <div><p>Geplooid kaartje over de vacuümzak, 100 × 140 mm plat, 100 × 70 mm gevouwen. Voorkant: logo, smaak in Kalam, "Met de hand gedraaid in Damme" en het gewicht. Achterkant: vak voor de sticker van 89 × 36 mm met ingrediënten, allergenen, data en lot.</p>
    <p style="margin-top:3mm">Materiaal: synthetisch papier (PP, ±300 µm) of mat gelamineerd karton, want het gaat de diepvries in.</p>
    <p style="margin-top:3mm;color:#4A5357;font-size:3.4mm">Drukbestanden: map <b>verpakking</b>.</p></div></div><span class="nr">6</span></section>

<section class="p"><h2>Instagram-stories</h2>
  <div style="display:flex;gap:8mm;align-items:start">${['story-1-online.png', 'story-2-link.png', 'story-3-details.png'].map((n) => `<img src="${story(n)}" style="height:122mm;border-radius:4mm;border:.5mm solid #ddd">`).join('')}
  <p style="font-size:3.6mm;flex:1;min-width:50mm">1080 × 1920 pixels. Foto bovenaan of als achtergrond, titel in Bricolage Extra Bold, roze pil voor de oproep.<br><br><span style="color:#4A5357">Bestanden: map <b>stories</b>. Om nieuwe te maken: <b>stories/bron/stories.html</b>.</span></p></div><span class="nr">7</span></section>
</body></html>`;

(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent(html); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
  await p.pdf({ path: path.join(__dirname, 'Dongo-huisstijl.pdf'), width: '297mm', height: '210mm', printBackground: true });
  // logo's als PNG met doorzichtige achtergrond
  for (const [bron, naam, w] of [['dongo-logo.svg', 'dongo-logo', 2000], ['dongo-logo-rond.svg', 'dongo-logo-rond', 1200]]) {
    await p.setViewportSize({ width: w, height: w });
    await p.setContent(`<style>body{margin:0;background:transparent}img{width:${w}px;display:block}</style><img src="${b64('logo/' + bron, 'image/svg+xml')}">`);
    await p.waitForTimeout(200);
    await p.locator('img').screenshot({ path: path.join(__dirname, 'logo', `${naam}.png`), omitBackground: true });
  }
  await b.close();
})();
