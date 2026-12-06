// Foto aanpassen (omschrijving, volgorde) of verwijderen.
import { json, fout, leesJson, veilig, Ongeldig } from '../../../../lib/http.js';
import { fotoUitRij, fotoSleutels } from '../../../../lib/db.js';

async function haal(env, params) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id < 1) return null;
  return env.DB.prepare('SELECT * FROM fotos WHERE id = ?').bind(id).first();
}

export const onRequestPatch = ({ params, request, env }) =>
  veilig(async () => {
    const foto = await haal(env, params);
    if (!foto) return fout(404, 'Foto niet gevonden.');
    const w = await leesJson(request);
    const alt = w.alt === undefined ? foto.alt : String(w.alt).trim().slice(0, 200);
    let volgorde = foto.volgorde;
    if (w.volgorde !== undefined) {
      if (!Number.isInteger(w.volgorde) || w.volgorde < 0 || w.volgorde > 1000) throw new Ongeldig({ volgorde: 'Ongeldige volgorde.' });
      volgorde = w.volgorde;
    }
    let soort = foto.soort || '';
    if (w.soort !== undefined) {
      if (!['', 'gebakken', 'rauw'].includes(w.soort)) throw new Ongeldig({ soort: 'Kies gebakken, rauw of geen.' });
      soort = w.soort;
    }
    const zet = env.DB.prepare('UPDATE fotos SET alt = ?, volgorde = ?, soort = ? WHERE id = ?').bind(alt, volgorde, soort, foto.id);
    // Maar één gebakken en één rauwe foto per product.
    if (soort && soort !== foto.soort) {
      await env.DB.batch([env.DB.prepare("UPDATE fotos SET soort = '' WHERE product_id = ? AND soort = ? AND id <> ?").bind(foto.product_id, soort, foto.id), zet]);
    } else await zet.run();
    return json({ foto: fotoUitRij({ ...foto, alt, volgorde, soort }) });
  });

export const onRequestDelete = ({ params, env }) =>
  veilig(async () => {
    const foto = await haal(env, params);
    if (!foto) return fout(404, 'Foto niet gevonden.');
    await env.DB.prepare('DELETE FROM fotos WHERE id = ?').bind(foto.id).run();
    await env.FOTOS.delete(fotoSleutels(foto));
    return json({ ok: true });
  });
