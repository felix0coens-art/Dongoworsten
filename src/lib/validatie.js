// Controle van alles wat via het beheer binnenkomt. De server vertrouwt nooit de browser.
import { Ongeldig } from './http.js';
import { ALLERGEEN_SLEUTELS } from './allergenen.js';

function tekst(v, veld, fouten, { max = 2000, verplicht = false } = {}) {
  if (v === undefined || v === null) v = '';
  if (typeof v !== 'string') { fouten[veld] = 'Moet tekst zijn.'; return ''; }
  v = v.trim();
  if (verplicht && !v) fouten[veld] = 'Vul dit in.';
  else if (v.length > max) fouten[veld] = `Maximaal ${max} tekens.`;
  return v;
}

function geheel(v, veld, fouten, { min = 0, max = 1_000_000, leegMag = false } = {}) {
  if (leegMag && (v === null || v === undefined || v === '')) return null;
  if (!Number.isInteger(v)) { fouten[veld] = 'Moet een geheel getal zijn.'; return 0; }
  if (v < min || v > max) fouten[veld] = `Moet tussen ${min} en ${max} liggen.`;
  return v;
}

/** Tijdstip als ISO-tekst (UTC), of '' voor "geen". */
function tijdstip(v, veld, fouten) {
  if (v === undefined || v === null || v === '') return '';
  const d = typeof v === 'string' && v.length <= 40 ? new Date(v) : null;
  if (!d || Number.isNaN(d.getTime())) { fouten[veld] = 'Ongeldige datum of tijd.'; return ''; }
  return d.toISOString();
}

function bool(v, veld, fouten) {
  if (typeof v !== 'boolean') { fouten[veld] = 'Moet aan of uit zijn.'; return false; }
  return v;
}

function allergenenLijst(v, veld, fouten) {
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.some((s) => !ALLERGEEN_SLEUTELS.has(s))) {
    fouten[veld] = 'Onbekend allergeen.';
    return [];
  }
  return [...new Set(v)];
}

export function maakSlug(naam) {
  return naam
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'product';
}

export function controleerProduct(p) {
  if (!p || typeof p !== 'object') throw new Ongeldig({ _: 'Geen product ontvangen.' });
  const f = {};
  const uit = {
    naam: tekst(p.naam, 'naam', f, { max: 120, verplicht: true }),
    korte_tekst: tekst(p.korte_tekst, 'korte_tekst', f, { max: 400 }),
    omschrijving: tekst(p.omschrijving, 'omschrijving', f, { max: 4000 }),
    prijs_cent: geheel(p.prijs_cent, 'prijs_cent', f, { min: 1, max: 100_000 }),
    eenheid: tekst(p.eenheid, 'eenheid', f, { max: 60 }),
    gewicht_gram: geheel(p.gewicht_gram, 'gewicht_gram', f, { min: 1, max: 50_000, leegMag: true }),
    ingredienten: tekst(p.ingredienten, 'ingredienten', f, { max: 2000 }),
    bevat: allergenenLijst(p.bevat, 'bevat', f),
    sporen: allergenenLijst(p.sporen, 'sporen', f),
    bewaren: tekst(p.bewaren, 'bewaren', f, { max: 1000 }),
    bereiden: tekst(p.bereiden, 'bereiden', f, { max: 2000 }),
    diepvries: bool(p.diepvries, 'diepvries', f),
    voorraad: geheel(p.voorraad, 'voorraad', f, { min: 0, max: 100_000, leegMag: true }),
    zichtbaar: bool(p.zichtbaar, 'zichtbaar', f),
    volgorde: geheel(p.volgorde ?? 0, 'volgorde', f, { min: 0, max: 10_000 }),
  };
  const dubbel = uit.sporen.filter((s) => uit.bevat.includes(s));
  if (dubbel.length) f.sporen = 'Een allergeen kan niet tegelijk "bevat" en "sporen" zijn.';
  // Wettelijk: ingrediënten moeten gekend zijn voor iemand kan kopen.
  if (uit.zichtbaar && !uit.ingredienten) f.ingredienten = 'Vul de ingrediënten in voor je het product zichtbaar maakt.';
  if (Object.keys(f).length) throw new Ongeldig(f);
  return uit;
}

// ---------- instellingen ----------

function postcodes(v, f) {
  if (!Array.isArray(v)) { f.postcodes = 'Moet een lijst zijn.'; return []; }
  const lijst = [...new Set(v.map((x) => String(x).trim()).filter(Boolean))];
  if (lijst.some((x) => !/^[1-9]\d{3}$/.test(x))) f.postcodes = 'Gebruik Belgische postcodes van 4 cijfers.';
  if (lijst.length > 500) f.postcodes = 'Maximaal 500 postcodes.';
  return lijst;
}

