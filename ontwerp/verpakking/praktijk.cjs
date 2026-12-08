// Voorbeeldbeeld: de drie verpakkingen zoals ze in het echt zullen ogen, voor- en achterkant.
// Schaal: 4 px per mm. Kaartje 100 × 70 mm, vacuümzak 100 mm breed.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const png = (f) => 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, 'richting-i', f)).toString('base64');
const MM = 4;

const SMAKEN = [
  { id: 'naturel', naam: 'Naturel', ingr: 'varkensvlees, zout, peper, salie, look', allerg: '', stip: ['#3a2a22', '#5b6b3a'] },
  { id: 'venkel', naam: 'Venkel', ingr: 'varkensvlees, zout, venkelzaad, peper', allerg: '', stip: ['#6b5a2e', '#3a2a22'] },
  { id: 'cheddar-jalapeno', naam: 'Cheddar & Jalapeño', ingr: 'varkensvlees, cheddar (<b>melk</b>), jalapeño, zout, kruiden, <b>mosterdzaad</b>', allerg: '', stip: ['#F2B035', '#4E8A3A'] },
];

// Rauwe worst als SVG: licht gebogen, vleeskleur met vetjes en kruiden, gedraaid uiteinde.
function worst(s, seed, flip) {
  const dots = [];
  let r = seed;
  const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 130; i++) dots.push(`<ellipse cx="${10 + rnd() * 140}" cy="${18 + rnd() * 600}" rx="${1 + rnd() * 2.6}" ry="${1 + rnd() * 1.8}" fill="${i % 3 ? '#f4dcd2' : s.stip[i % 2]}" opacity="${i % 3 ? .55 : .8}"/>`);
  return `<svg viewBox="0 0 160 640" class="worst" style="${flip ? 'transform:scaleX(-1) rotate(2deg)' : 'transform:rotate(-2deg)'}">
    <defs><linearGradient id="g${seed}" x1="0" x2="1"><stop offset="0" stop-color="#b9675e"/><stop offset=".35" stop-color="#e3a196"/><stop offset=".55" stop-color="#eab0a5"/><stop offset="1" stop-color="#a95a52"/></linearGradient>
    <clipPath id="c${seed}"><path d="M80 10 C130 10 150 60 148 120 L140 540 C138 600 115 630 80 630 C45 630 22 600 20 540 L12 120 C10 60 30 10 80 10Z"/></clipPath>
    <filter id="t${seed}"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${seed}"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .2  0 0 0 0 .2  0 0 0 .45 0"/></filter></defs>
    <g clip-path="url(#c${seed})"><rect width="160" height="640" fill="url(#g${seed})"/><rect width="160" height="640" filter="url(#t${seed})"/>${dots.join('')}
    <path d="M52 30 C40 200 44 420 56 600" stroke="#fff" stroke-opacity=".35" stroke-width="7" fill="none" stroke-linecap="round"/></g>
  </svg>`;
}

function pak(s, kant) {
  const kaart = png(`vlak-${kant}-${s.id}.png`);
  const sticker = kant === 'achter' ? `<div class="sticker">
      <div class="st-kop"><b>${s.naam}</b><span>Netto 250 g</span></div>
      <p><b>Ingrediënten:</b> ${s.ingr}.</p>
      <p><b>Bewaren:</b> diepgevroren bij −18 °C. Na ontdooien niet opnieuw invriezen.</p>
      <div class="st-voet"><span>Ingevroren op <b>10.12.2026</b></span><span>THT <b>10.06.2027</b></span><span>Lot <b>2650</b></span></div></div>` : '';
  return `<div class="pak">
    <div class="zak"><div class="worsten">${worst(s, s.id.length * 7 + (kant === 'achter' ? 3 : 0), false)}${worst(s, s.id.length * 13 + 5, true)}</div><div class="glans"></div><div class="naad"></div></div>
    <div class="kaart"><img src="${kaart}">${sticker}<div class="plooi"></div></div>
    <i class="niet" style="left:${10 * MM}px"></i><i class="niet" style="right:${10 * MM}px"></i>
  </div>`;
}

