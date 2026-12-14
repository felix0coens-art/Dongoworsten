// Kortingscodes in het beheer: lijst (met hoe vaak gebruikt) en een nieuwe aanmaken.
import { json, fout, leesJson, veilig } from '../../../../lib/http.js';
import { controleerKortingscode } from '../../../../lib/validatie.js';
import { gebruikPerCode } from '../../../../lib/korting.js';

export async function lijst(db) {
  const { results } = await db.prepare('SELECT * FROM kortingscodes ORDER BY aangemaakt DESC, id DESC').all();
  const gebruik = await gebruikPerCode(db);
  return results.map((k) => ({
    ...k, actief: !!k.actief, per_klant: !!k.per_klant,
    gebruikt: gebruik.get(k.code)?.keer ?? 0, korting_totaal_cent: gebruik.get(k.code)?.korting_cent ?? 0,
  }));
}

export const onRequestGet = ({ env }) => veilig(async () => json({ kortingscodes: await lijst(env.DB) }));

export const onRequestPost = ({ request, env }) =>
  veilig(async () => {
    const k = controleerKortingscode(await leesJson(request));
    const dubbel = await env.DB.prepare('SELECT id FROM kortingscodes WHERE code = ?').bind(k.code).first();
    if (dubbel) return fout(400, 'Controleer de gemarkeerde velden.', { code: 'Deze code bestaat al.' });
    await env.DB.prepare(
      `INSERT INTO kortingscodes (code, soort, waarde, actief, tot, max_keer, per_klant, minimum_cent, notitie)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(k.code, k.soort, k.waarde, k.actief ? 1 : 0, k.tot, k.max_keer, k.per_klant ? 1 : 0, k.minimum_cent, k.notitie).run();
    return json({ kortingscodes: await lijst(env.DB) }, 201);
  });
