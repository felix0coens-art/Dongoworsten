// Mandje en afrekenen. De bedragen die je hier ziet komen van de server (/api/mandje);
// bij het betalen rekent de server alles opnieuw uit.
import { api, winkelInfo, startPagina, mandje, esc, euro, wanneer, aantalTekst } from './winkel.js';
import { huidigeRonde, wanneerVoorWijze, datumTekst } from './rondes.js';

startPagina();
const kassa = document.getElementById('kassa');
const CONCEPT = 'dongo-afrekenen';
let producten = new Map();
let winkel;
let berekening;

const concept = {
  lees() { try { return JSON.parse(sessionStorage.getItem(CONCEPT) || '{}'); } catch { return {}; } },
  bewaar(d) { try { sessionStorage.setItem(CONCEPT, JSON.stringify(d)); } catch { /* niet erg */ } },
};

function leeg() {
  kassa.innerHTML = `<div style="grid-column:1/-1"><h1>Je mandje</h1>
    <div class="leeg-blok"><h2>Je mandje is leeg</h2><p>Kies eerst een paar worsten.</p><a class="btn" href="/#worsten">Naar de worsten</a></div></div>`;
}

function regelHtml(r, probleem) {
  const p = producten.get(r.id);
  const foto = p?.fotos?.[0]?.url;
  return `<li class="regel" data-id="${r.id}">
    <span class="duim" style="${foto ? `background-image:url('${esc(foto)}')` : ''}"></span>
    <div>
      <h3>${p ? `<a href="/worst/${esc(p.slug)}">${esc(r.naam)}</a>` : esc(r.naam)}</h3>
      <p class="meta">${esc(aantalTekst(r.aantal, r.eenheid))} · ${euro(r.prijs_cent)} per ${esc((r.eenheid || 'stuk').toLowerCase())}</p>
      ${probleem ? `<p class="probleem">${esc(probleem)}</p>` : ''}
    </div>
    <div class="rechts">
      <div class="qty">
        <button type="button" data-min="${r.id}" aria-label="Eén minder">−</button>
        <input type="number" inputmode="numeric" min="1" max="50" value="${r.aantal}" data-aantal="${r.id}" aria-label="Aantal ${esc(r.naam)}">
        <button type="button" data-plus="${r.id}" aria-label="Eén meer">+</button>
      </div>
      <div class="meer">${[2, 5].map((n) => `<button type="button" data-meer="${r.id}" data-n="${n}">+ ${esc(aantalTekst(n, r.eenheid))}</button>`).join('')}</div>
      <strong class="price" style="font-size:20px">${euro(r.totaal_cent)}</strong>
      <button type="button" class="weg" data-weg="${r.id}">Verwijderen</button>
    </div>
  </li>`;
}

/** "Nog € 12,50 tot gratis levering" + een knop die genoeg pakken bijlegt (van de worst die je het meest neemt). */
function nogGratisHtml() {
  const rest = berekening.gratis_vanaf_cent - berekening.gratis_basis_cent;
  const r = [...berekening.regels].sort((a, b) => b.aantal - a.aantal)[0];
  // Telt de grens na een procentkorting, dan brengt een extra pak minder op dan zijn prijs.
  const deel = berekening.kortingscode?.soort === 'procent' && berekening.subtotaal_cent ? berekening.gratis_basis_cent / berekening.subtotaal_cent : 1;
  const n = r ? Math.ceil(rest / Math.max(1, r.prijs_cent * deel)) : 0;
  const knop = r && n >= 1 && n <= 5 && r.aantal + n <= 50
    ? `<button type="button" class="btn klein" data-meer="${r.id}" data-n="${n}">+ ${esc(aantalTekst(n, r.eenheid))} ${esc(r.naam)} (${euro(n * r.prijs_cent)})</button>` : '';
  return `<div class="nog-gratis"><p>Nog <strong>${euro(rest)}</strong> en de levering is gratis.</p>${knop}</div>`;
}

const knopTekst = () => (winkel.testmodus ? 'Testbestelling plaatsen' : berekening?.totaal_cent === 0 ? 'Gratis bestellen' : 'Betalen');

