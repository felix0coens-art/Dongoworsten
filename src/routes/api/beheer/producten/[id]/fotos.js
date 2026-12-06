// Foto opladen bij een product. De browser verkleint de foto eerst; hier controleren we type en grootte.
import { json, fout, veilig } from '../../../../../lib/http.js';
import { haalProduct, fotoUitRij } from '../../../../../lib/db.js';

const MAX_BYTES = 6 * 1024 * 1024;
const MAX_FOTOS = 12;

function soort(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: 'jpg', type: 'image/jpeg' };
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { ext: 'png', type: 'image/png' };
  const riff = String.fromCharCode(...bytes.slice(0, 4)), webp = String.fromCharCode(...bytes.slice(8, 12));
  if (riff === 'RIFF' && webp === 'WEBP') return { ext: 'webp', type: 'image/webp' };
  return null;
}

export const onRequestPost = ({ params, request, env }) =>
  veilig(async () => {
    const id = Number(params.id);
    if (!Number.isInteger(id) || id < 1 || !(await haalProduct(env.DB, 'id', id))) return fout(404, 'Product niet gevonden.');

    const lengte = Number(request.headers.get('content-length') || 0);
    if (lengte > MAX_BYTES + 100_000) return fout(413, 'De foto is te groot (maximaal 6 MB).');

    let form;
    try { form = await request.formData(); } catch { return fout(400, 'Geen foto ontvangen.'); }
    const bestand = form.get('foto');
    if (!bestand || typeof bestand === 'string') return fout(400, 'Geen foto ontvangen.');
    if (bestand.size > MAX_BYTES) return fout(413, 'De foto is te groot (maximaal 6 MB).');

    const buf = await bestand.arrayBuffer();
    const s = soort(new Uint8Array(buf.slice(0, 12)));
    if (!s) return fout(415, 'Alleen JPG-, PNG- of WebP-foto\'s.');

    const aantal = await env.DB.prepare('SELECT COUNT(*) AS n, COALESCE(MAX(volgorde), -1) AS max FROM fotos WHERE product_id = ?').bind(id).first();
    if (aantal.n >= MAX_FOTOS) return fout(400, `Maximaal ${MAX_FOTOS} foto's per product.`);

    const alt = String(form.get('alt') || '').trim().slice(0, 200);
    const soortFoto = ['gebakken', 'rauw'].includes(form.get('soort')) ? form.get('soort') : '';
    const uuid = crypto.randomUUID();
    const sleutel = `producten/${id}/${uuid}.${s.ext}`;

    // Webversies die de browser maakte: "jpg-400", "webp-800", … Elk wordt gecontroleerd zoals het origineel.
    const breed = Number(form.get('breed')) || 0;
    const varianten = { breed: 0, jpg: [], webp: [] };
    const extra = [];
    for (const [naam, waarde] of form.entries()) {
      const m = /^(jpg|webp)-(\d{3,4})$/.exec(naam);
      if (!m || typeof waarde === 'string') continue;
      const w = Number(m[2]);
      if (w < 100 || w > 4000 || waarde.size > MAX_BYTES) return fout(400, 'Ongeldige webversie van de foto.');
      const vbuf = await waarde.arrayBuffer();
      const vs = soort(new Uint8Array(vbuf.slice(0, 12)));
      if (!vs || vs.ext !== m[1]) return fout(415, 'Ongeldige webversie van de foto.');
      if (m[1] === 'jpg' && w >= breed) continue; // het origineel is de grootste JPG
      extra.push({ sleutel: `producten/${id}/${uuid}-${w}.${m[1]}`, buf: vbuf, type: vs.type });
      varianten[m[1]].push(w);
    }
    if (extra.length > 8) return fout(400, 'Te veel webversies.');
    if (s.ext === 'jpg' && breed >= 100 && breed <= 4000) varianten.breed = breed;

    await env.FOTOS.put(sleutel, buf, { httpMetadata: { contentType: s.type } });
    for (const e of extra) await env.FOTOS.put(e.sleutel, e.buf, { httpMetadata: { contentType: e.type } });
    varianten.jpg.sort((x, y) => x - y); varianten.webp.sort((x, y) => x - y);
    const v = varianten.breed ? JSON.stringify(varianten) : '';
    // Er is maar één gebakken en één rauwe foto per product: de vorige wordt een gewone foto.
    if (soortFoto) await env.DB.prepare("UPDATE fotos SET soort = '' WHERE product_id = ? AND soort = ?").bind(id, soortFoto).run();
    const r = await env.DB.prepare('INSERT INTO fotos (product_id, sleutel, alt, volgorde, soort, varianten) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(id, sleutel, alt, aantal.max + 1, soortFoto, v).run();
    const rij = await env.DB.prepare('SELECT * FROM fotos WHERE id = ?').bind(r.meta.last_row_id).first();
    return json({ foto: fotoUitRij(rij) }, 201);
  });
