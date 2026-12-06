// Publiek: wat de winkel moet weten over levering, onderneming en teksten.
import { json, veilig } from '../../lib/http.js';
import { leesInstellingen } from '../../lib/db.js';
import { ALLERGENEN } from '../../lib/allergenen.js';
import { testmodus } from '../../lib/betaling.js';
import { bestellenOpen } from '../../lib/winkeldata.js';

export const onRequestGet = ({ env }) =>
  veilig(async () => {
    const i = await leesInstellingen(env.DB, ['levering', 'bedrijf', 'teksten', 'media']);
    const video = i.media?.video ? `/${i.media.video}` : null;
    delete i.media;
    return json({ ...i, allergenen: ALLERGENEN, testmodus: testmodus(env), bestellen_open: bestellenOpen(i.levering), video }, 200, { 'cache-control': 'public, max-age=30' });
  });
