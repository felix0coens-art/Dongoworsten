// Gedeeld voor alle winkelpagina's: mandje, opmaak, kop en voet.
// Het mandje bevat alleen product-id en aantal; prijzen komen altijd van de server.

import { huidigeRonde, bestelPeriode, rondeDelen } from './rondes.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const euro = (cent) => '€ ' + (cent / 100).toFixed(2).replace('.', ',');

// ---------- mandje (in de browser) ----------
const SLEUTEL = 'dongo-mandje';
export const mandje = {
  lees() {
    try {
      const m = JSON.parse(localStorage.getItem(SLEUTEL) || '[]');
      return Array.isArray(m) ? m.filter((r) => Number.isInteger(r?.id) && Number.isInteger(r?.aantal) && r.aantal > 0) : [];
    } catch { return []; }
  },
  bewaar(m) {
    try { localStorage.setItem(SLEUTEL, JSON.stringify(m)); } catch { /* privévenster: mandje blijft alleen deze pagina */ }
    toonAantal();
  },
  voegToe(id, aantal = 1) {
    const m = this.lees();
    const r = m.find((x) => x.id === id);
    if (r) r.aantal = Math.min(50, r.aantal + aantal); else m.push({ id, aantal: Math.min(50, aantal) });
    this.bewaar(m);
  },
  zet(id, aantal) {
    let m = this.lees();
    if (aantal <= 0) m = m.filter((x) => x.id !== id);
    else { const r = m.find((x) => x.id === id); if (r) r.aantal = Math.min(50, aantal); }
    this.bewaar(m);
  },
  leeg() { this.bewaar([]); },
  stuks() { return this.lees().reduce((s, r) => s + r.aantal, 0); },
};

export function toonAantal() {
  const el = document.getElementById('cart-count');
  if (!el) return;
  el.textContent = mandje.stuks();
  const knop = document.getElementById('cart-btn');
  knop?.classList.remove('bump'); void knop?.offsetWidth; knop?.classList.add('bump');
}

