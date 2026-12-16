// Mails na een betaalde bestelling: een bevestiging naar de klant en een melding naar de winkel.
// Verstuurd via Resend (RESEND_API_KEY als geheim in Cloudflare). Zonder sleutel wordt er niets verstuurd.
// RESEND_API_BASE is alleen voor lokaal testen met de nagebootste dienst en werkt niet buiten localhost.
import { leesInstellingen } from './db.js';
import { factuurPdf } from './factuur.js';
import { wanneerVoorWijze, besteldag, rondeVoorDag } from '../../public/js/rondes.js';

/** Wanneer deze bestelling geleverd/afgehaald wordt, volgens de leverronde op het moment van bestellen. */
/** Lever- of afhaalmoment van de ronde waarin de bestelling valt (gekozen ronde, anders de besteldag). */
export function momentVan(b, levering) {
  const rondes = Array.isArray(levering?.rondes) ? levering.rondes : [];
  return wanneerVoorWijze(rondes[rondeVoorDag(rondes, besteldag(b))] || null, b.levering);
}

// PDF (Uint8Array) naar base64 voor een bijlage, in stukken om grote bestanden aan te kunnen.
function base64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const euro = (cent) => '€ ' + (cent / 100).toFixed(2).replace('.', ',');

function basis(env, eigenUrl) {
  const lokaal = ['localhost', '127.0.0.1'].includes(new URL(eigenUrl).hostname);
  return lokaal && env.RESEND_API_BASE ? env.RESEND_API_BASE : 'https://api.resend.com';
}

async function verstuur(env, eigenUrl, { naar, onderwerp, html, tekst, antwoordAan, sleutel, bijlagen }) {
  const res = await fetch(`${basis(env, eigenUrl)}/emails`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.RESEND_API_KEY}`,
      'content-type': 'application/json',
      // Zelfde sleutel = Resend verstuurt deze mail maar één keer, ook bij een tweede poging.
      'idempotency-key': sleutel,
    },
    body: JSON.stringify({
      from: env.MAIL_VAN || 'Dongo Worsten <bestellingen@dongoworsten.be>',
      to: [naar],
      subject: onderwerp,
      html,
      text: tekst,
      ...(antwoordAan ? { reply_to: antwoordAan } : {}),
      ...(bijlagen?.length ? { attachments: bijlagen } : {}),
    }),
  });
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(`Resend ${res.status}: ${d.message || d.name || 'onbekende fout'}`);
  }
}

// ---------- inhoud ----------

function regelsTabel(b, regels) {
  const rij = (links, rechts, vet = false) =>
    `<tr><td style="padding:6px 0;${vet ? 'font-weight:700;font-size:18px;border-top:2px solid #141615;' : ''}">${links}</td><td style="padding:6px 0;text-align:right;white-space:nowrap;${vet ? 'font-weight:700;font-size:18px;border-top:2px solid #141615;' : ''}">${rechts}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:15px">
    ${regels.map((r) => rij(`${esc(r.aantal)} × ${esc(r.naam)}${r.eenheid ? `<br><span style="color:#4A5357;font-size:13px">${esc(r.eenheid)}</span>` : ''}`, euro(r.prijs_cent * r.aantal))).join('')}
    ${b.korting_cent ? rij(`Korting${b.kortingscode ? ` (${esc(b.kortingscode)})` : ''}`, `− ${euro(b.korting_cent)}`) : ''}
    ${rij(b.levering === 'afhalen' ? 'Afhalen' : `Levering${b.kortingscode && !b.korting_cent && !b.leverkost_cent ? ` (${esc(b.kortingscode)})` : ''}`, b.leverkost_cent ? euro(b.leverkost_cent) : 'gratis')}
    ${rij('Totaal (incl. btw)', euro(b.totaal_cent), true)}
  </table>`;
}

function regelsTekst(b, regels) {
  return [
    ...regels.map((r) => `${r.aantal} x ${r.naam}${r.eenheid ? ` (${r.eenheid})` : ''}: ${euro(r.prijs_cent * r.aantal)}`),
    ...(b.korting_cent ? [`Korting${b.kortingscode ? ` (${b.kortingscode})` : ''}: - ${euro(b.korting_cent)}`] : []),
    `${b.levering === 'afhalen' ? 'Afhalen' : `Levering${b.kortingscode && !b.korting_cent && !b.leverkost_cent ? ` (${b.kortingscode})` : ''}`}: ${b.leverkost_cent ? euro(b.leverkost_cent) : 'gratis'}`,
    `Totaal (incl. btw): ${euro(b.totaal_cent)}`,
  ].join('\n');
}

function omhulsel(titel, inhoud, voet) {
  return `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(titel)}</title></head>
