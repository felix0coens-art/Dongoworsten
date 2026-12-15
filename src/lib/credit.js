// Een betaalde bestelling aanpassen in het beheer: pakken terugnemen, leveren wordt afhalen, of annuleren.
// Wat er teruggaat, wordt hier uitgerekend (nooit in de browser). Elke aanpassing met een bedrag krijgt een creditnota;
// de oorspronkelijke factuur blijft ongewijzigd. Terugstorten doet de winkel zelf (Mollie of bank).
import { Ongeldig } from './http.js';
import { splitsBtw, belgischeDatum } from './factuur.js';

export const AANPASBAAR = ['betaald', 'klaargezet', 'geleverd'];
export const SOORTEN = ['retour', 'afhalen', 'annuleren'];

/**
 * Rekent uit wat een aanpassing teruggeeft. Verandert niets.
 * @param b       de bestelling (subtotaal_cent, korting_cent, leverkost_cent, levering, worsten_terug_cent, leverkost_terug)
 * @param regels  [{ id, product_id, naam, eenheid, prijs_cent, aantal, terug }]
 * @param keuze   { soort: 'retour' | 'afhalen' | 'annuleren', terug: { [regelId]: aantal } }
 * @returns { soort, terug: [{ id, product_id, naam, eenheid, prijs_cent, aantal }], waarde_cent, korting_cent,
 *            worsten_cent, leverkost_cent, totaal_cent }
 *   waarde_cent  = de teruggenomen pakken aan de gewone prijs
 *   korting_cent = het deel van de korting dat bij die pakken hoort (gaat er weer af)
 *   worsten_cent = wat er voor die pakken teruggaat (waarde - korting)
 */
export function berekenAanpassing(b, regels, keuze) {
  const soort = keuze?.soort;
  if (!SOORTEN.includes(soort)) throw new Ongeldig({ soort: 'Kies wat je wilt aanpassen.' });
  const subtotaal = b.subtotaal_cent;
  const betaaldVoorWorsten = subtotaal - (b.korting_cent || 0);
  const leverkostOpen = b.leverkost_terug ? 0 : b.leverkost_cent;
  const nogOver = (r) => r.aantal - (r.terug || 0);

  let terug = [];
  let leverkost = 0;
  if (soort === 'retour') {
    const gevraagd = keuze.terug && typeof keuze.terug === 'object' ? keuze.terug : {};
    for (const r of regels) {
      const n = gevraagd[r.id] ?? 0;
      if (!Number.isInteger(n) || n < 0) throw new Ongeldig({ terug: 'Gebruik hele getallen.' });
      if (n > nogOver(r)) throw new Ongeldig({ terug: `Van ${r.naam} kunnen er maximaal ${nogOver(r)} terug.` });
      if (n > 0) terug.push({ ...r, aantal: n });
    }
    if (!terug.length) throw new Ongeldig({ terug: 'Vul in hoeveel pakken er terugkomen.' });
  } else if (soort === 'afhalen') {
    if (b.levering !== 'leveren') throw new Ongeldig({ soort: 'Deze bestelling wordt al afgehaald.' });
    leverkost = leverkostOpen;
  } else {
    terug = regels.filter((r) => nogOver(r) > 0).map((r) => ({ ...r, aantal: nogOver(r) }));
    leverkost = leverkostOpen;
  }

  // Wat de klant voor de teruggenomen pakken écht betaald heeft: met korting gaat er evenredig minder terug.
  // We rekenen op het totaal van alle teruggenomen pakken, zodat afronden nooit optelt tot meer dan betaald werd.
  const waarde = terug.reduce((s, r) => s + r.prijs_cent * r.aantal, 0);
  let worsten;
  if (soort === 'annuleren') worsten = betaaldVoorWorsten - (b.worsten_terug_cent || 0);
  else {
    const alTerug = regels.reduce((s, r) => s + r.prijs_cent * (r.terug || 0), 0);
    const doel = subtotaal ? Math.round(((alTerug + waarde) * betaaldVoorWorsten) / subtotaal) : 0;
    worsten = Math.min(doel, betaaldVoorWorsten) - (b.worsten_terug_cent || 0);
  }
  worsten = Math.max(0, worsten);
  return {
    soort,
    terug: terug.map(({ id, product_id, naam, eenheid, prijs_cent, aantal }) => ({ id, product_id, naam, eenheid, prijs_cent, aantal })),
    waarde_cent: waarde,
    korting_cent: Math.max(0, waarde - worsten),
    worsten_cent: worsten,
    leverkost_cent: leverkost,
    totaal_cent: worsten + leverkost,
  };
}

