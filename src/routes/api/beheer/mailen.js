// Klanten mailen per leverronde. GET: rondes, logboek en afmeldingen. POST: ontvangers bekijken, testmail of versturen.
import { json, fout, leesJson, veilig, Ongeldig } from '../../../lib/http.js';
import { leesInstellingen } from '../../../lib/db.js';
import { kiesOntvangers, controleerMail, klantMail, rondeNaam, nieuweCode, PER_PAKKET } from '../../../lib/klantmail.js';
import { verstuurPakket } from '../../../lib/mail.js';

async function ontvangersVoor(env, keuze) {
  const { levering } = await leesInstellingen(env.DB, ['levering']);
  const rondes = Array.isArray(levering?.rondes) ? levering.rondes : [];
  const [{ results: bestellingen }, { results: af }] = await Promise.all([
    env.DB.prepare(`SELECT email, naam, levering, status, mollie_status, aangemaakt, ronde_dag, nieuws FROM bestellingen
                    WHERE status IN ('betaald','klaargezet') AND COALESCE(mollie_status, '') != 'test'`).all(),
    env.DB.prepare('SELECT email FROM nieuwsadressen WHERE afgemeld_op IS NOT NULL').all(),
  ]);
  const uit = kiesOntvangers(bestellingen, rondes, keuze, new Set(af.map((a) => a.email)));
  return { ...uit, rondes, rondeTekst: rondes.length && keuze.ronde >= 0 ? rondeNaam(rondes, keuze.ronde) : 'Alle bestellingen' };
}

export const onRequestGet = ({ env }) =>
  veilig(async () => {
    const { levering } = await leesInstellingen(env.DB, ['levering']);
    const rondes = Array.isArray(levering?.rondes) ? levering.rondes : [];
    const [{ results: log }, af] = await Promise.all([
      env.DB.prepare('SELECT id, soort, ronde, wie, onderwerp, ontvangers, status, fout, aangemaakt FROM klantmails ORDER BY id DESC LIMIT 50').all(),
      env.DB.prepare('SELECT COUNT(*) AS n FROM nieuwsadressen WHERE afgemeld_op IS NOT NULL').first(),
    ]);
    return json({ rondes: rondes.map((r, i) => ({ index: i, naam: rondeNaam(rondes, i), tot: r.tot })), logboek: log, afgemeld: af?.n ?? 0, per_pakket: PER_PAKKET });
  });

export const onRequestPost = ({ request, env }) =>
  veilig(async () => {
    const w = await leesJson(request, 50_000);
    const actie = w.actie;
    if (!['ontvangers', 'test', 'versturen'].includes(actie)) throw new Ongeldig({ _: 'Onbekende actie.' });
    const keuze = controleerMail(w, { tekstNodig: actie !== 'ontvangers' });
    const { ontvangers, zonderNieuws, rondeTekst } = await ontvangersVoor(env, keuze);
    if (actie === 'ontvangers') return json({ ontvangers, zonder_nieuws: zonderNieuws, ronde: rondeTekst });

    const { bedrijf } = await leesInstellingen(env.DB, ['bedrijf']);
    const site = (env.SITE_URL || new URL(request.url).origin).replace(/\/$/, '');

    if (actie === 'test') {
      if (!bedrijf?.email) return fout(400, 'Vul eerst het e-mailadres van de winkel in bij Onderneming. Daar komt de testmail op toe.');
      const voorbeeld = ontvangers[0] || { voornaam: 'An' };
      const m = klantMail(keuze, voorbeeld, { bedrijf, afmeldUrl: `${site}/afmelden?c=voorbeeld`, test: true });
      await verstuurPakket(env, request.url, [{ naar: bedrijf.email, ...m }], `testmail-${crypto.randomUUID()}`);
      return json({ ok: true, naar: bedrijf.email });
    }

    // Versturen: alleen als het aantal klopt met wat het beheer toonde (anders is er intussen iets veranderd).
    if (!ontvangers.length) return fout(400, 'Er zijn geen klanten om te mailen met deze keuze.');
    if (w.aantal !== ontvangers.length) return fout(409, `Het aantal klanten is intussen veranderd (nu ${ontvangers.length}). Kijk de lijst opnieuw na.`);

    // Afmeldcodes voor nieuws: één per adres, blijft altijd dezelfde.
    let codes = new Map();
    if (keuze.soort === 'nieuws') {
      await env.DB.batch(ontvangers.map((o) => env.DB.prepare('INSERT OR IGNORE INTO nieuwsadressen (email, code) VALUES (?, ?)').bind(o.email, nieuweCode())));
      const { results } = await env.DB.prepare(`SELECT email, code FROM nieuwsadressen WHERE email IN (${ontvangers.map(() => '?').join(',')})`).bind(...ontvangers.map((o) => o.email)).all();
      codes = new Map(results.map((r) => [r.email, r.code]));
    }

    const log = await env.DB.prepare('INSERT INTO klantmails (soort, ronde, wie, onderwerp, tekst, ontvangers) VALUES (?, ?, ?, ?, ?, ?) RETURNING id')
      .bind(keuze.soort, rondeTekst, keuze.wie, keuze.onderwerp, keuze.tekst, ontvangers.length).first();
    const mails = ontvangers.map((o) => {
      const afmeldUrl = keuze.soort === 'nieuws' ? `${site}/afmelden?c=${encodeURIComponent(codes.get(o.email))}` : '';
      const m = klantMail(keuze, o, { bedrijf, afmeldUrl });
      return {
        naar: o.email, ...m, antwoordAan: bedrijf?.email || undefined,
        // Afmelden met één klik vanuit Gmail en andere mailprogramma's.
        headers: afmeldUrl ? { 'List-Unsubscribe': `<${site}/api/afmelden?c=${encodeURIComponent(codes.get(o.email))}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : undefined,
      };
    });
    let verstuurd = 0;
    try {
      for (let i = 0; i < mails.length; i += PER_PAKKET) {
        await verstuurPakket(env, request.url, mails.slice(i, i + PER_PAKKET), `klantmail-${log.id}-${i / PER_PAKKET}`);
        verstuurd += Math.min(PER_PAKKET, mails.length - i);
      }
    } catch (e) {
      console.error('Klantmail mislukt:', e.message);
      await env.DB.prepare("UPDATE klantmails SET status = 'mislukt', fout = ?, ontvangers = ? WHERE id = ?").bind(e.message.slice(0, 300), verstuurd, log.id).run();
      return fout(502, `Versturen mislukt na ${verstuurd} van de ${mails.length} mails. ${e.message.includes('429') || /limit/i.test(e.message) ? 'De daglimiet van de maildienst is waarschijnlijk bereikt.' : 'Probeer het later opnieuw.'}`);
    }
    await env.DB.prepare("UPDATE klantmails SET status = 'verstuurd' WHERE id = ?").bind(log.id).run();
    return json({ ok: true, verstuurd });
  });