<body style="margin:0;background:#D9EBF2;font-family:Helvetica,Arial,sans-serif;color:#141615">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border:3px solid #141615;border-radius:16px">
<tr><td style="padding:24px 24px 8px"><div style="font-size:13px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#E95D7C">Dongo Worsten</div>
<h1 style="margin:8px 0 0;font-size:26px;line-height:1.15">${esc(titel)}</h1></td></tr>
<tr><td style="padding:8px 24px 24px;font-size:15px;line-height:1.55">${inhoud}</td></tr>
</table>
<p style="max-width:560px;font-size:12px;color:#4A5357;line-height:1.5;margin:16px auto 0">${voet}</p>
</td></tr></table></body></html>`;
}

function factuurLink(b, siteUrl) {
  return `${siteUrl}/api/factuur?b=${encodeURIComponent(b.nummer)}&c=${encodeURIComponent(b.toegangscode || '')}`;
}
function factuurAlinea(b, siteUrl, factuur) {
  if (!factuur) return '';
  if (b.bedrijf_naam) return `<p>Je factuur ${esc(factuur.nummer)} op naam van ${esc(b.bedrijf_naam)} zit als PDF in de bijlage. De elektronische factuur ontvang je ook via Peppol.</p>`;
  return `<p>Je factuur ${esc(factuur.nummer)} zit als PDF in de bijlage. Je kunt ze ook <a href="${factuurLink(b, siteUrl)}" style="color:#141615;font-weight:700">hier downloaden</a>.</p>`;
}
function factuurTekst(b, siteUrl, factuur) {
  if (!factuur) return '';
  return b.bedrijf_naam ? `Je factuur ${factuur.nummer} op naam van ${b.bedrijf_naam} zit als PDF in de bijlage. De elektronische factuur ontvang je ook via Peppol.` : `Je factuur ${factuur.nummer} zit als PDF in de bijlage. Downloaden kan ook: ${factuurLink(b, siteUrl)}`;
}

const TEST_BANNER = '<p style="background:#FBE3E9;border:2px dashed #E95D7C;border-radius:8px;padding:8px 12px;font-weight:700">TESTBESTELLING: er werd niets betaald en er wordt niets geleverd.</p>';

export function mailKlant(b, regels, { bedrijf, levering }, siteUrl, factuur = null) {
  const voornaam = String(b.naam).split(' ')[0];
  const moment = momentVan(b, levering);
  const test = b.mollie_status === 'test';
  const intro = test ? 'Je testbestelling is ontvangen.' : b.mollie_status === 'handmatig' ? 'Je bestelling is genoteerd.' : 'Je betaling is gelukt.';
  const plaats = b.levering === 'afhalen'
    ? `<p><strong>Afhalen</strong><br>${esc(levering?.afhaal_adres)}${levering?.afhaal_info ? `<br>${esc(levering.afhaal_info)}` : ''}</p>`
    : `<p><strong>Leveren aan</strong><br>${esc(b.naam)}<br>${esc(b.adres_straat)}<br>${esc(b.adres_postcode)} ${esc(b.adres_gemeente)}</p>`;
  const contact = [bedrijf?.email, bedrijf?.telefoon].filter(Boolean).map(esc).join(' · ');
  const voet = [
    esc(bedrijf?.handelsnaam || 'Dongo Worsten'), esc(bedrijf?.naam), bedrijf?.ondernemingsnummer && `ondernemingsnummer ${esc(bedrijf.ondernemingsnummer)}`, bedrijf?.adres && esc(bedrijf.adres),
  ].filter(Boolean).join(' · ') + `<br>Bederfelijke voeding: geen herroepingsrecht. <a href="${siteUrl}/voorwaarden" style="color:#4A5357">Algemene voorwaarden</a>`;

  const html = omhulsel(`Bedankt, ${voornaam}!`, `
    ${test ? TEST_BANNER : ''}
    <p>${intro} Dit is je bestelling <strong>${esc(b.nummer)}</strong>:</p>
    ${regelsTabel(b, regels)}
    ${plaats}
    ${moment ? `<p><strong>${b.levering === 'afhalen' ? 'Afhalen' : 'Levering'}:</strong> ${esc(moment)}</p>` : ''}
    <p>${b.levering === 'afhalen' ? (moment ? 'Kom je worsten dan afhalen. Past het niet? Laat het ons weten.' : 'We nemen contact met je op om een afhaalmoment af te spreken.') : `${moment ? 'Je krijgt nog een bericht met het precieze levermoment.' : 'We nemen contact met je op om een levermoment af te spreken.'} Je worsten komen diepgevroren aan: leg ze meteen in de diepvriezer.`}</p>
    ${factuurAlinea(b, siteUrl, factuur)}
    <p>Vragen? Antwoord gewoon op deze mail${contact ? ` of contacteer ons via ${contact}` : ''}.</p>`, voet);

  const tekst = [
    ...(test ? ['TESTBESTELLING: er werd niets betaald en er wordt niets geleverd.', ''] : []),
    `Bedankt, ${voornaam}!`, '', `${intro} Dit is je bestelling ${b.nummer}:`, '', regelsTekst(b, regels), '',
    b.levering === 'afhalen' ? `Afhalen: ${levering?.afhaal_adres || ''}` : `Leveren aan: ${b.adres_straat}, ${b.adres_postcode} ${b.adres_gemeente}`,
    moment ? `${b.levering === 'afhalen' ? 'Afhalen' : 'Levering'}: ${moment}` : '',
    '', b.levering === 'afhalen' ? (moment ? 'Kom je worsten dan afhalen.' : 'We nemen contact met je op om een afhaalmoment af te spreken.') : `${moment ? 'Je krijgt nog een bericht met het precieze levermoment.' : 'We nemen contact met je op om een levermoment af te spreken.'} Je worsten komen diepgevroren aan.`,
    '', factuurTekst(b, siteUrl, factuur), '', 'Vragen? Antwoord gewoon op deze mail.', '', 'Dongo Worsten', `${siteUrl}/voorwaarden`,
  ].join('\n');
  return { onderwerp: `${test ? '[TEST] ' : ''}Bedankt voor je bestelling ${b.nummer}`, html, tekst };
}

export function mailWinkel(b, regels, siteUrl, factuur = null, levering = null) {
  const moment = momentVan(b, levering);
  const link = `${siteUrl}/beheer/#bestelling/${b.id}`;
  const test = b.mollie_status === 'test';
  const html = omhulsel(`Nieuwe bestelling ${b.nummer}`, `
    ${test ? TEST_BANNER : ''}
    <p><strong>${esc(b.naam)}</strong><br><a href="mailto:${esc(b.email)}">${esc(b.email)}</a><br><a href="tel:${esc(String(b.telefoon).replace(/[^0-9+]/g, ''))}">${esc(b.telefoon)}</a></p>
    ${b.bedrijf_naam ? `<p style="background:#D9EBF2;padding:8px 12px;border-radius:8px"><strong>Bestelling van een bedrijf:</strong> ${esc(b.bedrijf_naam)}, btw ${esc(b.bedrijf_btw)}.<br>Factuur ${esc(factuur?.nummer || '')} zit in de bijlage: importeer de PDF in Accountable (Omzet → Factuur importeren) en verstuur ze via Peppol. Vink daarna in het beheer "via Peppol verstuurd" aan.</p>` : ''}
    <p><strong>${b.levering === 'afhalen' ? 'Komt afhalen' : 'Leveren aan'}</strong>${b.levering === 'leveren' ? `<br>${esc(b.adres_straat)}<br>${esc(b.adres_postcode)} ${esc(b.adres_gemeente)}` : ''}${moment ? `<br>Wanneer: ${esc(moment)}` : ''}</p>
    ${b.opmerking ? `<p><strong>Opmerking</strong><br>${esc(b.opmerking)}</p>` : ''}
    ${regelsTabel(b, regels)}
    ${b.notitie ? `<p style="background:#FBE3E9;padding:8px 12px;border-radius:8px"><strong>Let op:</strong> ${esc(b.notitie)}</p>` : ''}
    <p><a href="${link}" style="display:inline-block;background:#E95D7C;color:#141615;font-weight:700;text-decoration:none;padding:10px 20px;border:2px solid #141615;border-radius:999px">Open in het beheer</a></p>`,
    'Deze melding komt van de webwinkel van Dongo Worsten.');
  const tekst = [
    `Nieuwe bestelling ${b.nummer}`, '', b.naam, b.email, b.telefoon, '',
    b.levering === 'afhalen' ? 'Komt afhalen' : `Leveren aan: ${b.adres_straat}, ${b.adres_postcode} ${b.adres_gemeente}`,
    moment ? `Wanneer: ${moment}` : '',
    b.opmerking ? `\nOpmerking: ${b.opmerking}` : '', '', regelsTekst(b, regels), b.notitie ? `\nLet op: ${b.notitie}` : '', '', link,
  ].join('\n');
  return { onderwerp: `${test ? '[TEST] ' : ''}Nieuwe bestelling ${b.nummer} – ${b.naam} – ${euro(b.totaal_cent)}`, html, tekst };
}

