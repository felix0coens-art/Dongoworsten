// Eén bestelling bekijken en de status aanpassen (klaargezet, geleverd, geannuleerd).
import { json, fout, leesJson, veilig, Ongeldig } from '../../../../lib/http.js';
import { AANPASBAAR } from '../../../../lib/credit.js';
import { leesInstellingen } from '../../../../lib/db.js';
import { verstuurVerschoven } from '../../../../lib/mail.js';
import { dagVoorRonde } from '../../../../../public/js/rondes.js';

// Verschuiven naar een andere leverronde kan zolang de bestelling nog niet geleverd is.
const VERSCHUIFBAAR = ['betaald', 'klaargezet'];

const MAG_NAAR = {
  betaald: ['klaargezet', 'geleverd', 'geannuleerd'],
  klaargezet: ['betaald', 'geleverd', 'geannuleerd'],
  geleverd: ['klaargezet'],
  open: ['geannuleerd'],
  mislukt: [],
  geannuleerd: [],
};

async function haal(env, params) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id < 1) return null;
  return env.DB.prepare('SELECT * FROM bestellingen WHERE id = ?').bind(id).first();
}

export const onRequestGet = ({ params, env }) =>
  veilig(async () => {
    const b = await haal(env, params);
    if (!b) return fout(404, 'Bestelling niet gevonden.');
    const { results } = await env.DB.prepare('SELECT id, product_id, naam, eenheid, prijs_cent, aantal, terug FROM bestelregels WHERE bestelling_id = ? ORDER BY id').bind(b.id).all();
    const { toegangscode, ...rest } = b;
    const factuur = await env.DB.prepare('SELECT id, nummer, peppol_verstuurd FROM facturen WHERE bestelling_id = ?').bind(b.id).first();
    const { results: creditnotas } = await env.DB.prepare(
      'SELECT id, nummer, reeks, soort, datum, b2b, totaal_cent, reden, terugbetaald_op, gemaild, peppol_verstuurd FROM creditnotas WHERE bestelling_id = ? ORDER BY id',
    ).bind(b.id).all();
    // Met een factuur gaat annuleren via "Bestelling aanpassen", zodat er een creditnota komt.
    const mag = (MAG_NAAR[b.status] || []).filter((s) => !(factuur && s === 'geannuleerd'));
    return json({ bestelling: { ...rest, regels: results, factuur, creditnotas, mag_naar: mag, kan_aanpassen: !!factuur && AANPASBAAR.includes(b.status) } });
  });

export const onRequestPatch = ({ params, request, env }) =>
  veilig(async () => {
    const b = await haal(env, params);
    if (!b) return fout(404, 'Bestelling niet gevonden.');
    const w = await leesJson(request);

    // Naar een andere leverronde: { ronde: index, mailen: true/false }
    if (w.ronde !== undefined) {
      if (!VERSCHUIFBAAR.includes(b.status)) throw new Ongeldig({ ronde: 'Alleen een bestelling die nog niet geleverd is, kan naar een andere ronde.' });
      const { levering } = await leesInstellingen(env.DB, ['levering']);
      const dag = Number.isInteger(w.ronde) ? dagVoorRonde(levering?.rondes, w.ronde) : null;
      if (!dag) throw new Ongeldig({ ronde: 'Kies een leverronde.' });
      await env.DB.prepare('UPDATE bestellingen SET ronde_dag = ? WHERE id = ?').bind(dag, b.id).run();
      let gemaild = false;
      if (w.mailen === true) {
        try { gemaild = await verstuurVerschoven(env, request.url, { ...b, ronde_dag: dag }); }
        catch (e) { console.error('Mail nieuwe ronde niet verstuurd:', e.message); return json({ ok: true, ronde_dag: dag, gemaild: false, fout_mail: 'De ronde is aangepast, maar de mail kon niet verstuurd worden.' }); }
      }
      return json({ ok: true, ronde_dag: dag, gemaild });
    }

    const status = w.status ?? b.status;
    if (status !== b.status && !(MAG_NAAR[b.status] || []).includes(status)) throw new Ongeldig({ status: 'Deze statuswijziging kan niet.' });
    if (status === 'geannuleerd' && status !== b.status) {
      const f = await env.DB.prepare('SELECT id FROM facturen WHERE bestelling_id = ?').bind(b.id).first();
      if (f) throw new Ongeldig({ status: 'Deze bestelling heeft een factuur. Annuleer via "Bestelling aanpassen", dan komt er een creditnota.' });
    }
    const notitie = w.notitie === undefined ? b.notitie : String(w.notitie).slice(0, 2000);
    // Alleen als de status nog dezelfde is, zodat twee keer tegelijk annuleren maar één keer telt.
    const u = await env.DB.prepare('UPDATE bestellingen SET status = ?, notitie = ? WHERE id = ? AND status = ?').bind(status, notitie, b.id, b.status).run();
    if (u.meta.changes === 0) return fout(409, 'Deze bestelling is net gewijzigd. Herlaad de pagina.');
    // Handmatige bestelling geannuleerd: de voorraad ging er vanzelf af, dus komt ze ook vanzelf terug.
    if (status === 'geannuleerd' && b.status !== 'geannuleerd' && b.mollie_status === 'handmatig') {
      const { results } = await env.DB.prepare('SELECT product_id, aantal FROM bestelregels WHERE bestelling_id = ? AND product_id IS NOT NULL').bind(b.id).all();
      if (results.length) {
        await env.DB.batch(results.map((r) => env.DB.prepare('UPDATE producten SET voorraad = voorraad + ? WHERE id = ? AND voorraad IS NOT NULL').bind(r.aantal, r.product_id)));
      }
    }
    return json({ ok: true, status, notitie });
  });