/** Instagram: "@naam", "naam" of een instagram.com-link → alleen de naam. */
function instagramNaam(v, fouten) {
  let s = tekst(v, 'instagram', fouten, { max: 200 });
  s = s.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '');
  if (s && !/^[A-Za-z0-9._]{1,30}$/.test(s)) { fouten.instagram = 'Vul je Instagram-naam in, bv. @dongoworsten.'; return ''; }
  return s;
}

/** Aantallen (in pakken) voor de snelkeuze-knoppen: 1 tot 6 verschillende getallen van 1 tot 50, oplopend. */
function snelPakken(v, fouten) {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > 6 || v.some((n) => !Number.isInteger(n) || n < 1 || n > 50)) { fouten.snelkeuze_pakken = 'Maximaal 6 aantallen, elk tussen 1 en 50.'; return []; }
  return [...new Set(v)].sort((a, b) => a - b);
}

/** Leverrondes: oplopende laatste besteldagen; alleen de laatste ronde mag zonder einddatum. */
function rondes(v, fouten) {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > 20) { fouten.rondes = 'Maximaal 20 leverrondes.'; return []; }
  const uit = [];
  v.forEach((r, i) => {
    const f = {};
    const tot = typeof r?.tot === 'string' ? r.tot.trim() : '';
    const geldig = tot === '' || (/^\d{4}-\d{2}-\d{2}$/.test(tot) && !Number.isNaN(Date.parse(`${tot}T00:00:00Z`)));
    const ronde = { tot: geldig ? tot : '', leveren: tekst(r?.leveren, 'leveren', f, { max: 200 }), afhalen: tekst(r?.afhalen, 'afhalen', f, { max: 200 }) };
    const nr = `Ronde ${i + 1}`;
    if (!geldig) fouten.rondes = `${nr}: ongeldige datum.`;
    else if (Object.keys(f).length) fouten.rondes = `${nr}: tekst is te lang (maximaal 200 tekens).`;
    else if (!ronde.leveren && !ronde.afhalen) fouten.rondes = `${nr}: vul in wanneer er geleverd of afgehaald wordt.`;
    else if (!tot && i < v.length - 1) fouten.rondes = `${nr}: alleen de laatste ronde mag zonder laatste besteldag.`;
    else if (tot && uit.length && uit[uit.length - 1].tot >= tot) fouten.rondes = `${nr}: de laatste besteldag moet na die van de vorige ronde liggen.`;
    uit.push(ronde);
  });
  return uit;
}

