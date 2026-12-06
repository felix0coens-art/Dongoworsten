// Productpagina: /worst/<slug>. Ingrediënten en allergenen staan zichtbaar vóór de knop om te kopen.
import { api, winkelInfo, startPagina, productKaart, snelkeuze, fotoPicture, fotoPaar, wisselHtml, aantalTekst, mandje, melding, esc, euro, metVet, tekstNaarHtml } from './winkel.js';

startPagina();
const doel = document.getElementById('product');
const slug = decodeURIComponent(location.pathname.split('/')[2] || '');

const GROOT = '(max-width: 820px) 100vw, 560px';

function galerij(p) {
  if (!p.fotos.length) return '<div class="gallery"><div class="photo main"></div></div>';
  const paar = fotoPaar(p);
  // Gebakken/rauw vooraan als één beeld met schakelaar; andere foto's als duimpjes eronder.
  const andere = paar ? p.fotos.filter((f) => f !== paar.gebakken && f !== paar.rauw) : p.fotos;
  const eerste = andere[0];
  const duimen = [
    ...(paar ? [{ sleutel: 'paar', f: paar.gebakken, label: 'Gebakken en rauw' }] : []),
    ...andere.map((f, i) => ({ sleutel: String(i), f, label: `Foto ${i + 1}` })),
  ];
  return `<div class="gallery">
    <figure class="photo main has-img" style="margin:0">
      ${paar ? wisselHtml(paar, p, { sizes: GROOT, eager: true }) : ''}
      <div class="los" ${paar ? 'hidden' : ''}>${eerste ? fotoPicture(eerste, { alt: eerste.alt || p.naam, sizes: GROOT, eager: !paar }) : ''}</div>
    </figure>
    ${paar ? `<div class="schakel" role="group" aria-label="Toon de worst">
      <button type="button" data-toon="gebakken" aria-pressed="true">Gebakken</button><button type="button" data-toon="rauw" aria-pressed="false">Rauw</button>
    </div>` : ''}
    ${duimen.length > 1 ? `<div class="thumbs" role="group" aria-label="Foto's">${duimen.map((d, i) => `
      <button type="button" data-foto="${d.sleutel}" aria-label="${esc(d.label)}" aria-current="${i === 0}"><div class="photo has-img">${fotoPicture(d.f, { alt: '', sizes: '120px' })}</div></button>`).join('')}</div>` : ''}
  </div>`;
}

function allergeenBlok(p, namen) {
  const n = (s) => namen.get(s) || s;
  if (!p.bevat.length && !p.sporen.length) {
    return `<div class="allergy" role="note"><span class="dot" aria-hidden="true">✓</span><div><strong>Bevat geen van de 14 allergenen</strong><p>Alle ingrediënten staan hieronder.</p></div></div>`;
  }
  return `<div class="allergy" role="note"><span class="dot" aria-hidden="true">!</span><div>
    <strong>${p.bevat.length ? `Bevat: ${esc(p.bevat.map(n).join(', ').toLowerCase())}` : 'Bevat geen van de 14 allergenen'}</strong>
    <p>${p.sporen.length ? `Kan sporen bevatten van ${esc(p.sporen.map(n).join(', ').toLowerCase())}. ` : ''}Alle ingrediënten staan hieronder.</p>
  </div></div>`;
}

