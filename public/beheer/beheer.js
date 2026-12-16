// Beheer van Dongo Worsten: producten, foto's, levering, teksten, onderneming en bestellingen.
// Alle controles gebeuren ook op de server; wat hier gebeurt is gemak voor de gebruiker.

import { dagBelgie, datumTekst, rondeVanaf, besteldag, rondeVoorDag } from '/js/rondes.js';

const app = document.getElementById('app');
let ALLERGENEN = [];
let vuil = false; // onbewaarde wijzigingen

// ---------- hulp ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const euro = (cent) => (cent == null ? '' : '€ ' + (cent / 100).toFixed(2).replace('.', ','));
// ISO-tijdstip -> waarde voor <input type="datetime-local"> in de tijd van de browser.
const lokaal = (iso) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const centNaarVeld = (cent) => (cent == null ? '' : (cent / 100).toFixed(2).replace('.', ','));
function veldNaarCent(v) {
  v = String(v).trim().replace(/\s/g, '').replace('€', '');
  if (!v) return null;
  if (!/^\d+([.,]\d{1,2})?$/.test(v)) return NaN;
  return Math.round(parseFloat(v.replace(',', '.')) * 100);
}
function veldNaarGeheel(v) {
  v = String(v).trim();
  if (!v) return null;
  return /^\d+$/.test(v) ? parseInt(v, 10) : NaN;
}

let toastTimer;
function melding(tekst, fout = false) {
  const t = document.getElementById('toast');
  t.textContent = tekst;
  t.classList.toggle('fout', fout);
  t.classList.add('toon');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('toon'), fout ? 5000 : 2500);
}

async function api(pad, { methode = 'GET', body, form } = {}) {
  const opties = { method: methode, headers: {} };
  if (body !== undefined) { opties.headers['content-type'] = 'application/json'; opties.body = JSON.stringify(body); }
  if (form) opties.body = form;
  let res;
  try { res = await fetch(pad, opties); } catch { throw { bericht: 'Geen verbinding. Controleer je internet en probeer opnieuw.' }; }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) throw { bericht: 'Je bent afgemeld. Herlaad de pagina om opnieuw aan te melden.' };
  if (!res.ok) throw { bericht: data.fout || 'Er ging iets mis.', velden: data.velden };
  return data;
}

function toonFouten(form, velden = {}) {
  form.querySelectorAll('.veld.fout').forEach((v) => { v.classList.remove('fout'); v.querySelector('.melding')?.remove(); });
  let eerste = null;
  for (const [naam, tekst] of Object.entries(velden)) {
    const veld = form.querySelector(`[data-veld="${naam}"]`);
    if (!veld) continue;
    veld.classList.add('fout');
    veld.insertAdjacentHTML('beforeend', `<span class="melding">${esc(tekst)}</span>`);
    eerste ??= veld;
  }
  eerste?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function veld(naam, label, invoer, hulp = '') {
  return `<label class="veld" data-veld="${naam}"><span>${label}</span>${invoer}${hulp ? `<span class="hulp">${hulp}</span>` : ''}</label>`;
}
const tekstInvoer = (naam, waarde, extra = '') => `<input type="text" id="v-${naam}" name="${naam}" value="${esc(waarde)}" ${extra}>`;
const tekstVak = (naam, waarde, extra = '') => `<textarea id="v-${naam}" name="${naam}" ${extra}>${esc(waarde)}</textarea>`;
const schakel = (naam, aan, label) => `<label class="schakel" data-veld="${naam}"><input type="checkbox" id="v-${naam}" name="${naam}" ${aan ? 'checked' : ''}><span>${label}</span></label>`;

function bewaarBalk(knopTekst, extra = '') {
  return `<div class="bewaar"><div class="wrap"><span class="status" id="status">Alles bewaard</span><div style="display:flex;gap:10px;flex-wrap:wrap">${extra}<button class="btn" type="submit" form="formulier" id="bewaarknop">${knopTekst}</button></div></div></div>`;
}
function volgWijzigingen(form) {
  vuil = false;
  form.addEventListener('input', (e) => { if (e.target.closest('#fotos')) return; vuil = true; const s = document.getElementById('status'); if (s) s.textContent = 'Niet bewaard'; });
}
async function bewaar(knop, fn) {
  knop.disabled = true;
  try { await fn(); vuil = false; const s = document.getElementById('status'); if (s) s.textContent = 'Alles bewaard'; }
  finally { knop.disabled = false; }
}
window.addEventListener('beforeunload', (e) => { if (vuil) e.preventDefault(); });

// ---------- verkleinen vóór opladen ----------
async function verklein(bestand, max = 1600) {
  const bitmap = await createImageBitmap(bestand, { imageOrientation: 'from-image' }).catch(() => null);
  if (!bitmap) return bestand;
  const schaal = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bitmap.width * schaal);
  c.height = Math.round(bitmap.height * schaal);
  c.getContext('2d').drawImage(bitmap, 0, 0, c.width, c.height);
  return new Promise((ok) => c.toBlob((b) => ok(b || bestand), 'image/jpeg', 0.85));
}

// =========================== PRODUCTEN ===========================
async function toonProducten() {
  const { producten } = await api('/api/beheer/producten');
  app.innerHTML = `
    <div class="kop"><h1>Producten</h1><a class="btn" href="#product/nieuw">Nieuw product</a>
      <p>Alleen producten die op <b>zichtbaar</b> staan, verschijnen in de winkel, in deze volgorde. Met ↑ en ↓ verschuif je een product.</p></div>
    ${producten.length ? `<div class="lijst">${producten.map((p, i) => `
      <div class="rij-houder">
      <span class="pijlen">
        <button type="button" class="btn wit klein" data-omhoog="${i}" ${i === 0 ? 'disabled' : ''} aria-label="${esc(p.naam)} hoger zetten">↑</button>
        <button type="button" class="btn wit klein" data-omlaag="${i}" ${i === producten.length - 1 ? 'disabled' : ''} aria-label="${esc(p.naam)} lager zetten">↓</button>
      </span>
      <a class="rij" href="#product/${p.id}">
        <span class="duim" style="${p.fotos[0] ? `background-image:url('${esc(p.fotos[0].url)}')` : ''}"></span>
        <span><strong>${esc(p.naam)}</strong><small>${esc(p.eenheid)}${p.voorraad !== null ? ` · voorraad ${p.voorraad}` : ''}</small></span>
        ${p.voorraad === 0 ? '<span class="label op">Uitverkocht</span>' : p.zichtbaar ? '<span class="label aan">Zichtbaar</span>' : '<span class="label uit">Verborgen</span>'}
        <span class="prijs">${euro(p.prijs_cent)}</span>
      </a></div>`).join('')}</div>`
    : `<div class="leeg"><strong>Nog geen producten.</strong><span>Voeg je eerste worst toe met naam, prijs, ingrediënten en foto's.</span><a class="btn" href="#product/nieuw">Nieuw product</a></div>`}`;

  app.querySelector('.lijst')?.addEventListener('click', async (e) => {
    const k = e.target.closest('[data-omhoog],[data-omlaag]');
    if (!k) return;
    const i = Number(k.dataset.omhoog ?? k.dataset.omlaag);
    const j = k.dataset.omhoog !== undefined ? i - 1 : i + 1;
    const ids = producten.map((p) => p.id);
    [ids[i], ids[j]] = [ids[j], ids[i]];
    app.querySelectorAll('.pijlen button').forEach((b) => { b.disabled = true; });
    try { await api('/api/beheer/producten/volgorde', { methode: 'PUT', body: { ids } }); melding('Volgorde bewaard'); }
    catch (err) { melding(err.bericht, true); }
    toonProducten();
  });
}

const LEEG_PRODUCT = { naam: '', korte_tekst: '', omschrijving: '', prijs_cent: null, eenheid: '', gewicht_gram: null, ingredienten: '', bevat: [], sporen: [], bewaren: 'Diepgevroren bewaren bij −18 °C. Laat ontdooien in de koelkast en bereid binnen 24 uur. Niet opnieuw invriezen.', bereiden: '', diepvries: true, voorraad: null, zichtbaar: false, volgorde: 0, fotos: [] };

async function toonProduct(id) {
  const nieuw = id === 'nieuw';
  const p = nieuw ? { ...LEEG_PRODUCT } : (await api(`/api/beheer/producten/${id}`)).product;
  const status = (s) => (p.bevat.includes(s) ? 'bevat' : p.sporen.includes(s) ? 'sporen' : 'nee');

  app.innerHTML = `
    <a class="terug" href="#producten">← Alle producten</a>
    <div class="kop"><h1>${nieuw ? 'Nieuw product' : esc(p.naam)}</h1>
</div>
    <form id="formulier" novalidate>
      <fieldset><legend>Product</legend>
        ${veld('naam', 'Naam', tekstInvoer('naam', p.naam, 'required maxlength="120" autocomplete="off"'))}
        ${veld('korte_tekst', 'Korte omschrijving', tekstVak('korte_tekst', p.korte_tekst, 'maxlength="400" rows="2"'), 'Eén of twee zinnen. Staat bovenaan de productpagina.')}
        ${veld('omschrijving', 'Meer uitleg <small>(niet verplicht)</small>', tekstVak('omschrijving', p.omschrijving, 'maxlength="4000"'))}
      </fieldset>

      <fieldset><legend>Prijs en verpakking</legend>
        <div class="rij2">
          ${veld('prijs_cent', 'Prijs (incl. btw)', `<span class="geld"><input type="text" inputmode="decimal" id="v-prijs" name="prijs" value="${centNaarVeld(p.prijs_cent)}" placeholder="7,20"></span>`)}
          ${veld('eenheid', 'Verpakking', tekstInvoer('eenheid', p.eenheid, 'maxlength="60" placeholder="Pak van 4"'))}
          ${veld('gewicht_gram', 'Gewicht (gram)', `<input type="number" inputmode="numeric" min="1" id="v-gewicht" name="gewicht" value="${p.gewicht_gram ?? ''}" placeholder="480">`, 'Ongeveer-gewicht van één verpakking.')}
        </div>
        <p class="reken" id="kiloprijs"></p>
      </fieldset>

      <fieldset><legend>Ingrediënten en allergenen</legend>
        ${veld('ingredienten', 'Ingrediënten', tekstVak('ingredienten', p.ingredienten, 'maxlength="2000"'), 'Zet allergenen tussen sterretjes, bv. <code>*mosterdzaad*</code>. Die worden in de winkel vet getoond, zoals de wet vraagt.')}
        <div class="voorbeeld" id="ingr-voorbeeld" aria-label="Voorbeeld"></div>
        <div class="veld" data-veld="sporen"><span>Allergenen</span>
          <span class="hulp">Kies per allergeen: zit het erin (<b>bevat</b>), kan het er in sporen in zitten (<b>sporen</b>), of niet.</span>
          <div class="allergenen">${ALLERGENEN.map((a) => `
            <div class="allergeen"><span>${esc(a.naam)}</span>
              <span class="keuze" role="radiogroup" aria-label="${esc(a.naam)}">
                ${['nee', 'bevat', 'sporen'].map((w) => `<label><input type="radio" name="al-${a.sleutel}" value="${w}" ${status(a.sleutel) === w ? 'checked' : ''}><span>${w === 'nee' ? 'Nee' : w === 'bevat' ? 'Bevat' : 'Sporen'}</span></label>`).join('')}
              </span></div>`).join('')}
          </div>
        </div>
      </fieldset>

      <fieldset><legend>Bewaren en bereiden</legend>
        ${veld('bewaren', 'Bewaren', tekstVak('bewaren', p.bewaren, 'maxlength="1000"'))}
        ${veld('bereiden', 'Bereiden', tekstVak('bereiden', p.bereiden, 'maxlength="2000"'), 'Eén stap per regel.')}
        ${schakel('diepvries', p.diepvries, 'Wordt diepgevroren geleverd')}
      </fieldset>

      <fieldset><legend>Voorraad en zichtbaarheid</legend>
        ${schakel('voorraad_aan', p.voorraad !== null, 'Voorraad bijhouden')}
        <div id="voorraad-veld" ${p.voorraad === null ? 'hidden' : ''}>
          ${veld('voorraad', 'Aantal op voorraad', `<input type="number" inputmode="numeric" min="0" id="v-voorraad" name="voorraad" value="${p.voorraad ?? ''}">`, 'Gaat vanzelf omlaag bij elke betaalde bestelling. Op 0 toont de winkel "uitverkocht".')}
        </div>
        ${schakel('zichtbaar', p.zichtbaar, 'Zichtbaar in de winkel')}
        ${veld('volgorde', 'Volgorde', `<input type="number" inputmode="numeric" min="0" id="v-volgorde" name="volgorde" value="${p.volgorde}">`, 'Lager getal = eerder in de lijst.')}
      </fieldset>

      <fieldset><legend>Foto's</legend>
        ${nieuw ? '<p class="hulp">Bewaar het product eerst; daarna kun je foto\'s toevoegen.</p>' : '<div class="fotos" id="fotos"></div><span class="hulp">Een korte omschrijving helpt mensen die de foto niet zien (en Google).</span>'}
      </fieldset>
    </form>
    ${bewaarBalk(nieuw ? 'Product aanmaken' : 'Bewaren', nieuw ? '' : '<span id="verwijder-zone"><button type="button" class="btn gevaar" id="verwijder">Verwijderen</button></span>')}`;

  const form = document.getElementById('formulier');
  volgWijzigingen(form);

  // live: kiloprijs en voorbeeld van de ingrediënten
  const kilo = document.getElementById('kiloprijs');
  const rekenKilo = () => {
    const c = veldNaarCent(form.prijs.value), g = veldNaarGeheel(form.gewicht.value);
    kilo.innerHTML = c > 0 && g > 0 ? `Kiloprijs in de winkel: <strong>${euro(Math.round((c * 1000) / g))} per kg</strong>` : 'Vul prijs en gewicht in om de kiloprijs te zien.';
  };
  const ingr = document.getElementById('ingr-voorbeeld');
  const toonIngr = () => {
    const t = form.ingredienten.value.trim();
    ingr.innerHTML = t ? 'In de winkel: ' + esc(t).replace(/\*([^*]+)\*/g, '<b>$1</b>') : 'Hier zie je hoe de ingrediënten in de winkel verschijnen.';
  };
  form.prijs.addEventListener('input', rekenKilo); form.gewicht.addEventListener('input', rekenKilo);
  form.ingredienten.addEventListener('input', toonIngr);
  rekenKilo(); toonIngr();
  form.voorraad_aan.addEventListener('change', () => { document.getElementById('voorraad-veld').hidden = !form.voorraad_aan.checked; });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fouten = {};
    const prijs = veldNaarCent(form.prijs.value);
    if (prijs === null || Number.isNaN(prijs)) fouten.prijs_cent = 'Vul een prijs in, bv. 7,20.';
    const gewicht = veldNaarGeheel(form.gewicht.value);
    if (Number.isNaN(gewicht)) fouten.gewicht_gram = 'Alleen cijfers, in gram.';
    const voorraad = form.voorraad_aan.checked ? veldNaarGeheel(form.voorraad.value) : null;
    if (form.voorraad_aan.checked && (voorraad === null || Number.isNaN(voorraad))) fouten.voorraad = 'Vul het aantal in.';
    const volgorde = veldNaarGeheel(form.volgorde.value) ?? 0;
    if (Object.keys(fouten).length) { toonFouten(form, fouten); melding('Controleer de gemarkeerde velden.', true); return; }

    const bevat = [], sporen = [];
    for (const a of ALLERGENEN) {
      const w = form.querySelector(`input[name="al-${a.sleutel}"]:checked`)?.value;
      if (w === 'bevat') bevat.push(a.sleutel);
      if (w === 'sporen') sporen.push(a.sleutel);
    }
    const body = {
      naam: form.naam.value, korte_tekst: form.korte_tekst.value, omschrijving: form.omschrijving.value,
      prijs_cent: prijs, eenheid: form.eenheid.value, gewicht_gram: gewicht,
      ingredienten: form.ingredienten.value, bevat, sporen,
      bewaren: form.bewaren.value, bereiden: form.bereiden.value, diepvries: form.diepvries.checked,
      voorraad, zichtbaar: form.zichtbaar.checked, volgorde: Number.isNaN(volgorde) ? 0 : volgorde,
    };
    bewaar(document.getElementById('bewaarknop'), async () => {
      try {
        const r = nieuw
          ? await api('/api/beheer/producten', { methode: 'POST', body })
          : await api(`/api/beheer/producten/${id}`, { methode: 'PUT', body });
        toonFouten(form, {});
        melding(nieuw ? 'Product aangemaakt. Voeg nu foto\'s toe.' : 'Bewaard');
        if (nieuw) { vuil = false; location.hash = `#product/${r.product.id}`; }
        else document.querySelector('.kop h1').textContent = r.product.naam;
      } catch (err) {
        toonFouten(form, err.velden); melding(err.bericht, true); throw err;
      }
    }).catch(() => {});
  });

  if (!nieuw) {
    toonFotos(p);
    const zone = document.getElementById('verwijder-zone');
    zone.addEventListener('click', async (e) => {
      if (e.target.id === 'verwijder') {
        zone.innerHTML = `<span class="bevestig">Zeker? Ook de foto's verdwijnen. <button type="button" class="btn gevaar klein" id="echt">Ja, verwijderen</button><button type="button" class="btn wit klein" id="toch-niet">Annuleren</button></span>`;
      } else if (e.target.id === 'toch-niet') {
        zone.innerHTML = '<button type="button" class="btn gevaar" id="verwijder">Verwijderen</button>';
      } else if (e.target.id === 'echt') {
        try { await api(`/api/beheer/producten/${id}`, { methode: 'DELETE' }); vuil = false; melding('Product verwijderd'); location.hash = '#producten'; }
        catch (err) { melding(err.bericht, true); }
      }
    });
  }
}

