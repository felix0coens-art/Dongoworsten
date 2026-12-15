// Facturen per maand (YYYY-MM). Met ?test=1 de testfacturen.
import { json, fout, veilig } from '../../../../lib/http.js';

export function leesMaand(request) {
  const m = new URL(request.url).searchParams.get('maand') || '';
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? m : null;
}

export const onRequestGet = ({ request, env }) =>
  veilig(async () => {
    const maand = leesMaand(request);
    if (!maand) return fout(400, 'Kies een maand.');
    const reeks = new URL(request.url).searchParams.get('test') === '1' ? 'TEST' : 'W';
    const { results } = await env.DB.prepare(
      `SELECT f.id, f.nummer, f.datum, f.b2b, f.maatstaf_cent, f.btw_cent, f.totaal_cent, f.btw_procent, f.peppol_verstuurd,
              f.bestelling_id, json_extract(f.gegevens, '$.klant.naam') AS klant, json_extract(f.gegevens, '$.bestelnummer') AS bestelnummer
       FROM facturen f WHERE f.reeks = ? AND substr(f.datum, 1, 7) = ? ORDER BY f.volgnr`,
    ).bind(reeks, maand).all();
    const { results: creditnotas } = await env.DB.prepare(
      `SELECT c.id, c.nummer, c.datum, c.b2b, c.maatstaf_cent, c.btw_cent, c.totaal_cent, c.btw_procent, c.peppol_verstuurd, c.terugbetaald_op,
              c.bestelling_id, json_extract(c.gegevens, '$.klant.naam') AS klant, json_extract(c.gegevens, '$.bestelnummer') AS bestelnummer,
              json_extract(c.gegevens, '$.factuur_nummer') AS factuur_nummer
       FROM creditnotas c WHERE c.reeks = ? AND substr(c.datum, 1, 7) = ? ORDER BY c.volgnr`,
    ).bind(reeks === 'TEST' ? 'TESTC' : 'C', maand).all();
    return json({ facturen: results, creditnotas });
  });