function kortingHtml(c) {
  const k = berekening.kortingscode;
  if (k) {
    return `<div class="code-blok code-ok"><span><strong>${esc(k.code)}</strong><br><small>${esc(k.tekst)}</small></span>
      <button type="button" class="code-weg" data-code-weg>Verwijderen</button></div>`;
  }
  const probleem = berekening.problemen.kortingscode;
  return `<div class="code-blok veld${probleem ? ' fout' : ''}" data-veld="kortingscode">
    <span>Kortingscode</span>
    <div class="code-rij">
      <input type="text" id="v-code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="30" value="${esc(c.kortingscode || '')}" aria-label="Kortingscode">
      <button type="button" class="btn ghost" data-code-toepassen>Toepassen</button>
    </div>
    ${probleem ? `<span class="melding">${esc(probleem)}</span><button type="button" class="code-weg" data-code-weg>Zonder code verder</button>` : ''}
  </div>`;
}

function veld(naam, label, invoer, hulp = '') {
  return `<label class="veld" data-veld="${naam}"><span>${label}</span>${invoer}${hulp ? `<span class="hulp">${hulp}</span>` : ''}</label>`;
}

function render() {
  const m = mandje.lees();
  if (!m.length) return leeg();
  const l = winkel.levering;
  const c = concept.lees();
  const wijze = berekening.levering;
  const weg = m.filter((r) => !berekening.regels.some((x) => x.id === r.id));

  kassa.innerHTML = `
  <form id="afreken" novalidate style="display:contents">
    <div>
      <h1>Je mandje</h1>
      <ul class="regels">
        ${berekening.regels.map((r) => regelHtml(r, berekening.problemen[`regel-${r.id}`])).join('')}
        ${weg.map((r) => `<li class="regel" data-id="${r.id}"><span class="duim"></span><div><h3>Product niet meer te koop</h3><p class="probleem">${esc(berekening.problemen[`regel-${r.id}`] || 'Dit product is niet meer te koop.')}</p></div><div class="rechts"><button type="button" class="weg" data-weg="${r.id}">Verwijderen</button></div></li>`).join('')}
      </ul>

      <div class="blok" style="margin-top:28px">
        <h2>Levering</h2>
        <div class="keuzes" data-veld="levering">
          <label class="keuze-optie${l.leveren_aan ? '' : ' uit'}"><input type="radio" name="levering" value="leveren" ${wijze === 'leveren' ? 'checked' : ''} ${l.leveren_aan ? '' : 'disabled'}>
            <strong>Leveren aan huis</strong><span>${l.leveren_aan ? (l.leverkost_cent ? `${euro(l.leverkost_cent)}${l.gratis_vanaf_cent !== null ? `, gratis vanaf ${euro(l.gratis_vanaf_cent)}` : ''}` : 'Gratis') : 'Nu niet mogelijk'}</span></label>
          <label class="keuze-optie${l.afhalen_aan ? '' : ' uit'}"><input type="radio" name="levering" value="afhalen" ${wijze === 'afhalen' ? 'checked' : ''} ${l.afhalen_aan ? '' : 'disabled'}>
            <strong>Afhalen</strong><span>${l.afhalen_aan ? `Gratis · ${esc(l.afhaal_adres)}` : 'Nu niet mogelijk'}</span></label>
        </div>
        ${wijze === 'leveren' && l.leveren_info ? `<p class="let-op">${esc(l.leveren_info)}</p>` : ''}
        ${wijze === 'afhalen' && l.afhaal_info ? `<p class="let-op">${esc(l.afhaal_info)}</p>` : ''}
        ${(() => { const r = huidigeRonde(l.rondes); const m = wanneerVoorWijze(r, wijze); return m ? `<p class="let-op wanneer"><strong>${wijze === 'afhalen' ? 'Afhalen' : 'Levering'}: ${esc(m)}</strong>${r.tot ? `<br>Voor bestellingen tot en met ${esc(datumTekst(r.tot))}.` : ''}</p>` : ''; })()}
        ${berekening.problemen.levering ? `<p class="foutblok">${esc(berekening.problemen.levering)}</p>` : ''}
      </div>

      <div class="blok">
        <h2>Je gegevens</h2>
        ${veld('naam', 'Naam', `<input type="text" name="naam" id="v-naam" autocomplete="name" maxlength="100" value="${esc(c.naam)}">`)}
        ${veld('email', 'E-mailadres', `<input type="email" name="email" id="v-email" autocomplete="email" maxlength="200" value="${esc(c.email)}">`, 'Hier komt je bevestiging naartoe.')}
        ${veld('telefoon', 'Telefoon', `<input type="tel" name="telefoon" id="v-telefoon" autocomplete="tel" maxlength="30" value="${esc(c.telefoon)}">`, wijze === 'leveren' ? 'Om een levermoment af te spreken.' : 'Om een afhaalmoment af te spreken.')}
        ${wijze === 'leveren' ? `
          ${veld('straat', 'Straat en huisnummer', `<input type="text" name="straat" id="v-straat" autocomplete="street-address" maxlength="150" value="${esc(c.straat)}">`)}
          <div class="velden2">
            ${veld('postcode', 'Postcode', `<input type="text" name="postcode" id="v-postcode" inputmode="numeric" autocomplete="postal-code" maxlength="4" value="${esc(c.postcode)}">`)}
            ${veld('gemeente', 'Gemeente', `<input type="text" name="gemeente" id="v-gemeente" autocomplete="address-level2" maxlength="80" value="${esc(c.gemeente)}">`)}
          </div>
          ${berekening.problemen.postcode ? `<p class="foutblok">${esc(berekening.problemen.postcode)}</p>` : ''}` : ''}
        <label class="vink"><input type="checkbox" name="bedrijf" id="v-bedrijf" ${c.bedrijf ? 'checked' : ''}><span>Ik bestel als bedrijf (factuur op bedrijfsnaam, via Peppol)</span></label>
        ${c.bedrijf ? `
          ${veld('bedrijf_naam', 'Bedrijfsnaam', `<input type="text" name="bedrijf_naam" id="v-bedrijf-naam" autocomplete="organization" maxlength="120" value="${esc(c.bedrijf_naam)}">`)}
          ${veld('bedrijf_btw', 'Btw-nummer', `<input type="text" name="bedrijf_btw" id="v-bedrijf-btw" maxlength="20" placeholder="BE 0123.456.789" value="${esc(c.bedrijf_btw)}">`)}
          ${wijze === 'leveren' ? `<label class="vink"><input type="checkbox" name="zelfde_adres" id="v-zelfde-adres" ${c.zelfde_adres !== false ? 'checked' : ''}><span>Facturatieadres is hetzelfde als het leveradres</span></label>` : ''}
          ${wijze === 'afhalen' || c.zelfde_adres === false ? `
            ${veld('bedrijf_straat', 'Facturatieadres: straat en huisnummer', `<input type="text" name="bedrijf_straat" id="v-bedrijf-straat" maxlength="150" value="${esc(c.bedrijf_straat)}">`)}
            <div class="velden2">
              ${veld('bedrijf_postcode', 'Postcode', `<input type="text" name="bedrijf_postcode" id="v-bedrijf-postcode" inputmode="numeric" maxlength="4" value="${esc(c.bedrijf_postcode)}">`)}
              ${veld('bedrijf_gemeente', 'Gemeente', `<input type="text" name="bedrijf_gemeente" id="v-bedrijf-gemeente" maxlength="80" value="${esc(c.bedrijf_gemeente)}">`)}
            </div>` : ''}` : ''}
        ${veld('opmerking', 'Opmerking <span class="hulp">(niet verplicht)</span>', `<textarea name="opmerking" id="v-opmerking" maxlength="500">${esc(c.opmerking)}</textarea>`)}
      </div>
    </div>

    <aside class="kassa-zij">
      <div class="blok">
        <h2>Overzicht</h2>
        ${kortingHtml(c)}
        <div class="totalen">
          <div><span>Worsten</span><span>${euro(berekening.subtotaal_cent)}</span></div>
          ${berekening.korting_cent ? `<div class="korting"><span>Korting</span><span>− ${euro(berekening.korting_cent)}</span></div>` : ''}
          <div><span>${wijze === 'afhalen' ? 'Afhalen' : 'Levering'}</span><span>${berekening.leverkost_cent ? euro(berekening.leverkost_cent) : 'gratis'}</span></div>
          <div class="totaal"><span>Totaal</span><span>${euro(berekening.totaal_cent)}</span></div>
          <div class="klein"><span>Inclusief ${winkel.bedrijf?.btw_procent ?? 6} % btw</span></div>
        </div>
        ${wijze === 'leveren' && berekening.leverkost_cent && berekening.gratis_vanaf_cent !== null
          ? nogGratisHtml() : ''}
        ${berekening.problemen.minimum ? `<p class="foutblok">${esc(berekening.problemen.minimum)}</p>` : ''}
        <label class="vink" data-veld="akkoord"><input type="checkbox" name="akkoord" id="v-akkoord" ${c.akkoord ? 'checked' : ''}>
          <span>Ik ga akkoord met de <a href="/voorwaarden" target="_blank" rel="noopener">algemene voorwaarden</a> en de <a href="/privacy" target="_blank" rel="noopener">privacyverklaring</a>.</span></label>
        <label class="vink"><input type="checkbox" name="geen_nieuws" id="v-geen-nieuws" ${c.geen_nieuws ? 'checked' : ''}>
          <span>Ik wil <strong>geen</strong> nieuws van Dongo Worsten per mail (bv. een nieuwe smaak of een nieuwe leverronde). Je kunt je ook later nog afmelden.</span></label>
        <p class="let-op">Omdat het om bederfelijke voeding gaat, heb je geen herroepingsrecht.</p>
        ${winkel.testmodus ? '<p class="foutblok">Testmodus: je bestelling wordt geregistreerd, maar je betaalt niets en er wordt niets geleverd.</p>' : ''}
        ${winkel.bestellen_open ? '' : `<p class="foutblok">Bestellen kan vanaf ${esc(wanneer(winkel.levering.bestellen_vanaf))}. Je mandje blijft bewaard.</p>`}
        ${Object.keys(berekening.problemen).length && winkel.bestellen_open ? '<p class="let-op">Los eerst het probleem hierboven op om te kunnen bestellen.</p>' : ''}
        <button class="btn betaal" type="submit" id="betaal" ${winkel.bestellen_open && !Object.keys(berekening.problemen).length ? '' : 'disabled'}>${knopTekst()}</button>
        ${winkel.testmodus || berekening.totaal_cent === 0 ? '' : '<p class="let-op">Je betaalt veilig via Mollie, met Bancontact of kaart.</p>'}
      </div>
    </aside>
  </form>`;
}