/**
 * Maakt van een foto de webversies: de grootste JPG (max. 1600 px) en kleinere JPG's en WebP's (400, 800 px en vol formaat).
 * Zo laadt een gsm een kleine foto en een groot scherm een scherpe. Lukt WebP niet (oudere Safari), dan alleen JPG.
 */
async function webversies(bestand, max = 1600) {
  const bitmap = await createImageBitmap(bestand, { imageOrientation: 'from-image' }).catch(() => null);
  if (!bitmap) return null;
  const schaal = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const breed = Math.round(bitmap.width * schaal);
  const maak = (w, type, kwaliteit) => new Promise((ok) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = Math.round(bitmap.height * (w / bitmap.width));
    const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, c.width, c.height);
    c.toBlob((bl) => ok(bl && bl.type === type ? bl : null), type, kwaliteit);
  });
  const hoofd = await maak(breed, 'image/jpeg', 0.86);
  if (!hoofd) return null;
  const extra = [];
  for (const w of [400, 800, breed].filter((x, i, l) => x <= breed && l.indexOf(x) === i)) {
    if (w < breed) { const j = await maak(w, 'image/jpeg', 0.82); if (j) extra.push([`jpg-${w}`, j]); }
    const wp = await maak(w, 'image/webp', 0.8); if (wp) extra.push([`webp-${w}`, wp]);
  }
  return { hoofd, breed, extra };
}

const SOORTEN = [['', 'Gewone foto'], ['gebakken', 'Gebakken (standaard in de winkel)'], ['rauw', 'Rauw (bij aanraken)']];

function toonFotos(p) {
  const doos = document.getElementById('fotos');
  const fotos = [...p.fotos].sort((a, b) => a.volgorde - b.volgorde);
  const heeft = (s) => fotos.some((f) => f.soort === s);
  doos.innerHTML = `
    <p class="hulp foto-uitleg"><strong>Gebakken en rauw:</strong> in de winkel staat de gebakken foto; wie erover gaat of op het icoontje tikt, ziet de rauwe. Neem beide recht van boven, op dezelfde plek, zodat ze mooi in elkaar overvloeien.
      ${heeft('gebakken') ? '' : ' <b>Nog geen gebakken foto.</b>'}${heeft('rauw') ? '' : ' <b>Nog geen rauwe foto.</b>'}</p>
    ${fotos.map((f, i) => `
    <div class="foto" data-id="${f.id}">
      ${f.soort ? `<span class="eerste">${f.soort === 'gebakken' ? 'Gebakken' : 'Rauw'}</span>` : i === 0 && !heeft('gebakken') ? '<span class="eerste">Hoofdfoto</span>' : ''}
      <img src="${esc(f.url)}" alt="${esc(f.alt)}" loading="lazy">
      <select data-soort="${f.id}" aria-label="Soort foto">${SOORTEN.map(([w, t]) => `<option value="${w}" ${f.soort === w ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <input type="text" value="${esc(f.alt)}" placeholder="Wat staat erop?" aria-label="Omschrijving van de foto" data-alt="${f.id}" maxlength="200">
      <div class="acties">
        <button type="button" class="btn wit klein" data-links="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Naar voren">←</button>
        <button type="button" class="btn wit klein" data-rechts="${i}" ${i === fotos.length - 1 ? 'disabled' : ''} aria-label="Naar achteren">→</button>
        <button type="button" class="btn gevaar klein" data-weg="${f.id}">Weg</button>
      </div>
    </div>`).join('')}
    <label class="oplaad"><span>+ Gebakken foto<small>De vorige wordt een gewone foto</small></span><input type="file" accept="image/jpeg,image/png,image/webp" data-oplaad="gebakken"></label>
    <label class="oplaad"><span>+ Rauwe foto<small>De vorige wordt een gewone foto</small></span><input type="file" accept="image/jpeg,image/png,image/webp" data-oplaad="rauw"></label>
    <label class="oplaad"><span>+ Andere foto's<small>JPG, PNG of WebP</small></span><input type="file" accept="image/jpeg,image/png,image/webp" multiple data-oplaad=""></label>`;

  const herlaad = async () => { p.fotos = (await api(`/api/beheer/producten/${p.id}`)).product.fotos; toonFotos(p); };
  const standaardAlt = (soort) => soort === 'rauw' ? `Rauwe ${p.naam} op een houten plank`
    : soort === 'gebakken' ? `Gebakken ${p.naam} op een houten plank` : '';

  doos.querySelectorAll('[data-oplaad]').forEach((invoer) => invoer.addEventListener('change', async (e) => {
    const soort = e.target.dataset.oplaad;
    const bestanden = [...e.target.files];
    for (const [n, b] of bestanden.entries()) {
      melding(`Foto ${n + 1} van ${bestanden.length} klaarmaken…`);
      const form = new FormData();
      const w = await webversies(b);
      if (w) {
        form.append('foto', w.hoofd, 'foto.jpg');
        form.append('breed', String(w.breed));
        for (const [naam, bl] of w.extra) form.append(naam, bl, `${naam}.${naam.startsWith('webp') ? 'webp' : 'jpg'}`);
      } else form.append('foto', await verklein(b), 'foto.jpg');
      if (soort) form.append('soort', soort);
      if (standaardAlt(soort)) form.append('alt', standaardAlt(soort));
      melding(`Foto ${n + 1} van ${bestanden.length} opladen…`);
      try { await api(`/api/beheer/producten/${p.id}/fotos`, { methode: 'POST', form }); }
      catch (err) { melding(err.bericht, true); break; }
    }
    await herlaad();
    melding('Foto\'s toegevoegd');
  }));

  doos.addEventListener('change', async (e) => {
    const { alt, soort } = e.target.dataset;
    if (alt) {
      try { await api(`/api/beheer/fotos/${alt}`, { methode: 'PATCH', body: { alt: e.target.value } }); melding('Omschrijving bewaard'); }
      catch (err) { melding(err.bericht, true); }
    } else if (soort) {
      try { await api(`/api/beheer/fotos/${soort}`, { methode: 'PATCH', body: { soort: e.target.value } }); melding('Bewaard'); await herlaad(); }
      catch (err) { melding(err.bericht, true); }
    }
  });

  doos.onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    try {
      if (b.dataset.weg) {
        if (b.dataset.zeker !== '1') { b.dataset.zeker = '1'; b.textContent = 'Zeker?'; return; }
        await api(`/api/beheer/fotos/${b.dataset.weg}`, { methode: 'DELETE' });
        melding('Foto verwijderd');
      } else if (b.dataset.links || b.dataset.rechts) {
        const i = Number(b.dataset.links ?? b.dataset.rechts), j = b.dataset.links ? i - 1 : i + 1;
        [fotos[i], fotos[j]] = [fotos[j], fotos[i]];
        await Promise.all(fotos.map((f, k) => api(`/api/beheer/fotos/${f.id}`, { methode: 'PATCH', body: { volgorde: k } })));
      }
      await herlaad();
    } catch (err) { melding(err.bericht, true); }
  };
}

