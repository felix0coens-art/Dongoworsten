// Volgorde van de producten opslaan: de lijst met id's in de gewenste volgorde.
import { json, leesJson, veilig, Ongeldig } from '../../../../lib/http.js';

export const onRequestPut = ({ request, env }) =>
  veilig(async () => {
    const { ids } = await leesJson(request);
    if (!Array.isArray(ids) || ids.length > 500 || ids.some((id) => !Number.isInteger(id) || id < 1) || new Set(ids).size !== ids.length) {
      throw new Ongeldig({ volgorde: 'Ongeldige volgorde.' });
    }
    if (ids.length) {
      await env.DB.batch(ids.map((id, i) => env.DB.prepare('UPDATE producten SET volgorde = ? WHERE id = ?').bind((i + 1) * 10, id)));
    }
    return json({ ok: true });
  });
