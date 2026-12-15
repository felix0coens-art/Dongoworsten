// Klanten mailen vanuit het beheer, per leverronde.
// - praktisch: naar elke klant in de ronde (gaat over hun bestelling, mag altijd)
// - nieuws: alleen naar wie bij het bestellen nieuws niet weigerde (bestellingen.nieuws = 1) en zich niet afmeldde,
//   met een afmeldlink in elke mail.
// Elke klant krijgt een eigen mail (niemand ziet andere adressen). Verstuurd via Resend, in pakketten van 100.
import { dagBelgie, rondeVanaf, datumTekst } from '../../public/js/rondes.js';
import { Ongeldig } from './http.js';

export const PER_PAKKET = 100;
export const SOORTEN = ['praktisch', 'nieuws'];
export const WIE = ['leveren', 'afhalen', 'allebei'];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** In welke ronde (index) valt een bestelling, volgens de dag waarop ze geplaatst werd (Belgische tijd). -1 = geen. */
export function rondeVan(rondes, aangemaakt) {
  const dag = dagBelgie(new Date(`${String(aangemaakt).replace(' ', 'T')}Z`));
  return rondes.findIndex((r) => !r.tot || dag <= r.tot);
}

export function rondeNaam(rondes, i) {
  const r = rondes[i];
  if (!r) return 'Alle bestellingen';
  const vanaf = rondeVanaf(rondes, r);
  if (r.tot) return `${vanaf ? `${datumTekst(vanaf)} – ` : 'Tot '}${datumTekst(r.tot)}`;
  return vanaf ? `Vanaf ${datumTekst(vanaf)}` : 'Alle bestellingen';
}

export const voornaam = (naam) => String(naam || '').trim().split(/\s+/)[0] || '';

/** Controleert wat het beheer stuurt. */
export function controleerMail(w, { tekstNodig = true } = {}) {
  const f = {};
  const uit = {
    ronde: Number.isInteger(w?.ronde) && w.ronde >= -1 && w.ronde < 50 ? w.ronde : (f.ronde = 'Kies een leverronde.', -1),
    wie: WIE.includes(w?.wie) ? w.wie : (f.wie = 'Kies wie de mail krijgt.', 'allebei'),
    soort: SOORTEN.includes(w?.soort) ? w.soort : (f.soort = 'Kies praktisch of nieuws.', 'praktisch'),
    onderwerp: typeof w?.onderwerp === 'string' ? w.onderwerp.trim().replace(/\s+/g, ' ') : '',
    tekst: typeof w?.tekst === 'string' ? w.tekst.replace(/\r\n/g, '\n').trim() : '',
  };
  if (tekstNodig) {
    if (uit.onderwerp.length < 3 || uit.onderwerp.length > 150) f.onderwerp = 'Vul een onderwerp in (maximaal 150 tekens).';
    if (uit.tekst.length < 5 || uit.tekst.length > 10_000) f.tekst = 'Vul je bericht in (maximaal 10.000 tekens).';
  }
  if (Object.keys(f).length) throw new Ongeldig(f);
  return uit;
}

/**
 * Kiest de ontvangers uit de bestellingen. Eén mail per e-mailadres (de laatste bestelling telt).
 * @param bestellingen [{ email, naam, levering, status, mollie_status, aangemaakt, nieuws }] (alle, de functie filtert)
 * @param afgemeld     Set van afgemelde adressen (kleine letters)
 * @returns { ontvangers: [{ email, naam, voornaam }], zonderNieuws: aantal adressen dat geen nieuws krijgt }
 */
export function kiesOntvangers(bestellingen, rondes, { ronde, wie, soort }, afgemeld = new Set()) {
  const per = new Map();
  const lijst = [...bestellingen].sort((a, b) => String(a.aangemaakt).localeCompare(String(b.aangemaakt)));
  for (const b of lijst) {
    if (!['betaald', 'klaargezet'].includes(b.status) || b.mollie_status === 'test') continue;
    if (wie !== 'allebei' && b.levering !== wie) continue;
    if (rondes.length && ronde >= 0 && rondeVan(rondes, b.aangemaakt) !== ronde) continue;
    const email = String(b.email).trim().toLowerCase();
    per.set(email, { email, naam: b.naam, voornaam: voornaam(b.naam), nieuws: !!b.nieuws });
  }
  let zonderNieuws = 0;
  const ontvangers = [];
  for (const o of per.values()) {
    if (soort === 'nieuws' && (!o.nieuws || afgemeld.has(o.email))) { zonderNieuws++; continue; }
    ontvangers.push({ email: o.email, naam: o.naam, voornaam: o.voornaam });
  }
  ontvangers.sort((a, b) => a.naam.localeCompare(b.naam, 'nl'));
  return { ontvangers, zonderNieuws };
}

/** Je tekst als HTML: lege regel = nieuwe alinea, enter = nieuwe regel, links worden klikbaar. */
export function tekstNaarHtml(tekst) {
  return tekst.split(/\n{2,}/).map((alinea) => {
    const html = esc(alinea).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)]/g, (u) => `<a href="${u}" style="color:#141615;font-weight:700">${u}</a>`);
    return `<p>${html.replace(/\n/g, '<br>')}</p>`;
  }).join('\n');
}

/** De mail voor één klant. */
export function klantMail({ onderwerp, tekst, soort }, ontvanger, { bedrijf, afmeldUrl = '', test = false }) {
  const naam = bedrijf?.handelsnaam || 'Dongo Worsten';
  const aanhef = ontvanger.voornaam ? `Dag ${ontvanger.voornaam},` : 'Dag,';
  const voet = [esc(naam), esc(bedrijf?.naam), bedrijf?.adres && esc(bedrijf.adres)].filter(Boolean).join(' · ')
    + (soort === 'nieuws'
      ? `<br>Je krijgt deze mail omdat je bij ons bestelde. <a href="${esc(afmeldUrl)}" style="color:#4A5357">Geen nieuws meer ontvangen</a>`
      : '<br>Je krijgt deze mail omdat je bij ons bestelde.');
  const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(onderwerp)}</title></head>
<body style="margin:0;background:#D9EBF2;font-family:Helvetica,Arial,sans-serif;color:#141615">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border:3px solid #141615;border-radius:16px">
<tr><td style="padding:24px 24px 8px"><div style="font-size:13px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#E95D7C">${esc(naam)}</div></td></tr>
<tr><td style="padding:8px 24px 24px;font-size:16px;line-height:1.55">
${test ? '<p style="background:#FBE3E9;border:2px dashed #E95D7C;border-radius:8px;padding:8px 12px;font-weight:700">TESTMAIL: zo ziet de mail eruit voor je klanten.</p>' : ''}
<p>${esc(aanhef)}</p>
${tekstNaarHtml(tekst)}
</td></tr></table>
<p style="max-width:560px;font-size:12px;color:#4A5357;line-height:1.5;margin:16px auto 0">${voet}</p>
</td></tr></table></body></html>`;
  const tekstversie = [
    ...(test ? ['TESTMAIL: zo ziet de mail eruit voor je klanten.', ''] : []),
    aanhef, '', tekst, '', '--', naam,
    soort === 'nieuws' ? `Geen nieuws meer ontvangen: ${afmeldUrl}` : 'Je krijgt deze mail omdat je bij ons bestelde.',
  ].join('\n');
  return { onderwerp: `${test ? '[TEST] ' : ''}${onderwerp}`, html, tekst: tekstversie };
}

/** Een willekeurige code voor de afmeldlink. */
export function nieuweCode() {
  const b = new Uint8Array(18);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_');
}
