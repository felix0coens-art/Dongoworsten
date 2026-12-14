// Eén kortingscode wijzigen of verwijderen. Een code die al gebruikt is, kan je alleen uitzetten.
import { json, fout, leesJson, veilig } from '../../../../lib/http.js';
import { controleerKortingscode } from '../../../../lib/validatie.js';
import { lijst } from './index.js';

async function haal(env, params) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id < 1) return null;
  return env.DB.prepare('SELECT * FROM kortingscodes WHERE id = ?').bind(id).first();
}

export const onRequestPut = ({ params, request, env }) =>
  veilig(async () => {
    const bestaand = await haal(env, params);
    if (!bestaand) return fout(404, 'Kortingscode niet gevonden.');
    const k = controleerKortingscode(await leesJson(request), { nieuw: false });
    await env.DB.prepare(
      `UPDATE kortingscodes SET soort = ?, waarde = ?, actief = ?, tot = ?, max_keer = ?, per_klant = ?, minimum_cent = ?, notitie = ? WHERE id = ?`,
    ).bind(k.soort, k.waarde, k.actief ? 1 : 0, k.tot, k.max_keer, k.per_klant ? 1 : 0, k.minimum_cent, k.notitie, bestaand.id).run();
    return json({ kortingscodes: await lijst(env.DB) });
  });

export const onRequestDelete = ({ params, env }) =>
  veilig(async () => {
    const bestaand = await haal(env, params);
    if (!bestaand) return fout(404, 'Kortingscode niet gevonden.');
    const gebruikt = await env.DB.prepare('SELECT COUNT(*) AS n FROM bestellingen WHERE kortingscode = ?').bind(bestaand.code).first();
    if (gebruikt.n > 0) return fout(409, 'Deze code staat al op een bestelling. Zet ze uit in plaats van ze te verwijderen.');
    await env.DB.prepare('DELETE FROM kortingscodes WHERE id = ?').bind(bestaand.id).run();
    return json({ kortingscodes: await lijst(env.DB) });
  });