/**
 * Verstuurt beide mails voor een betaalde bestelling, maar één keer (kolom mails_verstuurd).
 * Lukt het niet, dan blijft de vlag op 0 en probeert de volgende melding van Mollie het opnieuw.
 */
export async function verstuurBestelmails(env, eigenUrl, b, siteUrl) {
  if (!env.RESEND_API_KEY) { console.log('Geen RESEND_API_KEY: geen mails verstuurd voor', b.nummer); return false; }
  if (!['betaald', 'klaargezet', 'geleverd'].includes(b.status) || b.mails_verstuurd) return false;

  const { results: regels } = await env.DB.prepare('SELECT naam, eenheid, prijs_cent, aantal FROM bestelregels WHERE bestelling_id = ?').bind(b.id).all();
  const inst = await leesInstellingen(env.DB, ['bedrijf', 'levering']);
  const winkelAdres = inst.bedrijf?.email;
  const factuur = await env.DB.prepare('SELECT * FROM facturen WHERE bestelling_id = ?').bind(b.id).first();
  const pdf = factuur ? [{ filename: `factuur-${factuur.nummer}.pdf`, content: base64(await factuurPdf(factuur)) }] : [];

  const klant = mailKlant(b, regels, inst, siteUrl, factuur);
  // Iedereen krijgt de factuur als PDF in de bijlage; bedrijven ontvangen ze daarnaast via Peppol.
  await verstuur(env, eigenUrl, { naar: b.email, ...klant, antwoordAan: winkelAdres, sleutel: `bestelling-${b.id}-klant`, bijlagen: pdf });
  // Een handmatige bestelling gaf de winkel zelf in: geen melding naar de winkel.
  if (winkelAdres && b.mollie_status !== 'handmatig') {
    const winkel = mailWinkel(b, regels, siteUrl, factuur, inst.levering);
    await verstuur(env, eigenUrl, { naar: winkelAdres, ...winkel, antwoordAan: b.email, sleutel: `bestelling-${b.id}-winkel`, bijlagen: pdf });
  }
  await env.DB.prepare('UPDATE bestellingen SET mails_verstuurd = 1 WHERE id = ?').bind(b.id).run();
  return true;
}

