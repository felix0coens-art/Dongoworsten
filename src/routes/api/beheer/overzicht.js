// Totalen voor het beheer: alle betaalde bestellingen met hun regels. Het beheer groepeert per leverronde.
import { json, veilig } from '../../../lib/http.js';

export const onRequestGet = ({ env }) =>
  veilig(async () => {
    const [b, r] = await env.DB.batch([
      env.DB.prepare(
        `SELECT id, status, mollie_status, levering, subtotaal_cent, korting_cent, kortingscode, leverkost_cent, totaal_cent, worsten_terug_cent, leverkost_terug, aangemaakt, ronde_dag
         FROM bestellingen WHERE status IN ('betaald','klaargezet','geleverd') ORDER BY aangemaakt`,
      ),
      env.DB.prepare(
        `SELECT r.bestelling_id, r.product_id, r.naam, r.eenheid, r.prijs_cent, r.aantal, r.terug
         FROM bestelregels r JOIN bestellingen b ON b.id = r.bestelling_id
         WHERE b.status IN ('betaald','klaargezet','geleverd')`,
      ),
    ]);
    const regels = new Map();
    for (const x of r.results) {
      if (!regels.has(x.bestelling_id)) regels.set(x.bestelling_id, []);
      regels.get(x.bestelling_id).push({ product_id: x.product_id, naam: x.naam, eenheid: x.eenheid, prijs_cent: x.prijs_cent, aantal: x.aantal, terug: x.terug });
    }
    return json({ bestellingen: b.results.map((x) => ({ ...x, regels: regels.get(x.id) || [] })) });
  });