function leesFormulier(form) {
  const vorig = concept.lees();
  const d = Object.fromEntries(['naam', 'email', 'telefoon', 'straat', 'postcode', 'gemeente', 'opmerking', 'bedrijf_naam', 'bedrijf_btw', 'bedrijf_straat', 'bedrijf_postcode', 'bedrijf_gemeente']
    .map((k) => [k, form[k]?.value ?? vorig[k] ?? '']));
  d.akkoord = !!form.akkoord?.checked;
  d.geen_nieuws = !!form.geen_nieuws?.checked;
  d.bedrijf = !!form.bedrijf?.checked;
  d.zelfde_adres = form.zelfde_adres ? form.zelfde_adres.checked : (vorig.zelfde_adres ?? true);
  d.kortingscode = vorig.kortingscode || '';
  d.levering = vorig.levering;
  return d;
}

let rekenTimer;
async function herreken({ direct = false } = {}) {
  clearTimeout(rekenTimer);
  const doe = async () => {
    const m = mandje.lees();
    if (!m.length) return leeg();
    const form = document.getElementById('afreken');
    if (form) concept.bewaar(leesFormulier(form));
    const c = concept.lees();
    const keuze = form?.levering?.value || c.levering || null;
    try {
      berekening = await api('/api/mandje', { methode: 'POST', body: { regels: m, levering: keuze, postcode: c.postcode || null, kortingscode: c.kortingscode || null, email: c.email || null } });
    } catch (e) {
      if (e.velden?.mandje) { mandje.leeg(); return leeg(); }
      kassa.innerHTML = `<p class="foutblok">${esc(e.bericht)}</p>`;
      return;
    }
    const scroll = window.scrollY;
    const actief = document.activeElement?.id;
    render();
    window.scrollTo(0, scroll);
    if (actief) document.getElementById(actief)?.focus();
  };
  if (direct) return doe();
  rekenTimer = setTimeout(doe, 250);
}