const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&display=swap">
<style>*{box-sizing:border-box;margin:0;padding:0}
body{width:1900px;font-family:"Bricolage Grotesque",sans-serif;color:#141615;padding:70px 90px 90px;
 background:radial-gradient(ellipse at 30% 20%,#f7f2eb,transparent 60%),radial-gradient(ellipse at 80% 90%,#ddd3c6,transparent 55%),#e9e2d8}
h2{font-size:34px;font-weight:800;margin:0 0 26px}
.rij{display:flex;gap:130px;justify-content:center;margin-bottom:70px}
.pak{position:relative;width:${104 * MM}px;height:${215 * MM}px;filter:drop-shadow(0 26px 30px rgba(60,40,20,.22)) drop-shadow(0 4px 6px rgba(60,40,20,.15))}
.zak{position:absolute;left:0;right:0;top:${20 * MM}px;bottom:0;border-radius:14px 14px 22px 22px;background:rgba(255,255,255,.28);
 box-shadow:inset 0 0 0 2px rgba(255,255,255,.75),inset 0 0 50px rgba(255,255,255,.45);overflow:hidden}
.worsten{position:absolute;left:${9 * MM}px;right:${9 * MM}px;top:${30 * MM}px;bottom:${12 * MM}px;display:flex;gap:${3 * MM}px;justify-content:center}
.worst{height:100%;width:auto}
.glans{position:absolute;inset:0;background:linear-gradient(105deg,transparent 30%,rgba(255,255,255,.55) 38%,transparent 46%),linear-gradient(100deg,transparent 64%,rgba(255,255,255,.35) 68%,transparent 72%);mix-blend-mode:screen}
.naad{position:absolute;left:0;right:0;bottom:0;height:${9 * MM}px;background:repeating-linear-gradient(90deg,rgba(255,255,255,.65) 0 3px,rgba(255,255,255,.25) 3px 6px)}
.kaart{position:absolute;left:${2 * MM}px;top:0;width:${100 * MM}px;height:${70 * MM}px;box-shadow:0 3px 0 rgba(0,0,0,.06)}
.kaart img{width:100%;height:100%;display:block}
.plooi{position:absolute;left:0;right:0;top:0;height:7px;background:linear-gradient(rgba(255,255,255,.7),transparent)}
.niet{position:absolute;top:${68 * MM}px;width:${9 * MM}px;height:5px;border-radius:3px;background:linear-gradient(#e8eaec,#9a9ea3);box-shadow:0 1px 1px rgba(0,0,0,.3)}
.sticker{position:absolute;left:${5.5 * MM}px;top:${19 * MM}px;width:${89 * MM}px;height:${36 * MM}px;background:#fff;border-radius:6px;padding:9px 12px;font-size:11.2px;line-height:1.3;box-shadow:0 1px 2px rgba(0,0,0,.18);display:flex;flex-direction:column;gap:3px}
.st-kop{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid #141615;padding-bottom:4px}
.st-kop b{font-size:13.5px;font-weight:800}.st-kop span{font-weight:800;font-size:12.5px;white-space:nowrap}
.st-voet{margin-top:auto;display:flex;justify-content:space-between;font-size:10.5px;border-top:1px solid #ccc;padding-top:4px}
.noot{font-size:20px;color:#4A5357;text-align:center;margin-top:-30px}
</style></head><body>
<h2>Voorkant</h2><div class="rij">${SMAKEN.map((s) => pak(s, 'voor')).join('')}</div>
<h2>Achterkant</h2><div class="rij">${SMAKEN.map((s) => pak(s, 'achter')).join('')}</div>
<p class="noot">De sticker op de achterkant is een voorbeeld: ingrediënten, data en lot zijn verzonnen.</p>
</body></html>`;

(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1900, height: 1000 } });
  await p.setContent(html); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(__dirname, 'richting-i', 'in-praktijk.png'), fullPage: true });
  await b.close();
})();
