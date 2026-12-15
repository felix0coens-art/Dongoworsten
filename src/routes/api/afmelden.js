// Afmelden voor nieuws met de code uit de mail. Werkt ook als "afmelden met één klik" vanuit het mailprogramma.
import { json, fout, veilig } from '../../lib/http.js';

export const onRequestPost = ({ request, env }) =>
  veilig(async () => {
    let code = new URL(request.url).searchParams.get('c') || '';
    if (!code && (request.headers.get('content-type') || '').includes('application/json')) {
      code = String((await request.json().catch(() => ({}))).code || '');
    }
    if (!/^[A-Za-z0-9_-]{10,40}$/.test(code)) return fout(404, 'Deze afmeldlink klopt niet.');
    const r = await env.DB.prepare("UPDATE nieuwsadressen SET afgemeld_op = COALESCE(afgemeld_op, datetime('now')) WHERE code = ?").bind(code).run();
    if (r.meta.changes === 0) return fout(404, 'Deze afmeldlink klopt niet.');
    return json({ ok: true });
  });