const INSTELLINGEN = {
  levering(w) {
    const f = {};
    const uit = {
      leveren_aan: bool(w.leveren_aan, 'leveren_aan', f),
      leverkost_cent: geheel(w.leverkost_cent, 'leverkost_cent', f, { min: 0, max: 10_000 }),
      gratis_vanaf_cent: geheel(w.gratis_vanaf_cent, 'gratis_vanaf_cent', f, { min: 0, max: 1_000_000, leegMag: true }),
      gratis_na_korting: w.gratis_na_korting === undefined ? true : bool(w.gratis_na_korting, 'gratis_na_korting', f),
      minimum_cent: geheel(w.minimum_cent ?? 0, 'minimum_cent', f, { min: 0, max: 1_000_000 }),
      postcodes: postcodes(w.postcodes ?? [], f),
      leveren_info: tekst(w.leveren_info, 'leveren_info', f, { max: 1000 }),
      afhalen_aan: bool(w.afhalen_aan, 'afhalen_aan', f),
      afhaal_adres: tekst(w.afhaal_adres, 'afhaal_adres', f, { max: 300 }),
      afhaal_info: tekst(w.afhaal_info, 'afhaal_info', f, { max: 1000 }),
      bestellen_vanaf: tijdstip(w.bestellen_vanaf, 'bestellen_vanaf', f),
      rondes: rondes(w.rondes, f),
      snelkeuze_pakken: snelPakken(w.snelkeuze_pakken, f),
      snelkeuze_standaard: w.snelkeuze_standaard === undefined || w.snelkeuze_standaard === null ? null : geheel(w.snelkeuze_standaard, 'snelkeuze_standaard', f, { min: 1, max: 50 }),
    };
    if (uit.snelkeuze_standaard !== null && uit.snelkeuze_pakken.length && !uit.snelkeuze_pakken.includes(uit.snelkeuze_standaard)) f.snelkeuze_standaard = 'Kies een aantal uit de lijst hierboven.';
    if (!uit.leveren_aan && !uit.afhalen_aan) f.afhalen_aan = 'Zet leveren of afhalen aan, anders kan niemand bestellen.';
    if (uit.afhalen_aan && !uit.afhaal_adres) f.afhaal_adres = 'Vul het afhaaladres in.';
    if (Object.keys(f).length) throw new Ongeldig(f);
    return uit;
  },
  bedrijf(w) {
    const f = {};
    const uit = {
      naam: tekst(w.naam, 'naam', f, { max: 120, verplicht: true }),
      handelsnaam: tekst(w.handelsnaam, 'handelsnaam', f, { max: 120 }),
      ondernemingsnummer: tekst(w.ondernemingsnummer, 'ondernemingsnummer', f, { max: 20, verplicht: true }),
      adres: tekst(w.adres, 'adres', f, { max: 300 }),
      email: tekst(w.email, 'email', f, { max: 200 }),
      telefoon: tekst(w.telefoon, 'telefoon', f, { max: 40 }),
      btw_procent: geheel(w.btw_procent, 'btw_procent', f, { min: 0, max: 21 }),
      instagram: instagramNaam(w.instagram, f),
    };
    if (uit.ondernemingsnummer && !/^[01]\d{3}\.?\d{3}\.?\d{3}$/.test(uit.ondernemingsnummer.replace(/\s/g, ''))) {
      f.ondernemingsnummer = 'Gebruik de vorm 1234.567.890.';
    }
    if (uit.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(uit.email)) f.email = 'Geen geldig e-mailadres.';
    if (Object.keys(f).length) throw new Ongeldig(f);
    return uit;
  },
  teksten(w) {
    const f = {};
    const uit = {
      hero_titel: tekst(w.hero_titel, 'hero_titel', f, { max: 120, verplicht: true }),
      hero_tekst: tekst(w.hero_tekst, 'hero_tekst', f, { max: 600 }),
      verhaal_titel: tekst(w.verhaal_titel, 'verhaal_titel', f, { max: 120 }),
      verhaal_tekst: tekst(w.verhaal_tekst, 'verhaal_tekst', f, { max: 4000 }),
      voorwaarden: tekst(w.voorwaarden, 'voorwaarden', f, { max: 40_000 }),
      privacy: tekst(w.privacy, 'privacy', f, { max: 40_000 }),
    };
    if (Object.keys(f).length) throw new Ongeldig(f);
    return uit;
  },
};

// ---------- kortingscodes ----------

/** Een kortingscode uit het beheer. Bij het wijzigen blijft de code zelf hetzelfde. */
export function controleerKortingscode(k, { nieuw = true } = {}) {
  if (!k || typeof k !== 'object') throw new Ongeldig({ _: 'Geen kortingscode ontvangen.' });
  const f = {};
  const uit = {
    soort: ['procent', 'bedrag', 'levering'].includes(k.soort) ? k.soort : (f.soort = 'Kies een soort korting.', 'procent'),
    actief: bool(k.actief ?? true, 'actief', f),
    max_keer: geheel(k.max_keer, 'max_keer', f, { min: 1, max: 100_000, leegMag: true }),
    per_klant: bool(k.per_klant ?? false, 'per_klant', f),
    minimum_cent: geheel(k.minimum_cent ?? 0, 'minimum_cent', f, { min: 0, max: 1_000_000 }),
    notitie: tekst(k.notitie, 'notitie', f, { max: 300 }),
    tot: '',
  };
  if (nieuw) {
    uit.code = String(k.code ?? '').toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9-]{3,30}$/.test(uit.code)) f.code = 'Gebruik 3 tot 30 letters, cijfers of streepjes, zonder spaties.';
  }
  if (uit.soort === 'procent') uit.waarde = geheel(k.waarde, 'waarde', f, { min: 1, max: 100 });
  else if (uit.soort === 'bedrag') uit.waarde = geheel(k.waarde, 'waarde', f, { min: 1, max: 100_000 });
  else uit.waarde = 0;
  if (k.tot !== undefined && k.tot !== null && k.tot !== '') {
    if (typeof k.tot === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k.tot) && !Number.isNaN(Date.parse(`${k.tot}T00:00:00Z`))) uit.tot = k.tot;
    else f.tot = 'Ongeldige datum.';
  }
  if (Object.keys(f).length) throw new Ongeldig(f);
  return uit;
}

export const INSTELLING_SLEUTELS = Object.keys(INSTELLINGEN);

export function controleerInstelling(sleutel, waarde) {
  const fn = INSTELLINGEN[sleutel];
  if (!fn) throw new Ongeldig({ _: 'Onbekende instelling.' });
  if (!waarde || typeof waarde !== 'object' || Array.isArray(waarde)) throw new Ongeldig({ _: 'Geen gegevens ontvangen.' });
  return fn(waarde);
}
