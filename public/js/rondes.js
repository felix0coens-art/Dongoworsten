// Leverrondes: "bestel tot en met X, dan levering/afhalen op Y". Gedeeld door de site, het beheer en de server.
// Een ronde: { tot: 'JJJJ-MM-DD' (laatste besteldag, leeg = geen einde), leveren: 'tekst', afhalen: 'tekst' }.
// Alles in Belgische tijd: "tot en met 14 december" loopt tot 14 december 23:59 in België.

const ZONE = 'Europe/Brussels';

/** Datum van vandaag in België als JJJJ-MM-DD. */
export function dagBelgie(nu = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(nu);
}

/** Rondes waarvoor je nog kunt bestellen, in volgorde. */
export function komendeRondes(rondes, nu = new Date()) {
  const vandaag = dagBelgie(nu);
  return (Array.isArray(rondes) ? rondes : []).filter((r) => !r.tot || r.tot >= vandaag);
}

/** De ronde waarin een bestelling van nu (of van een bepaald moment) valt. */
export function huidigeRonde(rondes, nu = new Date()) {
  return komendeRondes(rondes, nu)[0] || null;
}

/** "14 december", met het jaar erbij als dat niet dit jaar is. */
export function datumTekst(dag, nu = new Date()) {
  if (!dag) return '';
  const d = new Date(`${dag}T12:00:00Z`);
  const ditJaar = dagBelgie(nu).slice(0, 4) === dag.slice(0, 4);
  return new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'long', ...(ditJaar ? {} : { year: 'numeric' }), timeZone: 'UTC' }).format(d);
}

/** De dag na de laatste besteldag van de vorige ronde ("bestel vanaf 15 december"). */
export function rondeVanaf(rondes, ronde) {
  const i = rondes.indexOf(ronde);
  const vorige = i > 0 ? rondes[i - 1] : null;
  if (!vorige?.tot) return '';
  const d = new Date(`${vorige.tot}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Korte omschrijving van wanneer je bestelt: "Bestel tot en met 14 december" / "Bestel vanaf 15 december" / "". */
export function bestelPeriode(rondes, ronde, nu = new Date()) {
  if (ronde.tot) return `Bestel tot en met ${datumTekst(ronde.tot, nu)}`;
  const vanaf = rondeVanaf(rondes, ronde);
  return vanaf ? `Bestel vanaf ${datumTekst(vanaf, nu)}` : '';
}

/** De delen "Levering: …" en "Afhalen: …" die gelden (alleen voor wat aan staat). */
export function rondeDelen(ronde, levering) {
  return [
    levering?.leveren_aan && ronde.leveren && ['Levering', ronde.leveren],
    levering?.afhalen_aan && ronde.afhalen && ['Afhalen', ronde.afhalen],
  ].filter(Boolean);
}

/** Wanneer een bestelling met deze leverwijze bij de klant is, volgens de ronde (of ''). */
export function wanneerVoorWijze(ronde, wijze) {
  if (!ronde) return '';
  return (wijze === 'afhalen' ? ronde.afhalen : ronde.leveren) || '';
}

/** De dag die bepaalt in welke ronde een bestelling valt: de gekozen ronde, anders de besteldag (Belgische tijd). */
export function besteldag(b) {
  if (b?.ronde_dag) return b.ronde_dag;
  const d = new Date(`${String(b?.aangemaakt || '').replace(' ', 'T')}Z`);
  return dagBelgie(Number.isNaN(d.getTime()) ? new Date() : d);
}

/** Index van de ronde waarin een dag valt (-1 = geen). */
export function rondeVoorDag(rondes, dag) {
  return (Array.isArray(rondes) ? rondes : []).findIndex((r) => !r.tot || dag <= r.tot);
}

/** Een dag die zeker in ronde i valt, om bij een bestelling op te slaan. null = die ronde bestaat niet. */
export function dagVoorRonde(rondes, i, nu = new Date()) {
  const r = Array.isArray(rondes) ? rondes[i] : null;
  if (!r) return null;
  if (r.tot) return r.tot;
  const vanaf = rondeVanaf(rondes, r);
  const vandaag = dagBelgie(nu);
  return vanaf && vanaf > vandaag ? vanaf : vandaag;
}
