// Overzicht van bestellingen. Bestellingen zelf komen pas binnen vanaf fase 3 (afrekenen).
import { json, veilig, leesJson, Ongeldig } from '../../../../lib/http.js';
import { leesMandje, rekenMandje, controleerKlant, bestelnummer, handmatigeInstelling } from '../../../../lib/bestelling.js';
import { productenVoorMandje, leveringInstelling } from '../../../../lib/winkeldata.js';
import { verlaagVoorraad } from '../../../../lib/betaling.js';
import { verstuurBestelmails } from '../../../../lib/mail.js';
import { dagVoorRonde } from '../../../../../public/js/rondes.js';

const STATUSSEN = ['open', 'betaald', 'klaargezet', 'geleverd', 'geannuleerd', 'mislukt'];

export const onRequestGet = ({ request, env }) =>
  veilig(async () => {
    const status = new URL(request.url).searchParams.get('status');
    const filter = STATUSSEN.includes(status) ? status : null;
    const { results } = await env.DB.prepare(
      `SELECT id, nummer, status, mollie_status, levering, naam, email, telefoon, adres_postcode, adres_gemeente,
              totaal_cent, aangemaakt, betaald_op, ronde_dag
       FROM bestellingen ${filter ? 'WHERE status = ?' : ''} ORDER BY aangemaakt DESC LIMIT 200`,
    ).bind(...(filter ? [filter] : [])).all();
    return json({ bestellingen: results });
  });

function code() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/**
 * Handmatige bestelling (telefoon, markt, familie...): geen betaling, nooit een factuur (mollie_status 'handmatig').
 * Met { nakijken: true } wordt alleen de prijs berekend, zonder iets op te slaan.
 */
export const onRequestPost = ({ request, env }) =>
  veilig(async () => {
    const body = await leesJson(request, 20_000);
    const regels = leesMandje(body.regels);
    if (!['leveren', 'afhalen'].includes(body.levering)) throw new Ongeldig({ levering: 'Kies leveren of afhalen.' });
    const levering = await leveringInstelling(env.DB);
    const instelling = handmatigeInstelling(levering);
    // Leverronde: index uit de lijst in Beheer -> Levering. Niets gekozen = de ronde van vandaag.
    let rondeDag = null;
    if (body.ronde !== undefined && body.ronde !== null && body.ronde !== -1) {
      rondeDag = Number.isInteger(body.ronde) ? dagVoorRonde(levering.rondes, body.ronde) : null;
      if (!rondeDag) throw new Ongeldig({ ronde: 'Kies een leverronde.' });
    }
    const producten = await productenVoorMandje(env.DB, regels.map((r) => r.id));
    const r = rekenMandje({ regels, producten, levering: body.levering, postcode: null, instelling });
    if (body.nakijken === true) return json({ mandje: r });
    const klant = controleerKlant({ ...body.klant, akkoord: true, bedrijf: false }, body.levering);
    if (Object.keys(r.problemen).length) return json({ fout: Object.values(r.problemen)[0], problemen: r.problemen, mandje: r }, 409);

    const toegangscode = code();
    const nieuw = await env.DB.prepare(
      `INSERT INTO bestellingen (nummer, status, mollie_status, levering, naam, email, telefoon, adres_straat, adres_postcode, adres_gemeente,
         opmerking, subtotaal_cent, leverkost_cent, totaal_cent, toegangscode, nieuws, ronde_dag)
       VALUES (?, 'betaald', 'handmatig', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?) RETURNING id`,
    ).bind(`tijdelijk-${toegangscode}`, r.levering, klant.naam, klant.email, klant.telefoon,
      klant.straat || null, klant.postcode || null, klant.gemeente || null, klant.opmerking,
      r.subtotaal_cent, r.leverkost_cent, r.totaal_cent, toegangscode, rondeDag).first();
    const nummer = bestelnummer(nieuw.id);
    await env.DB.batch([
      env.DB.prepare('UPDATE bestellingen SET nummer = ? WHERE id = ?').bind(nummer, nieuw.id),
      ...r.regels.map((l) => env.DB.prepare('INSERT INTO bestelregels (bestelling_id, product_id, naam, eenheid, prijs_cent, aantal) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(nieuw.id, l.id, l.naam, l.eenheid, l.prijs_cent, l.aantal)),
    ]);
    await verlaagVoorraad(env, nieuw.id);

    let gemaild = false;
    if (body.mail !== false) {
      const b = await env.DB.prepare('SELECT * FROM bestellingen WHERE id = ?').bind(nieuw.id).first();
      const site = (env.SITE_URL || new URL(request.url).origin).replace(/\/$/, '');
      try { gemaild = await verstuurBestelmails(env, request.url, b, site); } catch (e) { console.error('Mail handmatige bestelling niet verstuurd:', e.message); }
    }
    return json({ id: nieuw.id, nummer, gemaild }, 201);
  });
