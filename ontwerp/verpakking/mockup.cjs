// Voorbeeldfoto: de drie kartonnetjes op een vacuümzak met twee worsten.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const uit = path.join(__dirname, 'uit');
const img = (n) => 'data:image/png;base64,' + fs.readFileSync(path.join(uit, `voor-${n}.png`)).toString('base64');
const zak = (n, r) => `<div class="pak" style="transform:rotate(${r}deg)">
  <div class="zak"><div class="worst"></div><div class="worst"></div></div>
  <img class="kop" src="${img(n)}"><i class="niet l"></i><i class="niet r"></i></div>`;
const html = `<!doctype html><style>
body{margin:0;background:#EDE6DC;width:1800px;height:1100px;display:flex;gap:70px;justify-content:center;align-items:center;
 background-image:radial-gradient(circle at 20% 30%,#f6f1ea,transparent 60%),radial-gradient(circle at 80% 80%,#e2d8ca,transparent 50%)}
.pak{position:relative;width:480px;height:880px;filter:drop-shadow(0 18px 24px rgba(0,0,0,.18))}
.zak{position:absolute;left:30px;right:30px;top:120px;bottom:0;border-radius:18px;background:rgba(255,255,255,.35);border:2px solid rgba(255,255,255,.7);
 display:flex;gap:16px;justify-content:center;padding:250px 28px 40px;box-shadow:inset 0 0 40px rgba(255,255,255,.6)}
.worst{width:150px;border-radius:75px;background:linear-gradient(90deg,#c98d86,#e7b7ad 45%,#d29a91);box-shadow:inset 0 -10px 20px rgba(120,60,50,.25)}
.kop{position:absolute;left:0;top:60px;width:480px;display:block;box-shadow:0 2px 0 rgba(0,0,0,.08)}
.niet{position:absolute;top:330px;width:22px;height:4px;background:#b9bcbf;border-radius:2px}.niet.l{left:40px}.niet.r{right:70px}
</style>${zak('naturel', -3)}${zak('venkel', 1)}${zak('cheddar-jalapeno', 3)}`;
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  await p.setContent(html); await p.waitForTimeout(300); await p.screenshot({ path: path.join(uit, 'voorbeeld-drie.png') }); await b.close(); })();