// ---------- creditnota ----------

export function mailCreditnota(b, cn, { bedrijf }, siteUrl) {
  const voornaam = String(b.naam).split(' ')[0];
  const g = JSON.parse(cn.gegevens);
  const test = cn.reeks === 'TESTC';
  const wat = g.aanpassing === 'annuleren' ? 'Je bestelling is geannuleerd.'
    : g.aanpassing === 'afhalen' ? 'Je bestelling wordt afgehaald in plaats van geleverd, dus de leverkost betalen we terug.'
    : `We hebben je bestelling aangepast: ${g.regels.map((r) => `${r.aantal} × ${r.naam}`).join(', ')} ${g.regels.reduce((s, r) => s + r.aantal, 0) === 1 ? 'gaat' : 'gaan'} terug.`;
  const peppol = b.bedrijf_naam ? ' De elektronische creditnota ontvang je ook via Peppol.' : '';
  const contact = [bedrijf?.email, bedrijf?.telefoon].filter(Boolean).map(esc).join(' · ');
  const html = omhulsel(`Creditnota voor ${b.nummer}`, `
    ${test ? TEST_BANNER : ''}
    <p>Dag ${esc(voornaam)},</p>
    <p>${esc(wat)}${g.reden ? `<br>Reden: ${esc(g.reden)}` : ''}</p>
    <p>We storten <strong>${euro(cn.totaal_cent)}</strong> terug op de rekening waarmee je betaald hebt. Dat kan een paar werkdagen duren.</p>
    <p>De creditnota ${esc(cn.nummer)} zit als PDF in de bijlage.${peppol}</p>
    <p>Vragen? Antwoord gewoon op deze mail${contact ? ` of contacteer ons via ${contact}` : ''}.</p>`,
    esc(bedrijf?.handelsnaam || 'Dongo Worsten'));
  const tekst = [
    ...(test ? ['TESTBESTELLING: er werd niets betaald en er wordt niets teruggestort.', ''] : []),
    `Dag ${voornaam},`, '', wat, g.reden ? `Reden: ${g.reden}` : '', '',
    `We storten ${euro(cn.totaal_cent)} terug op de rekening waarmee je betaald hebt. Dat kan een paar werkdagen duren.`, '',
    `De creditnota ${cn.nummer} zit als PDF in de bijlage.${peppol}`, '', 'Vragen? Antwoord gewoon op deze mail.', '', 'Dongo Worsten',
  ].join('\n');
  return { onderwerp: `${test ? '[TEST] ' : ''}Creditnota ${cn.nummer} voor je bestelling ${b.nummer}`, html, tekst };
}

