// Startpagina: teksten, producten en levering uit het beheer.
import { api, winkelInfo, startPagina, productKaart, snelkeuze, esc, euro } from './winkel.js';
import { komendeRondes, bestelPeriode, wanneerVoorWijze } from './rondes.js';

startPagina();

// "*woord*" in de titel krijgt de opvallende stijl.
const titelHtml = (t) => esc(t).replace(/\*([^*]+)\*/g, '<em>$1</em>');

function verhaalHtml(tekst) {
  const blokken = String(tekst || '').trim().split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  let html = '', stappen = [];
  const sluitStappen = () => { if (stappen.length) { html += `<ol class="timeline">${stappen.join('')}</ol>`; stappen = []; } };
  for (const b of blokken) {
    if (b.startsWith('## ')) {
      const [kop, ...rest] = b.split('\n');
      stappen.push(`<li><div><h3>${esc(kop.slice(3))}</h3><p>${esc(rest.join(' '))}</p></div></li>`);
    } else if (/^["“„]/.test(b)) {
      sluitStappen();
      html += `<p class="quote">${esc(b)}</p>`;
    } else {
      sluitStappen();
      html += `<p>${esc(b).replace(/\n/g, '<br>')}</p>`;
    }
  }
  sluitStappen();
  return html;
}

// Twee gelijke kaarten (aan huis / afhalen), elk met dezelfde opbouw: soort, prijs, wanneer, uitleg.
// "Wanneer" komt uit de leverrondes: alleen de ronde die nu loopt (latere rondes blijven verborgen tot ze beginnen).
function wanneerLijst(rondes, wijze) {
  const rijen = komendeRondes(rondes).slice(0, 1)
    .map((r) => ({ r, moment: wanneerVoorWijze(r, wijze) }))
    .filter((x) => x.moment);
  if (!rijen.length) return '';
  return `<div class="wanneer-lijst"><p class="wanneer-kop">${wijze === 'afhalen' ? 'Wanneer afhalen?' : 'Wanneer geleverd?'}</p><ul>
    ${rijen.map(({ r, moment }, i) => `<li class="${i === 0 ? 'nu' : ''}"><span class="periode">${esc(bestelPeriode(rondes, r) || 'Bestel nu')}</span><span class="moment">${esc(moment)}</span></li>`).join('')}
  </ul></div>`;
}

function leveringHtml(l) {
  const kaarten = [];
  const rondes = l.rondes || [];
  if (l.leveren_aan) {
    const gratisVanaf = l.gratis_vanaf_cent !== null && l.leverkost_cent;
    kaarten.push(`<div class="lever-optie">
      <h3>Geleverd aan huis</h3>
      <p class="prijs"><span class="big">${l.leverkost_cent ? euro(l.leverkost_cent) : 'Gratis'}</span>${gratisVanaf ? `<span class="label">gratis vanaf ${euro(l.gratis_vanaf_cent)}</span>` : ''}</p>
      ${wanneerLijst(rondes, 'leveren')}
      <p>${esc(l.leveren_info || 'We leveren diepgevroren aan huis.')}</p>
      ${l.postcodes.length ? `<p class="meta">We leveren in: ${esc(l.postcodes.join(', '))}.</p>` : ''}
      ${l.minimum_cent ? `<p class="meta">Minimaal bestelbedrag: ${euro(l.minimum_cent)}.</p>` : ''}
    </div>`);
  }
  if (l.afhalen_aan) {
    kaarten.push(`<div class="lever-optie afhalen">
      <h3>Afhalen</h3>
      <p class="prijs"><span class="big">Gratis</span></p>
      ${wanneerLijst(rondes, 'afhalen')}
      <p><span class="adres">Waar:</span> ${esc(l.afhaal_adres)}</p>
      ${l.afhaal_info ? `<p>${esc(l.afhaal_info)}</p>` : ''}
    </div>`);
  }
  return kaarten.join('');
}

function strookHtml(l) {
  return [
    l.leveren_aan && 'Diepgevroren geleverd',
    l.leveren_aan && l.gratis_vanaf_cent !== null && l.leverkost_cent && `Gratis levering vanaf ${euro(l.gratis_vanaf_cent)}`,
    l.afhalen_aan && 'Afhalen kan ook',
    'Betalen met Bancontact',
  ].filter(Boolean).map((t) => `<li>${esc(t)}</li>`).join('');
}

(async () => {
  try {
    const { teksten, levering } = await winkelInfo();
    if (teksten?.hero_titel) document.getElementById('hero-titel').innerHTML = titelHtml(teksten.hero_titel);
    document.getElementById('hero-tekst').textContent = teksten?.hero_tekst || '';
    if (teksten?.verhaal_titel) document.getElementById('verhaal-titel').textContent = teksten.verhaal_titel;
    document.getElementById('verhaal-tekst').innerHTML = verhaalHtml(teksten?.verhaal_tekst);
    document.getElementById('levering-blok').innerHTML = leveringHtml(levering);
    document.getElementById('strip').innerHTML = strookHtml(levering);
    // Video: automatisch, zonder geluid, in een lus. Met "minder beweging" niet automatisch.
    const info = await winkelInfo();
    if (info.video) toonVideo(info.video);
  } catch { /* standaardteksten blijven staan */ }

  const grid = document.getElementById('product-grid');
  let keuze = snelkeuze();
  try { keuze = snelkeuze((await winkelInfo()).levering); } catch { /* standaard */ }
  try {
    const { producten } = await api('/api/producten');
    grid.innerHTML = producten.length
      ? producten.map((p, i) => productKaart(p, keuze, { eerste: i === 0 })).join('')
      : '<div class="leeg-blok" style="grid-column:1/-1"><h2>De vriezer wordt gevuld</h2><p>Er liggen nog geen worsten klaar. Kom snel terug.</p></div>';
  } catch (e) {
    grid.innerHTML = `<p class="foutblok" style="grid-column:1/-1">${esc(e.bericht || 'De worsten konden niet geladen worden.')} Herlaad de pagina.</p>`;
  }
})();

// De video met code aanmaken (niet via HTML-tekst): Safari op de iPhone start alleen automatisch
// als "muted" en "playsInline" als eigenschap gezet zijn vóór de bron geladen wordt.
// Nooit bediening tonen: geen knoppen, geen volledig scherm, geen beeld-in-beeld.
function toonVideo(bron) {
  const blok = document.getElementById('video');
  const kader = document.getElementById('video-kader');
  const v = document.createElement('video');
  v.muted = true; v.defaultMuted = true; v.setAttribute('muted', '');
  v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
  v.loop = true;
  v.controls = false;
  v.disablePictureInPicture = true; v.setAttribute('disablepictureinpicture', '');
  v.disableRemotePlayback = true; v.setAttribute('disableremoteplayback', '');
  v.setAttribute('controlslist', 'nodownload nofullscreen noremoteplayback noplaybackrate');
  v.setAttribute('tabindex', '-1');
  v.setAttribute('aria-hidden', 'true'); // sfeerbeeld, geen inhoud
  v.preload = 'none'; // pas laden als hij bijna in beeld is
  kader.replaceChildren(v);
  blok.hidden = false;
  document.getElementById('verhaal-fotos')?.classList.add('met-video');

  let geladen = false;
  const laad = () => { if (!geladen) { geladen = true; v.src = bron; v.preload = 'auto'; } };
  // Lukt automatisch afspelen niet (bv. energiebesparing op de iPhone), dan opnieuw proberen
  // bij de eerste aanraking of klik ergens op de pagina. Nooit knoppen tonen.
  const speel = () => v.play().catch(() => {
    const opnieuw = () => { v.play().catch(() => {}); };
    document.addEventListener('touchstart', opnieuw, { once: true, passive: true });
    document.addEventListener('click', opnieuw, { once: true });
  });

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // Minder beweging gevraagd: alleen het eerste beeld tonen, niet afspelen.
    laad(); v.autoplay = false; return;
  }
  v.autoplay = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((items) => items.forEach((i) => { if (i.isIntersecting) laad(); }), { rootMargin: '600px 0px' }).observe(v);
    new IntersectionObserver((items) => items.forEach((i) => (i.isIntersecting ? speel() : v.pause())), { threshold: 0.25 }).observe(v);
  } else { laad(); speel(); }
  // Kan de browser het bestand niet afspelen, verberg dan het blok.
  v.addEventListener('error', () => { blok.hidden = true; document.getElementById('verhaal-fotos')?.classList.remove('met-video'); });
}
