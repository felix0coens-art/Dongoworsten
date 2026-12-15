import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kiesOntvangers, tekstNaarHtml, klantMail, controleerMail, rondeVan, voornaam } from '../src/lib/klantmail.js';
import { controleerKlant } from '../src/lib/bestelling.js';
import { Ongeldig } from '../src/lib/http.js';

const rondes = [{ tot: '2026-12-10' }, { tot: '2026-12-17' }, { tot: '' }];
// aangemaakt is UTC; 2026-12-10 23:30 UTC = 11 december in België
const b = (x) => ({ email: 'an@voorbeeld.be', naam: 'An Peeters', levering: 'leveren', status: 'betaald', mollie_status: 'paid', aangemaakt: '2026-12-12 10:00:00', nieuws: 1, ...x });

test('ronde van een bestelling, in Belgische tijd', () => {
  assert.equal(rondeVan(rondes, '2026-12-10 22:30:00'), 0); // 23:30 in België, nog 10 december
  assert.equal(rondeVan(rondes, '2026-12-10 23:30:00'), 1); // 00:30 in België, al 11 december
  assert.equal(rondeVan(rondes, '2026-12-20 10:00:00'), 2);
});

test('ontvangers: ronde, leveren/afhalen, status en testbestellingen', () => {
  const lijst = [
    b({}),
    b({ email: 'bert@voorbeeld.be', naam: 'Bert', levering: 'afhalen', status: 'klaargezet' }),
    b({ email: 'oud@voorbeeld.be', aangemaakt: '2026-12-01 10:00:00' }),     // andere ronde
    b({ email: 'klaar@voorbeeld.be', status: 'geleverd' }),                 // al geleverd
    b({ email: 'weg@voorbeeld.be', status: 'geannuleerd' }),
    b({ email: 'test@voorbeeld.be', mollie_status: 'test' }),
  ];
  const k = (x) => kiesOntvangers(lijst, rondes, { ronde: 1, wie: 'allebei', soort: 'praktisch', ...x }).ontvangers.map((o) => o.email);
  assert.deepEqual(k({}), ['an@voorbeeld.be', 'bert@voorbeeld.be']);
  assert.deepEqual(k({ wie: 'leveren' }), ['an@voorbeeld.be']);
  assert.deepEqual(k({ wie: 'afhalen' }), ['bert@voorbeeld.be']);
  assert.deepEqual(k({ ronde: 0 }), ['oud@voorbeeld.be']);
});

test('één mail per adres, ook met hoofdletters of twee bestellingen', () => {
  const r = kiesOntvangers([b({}), b({ email: 'AN@voorbeeld.be ', aangemaakt: '2026-12-13 10:00:00', naam: 'An P.' })], rondes, { ronde: 1, wie: 'allebei', soort: 'praktisch' });
  assert.equal(r.ontvangers.length, 1);
  assert.equal(r.ontvangers[0].naam, 'An P.'); // de laatste bestelling telt
});

test('nieuws: niet naar wie weigerde, oud besteld of afgemeld; praktisch wel', () => {
  const lijst = [b({}), b({ email: 'nee@voorbeeld.be', nieuws: 0 }), b({ email: 'af@voorbeeld.be' })];
  const af = new Set(['af@voorbeeld.be']);
  const nieuws = kiesOntvangers(lijst, rondes, { ronde: 1, wie: 'allebei', soort: 'nieuws' }, af);
  assert.deepEqual(nieuws.ontvangers.map((o) => o.email), ['an@voorbeeld.be']);
  assert.equal(nieuws.zonderNieuws, 2);
  assert.equal(kiesOntvangers(lijst, rondes, { ronde: 1, wie: 'allebei', soort: 'praktisch' }, af).ontvangers.length, 3);
});

test('zonder rondes: alle bestellingen die nog niet geleverd zijn', () => {
  assert.equal(kiesOntvangers([b({}), b({ email: 'x@y.be', aangemaakt: '2025-01-01 10:00:00' })], [], { ronde: -1, wie: 'allebei', soort: 'praktisch' }).ontvangers.length, 2);
});

test('tekst wordt veilige HTML met alinea\'s en klikbare links', () => {
  const h = tekstNaarHtml('Hallo <b>daar</b>\nTweede regel\n\nZie https://dongoworsten.be/mandje.');
  assert.ok(h.includes('&lt;b&gt;daar&lt;/b&gt;<br>Tweede regel'));
  assert.ok(h.includes('<a href="https://dongoworsten.be/mandje"'));
  assert.ok(h.includes('</a>.</p>'));
  assert.equal((h.match(/<p>/g) || []).length, 2);
});

test('mail: voornaam, afmeldlink alleen bij nieuws', () => {
  const o = { voornaam: voornaam('An Peeters') };
  const n = klantMail({ onderwerp: 'Nieuwe smaak', tekst: 'Proef!', soort: 'nieuws' }, o, { bedrijf: { handelsnaam: 'Dongo Worsten' }, afmeldUrl: 'https://x/afmelden?c=abc' });
  assert.ok(n.html.includes('Dag An,'));
  assert.ok(n.html.includes('https://x/afmelden?c=abc'));
  assert.ok(n.tekst.includes('Geen nieuws meer ontvangen: https://x/afmelden?c=abc'));
  const p = klantMail({ onderwerp: 'Levering', tekst: 'Donderdag', soort: 'praktisch' }, { voornaam: '' }, { bedrijf: {} });
  assert.ok(p.html.includes('Dag,'));
  assert.ok(!p.html.includes('afmelden'));
  assert.equal(klantMail({ onderwerp: 'X', tekst: 'Y', soort: 'praktisch' }, o, { bedrijf: {}, test: true }).onderwerp, '[TEST] X');
});

test('controle: onderwerp en tekst verplicht om te versturen', () => {
  const v = (w, o) => { try { controleerMail(w, o); } catch (e) { assert.ok(e instanceof Ongeldig); return e.velden; } return null; };
  assert.equal(v({ ronde: 0, wie: 'allebei', soort: 'praktisch' }, { tekstNodig: false }), null);
  const f = v({ ronde: 0, wie: 'iedereen', soort: 'reclame', onderwerp: '', tekst: '' });
  assert.ok(f.wie && f.soort && f.onderwerp && f.tekst);
});

test('afrekenen: vinkje "geen nieuws"', () => {
  const basis = { naam: 'An Peeters', email: 'an@voorbeeld.be', telefoon: '0470 12 34 56', akkoord: true };
  assert.equal(controleerKlant(basis, 'afhalen').geen_nieuws, false);
  assert.equal(controleerKlant({ ...basis, geen_nieuws: true }, 'afhalen').geen_nieuws, true);
});