/** Mailt de creditnota (PDF in de bijlage) naar de klant. Geeft true als ze verstuurd is. */
export async function verstuurCreditnota(env, eigenUrl, b, cn, siteUrl) {
  if (!env.RESEND_API_KEY) { console.log('Geen RESEND_API_KEY: creditnota niet gemaild', cn.nummer); return false; }
  const inst = await leesInstellingen(env.DB, ['bedrijf']);
  const mail = mailCreditnota(b, cn, inst, siteUrl);
  const pdf = [{ filename: `creditnota-${cn.nummer}.pdf`, content: base64(await factuurPdf(cn)) }];
  await verstuur(env, eigenUrl, { naar: b.email, ...mail, antwoordAan: inst.bedrijf?.email, sleutel: `creditnota-${cn.id}`, bijlagen: pdf });
  await env.DB.prepare('UPDATE creditnotas SET gemaild = 1 WHERE id = ?').bind(cn.id).run();
  return true;
}

// ---------- klanten mailen (pakketten) ----------

/**
 * Verstuurt tot 100 mails in één keer via Resend (batch). Elke mail heeft één ontvanger.
 * @param mails [{ naar, onderwerp, html, tekst, antwoordAan, headers }]
 * @param sleutel idempotentiesleutel: hetzelfde pakket wordt bij een tweede poging niet opnieuw verstuurd
 */
