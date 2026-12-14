// Het mandje narekenen (zonder te bestellen), zodat de klant de echte bedragen ziet.
import { json, leesJson, veilig, Ongeldig } from '../../lib/http.js';
import { leesMandje, rekenMandje } from '../../lib/bestelling.js';
import { productenVoorMandje, leveringInstelling } from '../../lib/winkeldata.js';
import { kortingUitVerzoek } from '../../lib/korting.js';

export const onRequestPost = ({ request, env }) =>
  veilig(async () => {
    const body = await leesJson(request, 20_000);
    const regels = leesMandje(body.regels);
    const levering = body.levering ?? null;
    if (levering !== null && !['leveren', 'afhalen'].includes(levering)) throw new Ongeldig({ levering: 'Kies leveren of afhalen.' });
    const postcode = /^[1-9]\d{3}$/.test(String(body.postcode || '')) ? String(body.postcode) : null;
    const email = typeof body.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(body.email.trim()) ? body.email.trim().slice(0, 200) : '';
    const producten = await productenVoorMandje(env.DB, regels.map((r) => r.id));
    const korting = await kortingUitVerzoek(env.DB, body.kortingscode, email);
    return json(rekenMandje({ regels, producten, levering, postcode, instelling: await leveringInstelling(env.DB), korting }));
  });
