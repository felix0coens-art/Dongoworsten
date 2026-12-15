// Een creditnota opvolgen: terugbetaald, via Peppol verstuurd, of (opnieuw) mailen. De inhoud verandert nooit.
import { json, fout, leesJson, veilig, Ongeldig } from '../../../../lib/http.js';
import { belgischeDatum } from '../../../../lib/factuur.js';
import { verstuurCreditnota } from '../../../../lib/mail.js';

export const onRequestPatch = ({ params, request, env }) =>
  veilig(async () => {
    const id = Number(params.id);
    const c = Number.isInteger(id) && id > 0 && (await env.DB.prepare('SELECT * FROM creditnotas WHERE id = ?').bind(id).first());
    if (!c) return fout(404, 'Creditnota niet gevonden.');
    const w = await leesJson(request);
    if (w.terugbetaald !== undefined) {
      if (typeof w.terugbetaald !== 'boolean') throw new Ongeldig({ terugbetaald: 'Moet aan of uit zijn.' });
      await env.DB.prepare('UPDATE creditnotas SET terugbetaald_op = ? WHERE id = ?').bind(w.terugbetaald ? belgischeDatum() : null, id).run();
    }
    if (w.peppol_verstuurd !== undefined) {
      if (typeof w.peppol_verstuurd !== 'boolean') throw new Ongeldig({ peppol_verstuurd: 'Moet aan of uit zijn.' });
      if (!c.b2b) throw new Ongeldig({ peppol_verstuurd: 'Alleen creditnota\'s aan bedrijven gaan via Peppol.' });
      await env.DB.prepare('UPDATE creditnotas SET peppol_verstuurd = ? WHERE id = ?').bind(w.peppol_verstuurd ? 1 : 0, id).run();
    }
    if (w.mailen === true) {
      const b = await env.DB.prepare('SELECT * FROM bestellingen WHERE id = ?').bind(c.bestelling_id).first();
      const site = (env.SITE_URL || new URL(request.url).origin).replace(/\/$/, '');
      if (!(await verstuurCreditnota(env, request.url, b, c, site))) return fout(503, 'Mailen is nog niet ingesteld.');
    }
    return json({ ok: true });
  });