function toonFouten(velden = {}) {
  kassa.querySelectorAll('.fout').forEach((v) => { v.classList.remove('fout'); v.querySelector('.melding')?.remove(); });
  let eerste;
  for (const [naam, tekst] of Object.entries(velden)) {
    const v = kassa.querySelector(`[data-veld="${naam}"]`);
    if (!v) continue;
    v.classList.add('fout');
    v.insertAdjacentHTML('beforeend', `<span class="melding">${esc(tekst)}</span>`);
    eerste ??= v;
  }
  eerste?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// ---------- gebeurtenissen ----------
function zetCode(code) {
  const form = document.getElementById('afreken');
  concept.bewaar({ ...(form ? leesFormulier(form) : concept.lees()), kortingscode: code });
  herreken({ direct: true });
}

kassa.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.codeToepassen !== undefined) return zetCode(document.getElementById('v-code').value.trim());
  if (b.dataset.codeWeg !== undefined) return zetCode('');
  const m = mandje.lees();
  const id = Number(b.dataset.min || b.dataset.plus || b.dataset.weg || b.dataset.meer);
  if (!id) return;
  const r = m.find((x) => x.id === id);
  if (b.dataset.weg) mandje.zet(id, 0);
  else if (b.dataset.min && r) mandje.zet(id, Math.max(1, r.aantal - 1));
  else if (b.dataset.plus && r) mandje.zet(id, r.aantal + 1);
  else if (b.dataset.meer) mandje.voegToe(id, Number(b.dataset.n) || 1);
  herreken({ direct: true });
});

