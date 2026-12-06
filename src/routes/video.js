// De video afspelen, met ondersteuning voor stukjes (Range), nodig voor Safari en doorspoelen.
export async function onRequestGet({ request, params, env }) {
  const pad = `video/${params.naam}`;
  if (!/^video\/[0-9a-f-]{36}\.(mp4|mov|webm)$/.test(pad)) return new Response('Niet gevonden', { status: 404 });
  const range = request.headers.get('range');
  const obj = await env.FOTOS.get(pad, range ? { range: request.headers } : {});
  if (!obj) return new Response('Niet gevonden', { status: 404 });
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('accept-ranges', 'bytes');
  headers.set('cache-control', 'public, max-age=31536000, immutable');
  headers.set('x-content-type-options', 'nosniff');
  if (range && obj.range) {
    const start = obj.range.offset ?? 0;
    const lengte = obj.range.length ?? obj.size - start;
    headers.set('content-range', `bytes ${start}-${start + lengte - 1}/${obj.size}`);
    headers.set('content-length', String(lengte));
    return new Response(obj.body, { status: 206, headers });
  }
  headers.set('content-length', String(obj.size));
  return new Response(obj.body, { headers });
}
