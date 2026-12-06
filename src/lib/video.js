// Video op de startpagina: één bestand in R2 (map video/), de sleutel staat in de instelling "media".
export const MAX_VIDEO_BYTES = 95 * 1024 * 1024; // net onder de limiet van 100 MB per verzoek bij Cloudflare

/** Herkent MP4/MOV (ftyp op positie 4) en WebM (EBML-kop). */
export function videoSoort(bytes) {
  const s = (a, b) => String.fromCharCode(...bytes.slice(a, b));
  if (s(4, 8) === 'ftyp') return s(8, 10) === 'qt' ? { ext: 'mov', type: 'video/quicktime' } : { ext: 'mp4', type: 'video/mp4' };
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return { ext: 'webm', type: 'video/webm' };
  return null;
}
