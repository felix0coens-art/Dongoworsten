// Video voor de startpagina opladen (rechtstreeks als bestand, niet als formulier) of verwijderen.
import { json, fout, veilig } from '../../../lib/http.js';
import { leesInstellingen } from '../../../lib/db.js';
import { MAX_VIDEO_BYTES, videoSoort } from '../../../lib/video.js';

async function bewaarMedia(env, media) {
  await env.DB.prepare(
    `INSERT INTO instellingen (sleutel, waarde) VALUES ('media', ?)
     ON CONFLICT(sleutel) DO UPDATE SET waarde = excluded.waarde, gewijzigd = datetime('now')`,
  ).bind(JSON.stringify(media)).run();
}

export const onRequestPost = ({ request, env }) =>
  veilig(async () => {
    const lengte = Number(request.headers.get('content-length') || 0);
    if (!lengte) return fout(411, 'Geen video ontvangen.');
    if (lengte > MAX_VIDEO_BYTES) return fout(413, 'De video is te groot (maximaal 95 MB). Maak hem korter of kleiner.');

    // Rechtstreeks naar R2 laten stromen (een Worker heeft te weinig geheugen om 90 MB in te lezen),
    // daarna de eerste bytes controleren en weggooien als het geen video is.
    const tijdelijk = `video/${crypto.randomUUID()}.upload`;
    const { readable, writable } = new FixedLengthStream(lengte);
    const pijp = request.body.pipeTo(writable);
    await env.FOTOS.put(tijdelijk, readable);
    await pijp;
    const kop = await env.FOTOS.get(tijdelijk, { range: { offset: 0, length: 16 } });
    const soort = kop ? videoSoort(new Uint8Array(await kop.arrayBuffer())) : null;
    if (!soort) { await env.FOTOS.delete(tijdelijk); return fout(415, 'Alleen MP4-, MOV- of WebM-video\'s.'); }

    // Onder de definitieve naam en met het juiste type bewaren (kopie binnen R2), tijdelijk bestand weg.
    const sleutel = `video/${crypto.randomUUID()}.${soort.ext}`;
    const volledig = await env.FOTOS.get(tijdelijk);
    await env.FOTOS.put(sleutel, volledig.body, { httpMetadata: { contentType: soort.type } });
    await env.FOTOS.delete(tijdelijk);

    const { media } = await leesInstellingen(env.DB, ['media']);
    await bewaarMedia(env, { ...(media || {}), video: sleutel });
    if (media?.video) await env.FOTOS.delete(media.video);
    return json({ video: `/${sleutel}` }, 201);
  });

export const onRequestDelete = ({ env }) =>
  veilig(async () => {
    const { media } = await leesInstellingen(env.DB, ['media']);
    if (media?.video) await env.FOTOS.delete(media.video);
    await bewaarMedia(env, { ...(media || {}), video: '' });
    return json({ ok: true });
  });
