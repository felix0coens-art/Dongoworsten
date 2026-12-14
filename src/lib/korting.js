// Kortingscodes: opzoeken, controleren en beschrijven. De korting zelf rekent rekenMandje uit.
const euro = (cent) => '€ ' + (cent / 100).toFixed(2).replace('.', ',');

/** Hoe lang een bestelling die nog op betaling wacht een plaats van een beperkte code vasthoudt. */
export const VASTHOUDEN = '-1 hour';

/** "kerst 10" → "KERST10". Alleen letters, cijfers en streepjes; maximaal 30 tekens. Geeft '' bij rommel. */
export function normaliseerCode(v) {
  const s = String(v ?? '').toUpperCase().replace(/\s+/g, '');
  return /^[A-Z0-9-]{1,30}$/.test(s) ? s : '';
}

/** Vandaag in België als JJJJ-MM-DD. */
export function dagBelgie(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

/** Korte uitleg voor de klant, bv. "10 % op de worsten". */
export function kortingTekst(k) {
  if (k.soort === 'procent') return `${k.waarde} % op de worsten`;
  if (k.soort === 'bedrag') return `${euro(k.waarde)} korting`;
  return 'Gratis levering';
}

/**
 * Mag deze code gebruikt worden? Geeft een foutmelding voor de klant, of null als alles in orde is.
 * @param k          de rij uit kortingscodes (of null)
 * @param subtotaal  de worsten, in cent
 * @param gebruikt   aantal keer al gebruikt (betaald of nog aan het betalen)
 * @param doorKlant  aantal keer al gebruikt door dit e-mailadres (0 als het adres nog niet gekend is)
 */
export function codeProbleem(k, { subtotaal, gebruikt = 0, doorKlant = 0, vandaag = dagBelgie() }) {
  if (!k) return 'Deze kortingscode bestaat niet. Kijk na of je ze juist hebt getypt.';
  if (!k.actief) return 'Deze kortingscode is niet meer geldig.';
  if (k.tot && vandaag > k.tot) return 'Deze kortingscode is verlopen.';
  if (k.max_keer !== null && k.max_keer !== undefined && gebruikt >= k.max_keer) return 'Deze kortingscode is al op.';
  if (k.per_klant && doorKlant > 0) return 'Je hebt deze kortingscode al eens gebruikt.';
  if (k.minimum_cent && subtotaal < k.minimum_cent) return `Deze kortingscode geldt vanaf ${euro(k.minimum_cent)} aan worsten.`;
  return null;
}

// Telt als gebruikt: betaald, klaargezet, geleverd, of nog aan het betalen (jonger dan een uur). Testbestellingen tellen niet.
const TELT = `kortingscode = ?1 AND COALESCE(mollie_status, '') != 'test'
  AND (status IN ('betaald','klaargezet','geleverd') OR (status = 'open' AND aangemaakt > datetime('now', '${VASTHOUDEN}')))`;

/**
 * Zoekt een code op en telt hoe vaak ze gebruikt is.
 * @param totId  enkel bestellingen met een id tot en met dit id meetellen (na het aanmaken: wie was eerst?)
 * @returns { k, gebruikt, doorKlant } (k = null als de code niet bestaat)
 */
export async function zoekKorting(db, code, email = '', totId = null) {
  const k = await db.prepare('SELECT * FROM kortingscodes WHERE code = ?').bind(code).first();
  if (!k) return { k: null, gebruikt: 0, doorKlant: 0 };
  const extra = totId ? ' AND id <= ?3' : '';
  const r = await db.prepare(
    `SELECT COUNT(*) AS gebruikt, COALESCE(SUM(CASE WHEN lower(email) = ?2 THEN 1 ELSE 0 END), 0) AS door_klant
     FROM bestellingen WHERE ${TELT}${extra}`,
  ).bind(code, String(email || '').toLowerCase(), ...(totId ? [totId] : [])).first();
  return { k, gebruikt: r?.gebruikt ?? 0, doorKlant: email ? (r?.door_klant ?? 0) : 0 };
}

/** Aantal keer gebruikt per code (enkel betaalde, echte bestellingen), voor het beheer. */
export async function gebruikPerCode(db) {
  const { results } = await db.prepare(
    `SELECT kortingscode AS code, COUNT(*) AS keer, COALESCE(SUM(korting_cent), 0) AS korting_cent
     FROM bestellingen WHERE kortingscode IS NOT NULL AND COALESCE(mollie_status, '') != 'test'
       AND status IN ('betaald','klaargezet','geleverd') GROUP BY kortingscode`,
  ).all();
  return new Map(results.map((r) => [r.code, r]));
}

/** De code uit een verzoek van de browser: null als er geen is, anders { code, k, gebruikt, doorKlant } voor rekenMandje. */
export async function kortingUitVerzoek(db, invoer, email = '') {
  if (invoer === undefined || invoer === null || String(invoer).trim() === '') return null;
  const code = normaliseerCode(invoer);
  if (!code) return { code: String(invoer).trim().slice(0, 30), k: null, gebruikt: 0, doorKlant: 0 };
  return { code, ...(await zoekKorting(db, code, email)) };
}