// =========================== INSTELLINGEN ===========================
async function toonInstelling(sleutel) {
  const { instellingen } = await api('/api/beheer/instellingen');
  const w = instellingen[sleutel] || {};
  const vormen = {
    levering: {
      titel: 'Levering', uitleg: 'Wat de klant betaalt voor levering en waar je levert. Wijzigingen gelden meteen voor nieuwe bestellingen.',
      html: `
        <fieldset><legend>Leveren aan huis</legend>
          ${schakel('leveren_aan', w.leveren_aan, 'Leveren aan huis aanbieden')}
          <div class="rij2">
            ${veld('leverkost_cent', 'Leverkost', `<span class="geld"><input type="text" inputmode="decimal" id="v-leverkost" name="leverkost" value="${centNaarVeld(w.leverkost_cent)}"></span>`)}
            ${veld('gratis_vanaf_cent', 'Gratis levering vanaf', `<span class="geld"><input type="text" inputmode="decimal" id="v-gratis" name="gratis" value="${centNaarVeld(w.gratis_vanaf_cent)}"></span>`, 'Leeg laten = nooit gratis.')}
            ${veld('minimum_cent', 'Minimaal bestelbedrag', `<span class="geld"><input type="text" inputmode="decimal" id="v-minimum" name="minimum" value="${centNaarVeld(w.minimum_cent)}"></span>`, '0 = geen minimum.')}
          </div>
          <div class="veld" data-veld="gratis_na_korting"><span>Gratis levering: welk bedrag telt bij een kortingscode?</span>
            <label class="schakel"><input type="radio" name="gratis_na_korting" value="na" ${w.gratis_na_korting !== false ? 'checked' : ''}><span>Het bedrag <strong>na</strong> de korting (wie door de korting onder de grens zakt, betaalt leverkost)</span></label>
            <label class="schakel"><input type="radio" name="gratis_na_korting" value="voor" ${w.gratis_na_korting === false ? 'checked' : ''}><span>Het bedrag <strong>vóór</strong> de korting</span></label>
          </div>
          ${veld('postcodes', 'Postcodes waar je levert', tekstVak('postcodes', (w.postcodes || []).join(', '), 'rows="3" placeholder="9000, 9030, 9031"'), 'Gescheiden door komma\'s of spaties. Leeg laten = overal in België.')}
          ${veld('leveren_info', 'Uitleg voor de klant', tekstVak('leveren_info', w.leveren_info))}
        </fieldset>
        <fieldset><legend>Afhalen</legend>
          ${schakel('afhalen_aan', w.afhalen_aan, 'Afhalen aanbieden (gratis)')}
          ${veld('afhaal_adres', 'Afhaaladres', tekstInvoer('afhaal_adres', w.afhaal_adres))}
          ${veld('afhaal_info', 'Wanneer kan men afhalen?', tekstVak('afhaal_info', w.afhaal_info, 'placeholder="Bv. op zaterdag tussen 10 en 12 uur, na afspraak."'))}
        </fieldset>
        <fieldset><legend>Snelkeuze aantallen</legend>
          <p class="hulp">De knoppen bij elke worst om met één tik meer pakken te bestellen. Bv. "1, 2, 3, 5" toont knoppen voor 1, 2, 3 en 5 pakken.</p>
          <div class="rij2">
            ${veld('snelkeuze_pakken', 'Aantallen (in pakken)', tekstInvoer('snelkeuze_pakken', (w.snelkeuze_pakken?.length ? w.snelkeuze_pakken : [1, 2, 3, 5]).join(', ')), 'Gescheiden door komma\'s, maximaal 6.')}
            ${veld('snelkeuze_standaard', 'Standaard gekozen (in pakken)', `<input type="number" min="1" max="50" id="v-snel-standaard" name="snel_standaard" value="${w.snelkeuze_standaard ?? 2}">`, 'Dit aantal staat al aangeduid als iemand de site opent.')}
          </div>
        </fieldset>
        <fieldset id="rondes-blok"><legend>Leverrondes</legend>
          <p class="hulp">Tot wanneer moet men bestellen, en wanneer wordt er dan geleverd of afgehaald? De site toont dit bovenaan, bij levering en in het mandje; het staat ook in de bevestigingsmail. De site toont alleen de ronde die nu loopt; de volgende ronde verschijnt vanzelf de dag na de laatste besteldag. Laat bij de laatste ronde de datum leeg als ze geen einde heeft.</p>
          <div class="veld" data-veld="rondes">
            <div id="rondes">${(w.rondes?.length ? w.rondes : []).map(rondeRij).join('')}</div>
            <button type="button" class="btn wit klein" id="ronde-erbij">+ Ronde toevoegen</button>
          </div>
        </fieldset>
        <fieldset><legend>Wanneer kan er besteld worden?</legend>
          ${veld('bestellen_vanaf', 'Bestellen kan pas vanaf', `<input type="datetime-local" id="v-vanaf" name="vanaf" value="${w.bestellen_vanaf ? esc(lokaal(w.bestellen_vanaf)) : ''}">`, 'Leeg laten = bestellen kan altijd. Tot dit moment toont de site bovenaan wanneer bestellen kan, en is bestellen uitgeschakeld.')}
        </fieldset>`,
      lees(f) {
        const uit = { gratis_na_korting: f.gratis_na_korting.value !== 'voor', leveren_aan: f.leveren_aan.checked, afhalen_aan: f.afhalen_aan.checked, leveren_info: f.leveren_info.value, afhaal_adres: f.afhaal_adres.value, afhaal_info: f.afhaal_info.value };
        const fouten = {};
        uit.leverkost_cent = veldNaarCent(f.leverkost.value) ?? 0;
        uit.gratis_vanaf_cent = veldNaarCent(f.gratis.value);
        uit.minimum_cent = veldNaarCent(f.minimum.value) ?? 0;
        for (const k of ['leverkost_cent', 'gratis_vanaf_cent', 'minimum_cent']) if (Number.isNaN(uit[k])) fouten[k] = 'Vul een bedrag in, bv. 6,50.';
        uit.postcodes = f.postcodes.value.split(/[\s,;]+/).filter(Boolean);
        // Het veld toont Belgische tijd; de browser zet het om naar een vast tijdstip.
        uit.bestellen_vanaf = f.vanaf.value ? new Date(f.vanaf.value).toISOString() : '';
        uit.snelkeuze_pakken = f.snelkeuze_pakken.value.split(/[\s,;]+/).filter(Boolean).map(Number);
        if (uit.snelkeuze_pakken.some((n) => !Number.isInteger(n) || n < 1 || n > 50)) fouten.snelkeuze_pakken = 'Alleen hele getallen van 1 tot 50.';
        uit.snelkeuze_standaard = veldNaarGeheel(f.snel_standaard.value);
        if (uit.snelkeuze_standaard !== null && Number.isNaN(uit.snelkeuze_standaard)) fouten.snelkeuze_standaard = 'Vul een getal in.';
        uit.rondes = [...document.querySelectorAll('#rondes .ronde')]
          .map((r) => ({ tot: r.querySelector('[data-r=tot]').value, leveren: r.querySelector('[data-r=leveren]').value.trim(), afhalen: r.querySelector('[data-r=afhalen]').value.trim() }))
          .filter((r) => r.tot || r.leveren || r.afhalen);
        return { uit, fouten };
      },
      na() {
        const lijst = document.getElementById('rondes');
        document.getElementById('ronde-erbij').addEventListener('click', () => {
          lijst.insertAdjacentHTML('beforeend', rondeRij({ tot: '', leveren: '', afhalen: '' }));
          lijst.lastElementChild.querySelector('input').focus();
          document.getElementById('formulier').dispatchEvent(new Event('input', { bubbles: true }));
        });
        lijst.addEventListener('click', (e) => {
          const weg = e.target.closest('[data-ronde-weg]');
          if (!weg) return;
          weg.closest('.ronde').remove();
          document.getElementById('formulier').dispatchEvent(new Event('input', { bubbles: true }));
        });
      },
    },
    teksten: {
      titel: 'Teksten', uitleg: 'De teksten op de startpagina en de juridische pagina\'s.',
      html: `
        <fieldset><legend>Startpagina</legend>
          ${veld('hero_titel', 'Grote titel', tekstInvoer('hero_titel', w.hero_titel, 'maxlength="120"'), 'Zet een woord tussen *sterretjes* om het in de opvallende stijl te tonen.')}
          ${veld('hero_tekst', 'Tekst eronder', tekstVak('hero_tekst', w.hero_tekst, 'maxlength="600"'))}
          ${veld('verhaal_titel', 'Titel van het verhaal', tekstInvoer('verhaal_titel', w.verhaal_titel, 'maxlength="120"'))}
          ${veld('verhaal_tekst', 'Het verhaal', tekstVak('verhaal_tekst', w.verhaal_tekst, 'maxlength="4000"'), 'Laat een lege regel tussen blokken. Een blok dat begint met <code>## Titel</code> wordt een stap in de tijdlijn; een blok tussen aanhalingstekens wordt het grote citaat.')}
        </fieldset>
        <fieldset><legend>Juridisch</legend>
          ${veld('voorwaarden', 'Algemene voorwaarden', tekstVak('voorwaarden', w.voorwaarden, 'class="groot"'), 'Regels die beginnen met # worden een tussentitel.')}
          ${veld('privacy', 'Privacyverklaring', tekstVak('privacy', w.privacy, 'class="groot"'))}
        </fieldset>`,
      lees: (f) => ({ uit: Object.fromEntries(['hero_titel', 'hero_tekst', 'verhaal_titel', 'verhaal_tekst', 'voorwaarden', 'privacy'].map((k) => [k, f[k].value])), fouten: {} }),
    },
    bedrijf: {
      titel: 'Onderneming', uitleg: 'Deze gegevens staan onderaan elke pagina, in de voorwaarden en in de mails.',
      html: `
        <fieldset><legend>Gegevens</legend>
          <div class="rij2">
            ${veld('naam', 'Naam onderneming', tekstInvoer('naam', w.naam))}
            ${veld('handelsnaam', 'Handelsnaam', tekstInvoer('handelsnaam', w.handelsnaam))}
            ${veld('ondernemingsnummer', 'Ondernemingsnummer', tekstInvoer('ondernemingsnummer', w.ondernemingsnummer, 'placeholder="1234.567.890"'))}
            ${veld('btw_procent', 'Btw op voeding (%)', `<input type="number" min="0" max="21" id="v-btw" name="btw" value="${w.btw_procent ?? 6}">`)}
          </div>
          ${veld('adres', 'Adres', tekstVak('adres', w.adres, 'rows="2"'))}
          <div class="rij2">
            ${veld('email', 'E-mailadres', `<input type="email" id="v-email" name="email" value="${esc(w.email)}">`, 'Hierop komen ook de bestelmeldingen.')}
            ${veld('telefoon', 'Telefoon', `<input type="tel" id="v-telefoon" name="telefoon" value="${esc(w.telefoon)}">`)}
            ${veld('instagram', 'Instagram', `<input type="text" id="v-instagram" name="instagram" value="${w.instagram ? '@' + esc(w.instagram) : ''}" placeholder="@dongoworsten">`, 'Je naam of de link naar je profiel. Verschijnt onderaan elke pagina.')}
          </div>
        </fieldset>`,
      lees: (f) => {
        const btw = veldNaarGeheel(f.btw.value);
        return { uit: { naam: f.naam.value, handelsnaam: f.handelsnaam.value, ondernemingsnummer: f.ondernemingsnummer.value, adres: f.adres.value, email: f.email.value, telefoon: f.telefoon.value, instagram: f.instagram.value, btw_procent: btw }, fouten: btw === null || Number.isNaN(btw) ? { btw_procent: 'Vul een percentage in.' } : {} };
      },
    },
  };
  const v = vormen[sleutel];
  app.innerHTML = `<div class="kop"><h1>${v.titel}</h1><p>${v.uitleg}</p></div>${sleutel === 'teksten' ? videoBlokHtml() : ''}<form id="formulier" novalidate>${v.html}</form>${bewaarBalk('Bewaren')}`;
  if (sleutel === 'teksten') startVideoBlok();
  v.na?.();
  const form = document.getElementById('formulier');
  volgWijzigingen(form);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const { uit, fouten } = v.lees(form);
    if (Object.keys(fouten).length) { toonFouten(form, fouten); melding('Controleer de gemarkeerde velden.', true); return; }
    bewaar(document.getElementById('bewaarknop'), async () => {
      try { await api(`/api/beheer/instellingen/${sleutel}`, { methode: 'PUT', body: uit }); toonFouten(form, {}); melding('Bewaard'); }
      catch (err) { toonFouten(form, err.velden); melding(err.bericht, true); throw err; }
    }).catch(() => {});
  });
}

function rondeRij(r) {
  return `<div class="ronde">
    <label><span>Laatste besteldag</span><input type="date" data-r="tot" value="${esc(r.tot || '')}"></label>
    <label><span>Levering aan huis</span><input type="text" data-r="leveren" maxlength="200" value="${esc(r.leveren || '')}" placeholder="Bv. ten laatste 20 december"></label>
    <label><span>Afhalen</span><input type="text" data-r="afhalen" maxlength="200" value="${esc(r.afhalen || '')}" placeholder="Bv. 19 december tussen 16u en 19u"></label>
    <button type="button" class="btn gevaar klein" data-ronde-weg aria-label="Ronde verwijderen">Verwijderen</button>
  </div>`;
}

// =========================== VIDEO ===========================
function videoBlokHtml() {
  return `<fieldset style="margin-bottom:20px" id="video-beheer"><legend>Video op de startpagina</legend>
    <p class="hulp">Een staande video, die automatisch en zonder geluid speelt onder het assortiment. MP4 werkt overal het best (iPhone: Instellingen → Camera → Formaten → "Meest compatibel"). Maximaal 95 MB; een korte clip van 10 à 20 seconden is ideaal.</p>
    <div id="video-nu" class="hulp">Even kijken…</div>
    <label class="oplaad" style="aspect-ratio:auto;padding:18px"><span>+ Video kiezen en opladen<small>MP4, MOV of WebM</small></span><input type="file" accept="video/mp4,video/quicktime,video/webm" id="video-invoer"></label>
    <p id="video-waarschuwing" class="hulp" hidden style="background:#FBE3E9;border:2px solid var(--ink);border-radius:10px;padding:10px 12px"></p>
    <progress id="video-voortgang" max="100" value="0" hidden style="width:100%"></progress>
  </fieldset>`;
}