export async function verstuurPakket(env, eigenUrl, mails, sleutel) {
  if (!env.RESEND_API_KEY) throw new Error('Mailen is nog niet ingesteld (RESEND_API_KEY ontbreekt).');
  const res = await fetch(`${basis(env, eigenUrl)}/emails/batch`, {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json', 'idempotency-key': sleutel },
    body: JSON.stringify(mails.map((m) => ({
      from: env.MAIL_VAN || 'Dongo Worsten <bestellingen@dongoworsten.be>',
      to: [m.naar], subject: m.onderwerp, html: m.html, text: m.tekst,
      ...(m.antwoordAan ? { reply_to: m.antwoordAan } : {}),
      ...(m.headers ? { headers: m.headers } : {}),
    }))),
  });
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(`Resend ${res.status}: ${d.message || d.name || 'onbekende fout'}`);
  }
}

// ---------- bestelling naar een andere leverronde ----------

export function mailVerschoven(b, { bedrijf, levering }) {
  const voornaam = String(b.naam).split(' ')[0];
  const moment = momentVan(b, levering);
  const afhalen = b.levering === 'afhalen';
  const zin = moment
    ? (afhalen
      ? `Je kunt je bestelling ${esc(b.nummer)} op een nieuw moment afhalen: <strong>${esc(moment)}</strong>.`
      : `We leveren je bestelling ${esc(b.nummer)} op een nieuw moment: <strong>${esc(moment)}</strong>.`)
    : `Het ${afhalen ? 'afhaalmoment' : 'levermoment'} van je bestelling ${esc(b.nummer)} is veranderd. We nemen contact met je op om het af te spreken.`;
  const zinTekst = zin.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
  const contact = [bedrijf?.email, bedrijf?.telefoon].filter(Boolean).map(esc).join(' · ');
  const html = omhulsel(`Nieuw ${afhalen ? 'afhaalmoment' : 'levermoment'}`, `
    <p>Dag ${esc(voornaam)},</p>
    <p>${zin}</p>
    ${afhalen ? `<p><strong>Waar:</strong> ${esc(levering?.afhaal_adres)}</p>` : ''}
    <p>Past het niet? Antwoord gewoon op deze mail${contact ? ` of contacteer ons via ${contact}` : ''}.</p>`,
    esc(bedrijf?.handelsnaam || 'Dongo Worsten'));
  const tekst = [`Dag ${voornaam},`, '', zinTekst, afhalen ? `Waar: ${levering?.afhaal_adres || ''}` : '', '', 'Past het niet? Antwoord gewoon op deze mail.', '', 'Dongo Worsten'].join('\n');
  return { onderwerp: `Nieuw ${afhalen ? 'afhaalmoment' : 'levermoment'} voor je bestelling ${b.nummer}`, html, tekst };
}

export async function verstuurVerschoven(env, eigenUrl, b) {
  if (!env.RESEND_API_KEY) { console.log('Geen RESEND_API_KEY: geen mail over de nieuwe ronde voor', b.nummer); return false; }
  const inst = await leesInstellingen(env.DB, ['bedrijf', 'levering']);
  await verstuur(env, eigenUrl, { naar: b.email, ...mailVerschoven(b, inst), antwoordAan: inst.bedrijf?.email, sleutel: `ronde-${b.id}-${b.ronde_dag}` });
  return true;
}