function render(p, winkel, anderen) {
  const namen = new Map(winkel.allergenen.map((a) => [a.sleutel, a.naam]));
  const l = winkel.levering;
  const keuze = snelkeuze(l);
  document.title = `${p.naam} · Dongo Worsten`;
  const stappen = p.bereiden.split('\n').map((s) => s.trim()).filter(Boolean);

  doel.innerHTML = `
  <div class="wrap">
    <p class="crumbs"><a href="/#worsten">Worsten</a> / ${esc(p.naam)}</p>
    <div class="pdp">
      ${galerij(p)}
      <div class="buy">
        <div class="chips">${!p.op_voorraad ? '<span class="chip sold">Uitverkocht</span>' : p.bijna_op ? '<span class="chip bijna">Bijna op</span>' : ''}</div>
        <h1>${esc(p.naam)}</h1>
        ${p.korte_tekst ? `<p class="lead">${esc(p.korte_tekst)}</p>` : ''}
        <div class="price-row">
          <span class="price">${euro(p.prijs_cent)}</span>
          <span class="unit">${esc([p.eenheid, p.gewicht_gram ? `± ${p.gewicht_gram} g` : ''].filter(Boolean).join(' · '))}<br>
          incl. ${winkel.bedrijf?.btw_procent ?? 6} % btw</span>
        </div>
        ${allergeenBlok(p, namen)}
        ${p.op_voorraad ? `
        <form class="order" id="bestel">
          <p class="snel-label">Hoeveel pakken?</p>
          <div class="snel-keuzes groot" role="group" aria-label="Aantal">
            ${keuze.pakken.map((n) => `<button type="button" class="snel-keuze" data-pakken="${n}" aria-pressed="${n === keuze.standaard}">${esc(aantalTekst(n, p.eenheid))}</button>`).join('')}
          </div>
          <div class="order-rij">
            <div class="qty">
              <button type="button" id="min" aria-label="Eén pak minder">−</button>
              <input id="aantal" name="aantal" type="number" inputmode="numeric" min="1" max="50" value="${keuze.standaard}" aria-label="Aantal pakken">
              <button type="button" id="plus" aria-label="Eén pak meer">+</button>
            </div>
            <button class="btn" type="submit" id="in-mandje">In mijn mandje · ${euro(p.prijs_cent * keuze.standaard)}</button>
          </div>
        </form>` : '<p class="foutblok">Deze worst is uitverkocht. Kijk binnenkort opnieuw.</p>'}
        <ul class="facts">
          ${p.op_voorraad ? `<li class="stock">${p.bijna_op ? 'Bijna op: nog een paar in de vriezer' : 'Op voorraad'}</li>` : ''}
          ${l.leveren_aan ? `<li>Diepgevroren geleverd${l.gratis_vanaf_cent !== null && l.leverkost_cent ? ` · gratis vanaf ${euro(l.gratis_vanaf_cent)}` : ''}</li>` : ''}
          ${l.afhalen_aan ? '<li>Afhalen kan ook</li>' : ''}
          <li>Betalen met Bancontact of kaart</li>
        </ul>
      </div>
    </div>
  </div>

  <section class="details">
    <div class="wrap">
      <div>
        <h2>Ingrediënten</h2>
        <p class="ingr">${metVet(p.ingredienten)}</p>
      </div>
      <div>
        <h2>Allergenen</h2>
        ${p.bevat.length ? `<p><strong>Bevat:</strong></p><ul class="allergens">${p.bevat.map((k) => `<li class="yes">${esc(namen.get(k) || k)}</li>`).join('')}</ul>` : ''}
        ${p.sporen.length ? `<p style="margin-top:12px"><strong>Kan sporen bevatten van:</strong></p><ul class="allergens">${p.sporen.map((k) => `<li class="trace">${esc(namen.get(k) || k)}</li>`).join('')}</ul>` : ''}
        ${!p.bevat.length && !p.sporen.length ? '<p>Bevat geen van de 14 wettelijke allergenen.</p>' : ''}
      </div>
      ${p.bewaren ? `<div><h2>Bewaren</h2><p>${esc(p.bewaren)}</p></div>` : ''}
      ${stappen.length ? `<div><h2>Bereiden</h2><ol class="steps">${stappen.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>` : ''}
      ${p.omschrijving ? `<div class="omschrijving" style="grid-column:1/-1"><h2>Over deze worst</h2>${tekstNaarHtml(p.omschrijving, { titel: 'h3' })}</div>` : ''}
    </div>
  </section>

  ${anderen.length ? `<section class="section"><div class="wrap">
    <div class="section-head"><h2>Ook uit de vriezer</h2></div>
    <div class="grid">${anderen.slice(0, 4).map((x) => productKaart(x, keuze)).join('')}</div>
  </div></section>` : ''}`;

  // foto's wisselen
  const paar = fotoPaar(p);
  const andere = paar ? p.fotos.filter((f) => f !== paar.gebakken && f !== paar.rauw) : p.fotos;
  const hoofd = doel.querySelector('.gallery .main');
  const schakel = doel.querySelector('.schakel');
  doel.querySelectorAll('[data-toon]').forEach((b) => b.addEventListener('click', () => {
    hoofd.classList.toggle('toon-rauw', b.dataset.toon === 'rauw');
    schakel.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }));
  doel.querySelectorAll('[data-foto]').forEach((b) => b.addEventListener('click', () => {
    const los = hoofd.querySelector('.los');
    const wissel = hoofd.querySelector('.wissel');
    if (b.dataset.foto === 'paar') {
      los.hidden = true; wissel.hidden = false; if (schakel) schakel.hidden = false;
    } else {
      const f = andere[Number(b.dataset.foto)];
      los.innerHTML = fotoPicture(f, { alt: f.alt || p.naam, sizes: GROOT, eager: true });
      los.hidden = false; if (wissel) wissel.hidden = true; if (schakel) schakel.hidden = true;
    }
    doel.querySelectorAll('[data-foto]').forEach((x) => x.setAttribute('aria-current', String(x === b)));
  }));

  // aantal en in mandje
  const form = document.getElementById('bestel');
  if (form) {
    const veld = document.getElementById('aantal');
    const knop = document.getElementById('in-mandje');
    const zet = (v) => {
      const n = Math.max(1, Math.min(50, Number.isFinite(v) ? v : 1));
      veld.value = n;
      knop.textContent = `In mijn mandje · ${euro(p.prijs_cent * n)}`;
      form.querySelectorAll('.snel-keuze').forEach((x) => x.setAttribute('aria-pressed', String(Number(x.dataset.pakken) === n)));
    };
    form.querySelectorAll('.snel-keuze').forEach((x) => { x.onclick = () => zet(Number(x.dataset.pakken)); });
    document.getElementById('min').onclick = () => zet(Number(veld.value) - 1);
    document.getElementById('plus').onclick = () => zet(Number(veld.value) + 1);
    veld.addEventListener('change', () => zet(parseInt(veld.value, 10)));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const n = Math.max(1, Math.min(50, parseInt(veld.value, 10) || 1));
      mandje.voegToe(p.id, n);
      melding(`${esc(aantalTekst(n, p.eenheid))} ${esc(p.naam)} in je mandje. <a href="/mandje">Naar mandje</a>`);
    });
  }
}

(async () => {
  try {
    const [{ product }, winkel, { producten }] = await Promise.all([
      api(`/api/producten/${encodeURIComponent(slug)}`),
      winkelInfo(),
      api('/api/producten'),
    ]);
    render(product, winkel, producten.filter((x) => x.id !== product.id && x.op_voorraad));
  } catch (e) {
    doel.innerHTML = `<div class="wrap section"><div class="leeg-blok"><h2>${e.status === 404 ? 'Deze worst vinden we niet' : 'Dit lukte niet'}</h2>
      <p>${e.status === 404 ? 'Misschien is ze uitverkocht of uit het aanbod gehaald.' : esc(e.bericht || '')}</p><a class="btn" href="/#worsten">Alle worsten</a></div></div>`;
  }
})();