async function startVideoBlok() {
  const nu = document.getElementById('video-nu');
  const toon = async () => {
    let video = null;
    try { video = (await (await fetch('/api/winkel', { cache: 'no-store' })).json()).video; } catch { /* niets */ }
    nu.innerHTML = video
      ? `<video src="${esc(video)}" muted loop playsinline autoplay style="width:160px;aspect-ratio:9/16;object-fit:cover;border:2px solid var(--ink);border-radius:12px;display:block;margin-bottom:8px"></video>
         <button type="button" class="btn gevaar klein" id="video-weg">Video verwijderen</button>`
      : 'Er staat nog geen video op de startpagina.';
    document.getElementById('video-weg')?.addEventListener('click', async (e) => {
      if (e.target.dataset.zeker !== '1') { e.target.dataset.zeker = '1'; e.target.textContent = 'Zeker verwijderen?'; return; }
      try { await api('/api/beheer/video', { methode: 'DELETE' }); melding('Video verwijderd'); toon(); } catch (err) { melding(err.bericht, true); }
    });
  };
  toon();
  // Gegevens van de video lezen in de browser: duur en afmetingen, om een te zware video te herkennen.
  const leesVideo = (bestand) => new Promise((ok) => {
    const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true;
    const url = URL.createObjectURL(bestand);
    v.onloadedmetadata = () => { ok({ duur: v.duration, breed: v.videoWidth, hoog: v.videoHeight }); URL.revokeObjectURL(url); };
    v.onerror = () => { ok(null); URL.revokeObjectURL(url); };
    v.src = url;
  });

  document.getElementById('video-invoer').addEventListener('change', async (e) => {
    const bestand = e.target.files[0];
    if (!bestand) return;
    if (bestand.size > 95 * 1024 * 1024) { melding('De video is te groot (maximaal 95 MB). Maak hem korter of kleiner.', true); e.target.value = ''; return; }
    const info = await leesVideo(bestand);
    const mbps = info && info.duur ? (bestand.size * 8) / info.duur / 1e6 : 0;
    const groot = info && Math.max(info.breed, info.hoog) > 1920;
    if ((mbps > 6 || groot) && !e.target.dataset.toch) {
      const waarsch = document.getElementById('video-waarschuwing');
      waarsch.hidden = false;
      waarsch.innerHTML = `<strong>Deze video is zwaar</strong> (${(bestand.size / 1048576).toFixed(0)} MB voor ${Math.round(info.duur)} seconden${groot ? `, ${info.breed}×${info.hoog}` : ''}). Bij bezoekers kan hij daardoor haperen.
        <br>Maak hem lichter: stuur hem naar jezelf via WhatsApp en sla die versie op, of film in 1080p aan 30 beelden per seconde (iPhone: Instellingen → Camera → Neem video op).
        <br><button type="button" class="btn wit klein" id="video-toch" style="margin-top:8px">Toch deze video opladen</button>`;
      document.getElementById('video-toch').onclick = () => { waarsch.hidden = true; e.target.dataset.toch = '1'; e.target.dispatchEvent(new Event('change')); };
      return;
    }
    delete e.target.dataset.toch;
    const balk = document.getElementById('video-voortgang');
    balk.hidden = false; balk.value = 0;
    // XMLHttpRequest om de voortgang te kunnen tonen.
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/beheer/video');
    xhr.setRequestHeader('content-type', bestand.type || 'application/octet-stream');
    xhr.upload.onprogress = (ev) => { if (ev.lengthComputable) balk.value = Math.round((ev.loaded / ev.total) * 100); };
    xhr.onload = () => {
      balk.hidden = true; e.target.value = '';
      let d = {}; try { d = JSON.parse(xhr.responseText); } catch { /* leeg */ }
      if (xhr.status >= 200 && xhr.status < 300) { melding('Video opgeladen. Hij staat nu op de startpagina.'); toon(); }
      else melding(d.fout || 'Opladen mislukt.', true);
    };
    xhr.onerror = () => { balk.hidden = true; melding('Geen verbinding. Probeer opnieuw.', true); };
    melding('Video opladen…');
    xhr.send(bestand);
  });
}

// =========================== BESTELLINGEN ===========================
const STATUS_NAAM = { '': 'Alle', betaald: 'Te verwerken', klaargezet: 'Klaargezet', geleverd: 'Geleverd', open: 'Niet betaald', geannuleerd: 'Geannuleerd', mislukt: 'Mislukt' };
// ---- Totalen: per leverronde (op basis van de besteldag) of alles samen ----
function rondeNaam(rondes, r) {
  if (r.tot) {
    const vanaf = rondeVanaf(rondes, r);
    return `${vanaf ? `${datumTekst(vanaf)} – ` : 'Tot '}${datumTekst(r.tot)}`;
  }
  const vanaf = rondeVanaf(rondes, r);
  return vanaf ? `Vanaf ${datumTekst(vanaf)}` : 'Alle bestellingen';
}
// De gekozen ronde van een bestelling, anders de ronde van haar besteldag.
function rondeVan(rondes, b) {
  return rondeVoorDag(rondes, besteldag(b));
}
/** <select> met alle leverrondes; gekozen = index. */
function rondeKeuze(naam, rondes, gekozen) {
  return `<select id="v-${naam}" name="${naam}">${rondes.map((r, i) => `<option value="${i}" ${i === gekozen ? 'selected' : ''}>${esc(rondeNaam(rondes, r))}${i === rondeVoorDag(rondes, dagBelgie()) ? ' (nu)' : ''}</option>`).join('')}</select>`;
}
function totalenHtml(lijst) {
  const echt = lijst.filter((b) => b.mollie_status !== 'test');
  const test = lijst.length - echt.length;
  const som = (f) => echt.reduce((t, b) => t + f(b), 0);
  // Teruggegeven bedragen (creditnota's) gaan van de omzet af.
  const leverTerug = (b) => (b.leverkost_terug ? b.leverkost_cent : 0);
  const omzet = som((b) => b.totaal_cent - (b.worsten_terug_cent || 0) - leverTerug(b));
  const per = new Map();
  for (const b of echt) for (const r of b.regels) {
    const k = r.product_id ?? r.naam;
    const x = per.get(k) || { naam: r.naam, eenheid: r.eenheid, pakken: 0, nog: 0, cent: 0 };
    const n = r.aantal - (r.terug || 0);
    x.pakken += n; x.cent += n * r.prijs_cent;
    if (b.status === 'betaald') x.nog += n;
    per.set(k, x);
  }
  const rijen = [...per.values()].sort((a, b) => b.pakken - a.pakken);
  const totPakken = rijen.reduce((t, x) => t + x.pakken, 0);
  const totNog = rijen.reduce((t, x) => t + x.nog, 0);
  const leveren = echt.filter((b) => b.levering === 'leveren').length;
  const hand = echt.filter((b) => b.mollie_status === 'handmatig');
  const handOmzet = hand.reduce((t, b) => t + b.totaal_cent - (b.worsten_terug_cent || 0) - leverTerug(b), 0);
  return `<div class="cijfers">
      <div><span>Bestellingen</span><strong>${echt.length}</strong><small>${leveren} leveren · ${echt.length - leveren} afhalen</small></div>
      <div><span>Omzet</span><strong>${euro(omzet)}</strong><small>waarvan ${euro(som((b) => b.leverkost_cent - leverTerug(b)))} leverkosten${som((b) => b.korting_cent || 0) ? ` · na ${euro(som((b) => b.korting_cent || 0))} korting` : ''}${hand.length ? `<br>waarvan ${euro(handOmzet)} zonder factuur (${hand.length} handmatig)` : ''}</small></div>
      <div><span>Pakken</span><strong>${totPakken}</strong><small>${totNog} nog te verwerken</small></div>
      <div><span>Gemiddeld</span><strong>${echt.length ? euro(Math.round(omzet / echt.length)) : '–'}</strong><small>per bestelling</small></div>
    </div>
    ${rijen.length ? `<div class="tabel"><table>
      <thead><tr><th>Worst</th><th class="getal">Pakken</th><th class="getal">Nog te verwerken</th><th class="getal">Omzet</th></tr></thead>
      <tbody>${rijen.map((x) => `<tr><td>${esc(x.naam)}${x.eenheid ? ` <small class="zacht">(${esc(x.eenheid.toLowerCase())})</small>` : ''}</td><td class="getal">${x.pakken}</td><td class="getal">${x.nog}</td><td class="getal">${euro(x.cent)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><th>Totaal</th><th class="getal">${totPakken}</th><th class="getal">${totNog}</th><th class="getal">${euro(rijen.reduce((t, x) => t + x.cent, 0))}</th></tr></tfoot>
    </table></div>` : ''}
    <p class="zacht">Telt betaalde, klaargezette en geleverde bestellingen. "Nog te verwerken" = betaald maar nog niet klaargezet. Omzet per worst is zonder leverkosten en vóór korting. Teruggenomen pakken en terugbetalingen zijn al afgetrokken.${test ? ` ${test} testbestelling${test > 1 ? 'en' : ''} niet meegeteld.` : ''}</p>`;
}
let gekozenRonde = null;
async function totalenBlok(doel) {
  const [{ bestellingen }, { instellingen }] = await Promise.all([api('/api/beheer/overzicht'), api('/api/beheer/instellingen')]);
  const rondes = Array.isArray(instellingen.levering?.rondes) ? instellingen.levering.rondes : [];
  const vandaag = dagBelgie();
  if (gekozenRonde === null) gekozenRonde = rondes.length ? Math.max(0, rondes.findIndex((r) => !r.tot || r.tot >= vandaag)) : -1;
  const teken = () => {
    const lijst = gekozenRonde < 0 ? bestellingen : bestellingen.filter((b) => rondeVan(rondes, b) === gekozenRonde);
    doel.innerHTML = `<h2>Totalen</h2>
      ${rondes.length ? `<div class="filters" data-rondes>${rondes.map((r, i) => `<button type="button" data-ronde="${i}" aria-pressed="${i === gekozenRonde}">${esc(rondeNaam(rondes, r))}</button>`).join('')}<button type="button" data-ronde="-1" aria-pressed="${gekozenRonde < 0}">Alles</button></div>` : ''}
      ${totalenHtml(lijst)}`;
  };
  teken();
  doel.addEventListener('click', (e) => { const k = e.target.closest('[data-ronde]'); if (k) { gekozenRonde = Number(k.dataset.ronde); teken(); } });
}

async function toonBestellingen(status = 'betaald') {
  const [{ bestellingen }, { instellingen }] = await Promise.all([api(`/api/beheer/bestellingen${status ? `?status=${status}` : ''}`), api('/api/beheer/instellingen')]);
  const rondes = Array.isArray(instellingen.levering?.rondes) ? instellingen.levering.rondes : [];
  const rondeCel = (b) => { const r = rondes[rondeVan(rondes, b)]; return r ? `<td>${esc(rondeNaam(rondes, r))}${b.ronde_dag ? ' <small class="zacht">(verschoven)</small>' : ''}</td>` : '<td>–</td>'; };
  app.innerHTML = `
    <div class="kop"><h1>Bestellingen</h1><a class="btn" href="#bestelling/nieuw">Bestelling toevoegen</a></div>
    <section class="totalen" id="totalen"><p class="laden">Totalen laden…</p></section>
    <h2>Lijst</h2>
    <div class="filters" data-status-filters>${Object.entries(STATUS_NAAM).map(([k, n]) => `<button type="button" data-status="${k}" aria-pressed="${k === status}">${n}</button>`).join('')}</div>
    ${bestellingen.length ? `<div class="tabel"><table>
      <thead><tr><th>Nummer</th><th>Datum</th><th>Klant</th><th>Levering</th>${rondes.length ? '<th>Ronde</th>' : ''}<th>Status</th><th class="getal">Totaal</th></tr></thead>
      <tbody>${bestellingen.map((b) => `<tr><td><a href="#bestelling/${b.id}">${esc(b.nummer)}</a></td><td>${esc(b.aangemaakt.slice(0, 16))}</td><td>${esc(b.naam)}</td><td>${b.levering === 'afhalen' ? 'Afhalen' : esc(`${b.adres_postcode ?? ''} ${b.adres_gemeente ?? ''}`)}</td>${rondes.length ? rondeCel(b) : ''}<td>${esc(STATUS_NAAM[b.status] || b.status)}${b.mollie_status === 'test' ? ' <span class="label uit">test</span>' : ''}${b.mollie_status === 'handmatig' ? ' <span class="label">handmatig</span>' : ''}</td><td class="getal">${euro(b.totaal_cent)}</td></tr>`).join('')}</tbody>
    </table></div>`
    : `<div class="leeg"><strong>Geen bestellingen${status ? ` met status "${esc(STATUS_NAAM[status])}"` : ''}.</strong><span>Betaalde bestellingen verschijnen hier vanzelf.</span></div>`}`;
  app.querySelector('.filters[data-status-filters]').addEventListener('click', (e) => { const s = e.target.dataset.status; if (s !== undefined) toonBestellingen(s); });
  totalenBlok(document.getElementById('totalen')).catch(() => { document.getElementById('totalen').innerHTML = '<p class="foutblok">De totalen konden niet geladen worden.</p>'; });
}

// ---- Handmatige bestelling (zonder factuur) ----
async function toonNieuweBestelling() {
  const [{ producten: alle }, { instellingen }] = await Promise.all([api('/api/beheer/producten'), api('/api/beheer/instellingen')]);
  const producten = alle.filter((p) => p.zichtbaar);
  const lev = instellingen.levering || {};
  const rondes = Array.isArray(lev.rondes) ? lev.rondes : [];
  const standaard = lev.leveren_aan || !lev.afhalen_aan ? 'leveren' : 'afhalen';
  app.innerHTML = `
    <a class="terug" href="#bestellingen">← Alle bestellingen</a>
    <div class="kop"><h1>Bestelling toevoegen</h1>
      <p>Voor een bestelling via telefoon, op de markt of van familie. Ze krijgt <b>geen factuur</b>, de voorraad daalt meteen en ze komt in de bestellijst met het label "handmatig". De prijs wordt berekend zoals op de site.</p></div>
    <form id="formulier" novalidate>
      <fieldset><legend>Worsten</legend>
        <div class="veld" data-veld="mandje">
        ${producten.length ? `<div class="tabel"><table><thead><tr><th>Product</th><th class="getal">Prijs</th><th class="getal">Voorraad</th><th class="getal">Aantal</th></tr></thead>
          <tbody>${producten.map((p) => `<tr><td style="white-space:normal">${esc(p.naam)}${p.eenheid ? ` <small class="zacht">(${esc(p.eenheid.toLowerCase())})</small>` : ''}</td>
            <td class="getal">${euro(p.prijs_cent)}</td><td class="getal">${p.voorraad === null ? '–' : p.voorraad}</td>
            <td class="getal"><input type="number" inputmode="numeric" min="0" max="${p.voorraad === null ? 50 : Math.min(50, p.voorraad)}" step="1" value="0" data-product="${p.id}" aria-label="Aantal ${esc(p.naam)}" style="width:80px;text-align:right" ${p.voorraad === 0 ? 'disabled' : ''}></td></tr>`).join('')}</tbody></table></div>`
          : '<p>Er staan geen producten op zichtbaar.</p>'}
        </div>
      </fieldset>
      <fieldset><legend>Levering</legend>
        <div class="veld" data-veld="levering" style="display:flex;gap:18px;flex-wrap:wrap">
          <label class="schakel"><input type="radio" name="levering" value="leveren" ${standaard === 'leveren' ? 'checked' : ''}><span>Leveren</span></label>
          <label class="schakel"><input type="radio" name="levering" value="afhalen" ${standaard === 'afhalen' ? 'checked' : ''}><span>Afhalen</span></label>
        </div>
        <span class="hulp">De postcodelijst, het minimumbedrag en of leveren/afhalen aan staat, gelden hier niet: jij beslist.</span>
        ${rondes.length ? veld('ronde', 'Leverronde', rondeKeuze('ronde', rondes, Math.max(0, rondeVoorDag(rondes, dagBelgie()))), 'In welke ronde deze bestelling geleverd of afgehaald wordt.') : ''}
      </fieldset>
      <fieldset><legend>Klant</legend>
        ${veld('naam', 'Naam', tekstInvoer('naam', '', 'maxlength="100" autocomplete="off"'))}
        <div class="rij2">
          ${veld('email', 'E-mail', '<input type="email" id="v-email" name="email" maxlength="200" autocomplete="off">')}
          ${veld('telefoon', 'Telefoon', '<input type="tel" id="v-telefoon" name="telefoon" maxlength="30" autocomplete="off">')}
        </div>
        <div id="adres">
          ${veld('straat', 'Straat en huisnummer', tekstInvoer('straat', '', 'maxlength="150" autocomplete="off"'))}
          <div class="rij2">
            ${veld('postcode', 'Postcode', tekstInvoer('postcode', '', 'maxlength="4" inputmode="numeric" autocomplete="off"'))}
            ${veld('gemeente', 'Gemeente', tekstInvoer('gemeente', '', 'maxlength="80" autocomplete="off"'))}
          </div>
        </div>
        ${veld('opmerking', 'Opmerking van de klant (optioneel)', tekstVak('opmerking', '', 'maxlength="500"'), 'Komt ook in de bevestigingsmail.')}
      </fieldset>
      <fieldset><legend>Totaal</legend>
        <div id="hand-totaal"><p class="zacht">Kies eerst een aantal.</p></div>
        ${schakel('mail', true, 'Stuur de klant een bevestigingsmail (zonder factuur en zonder iets over betalen)')}
        <div style="margin-top:14px"><button class="btn" type="submit" id="bewaarknop">Bestelling toevoegen</button></div>
      </fieldset>
    </form>`;
  const form = document.getElementById('formulier');
  const regels = () => [...form.querySelectorAll('[data-product]')].map((i) => ({ id: Number(i.dataset.product), aantal: Number(i.value) })).filter((r) => Number.isInteger(r.aantal) && r.aantal > 0);
  const levering = () => form.querySelector('input[name="levering"]:checked')?.value;
  const adres = () => { document.getElementById('adres').hidden = levering() !== 'leveren'; };
  adres();
  let teller = 0, wacht;
  async function rekenen() {
    const doel = document.getElementById('hand-totaal');
    if (!doel) return; // intussen weggeklikt
    const r = regels();
    if (!r.length) { doel.innerHTML = '<p class="zacht">Kies eerst een aantal.</p>'; return; }
    const mijn = ++teller;
    try {
      const { mandje: m } = await api('/api/beheer/bestellingen', { methode: 'POST', body: { nakijken: true, regels: r, levering: levering() } });
      if (mijn !== teller || !doel.isConnected) return;
      const fouten = Object.values(m.problemen || {});
      doel.innerHTML = `<div class="tabel" style="border:0"><table><tbody>
        ${m.regels.map((l) => `<tr><td>${l.aantal} ×</td><td style="white-space:normal">${esc(l.naam)}</td><td class="getal">${euro(l.prijs_cent * l.aantal)}</td></tr>`).join('')}
        <tr><td></td><td>${m.levering === 'afhalen' ? 'Afhalen' : 'Levering'}</td><td class="getal">${m.leverkost_cent ? euro(m.leverkost_cent) : 'gratis'}</td></tr>
        <tr><td></td><td><strong>Totaal</strong></td><td class="getal"><strong>${euro(m.totaal_cent)}</strong></td></tr></tbody></table></div>
        ${fouten.length ? `<p class="foutblok">${fouten.map(esc).join('<br>')}</p>` : ''}`;
    } catch (err) { if (mijn === teller) doel.innerHTML = `<p class="foutblok">${esc(err.bericht)}</p>`; }
  }
  form.addEventListener('input', (e) => {
    if (e.target.name === 'levering') adres();
    if (e.target.dataset.product !== undefined || e.target.name === 'levering') { clearTimeout(wacht); wacht = setTimeout(rekenen, 250); }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    toonFouten(form, {});
    const knop = document.getElementById('bewaarknop');
    const v = (n) => form.elements[n].value;
    const r = regels();
    if (!r.length) { toonFouten(form, { mandje: 'Kies minstens één worst.' }); return; }
    knop.disabled = true;
    try {
      const uit = await api('/api/beheer/bestellingen', { methode: 'POST', body: {
        regels: r, levering: levering(), mail: form.elements.mail.checked,
        ...(form.elements.ronde ? { ronde: Number(form.elements.ronde.value) } : {}),
        klant: { naam: v('naam'), email: v('email'), telefoon: v('telefoon'), straat: v('straat'), postcode: v('postcode'), gemeente: v('gemeente'), opmerking: v('opmerking') },
      } });
      clearTimeout(wacht); teller++;
      melding(`Bestelling ${uit.nummer} toegevoegd${uit.gemaild ? ', bevestigingsmail verstuurd' : ''}.`);
      location.hash = `#bestelling/${uit.id}`;
    } catch (err) {
      knop.disabled = false;
      if (err.velden) toonFouten(form, err.velden);
      melding(err.bericht, true);
      rekenen();
    }
  });
}

