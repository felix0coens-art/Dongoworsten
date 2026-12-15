// Een betaalde bestelling aanpassen: eerst nakijken (bevestig = false), dan uitvoeren (bevestig = true).
import { json, fout, leesJson, veilig, Ongeldig } from '../../../../../lib/http.js';
import { berekenAanpassing, voerAanpassingUit, AANPASBAAR, Gewijzigd } from '../../../../../lib/credit.js';
import { verstuurCreditnota } from '../../../../../lib/mail.js';

export const onRequestPost = ({ params, request, env }) =>
  veilig(async () => {
    const id = Number(params.id);
    const b = Number.isInteger(id) && id > 0 && (await env.DB.prepare('SELECT * FROM bestellingen WHERE id = ?').bind(id).first());
    if (!b) return fout(404, 'Bestelling niet gevonden.');
    if (!AANPASBAAR.includes(b.status)) return fout(409, 'Alleen een betaalde bestelling kan aangepast worden.');
    const w = await leesJson(request);
    const { results: regels } = await env.DB.prepare('SELECT id, product_id, naam, eenheid, prijs_cent, aantal, terug FROM bestelregels WHERE bestelling_id = ? ORDER BY id').bind(b.id).all();
    const keuze = { soort: w.soort, terug: w.terug };
    const reden = typeof w.reden === 'string' ? w.reden.trim().slice(0, 300) : '';

    if (w.bevestig !== true) return json({ aanpassing: berekenAanpassing(b, regels, keuze) });
    if (Number(w.versie) !== b.versie) return fout(409, 'Deze bestelling werd net aangepast. Herlaad de pagina en probeer opnieuw.');
    if (!reden) throw new Ongeldig({ reden: 'Vul een korte reden in. Ze staat op de creditnota.' });

    let uit;
    try {
      uit = await voerAanpassingUit(env, b, regels, keuze, { reden, voorraad: w.voorraad === true });
    } catch (e) {
      if (e instanceof Gewijzigd) return fout(409, e.message);
      throw e;
    }
    let gemaild = false;
    if (uit.creditnota && w.mailen === true) {
      const site = (env.SITE_URL || new URL(request.url).origin).replace(/\/$/, '');
      try { gemaild = await verstuurCreditnota(env, request.url, b, uit.creditnota, site); }
      catch (e) { console.error('Creditnota niet gemaild:', e.message); }
    }
    return json({ aanpassing: uit.aanpassing, creditnota: uit.creditnota ? { id: uit.creditnota.id, nummer: uit.creditnota.nummer } : null, gemaild });
  });