// Enter in het codevak past de code toe, in plaats van meteen te betalen.
kassa.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'v-code') { e.preventDefault(); zetCode(e.target.value.trim()); }
});

// Een veld dat je aanpast, verliest zijn foutmelding.
kassa.addEventListener('input', (e) => {
  const v = e.target.closest('.fout');
  if (v) { v.classList.remove('fout'); v.querySelector('.melding')?.remove(); }
});

kassa.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.aantal) {
    mandje.zet(Number(t.dataset.aantal), Math.max(1, Math.min(50, parseInt(t.value, 10) || 1)));
    return herreken({ direct: true });
  }
  if (t.name === 'levering') {
    concept.bewaar({ ...leesFormulier(t.form), levering: t.value });
    return herreken({ direct: true });
  }
  if (t.name === 'postcode') return herreken();
  if (t.name === 'bedrijf' || t.name === 'zelfde_adres') { concept.bewaar({ ...concept.lees(), ...leesFormulier(t.form) }); return herreken({ direct: true }); }
  if (t.form) concept.bewaar({ ...concept.lees(), ...leesFormulier(t.form) });
});

kassa.addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const klant = leesFormulier(form);
  // Facturatieadres = leveradres? Dan nemen we het leveradres over.
  if (klant.bedrijf && form.levering?.value === 'leveren' && klant.zelfde_adres) {
    klant.bedrijf_straat = klant.straat; klant.bedrijf_postcode = klant.postcode; klant.bedrijf_gemeente = klant.gemeente;
  }
  concept.bewaar({ ...klant, levering: form.levering?.value });
  if (!form.levering?.value) return toonFouten({ levering: 'Kies leveren of afhalen.' });

  const knop = document.getElementById('betaal');
  knop.disabled = true;
  knop.textContent = 'Even geduld…';
  try {
    const r = await api('/api/afrekenen', { methode: 'POST', body: { regels: mandje.lees(), levering: form.levering.value, klant, kortingscode: concept.lees().kortingscode || null } });
    if (!r.betaalUrl) throw { bericht: 'Betalen lukt nu even niet.' };
    location.href = r.betaalUrl;
  } catch (err) {
    knop.disabled = false;
    knop.textContent = knopTekst();
    if (err.problemen) {
      await herreken({ direct: true });
      return kassa.querySelector('.kassa-zij .blok')?.insertAdjacentHTML('beforeend', `<p class="foutblok">${esc(err.bericht)}</p>`);
    }
    toonFouten(err.velden || {});
    if (!err.velden) kassa.querySelector('.kassa-zij .blok')?.insertAdjacentHTML('beforeend', `<p class="foutblok">${esc(err.bericht)}</p>`);
  }
});

// ---------- start ----------
(async () => {
  if (!mandje.lees().length) return leeg();
  try {
    const [w, { producten: lijst }] = await Promise.all([winkelInfo(), api('/api/producten')]);
    winkel = w;
    producten = new Map(lijst.map((p) => [p.id, p]));
  } catch (e) {
    kassa.innerHTML = `<p class="foutblok">${esc(e.bericht || 'Het mandje kon niet geladen worden.')} Herlaad de pagina.</p>`;
    return;
  }
  herreken({ direct: true });
})();