async function toonBestelling(id) {
  const [{ bestelling: b }, { instellingen }] = await Promise.all([api(`/api/beheer/bestellingen/${id}`), api('/api/beheer/instellingen')]);
  const rondes = Array.isArray(instellingen.levering?.rondes) ? instellingen.levering.rondes : [];
  const rondeNu = rondeVan(rondes, b);
  const verschuifbaar = rondes.length > 1 && ['betaald', 'klaargezet'].includes(b.status);
  const KNOP = { klaargezet: 'Klaargezet', geleverd: b.levering === 'afhalen' ? 'Afgehaald' : 'Geleverd', betaald: 'Terug naar "te verwerken"', geannuleerd: 'Annuleren' };
  app.innerHTML = `
    <a class="terug" href="#bestellingen">← Alle bestellingen</a>
    <div class="kop"><h1>${esc(b.nummer)}</h1><span class="label ${b.status === 'betaald' ? 'aan' : ''}">${esc(STATUS_NAAM[b.status] || b.status)}</span>${b.mollie_status === 'handmatig' ? ' <span class="label">Handmatig · geen factuur</span>' : ''}
      <p>${b.mollie_status === 'handmatig' ? `Toegevoegd op ${esc(b.aangemaakt.slice(0, 16))}` : `Besteld op ${esc(b.aangemaakt.slice(0, 16))}${b.betaald_op ? ` · betaald op ${esc(b.betaald_op.slice(0, 16))}` : ''} · Mollie: ${esc(b.mollie_status || '–')}`}${['betaald', 'klaargezet', 'geleverd'].includes(b.status) ? ` · Bevestigingsmail: ${b.mails_verstuurd ? 'verstuurd' : 'nog niet verstuurd'}` : ''}</p></div>
    <div class="rij2" style="align-items:start">
      <fieldset><legend>Klant</legend>
        <div><strong>${esc(b.naam)}</strong><br><a href="mailto:${esc(b.email)}">${esc(b.email)}</a><br><a href="tel:${esc(b.telefoon.replace(/[^0-9+]/g, ''))}">${esc(b.telefoon)}</a></div>
        <div><strong>${b.levering === 'afhalen' ? 'Afhalen' : 'Leveren aan'}</strong>${b.levering === 'leveren' ? `<br>${esc(b.adres_straat)}<br>${esc(b.adres_postcode)} ${esc(b.adres_gemeente)}` : ''}</div>
        ${b.opmerking ? `<div><strong>Opmerking van de klant</strong><br>${esc(b.opmerking)}</div>` : ''}
        ${b.bedrijf_naam ? `<div><strong>Bedrijf</strong><br>${esc(b.bedrijf_naam)}<br>Btw ${esc(b.bedrijf_btw)}<br>${esc(b.bedrijf_straat)}<br>${esc(b.bedrijf_postcode)} ${esc(b.bedrijf_gemeente)}</div>` : ''}
        ${b.factuur ? `<div><strong>Factuur</strong><br><a href="/api/beheer/facturen/${b.factuur.id}/pdf" target="_blank" rel="noopener">${esc(b.factuur.nummer)} (PDF)</a>${b.bedrijf_naam ? `<br>${b.factuur.peppol_verstuurd ? 'Via Peppol verstuurd' : '<strong>Nog via Peppol versturen</strong> (Accountable)'}` : ''}</div>` : ''}
      </fieldset>
      <fieldset><legend>Bestelling</legend>
        <div class="tabel" style="border:0"><table>
          <tbody>${b.regels.map((r) => `<tr><td>${esc(r.aantal)} ×</td><td style="white-space:normal">${esc(r.naam)}<br><small>${esc(r.eenheid)}</small>${r.terug ? `<br><span class="label uit">${r.terug} terug</span>` : ''}</td><td class="getal">${euro(r.prijs_cent * r.aantal)}</td></tr>`).join('')}
          ${b.korting_cent ? `<tr><td></td><td>Korting (${esc(b.kortingscode)})</td><td class="getal">− ${euro(b.korting_cent)}</td></tr>` : ''}
          <tr><td></td><td>${b.levering === 'afhalen' ? (b.leverkost_cent ? 'Levering <small>(nu afhalen, leverkost terug)</small>' : 'Afhalen') : 'Levering'}${b.kortingscode && !b.korting_cent ? ` <small>(code ${esc(b.kortingscode)})</small>` : ''}</td><td class="getal">${euro(b.leverkost_cent)}</td></tr>
          <tr><td></td><td><strong>Totaal</strong></td><td class="getal"><strong>${euro(b.totaal_cent)}</strong></td></tr>
          ${b.creditnotas.length ? `<tr><td></td><td>Teruggegeven (creditnota's)</td><td class="getal">− ${euro(b.creditnotas.reduce((t, c) => t + c.totaal_cent, 0))}</td></tr>` : ''}</tbody>
        </table></div>
      </fieldset>
    </div>
    ${rondes.length ? `<fieldset style="margin-top:20px" id="ronde-blok"><legend>Leverronde</legend>
      <p style="margin:0 0 10px"><strong>${esc(rondes[rondeNu] ? rondeNaam(rondes, rondes[rondeNu]) : 'Geen ronde')}</strong>${b.ronde_dag ? ' <small class="zacht">(verschoven)</small>' : ' <small class="zacht">(volgens de besteldag)</small>'}</p>
      ${verschuifbaar ? `<div class="veld" data-veld="ronde"><span>Verschuiven naar</span>${rondeKeuze('ronde', rondes, rondeNu)}</div>
        ${schakel('ronde_mail', false, 'Klant mailen met het nieuwe lever- of afhaalmoment')}
        <div style="margin-top:10px"><button type="button" class="btn wit" id="verschuif">Verschuiven</button></div>` : ''}
    </fieldset>` : ''}
    ${creditnotasHtml(b)}
    ${b.kan_aanpassen ? aanpassenHtml(b) : ''}
    <form id="formulier" novalidate style="margin-top:20px">
      <fieldset><legend>Opvolging</legend>
        ${veld('notitie', 'Notitie (alleen voor jou)', tekstVak('notitie', b.notitie, 'maxlength="2000"'))}
        <div style="display:flex;gap:10px;flex-wrap:wrap" id="statusknoppen">
          ${b.mag_naar.map((s) => `<button type="button" class="btn ${s === 'geannuleerd' ? 'gevaar' : s === 'betaald' ? 'wit' : ''}" data-naar="${s}">${esc(KNOP[s] || s)}</button>`).join('')}
        </div>
        ${b.mag_naar.includes('geannuleerd') && b.mollie_status === 'handmatig' ? '<span class="hulp">Annuleren zet de voorraad vanzelf terug.</span>' : ''}
        ${b.mag_naar.includes('geannuleerd') && b.status !== 'open' && b.mollie_status !== 'handmatig' ? `<span class="hulp">Annuleren betaalt niet automatisch terug. Dat doe je in je Mollie-dashboard.${b.factuur ? ' Er is al een factuur: maak in Accountable een creditnota.' : ''}</span>` : ''}
      </fieldset>
    </form>
    ${bewaarBalk('Notitie bewaren')}`;
  const form = document.getElementById('formulier');
  volgWijzigingen(form);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    bewaar(document.getElementById('bewaarknop'), async () => {
      try { await api(`/api/beheer/bestellingen/${id}`, { methode: 'PATCH', body: { notitie: form.notitie.value } }); melding('Notitie bewaard'); }
      catch (err) { melding(err.bericht, true); throw err; }
    }).catch(() => {});
  });
  document.getElementById('statusknoppen').addEventListener('click', async (e) => {
    const k = e.target.closest('[data-naar]');
    if (!k) return;
    if (k.dataset.naar === 'geannuleerd' && k.dataset.zeker !== '1') { k.dataset.zeker = '1'; k.textContent = 'Zeker annuleren?'; return; }
    try {
      await api(`/api/beheer/bestellingen/${id}`, { methode: 'PATCH', body: { status: k.dataset.naar, notitie: form.notitie.value } });
      vuil = false; melding('Status aangepast'); toonBestelling(id);
    } catch (err) { melding(err.bericht, true); }
  });
  document.getElementById('verschuif')?.addEventListener('click', async (e) => {
    const knop = e.currentTarget;
    const naar = Number(document.getElementById('v-ronde').value);
    if (naar === rondeNu) { melding('De bestelling staat al in die ronde.', true); return; }
    knop.disabled = true;
    try {
      const r = await api(`/api/beheer/bestellingen/${id}`, { methode: 'PATCH', body: { ronde: naar, mailen: document.getElementById('v-ronde_mail').checked } });
      melding(r.fout_mail || `Verschoven naar ${rondeNaam(rondes, rondes[naar])}${r.gemaild ? ', klant gemaild' : ''}.`, !!r.fout_mail);
      toonBestelling(id);
    } catch (err) { knop.disabled = false; melding(err.velden?.ronde || err.bericht, true); }
  });
  startCreditnotas(b, id);
  if (b.kan_aanpassen) startAanpassen(b, id);
}

// ---------- bestelling aanpassen en creditnota's ----------
const AANPASSING_NAAM = { retour: 'Pakken terug', afhalen: 'Leveren wordt afhalen', annuleren: 'Geannuleerd' };

function creditnotasHtml(b) {
  if (!b.creditnotas.length) return '';
  const open = b.creditnotas.filter((c) => !c.terugbetaald_op);
  const nogTerug = open.reduce((t, c) => t + c.totaal_cent, 0);
  return `<fieldset style="margin-top:20px" id="creditnotas"><legend>Creditnota's</legend>
    ${nogTerug ? `<p class="terug-te-storten"><strong>Nog terug te storten: ${euro(nogTerug)}</strong><br>
      <span class="hulp">Stort terug via je Mollie-dashboard${b.mollie_id ? ` (betaling <code>${esc(b.mollie_id)}</code>)` : ''} of via je bank. Klik daarna op "Terugbetaald".</span></p>` : ''}
    <div class="tabel" style="border:0"><table>
      <thead><tr><th>Nummer</th><th>Datum</th><th>Wat</th><th class="getal">Terug</th><th>Terugbetaald</th><th>Klant</th>${b.bedrijf_naam ? '<th>Peppol</th>' : ''}</tr></thead>
      <tbody>${b.creditnotas.map((c) => `<tr>
        <td><a href="/api/beheer/creditnotas/${c.id}/pdf" target="_blank" rel="noopener">${esc(c.nummer)}</a></td>
        <td>${esc(c.datum)}</td>
        <td style="white-space:normal">${esc(AANPASSING_NAAM[c.soort] || c.soort)}${c.reden ? `<br><small class="zacht">${esc(c.reden)}</small>` : ''}</td>
        <td class="getal">${euro(c.totaal_cent)}</td>
        <td>${c.reeks === 'TESTC' ? '<span class="label uit">test</span>' : c.terugbetaald_op
          ? `<span class="label aan">${esc(c.terugbetaald_op)}</span> <button type="button" class="link-knop" data-cn-terug="${c.id}" data-waarde="0">ongedaan</button>`
          : `<button type="button" class="btn klein" data-cn-terug="${c.id}" data-waarde="1">Terugbetaald</button>`}</td>
        <td>${c.gemaild ? 'gemaild' : `<button type="button" class="btn wit klein" data-cn-mail="${c.id}">Mailen</button>`}</td>
        ${b.bedrijf_naam ? `<td><label class="schakel"><input type="checkbox" data-cn-peppol="${c.id}" ${c.peppol_verstuurd ? 'checked' : ''}><span>${c.peppol_verstuurd ? 'verstuurd' : 'nog doen'}</span></label></td>` : ''}
      </tr>`).join('')}</tbody></table></div>
  </fieldset>`;
}

function startCreditnotas(b, id) {
  const blok = document.getElementById('creditnotas');
  if (!blok) return;
  const patch = async (cn, body, tekst) => {
    try { await api(`/api/beheer/creditnotas/${cn}`, { methode: 'PATCH', body }); melding(tekst); toonBestelling(id); }
    catch (err) { melding(err.bericht, true); toonBestelling(id); }
  };
  blok.addEventListener('click', (e) => {
    const k = e.target.closest('button');
    if (!k) return;
    if (k.dataset.cnTerug) patch(k.dataset.cnTerug, { terugbetaald: k.dataset.waarde === '1' }, k.dataset.waarde === '1' ? 'Genoteerd als terugbetaald' : 'Terugbetaling ongedaan gemaakt');
    if (k.dataset.cnMail) { k.disabled = true; patch(k.dataset.cnMail, { mailen: true }, 'Creditnota gemaild'); }
  });
  blok.addEventListener('change', (e) => {
    const v = e.target.closest('[data-cn-peppol]');
    if (v) patch(v.dataset.cnPeppol, { peppol_verstuurd: v.checked }, 'Bewaard');
  });
}

function aanpassenHtml(b) {
  const over = b.regels.filter((r) => r.aantal - r.terug > 0);
  return `<form id="aanpassen" novalidate style="margin-top:20px">
    <fieldset><legend>Bestelling aanpassen</legend>
      <p class="hulp">Elke aanpassing waarbij er geld teruggaat, maakt een creditnota. De factuur zelf blijft ongewijzigd. Een creditnota kan je niet ongedaan maken.</p>
      <div class="veld" data-veld="soort"><span>Wat wil je doen?</span>
        ${over.length ? '<label class="schakel"><input type="radio" name="soort" value="retour"><span>Pakken terugnemen</span></label>' : ''}
        ${b.levering === 'leveren' ? `<label class="schakel"><input type="radio" name="soort" value="afhalen"><span>Leveren wordt afhalen${b.leverkost_cent && !b.leverkost_terug ? ` (${euro(b.leverkost_cent)} leverkost terug)` : ' (er was geen leverkost)'}</span></label>` : ''}
        <label class="schakel"><input type="radio" name="soort" value="annuleren"><span>Hele bestelling annuleren</span></label>
      </div>
      <div id="aanpassen-retour" hidden>
        <div class="veld" data-veld="terug"><span>Hoeveel pakken komen terug?</span>
          ${over.map((r) => `<label class="terug-rij"><input type="number" min="0" max="${r.aantal - r.terug}" value="0" data-regel="${r.id}"><span>van ${r.aantal - r.terug} × ${esc(r.naam)} <small class="zacht">(${euro(r.prijs_cent)} per pak)</small></span></label>`).join('')}
        </div>
      </div>
      <div id="aanpassen-voorraad" hidden>${schakel('voorraad', false, 'Teruggenomen pakken terug in de voorraad zetten')}
        <span class="hulp">Alleen als ze nog verkocht kunnen worden, bv. als ze nooit vertrokken zijn.</span></div>
      ${veld('reden', 'Reden (staat op de creditnota)', tekstInvoer('reden', '', 'maxlength="300" placeholder="bv. Pak beschadigd bij levering"'))}
      ${schakel('mailen', true, 'Creditnota mailen naar de klant')}
      <div id="aanpassen-voorbeeld"></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn" type="submit" id="aanpassen-knop" disabled>Nakijken</button>
      </div>
    </fieldset>
  </form>`;
}

function startAanpassen(b, id) {
  const form = document.getElementById('aanpassen');
  const knop = document.getElementById('aanpassen-knop');
  const voorbeeld = document.getElementById('aanpassen-voorbeeld');
  let nagekeken = null; // de berekening die getoond wordt; bevestigen kan alleen daarna
  const keuze = () => {
    const soort = form.soort.value;
    const terug = {};
    if (soort === 'retour') form.querySelectorAll('[data-regel]').forEach((i) => { const n = parseInt(i.value, 10); if (n > 0) terug[i.dataset.regel] = n; });
    return { soort, terug };
  };
  const reset = () => {
    nagekeken = null; voorbeeld.innerHTML = '';
    const soort = form.soort.value;
    document.getElementById('aanpassen-retour').hidden = soort !== 'retour';
    document.getElementById('aanpassen-voorraad').hidden = !['retour', 'annuleren'].includes(soort);
    knop.disabled = !soort; knop.textContent = 'Nakijken'; knop.classList.remove('gevaar');
  };
  form.addEventListener('input', reset);
  form.addEventListener('change', (e) => { if (e.target.name === 'soort') reset(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    toonFouten(form, {});
    const k = keuze();
    const body = k; // terug: { regelId: aantal }
    knop.disabled = true;
    try {
      if (!nagekeken) {
        const { aanpassing: a } = await api(`/api/beheer/bestellingen/${id}/aanpassing`, { methode: 'POST', body });
        nagekeken = a;
        voorbeeld.innerHTML = `<div class="voorbeeld">
          ${a.terug.length ? `<p>${a.terug.map((r) => `${r.aantal} × ${esc(r.naam)}`).join('<br>')}</p>` : ''}
          <table>
            ${a.waarde_cent ? `<tr><td>Pakken</td><td class="getal">${euro(a.waarde_cent)}</td></tr>` : ''}
            ${a.korting_cent ? `<tr><td>Korting die bij deze pakken hoorde</td><td class="getal">− ${euro(a.korting_cent)}</td></tr>` : ''}
            ${a.leverkost_cent ? `<tr><td>Leverkost</td><td class="getal">${euro(a.leverkost_cent)}</td></tr>` : ''}
            <tr class="totaal"><td>Terug naar de klant</td><td class="getal">${euro(a.totaal_cent)}</td></tr>
          </table>
          <p class="hulp">${a.totaal_cent ? 'Na bevestigen wordt de creditnota gemaakt. Het geld stort je zelf terug.' : 'Er gaat geen geld terug, dus er komt geen creditnota. De bestelling wordt wel aangepast.'}</p></div>`;
        knop.textContent = a.soort === 'annuleren' ? 'Bevestigen: bestelling annuleren' : 'Bevestigen';
        knop.classList.toggle('gevaar', a.soort === 'annuleren');
      } else {
        const r = await api(`/api/beheer/bestellingen/${id}/aanpassing`, { methode: 'POST', body: {
          ...body, bevestig: true, versie: b.versie, reden: form.reden.value, voorraad: !!form.voorraad?.checked, mailen: form.mailen.checked } });
        melding(r.creditnota ? `Creditnota ${r.creditnota.nummer} gemaakt${r.gemaild ? ' en gemaild' : ''}` : 'Bestelling aangepast');
        vuil = false;
        return toonBestelling(id);
      }
    } catch (err) {
      toonFouten(form, err.velden); melding(err.bericht, true);
    }
    knop.disabled = false;
  });
}

// =========================== FACTUREN ===========================
async function toonFacturen(maand = new Date().toISOString().slice(0, 7), test = false) {
  const { facturen, creditnotas = [] } = await api(`/api/beheer/facturen?maand=${maand}${test ? '&test=1' : ''}`);
  const som = (k) => facturen.reduce((s, f) => s + f[k], 0) - creditnotas.reduce((s, c) => s + c[k], 0);
  const openPeppol = facturen.filter((f) => f.b2b && !f.peppol_verstuurd).length;
  app.innerHTML = `
    <div class="kop"><h1>Facturen</h1>
      <p>Elke betaalde bestelling krijgt automatisch een factuur (reeks W); een aanpassing waarbij geld teruggaat een creditnota (reeks C). Download per maand de export (facturen én creditnota's) en laad die op in Accountable.
      Facturen aan bedrijven importeer je in Accountable en verstuur je daar via Peppol.</p></div>
    <div class="filters" style="align-items:center">
      <input type="month" id="v-maand" value="${esc(maand)}" style="font:inherit;border:2px solid var(--ink);border-radius:999px;padding:4px 12px">
      <button type="button" data-test="0" aria-pressed="${!test}">Echte facturen</button>
      <button type="button" data-test="1" aria-pressed="${test}">Testfacturen</button>
      ${!test && (facturen.length || creditnotas.length) ? `<button type="button" class="btn klein" id="export" style="margin-left:auto">Export ${esc(maand)} (ZIP)</button>` : ''}
    </div>
    ${openPeppol ? `<p class="hulp" style="margin-bottom:12px"><strong>${openPeppol}</strong> factuur/facturen aan bedrijven nog via Peppol te versturen.</p>` : ''}
    ${facturen.length || creditnotas.length ? `<div class="tabel"><table>
      <thead><tr><th>Nummer</th><th>Datum</th><th>Klant</th><th>Bestelling</th><th class="getal">Zonder btw</th><th class="getal">Btw</th><th class="getal">Totaal</th><th>Peppol</th></tr></thead>
      <tbody>${facturen.map((f) => `<tr>
        <td><a href="/api/beheer/facturen/${f.id}/pdf" target="_blank" rel="noopener">${esc(f.nummer)}</a></td>
        <td>${esc(f.datum)}</td><td>${esc(f.klant)}${f.b2b ? ' <span class="label aan">bedrijf</span>' : ''}</td>
        <td><a href="#bestelling/${f.bestelling_id}">${esc(f.bestelnummer)}</a></td>
        <td class="getal">${euro(f.maatstaf_cent)}</td><td class="getal">${euro(f.btw_cent)}</td><td class="getal">${euro(f.totaal_cent)}</td>
        <td>${f.b2b ? `<label class="schakel"><input type="checkbox" data-peppol="${f.id}" ${f.peppol_verstuurd ? 'checked' : ''}><span>${f.peppol_verstuurd ? 'verstuurd' : 'nog doen'}</span></label>` : '–'}</td></tr>`).join('')}
      ${creditnotas.map((c) => `<tr>
        <td><a href="/api/beheer/creditnotas/${c.id}/pdf" target="_blank" rel="noopener">${esc(c.nummer)}</a> <span class="label uit">creditnota</span></td>
        <td>${esc(c.datum)}</td><td>${esc(c.klant)}${c.b2b ? ' <span class="label aan">bedrijf</span>' : ''}</td>
        <td><a href="#bestelling/${c.bestelling_id}">${esc(c.bestelnummer)}</a><br><small class="zacht">op ${esc(c.factuur_nummer)}${c.terugbetaald_op ? '' : ' · nog terug te storten'}</small></td>
        <td class="getal">− ${euro(c.maatstaf_cent)}</td><td class="getal">− ${euro(c.btw_cent)}</td><td class="getal">− ${euro(c.totaal_cent)}</td>
        <td>${c.b2b ? `<a href="#bestelling/${c.bestelling_id}">${c.peppol_verstuurd ? 'verstuurd' : 'nog doen'}</a>` : '–'}</td></tr>`).join('')}
      <tr><td colspan="4"><strong>Totaal ${esc(maand)}</strong></td><td class="getal"><strong>${euro(som('maatstaf_cent'))}</strong></td><td class="getal"><strong>${euro(som('btw_cent'))}</strong></td><td class="getal"><strong>${euro(som('totaal_cent'))}</strong></td><td></td></tr>
      </tbody></table></div>`
    : `<div class="leeg"><strong>Geen ${test ? 'testfacturen' : 'facturen'} in ${esc(maand)}.</strong></div>`}`;

  document.getElementById('v-maand').addEventListener('change', (e) => { if (/^\d{4}-\d{2}$/.test(e.target.value)) toonFacturen(e.target.value, test); });
  app.querySelectorAll('[data-test]').forEach((k) => k.addEventListener('click', () => toonFacturen(maand, k.dataset.test === '1')));
  app.querySelectorAll('[data-peppol]').forEach((v) => v.addEventListener('change', async () => {
    try { await api(`/api/beheer/facturen/${v.dataset.peppol}`, { methode: 'PATCH', body: { peppol_verstuurd: v.checked } }); melding('Bewaard'); toonFacturen(maand, test); }
    catch (err) { melding(err.bericht, true); v.checked = !v.checked; }
  }));
  document.getElementById('export')?.addEventListener('click', async (e) => {
    const knop = e.currentTarget; knop.disabled = true; knop.textContent = 'Even geduld…';
    try {
      const res = await fetch(`/api/beheer/facturen/export?maand=${maand}`);
      if (!res.ok) throw { bericht: (await res.json().catch(() => ({}))).fout || 'Export mislukt.' };
      const url = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement('a'), { href: url, download: `dongo-facturen-${maand}.zip` });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) { melding(err.bericht || 'Export mislukt.', true); }
    finally { knop.disabled = false; knop.textContent = `Export ${maand} (ZIP)`; }
  });
}

// =========================== KORTINGSCODES ===========================
const SOORT_NAAM = { procent: 'Percentage', bedrag: 'Vast bedrag', levering: 'Gratis levering' };
const kortingWat = (k) => (k.soort === 'procent' ? `${k.waarde} % op de worsten` : k.soort === 'bedrag' ? `${euro(k.waarde)} korting` : 'Gratis levering');
function kortingVoorwaarden(k) {
  const v = [];
  if (k.tot) v.push(`t.e.m. ${datumTekst(k.tot)}`);
  if (k.max_keer) v.push(`max. ${k.max_keer} keer`);
  if (k.per_klant) v.push('1 keer per klant');
  if (k.minimum_cent) v.push(`vanaf ${euro(k.minimum_cent)}`);
  return v.join(' · ') || 'geen';
}

function kortingFormulier(k = null) {
  const w = k || { soort: 'procent', waarde: '', tot: '', max_keer: null, per_klant: false, minimum_cent: 0, notitie: '' };
  return `<form id="code-form" novalidate>
    <fieldset><legend>${k ? `Code ${esc(k.code)} wijzigen` : 'Nieuwe kortingscode'}</legend>
      <div class="rij2">
        ${veld('code', 'Code', `<input type="text" id="v-code" name="code" maxlength="30" autocomplete="off" value="${esc(k?.code || '')}" ${k ? 'readonly' : 'placeholder="bv. KERST10"'} style="text-transform:uppercase">`, k ? 'De code zelf kan je niet meer wijzigen.' : '3 tot 30 letters, cijfers of streepjes. Hoofdletters of kleine letters maakt voor de klant niet uit.')}
        <div class="veld" data-veld="soort"><span>Soort korting</span>
          ${Object.entries(SOORT_NAAM).map(([s, n]) => `<label class="schakel"><input type="radio" name="soort" value="${s}" ${w.soort === s ? 'checked' : ''}><span>${n}</span></label>`).join('')}
        </div>
      </div>
      <div class="rij2">
        ${veld('waarde', '<span id="waarde-label">Hoeveel?</span>', `<span class="geld" id="waarde-vak"><input type="text" inputmode="decimal" id="v-waarde" name="waarde" value="${w.soort === 'bedrag' ? centNaarVeld(w.waarde) : esc(w.waarde || '')}"></span>`, '<span id="waarde-hulp"></span>')}
        ${veld('minimum_cent', 'Minimum aan worsten', `<span class="geld"><input type="text" inputmode="decimal" id="v-min" name="minimum" value="${w.minimum_cent ? centNaarVeld(w.minimum_cent) : ''}"></span>`, 'Leeg laten = geen minimum. Zonder leverkost.')}
        ${veld('tot', 'Geldig tot en met', `<input type="date" id="v-tot" name="tot" value="${esc(w.tot || '')}">`, 'Leeg laten = geen einddatum.')}
        ${veld('max_keer', 'Maximum aantal keer', `<input type="number" min="1" id="v-max" name="max_keer" value="${w.max_keer ?? ''}">`, 'Voor alle klanten samen. Leeg laten = onbeperkt.')}
      </div>
      ${schakel('per_klant', w.per_klant, 'Eén keer per klant (gecontroleerd op e-mailadres)')}
      ${veld('notitie', 'Notitie (alleen voor jou)', tekstInvoer('notitie', w.notitie, 'maxlength="300" placeholder="bv. Voor de kerstmarkt"'))}
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn" type="submit">${k ? 'Wijzigingen bewaren' : 'Kortingscode aanmaken'}</button>
        ${k ? '<button class="btn wit" type="button" id="code-annuleer">Annuleren</button>' : ''}
      </div>
    </fieldset>
  </form>`;
}

async function toonKortingscodes(lijst = null, bewerk = null) {
  if (!lijst) ({ kortingscodes: lijst } = await api('/api/beheer/kortingscodes'));
  const k = bewerk ? lijst.find((x) => x.id === bewerk) : null;
  app.innerHTML = `
    <div class="kop"><h1>Kortingscodes</h1>
      <p>Een klant typt de code in het mandje. De korting wordt altijd door de server uitgerekend. Er blijft altijd minstens € 1 te betalen.
      Een code telt pas als gebruikt wanneer er betaald is; een bestelling die nog aan het betalen is, houdt een plaats een uur vast.</p></div>
    ${kortingFormulier(k)}
    <h2 style="margin-top:28px">Alle codes</h2>
    ${lijst.length ? `<div class="tabel"><table>
      <thead><tr><th>Code</th><th>Korting</th><th>Voorwaarden</th><th class="getal">Gebruikt</th><th>Aan</th><th></th></tr></thead>
      <tbody>${lijst.map((x) => `<tr>
        <td><strong>${esc(x.code)}</strong>${x.notitie ? `<br><small class="zacht">${esc(x.notitie)}</small>` : ''}</td>
        <td>${esc(kortingWat(x))}</td>
        <td style="white-space:normal">${esc(kortingVoorwaarden(x))}${x.tot && x.tot < dagBelgie() ? ' <span class="label uit">verlopen</span>' : ''}${x.max_keer && x.gebruikt >= x.max_keer ? ' <span class="label uit">op</span>' : ''}</td>
        <td class="getal">${x.gebruikt}${x.max_keer ? ` / ${x.max_keer}` : ''}${x.korting_totaal_cent ? `<br><small class="zacht">${euro(x.korting_totaal_cent)} korting</small>` : ''}</td>
        <td><label class="schakel"><input type="checkbox" data-actief="${x.id}" ${x.actief ? 'checked' : ''}><span>${x.actief ? 'aan' : 'uit'}</span></label></td>
        <td style="white-space:nowrap"><button type="button" class="btn wit klein" data-bewerk="${x.id}">Wijzigen</button>
          ${x.gebruikt ? '' : `<button type="button" class="btn gevaar klein" data-weg="${x.id}">Verwijderen</button>`}</td>
      </tr>`).join('')}</tbody></table></div>`
    : '<div class="leeg"><strong>Nog geen kortingscodes.</strong><span>Maak hierboven je eerste code aan.</span></div>'}`;

  const form = document.getElementById('code-form');
  const zetSoort = () => {
    const s = form.soort.value;
    document.getElementById('waarde-label').textContent = s === 'procent' ? 'Percentage' : s === 'bedrag' ? 'Bedrag' : 'Hoeveel?';
    document.getElementById('waarde-hulp').textContent = s === 'procent' ? 'Bv. 10 voor 10 % op de worsten (niet op de levering).' : s === 'bedrag' ? 'Bv. 5,00. Gaat af van de worsten.' : '';
    const vak = document.getElementById('waarde-vak');
    vak.className = s === 'bedrag' ? 'geld' : s === 'procent' ? 'procent' : '';
    form.waarde.closest('.veld').hidden = s === 'levering';
  };
  zetSoort();
  form.addEventListener('change', (e) => { if (e.target.name === 'soort') { form.waarde.value = ''; zetSoort(); } });
  document.getElementById('code-annuleer')?.addEventListener('click', () => toonKortingscodes(lijst));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const soort = form.soort.value;
    const fouten = {};
    const body = { soort, per_klant: form.per_klant.checked, notitie: form.notitie.value, tot: form.tot.value, actief: k ? k.actief : true };
    if (!k) body.code = form.code.value.trim();
    if (soort === 'procent') { body.waarde = veldNaarGeheel(form.waarde.value); if (!body.waarde || Number.isNaN(body.waarde)) fouten.waarde = 'Vul een percentage in, bv. 10.'; }
    else if (soort === 'bedrag') { body.waarde = veldNaarCent(form.waarde.value); if (!body.waarde || Number.isNaN(body.waarde)) fouten.waarde = 'Vul een bedrag in, bv. 5,00.'; }
    else body.waarde = 0;
    body.minimum_cent = veldNaarCent(form.minimum.value) ?? 0;
    if (Number.isNaN(body.minimum_cent)) fouten.minimum_cent = 'Vul een bedrag in, bv. 30,00.';
    body.max_keer = veldNaarGeheel(form.max_keer.value);
    if (Number.isNaN(body.max_keer)) fouten.max_keer = 'Vul een getal in.';
    if (Object.keys(fouten).length) { toonFouten(form, fouten); melding('Controleer de gemarkeerde velden.', true); return; }
    const knop = form.querySelector('[type=submit]'); knop.disabled = true;
    try {
      const r = await api(k ? `/api/beheer/kortingscodes/${k.id}` : '/api/beheer/kortingscodes', { methode: k ? 'PUT' : 'POST', body });
      melding(k ? 'Bewaard' : `Code ${body.code.toUpperCase()} aangemaakt`);
      toonKortingscodes(r.kortingscodes);
    } catch (err) { knop.disabled = false; toonFouten(form, err.velden); melding(err.bericht, true); }
  });

  app.querySelector('.tabel')?.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.bewerk) { toonKortingscodes(lijst, Number(b.dataset.bewerk)); window.scrollTo(0, 0); return; }
    if (b.dataset.weg) {
      if (b.dataset.zeker !== '1') { b.dataset.zeker = '1'; b.textContent = 'Zeker verwijderen?'; return; }
      try { const r = await api(`/api/beheer/kortingscodes/${b.dataset.weg}`, { methode: 'DELETE' }); melding('Verwijderd'); toonKortingscodes(r.kortingscodes); }
      catch (err) { melding(err.bericht, true); }
    }
  });
  app.querySelector('.tabel')?.addEventListener('change', async (e) => {
    const v = e.target.closest('[data-actief]');
    if (!v) return;
    const x = lijst.find((y) => y.id === Number(v.dataset.actief));
    try {
      const r = await api(`/api/beheer/kortingscodes/${x.id}`, { methode: 'PUT', body: { ...x, actief: v.checked } });
      melding(v.checked ? `${x.code} staat aan` : `${x.code} staat uit`);
      toonKortingscodes(r.kortingscodes);
    } catch (err) { v.checked = !v.checked; melding(err.bericht, true); }
  });
}

// =========================== KLANTEN MAILEN ===========================
const WIE_NAAM = { allebei: 'Leveren en afhalen', leveren: 'Leverklanten', afhalen: 'Afhaalklanten' };
let mailConcept = null; // blijft bewaard als je van tabblad wisselt

async function toonMailen() {
  const { rondes, logboek, afgemeld, per_pakket } = await api('/api/beheer/mailen');
  const vandaag = dagBelgie();
  const standaard = rondes.length ? Math.max(0, rondes.findIndex((r) => !r.tot || r.tot >= vandaag)) : -1;
  const c = mailConcept || { ronde: standaard, wie: 'allebei', soort: 'praktisch', onderwerp: '', tekst: '' };
  app.innerHTML = `
    <div class="kop"><h1>Klanten mailen</h1>
      <p>Mail alle klanten van een leverronde die hun bestelling nog niet kregen (betaald of klaargezet). Iedereen krijgt een eigen mail; niemand ziet de andere adressen.
      Antwoorden komen toe op het mailadres van de winkel.</p></div>
    <form id="mailform" novalidate>
      <fieldset><legend>Aan wie?</legend>
        ${rondes.length ? `<div class="veld" data-veld="ronde"><span>Leverronde</span><div class="filters">${rondes.map((r) => `<button type="button" data-ronde="${r.index}" aria-pressed="${r.index === c.ronde}">${esc(r.naam)}</button>`).join('')}</div></div>`
          : '<p class="hulp">Er zijn geen leverrondes ingesteld, dus de mail gaat naar alle klanten met een bestelling die nog niet geleverd is.</p>'}
        <div class="veld" data-veld="wie"><span>Welke klanten?</span><div class="filters">${Object.entries(WIE_NAAM).map(([k, n]) => `<button type="button" data-wie="${k}" aria-pressed="${k === c.wie}">${n}</button>`).join('')}</div></div>
        <div class="veld" data-veld="soort"><span>Soort mail</span>
          <label class="schakel"><input type="radio" name="soort" value="praktisch" ${c.soort === 'praktisch' ? 'checked' : ''}><span>Praktisch, over hun bestelling <small class="zacht">(bv. levermoment, afhaaluur)</small></span></label>
          <label class="schakel"><input type="radio" name="soort" value="nieuws" ${c.soort === 'nieuws' ? 'checked' : ''}><span>Nieuws <small class="zacht">(bv. nieuwe smaak, nieuwe ronde; met afmeldlink)</small></span></label>
        </div>
        <div id="ontvangers" class="ontvangers"><p class="laden">Klanten zoeken…</p></div>
      </fieldset>
      <fieldset><legend>Bericht</legend>
        ${veld('onderwerp', 'Onderwerp', tekstInvoer('onderwerp', c.onderwerp, 'maxlength="150" placeholder="bv. Je worsten komen donderdag"'))}
        ${veld('tekst', 'Je bericht', tekstVak('tekst', c.tekst, 'rows="9" maxlength="10000" placeholder="We leveren donderdag 18 december tussen 18 en 20 uur. Ben je dan niet thuis? Laat het ons weten."'), 'Bovenaan komt automatisch "Dag An," met de voornaam van de klant. Laat een lege regel tussen alinea\'s. Links (https://…) worden klikbaar.')}
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
          <button type="button" class="btn wit" id="testmail">Testmail naar mezelf</button>
          <button type="submit" class="btn" id="verstuur" disabled>Versturen</button>
        </div>
        <p class="hulp" id="limiet">De maildienst (Resend) verstuurt met het gratis plan maximaal 100 mails per dag, bevestigingsmails inbegrepen.</p>
      </fieldset>
    </form>
    <h2 style="margin-top:28px">Verstuurd</h2>
    <p class="zacht">${afgemeld} ${afgemeld === 1 ? 'klant heeft' : 'klanten hebben'} zich afgemeld voor nieuws.</p>
    ${logboek.length ? `<div class="tabel"><table>
      <thead><tr><th>Datum</th><th>Onderwerp</th><th>Soort</th><th>Ronde</th><th>Aan</th><th class="getal">Klanten</th><th>Status</th></tr></thead>
      <tbody>${logboek.map((l) => `<tr><td>${esc(l.aangemaakt.slice(0, 16))}</td><td style="white-space:normal">${esc(l.onderwerp)}</td><td>${l.soort === 'nieuws' ? 'Nieuws' : 'Praktisch'}</td>
        <td>${esc(l.ronde)}</td><td>${esc(WIE_NAAM[l.wie] || l.wie)}</td><td class="getal">${l.ontvangers}</td>
        <td>${l.status === 'verstuurd' ? '<span class="label aan">verstuurd</span>' : l.status === 'mislukt' ? `<span class="label uit" title="${esc(l.fout)}">mislukt</span>` : '<span class="label">bezig</span>'}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="leeg"><strong>Nog niets verstuurd.</strong></div>'}`;

  const form = document.getElementById('mailform');
  const knop = document.getElementById('verstuur');
  let aantal = 0;
  let zeker = false;
  const bewaarConcept = () => { mailConcept = { ...c, soort: form.soort.value, onderwerp: form.onderwerp.value, tekst: form.tekst.value }; };
  const body = (actie) => ({ actie, ronde: c.ronde, wie: c.wie, soort: form.soort.value, onderwerp: form.onderwerp.value, tekst: form.tekst.value });
  const knopTekst = () => { knop.textContent = zeker ? `Zeker? Verstuur naar ${aantal} klant${aantal === 1 ? '' : 'en'}` : `Versturen naar ${aantal} klant${aantal === 1 ? '' : 'en'}`; knop.classList.toggle('gevaar', zeker); };

  async function zoekOntvangers() {
    zeker = false;
    const doel = document.getElementById('ontvangers');
    try {
      const r = await api('/api/beheer/mailen', { methode: 'POST', body: body('ontvangers') });
      aantal = r.ontvangers.length;
      doel.innerHTML = `<p><strong>${aantal} klant${aantal === 1 ? '' : 'en'}</strong> krijg${aantal === 1 ? 't' : 'en'} deze mail.
        ${form.soort.value === 'nieuws' && r.zonder_nieuws ? `<br><span class="hulp">${r.zonder_nieuws} klant${r.zonder_nieuws === 1 ? '' : 'en'} krijg${r.zonder_nieuws === 1 ? 't' : 'en'} geen nieuws: afgemeld, nieuws geweigerd bij het bestellen, of besteld voor het afmeldvinkje bestond.</span>` : ''}
        ${aantal > per_pakket ? `<br><span class="hulp"><strong>Let op:</strong> meer dan ${per_pakket} mails. Met het gratis plan van de maildienst kan de daglimiet bereikt worden.</span>` : ''}</p>
        ${aantal ? `<details><summary>Toon de klanten</summary><ul>${r.ontvangers.map((o) => `<li>${esc(o.naam)} <small class="zacht">${esc(o.email)}</small></li>`).join('')}</ul></details>` : ''}`;
      knop.disabled = !aantal; knopTekst();
    } catch (err) { doel.innerHTML = `<p class="foutblok">${esc(err.bericht)}</p>`; knop.disabled = true; }
  }
  zoekOntvangers();

  form.addEventListener('click', (e) => {
    const k = e.target.closest('button[data-ronde], button[data-wie]');
    if (!k) return;
    if (k.dataset.ronde !== undefined) c.ronde = Number(k.dataset.ronde);
    if (k.dataset.wie) c.wie = k.dataset.wie;
    form.querySelectorAll(k.dataset.wie ? '[data-wie]' : '[data-ronde]').forEach((b) => b.setAttribute('aria-pressed', String(b === k)));
    bewaarConcept(); zoekOntvangers();
  });
  form.addEventListener('change', (e) => { if (e.target.name === 'soort') { bewaarConcept(); zoekOntvangers(); } });
  form.addEventListener('input', () => { bewaarConcept(); if (zeker) { zeker = false; knopTekst(); } });

  document.getElementById('testmail').addEventListener('click', async (e) => {
    const t = e.currentTarget; t.disabled = true; toonFouten(form, {});
    try { const r = await api('/api/beheer/mailen', { methode: 'POST', body: body('test') }); melding(`Testmail verstuurd naar ${r.naar}`); }
    catch (err) { toonFouten(form, err.velden); melding(err.bericht, true); }
    t.disabled = false;
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    toonFouten(form, {});
    if (!form.onderwerp.value.trim() || !form.tekst.value.trim()) { toonFouten(form, { ...(form.onderwerp.value.trim() ? {} : { onderwerp: 'Vul een onderwerp in.' }), ...(form.tekst.value.trim() ? {} : { tekst: 'Vul je bericht in.' }) }); return; }
    if (!zeker) { zeker = true; knopTekst(); return; }
    knop.disabled = true; knop.textContent = 'Bezig met versturen…';
    try {
      const r = await api('/api/beheer/mailen', { methode: 'POST', body: { ...body('versturen'), aantal } });
      melding(`Verstuurd naar ${r.verstuurd} klant${r.verstuurd === 1 ? '' : 'en'}`);
      mailConcept = null;
      toonMailen();
    } catch (err) {
      toonFouten(form, err.velden); melding(err.bericht, true);
      zeker = false; knop.disabled = false; zoekOntvangers();
    }
  });
}

// =========================== NAVIGATIE ===========================
let vorigeHash = location.hash;
async function route() {
  if (vuil && location.hash !== vorigeHash) {
    // Waarschuw één keer; tweede klik gaat door.
    melding('Je hebt niet-bewaarde wijzigingen. Bewaar eerst, of klik nog eens om ze te laten vallen.', true);
    vuil = false;
    history.replaceState(null, '', vorigeHash || '#producten');
    return;
  }
  vorigeHash = location.hash;
  const [tab, id] = (location.hash.slice(1) || 'producten').split('/');
  const actief = tab === 'product' ? 'producten' : tab === 'bestelling' ? 'bestellingen' : tab;
  document.querySelectorAll('[data-tab]').forEach((a) => a.setAttribute('aria-current', a.dataset.tab === actief ? 'page' : 'false'));
  app.innerHTML = '<p class="laden">Even laden…</p>';
  try {
    if (tab === 'product' && id) await toonProduct(id);
    else if (tab === 'bestellingen') await toonBestellingen();
    else if (tab === 'bestelling' && id === 'nieuw') await toonNieuweBestelling();
    else if (tab === 'bestelling' && id) await toonBestelling(id);
    else if (tab === 'facturen') await toonFacturen();
    else if (tab === 'korting') await toonKortingscodes();
    else if (tab === 'mailen') await toonMailen();
    else if (tab === 'levering') await toonInstelling('levering');
    else if (tab === 'teksten') await toonInstelling('teksten');
    else if (tab === 'onderneming') await toonInstelling('bedrijf');
    else await toonProducten();
    window.scrollTo(0, 0);
  } catch (err) {
    app.innerHTML = `<div class="leeg"><strong>Dit lukte niet.</strong><span>${esc(err.bericht || 'Onbekende fout.')}</span><a class="btn" href="">Opnieuw proberen</a></div>`;
  }
}

(async function start() {
  try {
    const ik = await api('/api/beheer/ik');
    ALLERGENEN = ik.allergenen;
    document.getElementById('wie').textContent = ik.email;
  } catch (err) {
    app.innerHTML = `<div class="leeg"><strong>Geen toegang.</strong><span>${esc(err.bericht)}</span></div>`;
    return;
  }
  window.addEventListener('hashchange', route);
  route();
})();