/** Wat er op de creditnota staat (JSON), op basis van de oorspronkelijke factuur. */
export function creditGegevens(factuur, b, a, reden) {
  const fg = JSON.parse(factuur.gegevens);
  return {
    soort: 'creditnota',
    aanpassing: a.soort,
    verkoper: fg.verkoper,
    klant: fg.klant,
    bestelnummer: b.nummer,
    factuur_nummer: factuur.nummer,
    factuur_datum: factuur.datum,
    reden,
    levering: b.levering,
    regels: a.terug.map((r) => ({ naam: r.naam, eenheid: r.eenheid, aantal: r.aantal, prijs_cent: r.prijs_cent, totaal_cent: r.prijs_cent * r.aantal })),
    korting_cent: a.korting_cent,
    kortingscode: b.kortingscode || '',
    leverkost_cent: a.leverkost_cent,
    test: factuur.reeks === 'TEST',
  };
}

export class Gewijzigd extends Error {}

/**
 * Voert een aanpassing uit: regels, voorraad, bestelling en (als er iets teruggaat) de creditnota, in één keer.
 * @returns { aanpassing, creditnota (of null) }
 */
export async function voerAanpassingUit(env, b, regels, keuze, { reden = '', voorraad = false } = {}) {
  if (!AANPASBAAR.includes(b.status)) throw new Ongeldig({ soort: 'Alleen een betaalde bestelling kan aangepast worden.' });
  const factuur = await env.DB.prepare('SELECT * FROM facturen WHERE bestelling_id = ?').bind(b.id).first();
  if (!factuur) throw new Ongeldig({ soort: 'Deze bestelling heeft nog geen factuur.' });
  const a = berekenAanpassing(b, regels, keuze);

  // Eerst de bestelling "vastnemen": is ze intussen al aangepast, dan stoppen we.
  const vast = await env.DB.prepare('UPDATE bestellingen SET versie = versie + 1 WHERE id = ? AND versie = ?').bind(b.id, b.versie ?? 0).run();
  if (vast.meta.changes !== 1) throw new Gewijzigd('Deze bestelling werd net aangepast. Herlaad de pagina en probeer opnieuw.');

  const datum = belgischeDatum();
  const nieuwStatus = a.soort === 'annuleren' ? 'geannuleerd' : b.status;
  const nieuweLevering = a.soort === 'afhalen' ? 'afhalen' : b.levering;
  const leverkostTerug = a.soort === 'retour' ? b.leverkost_terug : 1;
  const wat = a.soort === 'retour' ? `${a.terug.map((r) => `${r.aantal} × ${r.naam}`).join(', ')} terug` : a.soort === 'afhalen' ? 'leveren wordt afhalen' : 'geannuleerd';
  const notitie = `${datum}: ${wat}${a.totaal_cent ? ` (€ ${(a.totaal_cent / 100).toFixed(2).replace('.', ',')} terug)` : ''}${reden ? ` – ${reden}` : ''}. `;

  const stappen = [
    ...a.terug.map((r) => env.DB.prepare('UPDATE bestelregels SET terug = terug + ? WHERE id = ? AND bestelling_id = ?').bind(r.aantal, r.id, b.id)),
    ...(voorraad ? a.terug.filter((r) => r.product_id).map((r) => env.DB.prepare('UPDATE producten SET voorraad = voorraad + ? WHERE id = ? AND voorraad IS NOT NULL').bind(r.aantal, r.product_id)) : []),
    env.DB.prepare(`UPDATE bestellingen SET status = ?, levering = ?, worsten_terug_cent = worsten_terug_cent + ?, leverkost_terug = ?, notitie = notitie || ? WHERE id = ?`)
      .bind(nieuwStatus, nieuweLevering, a.worsten_cent, leverkostTerug, notitie, b.id),
  ];
  if (a.totaal_cent > 0) {
    const reeks = factuur.reeks === 'TEST' ? 'TESTC' : 'C';
    const jaar = Number(datum.slice(0, 4));
    const { maatstaf_cent, btw_cent } = splitsBtw(a.totaal_cent, factuur.btw_procent);
    const gegevens = creditGegevens(factuur, { ...b, levering: b.levering }, a, reden);
    stappen.push(env.DB.prepare(
      `INSERT INTO creditnotas (nummer, reeks, jaar, volgnr, bestelling_id, factuur_id, soort, datum, b2b, maatstaf_cent, btw_cent, totaal_cent, btw_procent, reden, gegevens, terugbetaald_op)
       SELECT ?1 || printf('%d', ?2) || '-' || printf('%04d', COALESCE(MAX(volgnr), 0) + 1), ?1, CAST(?2 AS INTEGER), COALESCE(MAX(volgnr), 0) + 1,
              ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14
       FROM creditnotas WHERE reeks = ?1 AND jaar = CAST(?2 AS INTEGER)`,
    ).bind(reeks, jaar, b.id, factuur.id, a.soort, datum, factuur.b2b, maatstaf_cent, btw_cent, a.totaal_cent, factuur.btw_procent, reden,
      JSON.stringify(gegevens), reeks === 'TESTC' ? datum : null));
  }
  await env.DB.batch(stappen);
  const creditnota = a.totaal_cent > 0
    ? await env.DB.prepare('SELECT * FROM creditnotas WHERE bestelling_id = ? ORDER BY id DESC LIMIT 1').bind(b.id).first()
    : null;
  return { aanpassing: a, creditnota };
}