// ---------- server ----------
export async function api(pad, { methode = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(pad, { method: methode, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw { bericht: 'Geen verbinding. Controleer je internet en probeer opnieuw.' };
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw { status: res.status, bericht: data.fout || 'Er ging iets mis.', ...data };
  return data;
}

let winkelBelofte;
export const winkelInfo = () => (winkelBelofte ??= api('/api/winkel'));

// ---------- opmaak ----------
/** Tekst met *woord* -> woord vet (allergenen), veilig ge-escaped. */
export const metVet = (t) => esc(t).replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>');

// ---------- foto's: webversies (srcset) en gebakken/rauw ----------
export const KAART_SIZES = '(max-width: 560px) 50vw, (max-width: 980px) 33vw, 300px';

/** <picture> met WebP en JPG in verschillende breedtes; de browser kiest zelf de juiste. */
export function fotoPicture(f, { alt, sizes = KAART_SIZES, eager = false, cls = '' } = {}) {
  const laden = eager ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
  const maat = f.breed ? `width="${f.breed}" height="${f.breed}"` : '';
  return `<picture${cls ? ` class="${cls}"` : ''}>${f.srcset_webp ? `<source type="image/webp" srcset="${esc(f.srcset_webp)}" sizes="${esc(sizes)}">` : ''}<img src="${esc(f.url)}" ${f.srcset_jpg ? `srcset="${esc(f.srcset_jpg)}" sizes="${esc(sizes)}"` : ''} alt="${esc(alt ?? f.alt)}" ${maat} ${laden} decoding="async"></picture>`;
}

/** De gebakken en rauwe foto van een product (als ze er allebei zijn). */
export function fotoPaar(p) {
  const gebakken = p.fotos?.find((f) => f.soort === 'gebakken');
  const rauw = p.fotos?.find((f) => f.soort === 'rauw');
  return gebakken && rauw ? { gebakken, rauw } : null;
}

/** Twee foto's exact op elkaar; de rauwe vervaagt erover (klasse "toon-rauw" of hover). */
export function wisselHtml({ gebakken, rauw }, p, { sizes, eager = false } = {}) {
  return `<div class="wissel" data-wissel>
    ${fotoPicture(gebakken, { alt: gebakken.alt || `Twee gebakken ${p.naam}`, sizes, eager, cls: 'laag gebakken' })}
    ${fotoPicture(rauw, { alt: rauw.alt || `Twee rauwe ${p.naam}`, sizes, cls: 'laag rauw' })}
  </div>`;
}

export function fotoHtml(p, { cls = '', pos = '' } = {}) {
  const f = p.fotos?.[0];
  if (!f) return `<div class="photo ${cls}"></div>`;
  return `<div class="photo has-img ${cls}"><img src="${esc(f.url)}" alt="${esc(f.alt || p.naam)}" loading="lazy" ${pos ? `style="object-position:${esc(pos)}"` : ''}></div>`;
}

// ---------- snelkeuze: grotere aantallen met één tik ----------
/** De aantallen (in pakken) die als knop verschijnen, en welke standaard gekozen is (uit het beheer). */
export function snelkeuze(levering) {
  const pakken = Array.isArray(levering?.snelkeuze_pakken) && levering.snelkeuze_pakken.length ? levering.snelkeuze_pakken : [1, 2, 3, 5];
  const standaard = pakken.includes(levering?.snelkeuze_standaard) ? levering.snelkeuze_standaard : pakken[Math.min(1, pakken.length - 1)];
  return { pakken, standaard };
}
/** "1 pak" / "3 pakken" (kort: "3"). We tellen in pakken, zoals het verpakt wordt. */
export function aantalTekst(pakken, eenheid, { kort = false } = {}) {
  return kort ? String(pakken) : `${pakken} ${pakken === 1 ? 'pak' : 'pakken'}`;
}

export function productKaart(p, keuze = snelkeuze(), { eerste = false } = {}) {
  const chips = [
    !p.op_voorraad ? '<span class="chip sold">Uitverkocht</span>' : '',
    p.op_voorraad && p.bijna_op ? '<span class="chip bijna">Bijna op</span>' : '',
  ].join('');
  const paar = fotoPaar(p);
  return `<article class="card${p.op_voorraad ? '' : ' is-sold'}${paar ? ' heeft-wissel' : ''}">
    <div class="card-foto">
      <a class="card-link" href="/worst/${esc(p.slug)}" aria-label="${esc(p.naam)}">
        ${paar ? `<div class="photo has-img">${wisselHtml(paar, p, { eager: eerste })}</div>`
          : p.fotos?.[0] ? `<div class="photo has-img">${fotoPicture(p.fotos[0], { alt: p.fotos[0].alt || p.naam, eager: eerste })}</div>` : fotoHtml(p)}
      </a>
      <div class="chips">${chips}</div>
      ${paar ? `<div class="bolletjes" role="group" aria-label="Foto's van ${esc(p.naam)}"><button type="button" data-bol="gebakken" aria-label="Gebakken" aria-pressed="true"></button><button type="button" data-bol="rauw" aria-label="Rauw" aria-pressed="false"></button></div>` : ''}
    </div>
    <div class="body">
      <h3><a class="card-link" href="/worst/${esc(p.slug)}">${esc(p.naam)}</a></h3>
      <p class="meta">${esc([p.eenheid, p.gewicht_gram ? `± ${p.gewicht_gram} g` : ''].filter(Boolean).join(' · '))}</p>
      <div class="foot">
        <p class="price">${euro(p.prijs_cent)}</p>
      </div>
      ${p.op_voorraad ? snelKnoppen(p, keuze) : ''}
    </div>
  </article>`;
}

/** Aantal-knoppen + "In mandje" met de prijs. Werkt via de klik-afhandeling in startPagina. */
function snelKnoppen(p, { pakken, standaard }) {
  return `<div class="snel" data-snel>
    <p class="snel-label">Aantal pakken</p>
    <div class="snel-keuzes" role="group" aria-label="Aantal ${esc(p.naam)}">
      ${pakken.map((n) => `<button type="button" class="snel-keuze" data-pakken="${n}" aria-pressed="${n === standaard}" aria-label="${esc(aantalTekst(n, p.eenheid))}">${esc(aantalTekst(n, p.eenheid, { kort: true }))}</button>`).join('')}
    </div>
    <button class="btn snel-in" type="button" data-add="${p.id}" data-aantal="${standaard}" data-prijs="${p.prijs_cent}" data-eenheid="${esc(p.eenheid || '')}" data-naam="${esc(p.naam)}"><span>In mandje</span> <span class="bedrag">${euro(p.prijs_cent * standaard)}</span></button>
  </div>`;
}

/** Tekst uit het beheer. Per regel: "# " of "## " = titel, "- " = opsomming, andere regels = alinea.
 *  Opeenvolgende gewone regels vormen één alinea; een lege regel begint een nieuwe. */
export function tekstNaarHtml(t, { titel = 'h2' } = {}) {
  let html = '', alinea = [], lijst = [];
  const sluitAlinea = () => { if (alinea.length) { html += `<p>${alinea.map(esc).join('<br>')}</p>`; alinea = []; } };
  const sluitLijst = () => { if (lijst.length) { html += `<ul>${lijst.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>`; lijst = []; } };
  for (const ruw of String(t || '').split('\n')) {
    const r = ruw.trim();
    if (!r) { sluitAlinea(); sluitLijst(); continue; }
    if (/^#{1,3} /.test(r)) { sluitAlinea(); sluitLijst(); html += `<${titel}>${esc(r.replace(/^#{1,3} /, ''))}</${titel}>`; continue; }
    if (r.startsWith('- ')) { sluitAlinea(); lijst.push(r.slice(2)); continue; }
    sluitLijst(); alinea.push(r);
  }
  sluitAlinea(); sluitLijst();
  return html;
}

/** "zondag 6 december om 14 uur" (Belgische tijd). */
export function wanneer(iso) {
  const d = new Date(iso);
  const dag = new Intl.DateTimeFormat('nl-BE', { timeZone: 'Europe/Brussels', weekday: 'long', day: 'numeric', month: 'long' }).format(d);
  const [u, m] = new Intl.DateTimeFormat('nl-BE', { timeZone: 'Europe/Brussels', hour: 'numeric', minute: '2-digit', hour12: false }).format(d).split(':');
  return `${dag} om ${Number(u)} uur${m && m !== '00' ? ` ${m}` : ''}`;
}

// ---------- melding ----------
let toastTimer;
export function melding(html) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.innerHTML = html;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

/** Telefoonnummer voor een tel:-link: "0470 12 34 56" → "+32470123456" (Belgisch nummer zonder landcode krijgt +32). */
export function telLink(nr) {
  let t = String(nr || '').replace(/[^0-9+]/g, '');
  if (t.startsWith('00')) t = '+' + t.slice(2);
  else if (t.startsWith('0')) t = '+32' + t.slice(1);
  return t;
}

// ---------- gebakken/rauw op een kaart (gsm: vegen of bolletjes) ----------
function toonOpKaart(kaart, rauw) {
  if (!kaart) return;
  kaart.classList.toggle('toon-rauw', rauw);
  kaart.querySelectorAll('[data-bol]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.bol === 'rauw') === rauw)));
}

function vegenOpKaarten() {
  let start = null;
  let geveegd = 0;
  document.addEventListener('touchstart', (e) => {
    const foto = e.target.closest('.card.heeft-wissel .card-foto');
    start = foto && e.touches.length === 1 ? { foto, x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      toonOpKaart(start.foto.closest('.card'), dx < 0);
      geveegd = Date.now();
    }
    start = null;
  }, { passive: true });
  // Na een veeg geen klik doorlaten naar de productpagina.
  document.addEventListener('click', (e) => {
    if (Date.now() - geveegd < 350 && e.target.closest('.card-foto')) { e.preventDefault(); e.stopPropagation(); }
  }, true);
}

// ---------- start: kop en voet ----------
export async function startPagina() {
  toonAantal();
  document.getElementById('cart-btn')?.classList.remove('bump');

  vegenOpKaarten();

  document.addEventListener('click', (e) => {
    // Bolletjes onder de foto: gebakken of rauw tonen.
    const bol = e.target.closest('[data-bol]');
    if (bol) { toonOpKaart(bol.closest('.card'), bol.dataset.bol === 'rauw'); return; }
    // Aantal kiezen: knop oplichten en de prijs op "In mandje" aanpassen.
    const k = e.target.closest('[data-snel] .snel-keuze');
    if (k) {
      const blok = k.closest('[data-snel]');
      blok.querySelectorAll('.snel-keuze').forEach((x) => x.setAttribute('aria-pressed', String(x === k)));
      const knop = blok.querySelector('[data-add]');
      knop.dataset.aantal = k.dataset.pakken;
      knop.querySelector('.bedrag').textContent = euro(Number(knop.dataset.prijs) * Number(k.dataset.pakken));
      return;
    }
    const b = e.target.closest('[data-add]');
    if (!b) return;
    e.preventDefault();
    const n = Math.max(1, Number(b.dataset.aantal) || 1);
    mandje.voegToe(Number(b.dataset.add), n);
    melding(`${esc(`${aantalTekst(n, b.dataset.eenheid)} ${b.dataset.naam}`)} in je mandje. <a href="/mandje">Naar mandje</a>`);
  });

  try {
    const { bedrijf } = await winkelInfo();
    const voet = document.getElementById('voet-bedrijf');
    if (voet && bedrijf) {
      voet.innerHTML = [
        bedrijf.handelsnaam && `<li><strong>${esc(bedrijf.handelsnaam)}</strong></li>`,
        bedrijf.naam && `<li>${esc(bedrijf.naam)}</li>`,
        bedrijf.ondernemingsnummer && `<li>Ondernemingsnummer ${esc(bedrijf.ondernemingsnummer)}</li>`,
        bedrijf.adres && `<li>${esc(bedrijf.adres).replace(/\n/g, '<br>')}</li>`,
        bedrijf.email && `<li><a href="mailto:${esc(bedrijf.email)}">${esc(bedrijf.email)}</a></li>`,
        bedrijf.telefoon && `<li><a href="tel:${esc(telLink(bedrijf.telefoon))}">${esc(bedrijf.telefoon)}</a></li>`,
        bedrijf.instagram && `<li><a class="insta" href="https://www.instagram.com/${encodeURIComponent(bedrijf.instagram)}/" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="4.3" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="17.6" cy="6.4" r="1.4" fill="currentColor"/></svg>Volg ons op Instagram<span class="vh"> (@${esc(bedrijf.instagram)})</span></a></li>`,
      ].filter(Boolean).join('');
    }
    document.querySelectorAll('[data-btw]').forEach((el) => { el.textContent = `${bedrijf?.btw_procent ?? 6} %`; });
    const info = await winkelInfo();
    if (!info.bestellen_open && info.levering?.bestellen_vanaf) {
      document.querySelector('.site-head')?.insertAdjacentHTML('afterend',
        `<div class="aankondiging"><div class="wrap">Bestellen kan vanaf ${esc(wanneer(info.levering.bestellen_vanaf))}. Bekijk alvast de worsten!</div></div>`);
    } else if (info.bestellen_open) {
      // Leverronde: tot wanneer bestellen voor welke levering/afhaling.
      const rondes = info.levering?.rondes || [];
      const r = huidigeRonde(rondes);
      const delen = r ? rondeDelen(r, info.levering) : [];
      if (delen.length) {
        const periode = bestelPeriode(rondes, r) || 'Bestel nu';
        document.querySelector('.site-head')?.insertAdjacentHTML('afterend',
          `<div class="aankondiging"><div class="wrap"><strong>${esc(periode)}</strong> <span class="pijl">→</span> ${delen.map(([k, v]) => `${esc(k)}: ${esc(v)}`).join(' <span class="sep">·</span> ')}</div></div>`);
      }
    }
  } catch { /* voet blijft zonder gegevens */ }
}
