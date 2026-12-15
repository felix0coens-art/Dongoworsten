import { fout, veilig } from '../../../../../lib/http.js';
import { factuurPdf } from '../../../../../lib/factuur.js';

export const onRequestGet = ({ params, env }) =>
  veilig(async () => {
    const id = Number(params.id);
    const c = Number.isInteger(id) && id > 0 && (await env.DB.prepare('SELECT * FROM creditnotas WHERE id = ?').bind(id).first());
    if (!c) return fout(404, 'Creditnota niet gevonden.');
    return new Response(await factuurPdf(c), {
      headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename="${c.nummer}.pdf"`, 'cache-control': 'no-store' },
    });
  });
