// De inhoud die de server meteen in de HTML zet, zodat Google ze leest zonder JavaScript.
// Daarna tekent de browser (home.js / worst.js) dezelfde blokken opnieuw, met knoppen en foto-wissel.
// Houd de opbouw dus gelijk aan winkel.js, home.js en worst.js: zo verspringt er niets.
import { ALLERGENEN } from './allergenen.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const euro = (cent) => '€ ' + (cent / 100).toFixed(2).replace('.', ',');
const metVet = (t) => esc(t).replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>');
const KAART_SIZES = '(max-width: 560px) 50vw, (max-width: 980px) 33vw, 300px';
const GROOT = '(max-width: 820px) 100vw, 560px';
const ALLERGEEN_NAAM = new Map(ALLERGENEN.map((a) => [a.sleutel, a.naam]));

/** De streek waarvoor de site gevonden moet worden (titel, beschrijving, bedrijfsgegevens). */
export const STREEK = { plaats: 'Damme', regio: 'Brugge', gebied: ['Damme', 'Brugge'] };

/** "*woord*" in de titel krijgt de opvallende stijl (zoals home.js). */
export const titelHtml = (t) => esc(t).replace(/\*([^*]+)\*/g, '<em>$1</em>');

/** Gelijk aan verhaalHtml in home.js. */
export function verhaalHtml(tekst) {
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

/** Gelijk aan tekstNaarHtml in winkel.js. */
function tekstNaarHtml(t, { titel = 'h2' } = {}) {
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

function fotoPicture(f, { alt, sizes = KAART_SIZES, eager = false } = {}) {
  const laden = eager ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
  const maat = f.breed ? `width="${f.breed}" height="${f.breed}"` : '';
  return `<picture>${f.srcset_webp ? `<source type="image/webp" srcset="${esc(f.srcset_webp)}" sizes="${esc(sizes)}">` : ''}<img src="${esc(f.url)}" ${f.srcset_jpg ? `srcset="${esc(f.srcset_jpg)}" sizes="${esc(sizes)}"` : ''} alt="${esc(alt ?? f.alt)}" ${maat} ${laden} decoding="async"></picture>`;
}

const opVoorraad = (p) => p.voorraad === null || p.voorraad === undefined || p.voorraad > 0;
const bijnaOp = (p) => p.voorraad !== null && p.voorraad !== undefined && p.voorraad > 0 && p.voorraad <= 5;
const hoofdfoto = (p) => p.fotos?.find((f) => f.soort === 'gebakken') || p.fotos?.[0] || null;
const maatTekst = (p) => [p.eenheid, p.gewicht_gram ? `± ${p.gewicht_gram} g` : ''].filter(Boolean).join(' · ');

/** Productkaart zonder knoppen (die komen er in de browser bij). */
export function kaartHtml(p, { eerste = false } = {}) {
  const vrij = opVoorraad(p);
  const f = hoofdfoto(p);
  const chips = !vrij ? '<span class="chip sold">Uitverkocht</span>' : bijnaOp(p) ? '<span class="chip bijna">Bijna op</span>' : '';
  return `<article class="card${vrij ? '' : ' is-sold'}">
    <div class="card-foto">
      <a class="card-link" href="/worst/${esc(p.slug)}" aria-label="${esc(p.naam)}">
        ${f ? `<div class="photo has-img">${fotoPicture(f, { alt: f.alt || p.naam, eager: eerste })}</div>` : '<div class="photo"></div>'}
      </a>
      <div class="chips">${chips}</div>
    </div>
    <div class="body">
      <h3><a class="card-link" href="/worst/${esc(p.slug)}">${esc(p.naam)}</a></h3>
      <p class="meta">${esc(maatTekst(p))}</p>
      <div class="foot"><p class="price">${euro(p.prijs_cent)}</p></div>
    </div>
  </article>`;
}

/** De productpagina zonder bestelknoppen: naam, foto, prijs, ingrediënten, allergenen, bewaren, bereiden. */
export function productHtml(p, { btwProcent = 6 } = {}) {
  const vrij = opVoorraad(p);
  const f = hoofdfoto(p);
  const naam = (k) => ALLERGEEN_NAAM.get(k) || k;
  const stappen = String(p.bereiden || '').split('\n').map((s) => s.trim()).filter(Boolean);
  const allergie = !p.bevat.length && !p.sporen.length
    ? '<div class="allergy" role="note"><span class="dot" aria-hidden="true">✓</span><div><strong>Bevat geen van de 14 allergenen</strong><p>Alle ingrediënten staan hieronder.</p></div></div>'
    : `<div class="allergy" role="note"><span class="dot" aria-hidden="true">!</span><div>
    <strong>${p.bevat.length ? `Bevat: ${esc(p.bevat.map(naam).join(', ').toLowerCase())}` : 'Bevat geen van de 14 allergenen'}</strong>
    <p>${p.sporen.length ? `Kan sporen bevatten van ${esc(p.sporen.map(naam).join(', ').toLowerCase())}. ` : ''}Alle ingrediënten staan hieronder.</p>
  </div></div>`;
  return `
  <div class="wrap">
    <p class="crumbs"><a href="/#worsten">Worsten</a> / ${esc(p.naam)}</p>
    <div class="pdp">
      <div class="gallery"><figure class="photo main${f ? ' has-img' : ''}" style="margin:0">${f ? `<div class="los">${fotoPicture(f, { alt: f.alt || p.naam, sizes: GROOT, eager: true })}</div>` : ''}</figure></div>
      <div class="buy">
        <div class="chips">${!vrij ? '<span class="chip sold">Uitverkocht</span>' : bijnaOp(p) ? '<span class="chip bijna">Bijna op</span>' : ''}</div>
        <h1>${esc(p.naam)}</h1>
        ${p.korte_tekst ? `<p class="lead">${esc(p.korte_tekst)}</p>` : ''}
        <div class="price-row">
          <span class="price">${euro(p.prijs_cent)}</span>
          <span class="unit">${esc(maatTekst(p))}<br>incl. ${esc(btwProcent)} % btw</span>
        </div>
        ${allergie}
      </div>
    </div>
  </div>
  <section class="details">
    <div class="wrap">
      <div><h2>Ingrediënten</h2><p class="ingr">${metVet(p.ingredienten)}</p></div>
      <div>
        <h2>Allergenen</h2>
        ${p.bevat.length ? `<p><strong>Bevat:</strong></p><ul class="allergens">${p.bevat.map((k) => `<li class="yes">${esc(naam(k))}</li>`).join('')}</ul>` : ''}
        ${p.sporen.length ? `<p style="margin-top:12px"><strong>Kan sporen bevatten van:</strong></p><ul class="allergens">${p.sporen.map((k) => `<li class="trace">${esc(naam(k))}</li>`).join('')}</ul>` : ''}
        ${!p.bevat.length && !p.sporen.length ? '<p>Bevat geen van de 14 wettelijke allergenen.</p>' : ''}
      </div>
      ${p.bewaren ? `<div><h2>Bewaren</h2><p>${esc(p.bewaren)}</p></div>` : ''}
      ${stappen.length ? `<div><h2>Bereiden</h2><ol class="steps">${stappen.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>` : ''}
      ${p.omschrijving ? `<div class="omschrijving" style="grid-column:1/-1"><h2>Over deze worst</h2>${tekstNaarHtml(p.omschrijving, { titel: 'h3' })}</div>` : ''}
    </div>
  </section>`;
}

/**
 * Vrij ingevuld adres ("Stationsstraat 26 Sijsele", "Bruggesteenweg 14, 8340 Damme") als schema.org-adres.
 * Lukt het niet om straat en gemeente te herkennen, dan null: liever geen adres dan een fout adres.
 */
export function adresUit(tekst) {
  const t = String(tekst || '').replace(/\s+/g, ' ').trim();
  const m = t.match(/^(.+?\s\d+[a-zA-Z]?(?:\s?(?:bus|b)\s?\d+)?)\s*,?\s+(?:(?:B-)?(\d{4})\s+)?([A-Za-zÀ-ÿ' -]{2,})$/);
  if (!m) return null;
  return {
    '@type': 'PostalAddress',
    streetAddress: m[1].trim(),
    ...(m[2] ? { postalCode: m[2] } : {}),
    addressLocality: m[3].trim(),
    addressCountry: 'BE',
  };
}

function telLink(nr) {
  let t = String(nr || '').replace(/[^0-9+]/g, '');
  if (t.startsWith('00')) t = '+' + t.slice(2);
  else if (t.startsWith('0')) t = '+32' + t.slice(1);
  return t;
}

/** Bedrijfsgegevens onderaan elke pagina (gelijk aan startPagina in winkel.js). */
export function voetHtml(bedrijf) {
  if (!bedrijf) return '';
  return [
    bedrijf.handelsnaam && `<li><strong>${esc(bedrijf.handelsnaam)}</strong></li>`,
    bedrijf.naam && `<li>${esc(bedrijf.naam)}</li>`,
    bedrijf.ondernemingsnummer && `<li>Ondernemingsnummer ${esc(bedrijf.ondernemingsnummer)}</li>`,
    bedrijf.adres && `<li>${esc(bedrijf.adres).replace(/\n/g, '<br>')}</li>`,
    bedrijf.email && `<li><a href="mailto:${esc(bedrijf.email)}">${esc(bedrijf.email)}</a></li>`,
    bedrijf.telefoon && `<li><a href="tel:${esc(telLink(bedrijf.telefoon))}">${esc(bedrijf.telefoon)}</a></li>`,
    bedrijf.instagram && `<li><a class="insta" href="https://www.instagram.com/${encodeURIComponent(bedrijf.instagram)}/" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="4.3" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="17.6" cy="6.4" r="1.4" fill="currentColor"/></svg>Volg ons op Instagram<span class="vh"> (@${esc(bedrijf.instagram)})</span></a></li>`,
  ].filter(Boolean).join('');
}
