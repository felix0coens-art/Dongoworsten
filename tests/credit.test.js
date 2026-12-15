import { test } from 'node:test';
import assert from 'node:assert/strict';
import { berekenAanpassing, creditGegevens } from '../src/lib/credit.js';
import { factuurPdf, facturenCsv, creditAlsRij } from '../src/lib/factuur.js';
import { mailCreditnota } from '../src/lib/mail.js';
import { Ongeldig } from '../src/lib/http.js';

const regels = () => [
  { id: 1, product_id: 10, naam: 'Naturel', eenheid: '2 worsten', prijs_cent: 500, aantal: 2, terug: 0 },
  { id: 2, product_id: 11, naam: 'Venkel', eenheid: '2 worsten', prijs_cent: 550, aantal: 3, terug: 0 },
];
// 2 × 5,00 + 3 × 5,50 = 26,50; leverkost 6,50
const best = (extra = {}) => ({ subtotaal_cent: 2650, korting_cent: 0, leverkost_cent: 650, levering: 'leveren', worsten_terug_cent: 0, leverkost_terug: 0, totaal_cent: 3300, ...extra });
const fout = (fn) => { try { fn(); } catch (e) { assert.ok(e instanceof Ongeldig); return e.velden; } assert.fail('geen fout'); };

test('pakken terugnemen zonder korting', () => {
  const a = berekenAanpassing(best(), regels(), { soort: 'retour', terug: { 2: 1 } });
  assert.equal(a.waarde_cent, 550);
  assert.equal(a.korting_cent, 0);
  assert.equal(a.totaal_cent, 550);
  assert.equal(a.leverkost_cent, 0);
  assert.deepEqual(a.terug.map((r) => [r.id, r.aantal]), [[2, 1]]);
});

test('terugnemen: niet meer dan er over is, en minstens één', () => {
  assert.ok(fout(() => berekenAanpassing(best(), regels(), { soort: 'retour', terug: { 1: 3 } })).terug);
  const r = regels(); r[0].terug = 2;
  assert.ok(fout(() => berekenAanpassing(best(), r, { soort: 'retour', terug: { 1: 1 } })).terug);
  assert.ok(fout(() => berekenAanpassing(best(), regels(), { soort: 'retour', terug: {} })).terug);
  assert.ok(fout(() => berekenAanpassing(best(), regels(), { soort: 'retour', terug: { 1: 1.5 } })).terug);
  assert.ok(fout(() => berekenAanpassing(best(), regels(), { soort: 'iets' })).soort);
});

test('met 10 % korting gaat er evenredig minder terug, en nooit meer dan betaald', () => {
  const b = best({ korting_cent: 265, totaal_cent: 3035 }); // 26,50 - 2,65 + 6,50
  const a = berekenAanpassing(b, regels(), { soort: 'retour', terug: { 1: 1 } });
  assert.equal(a.waarde_cent, 500);
  assert.equal(a.korting_cent, 50);
  assert.equal(a.totaal_cent, 450);
  // Stap voor stap alles terugnemen = precies wat voor de worsten betaald werd.
  const r = regels(); let terug = 0; let bb = { ...b };
  for (const [id, n] of [[1, 1], [2, 1], [1, 1], [2, 2]]) {
    const x = berekenAanpassing(bb, r, { soort: 'retour', terug: { [id]: n } });
    terug += x.worsten_cent; bb = { ...bb, worsten_terug_cent: bb.worsten_terug_cent + x.worsten_cent };
    r.find((y) => y.id === id).terug += n;
  }
  assert.equal(terug, 2650 - 265);
});

test('leveren wordt afhalen: leverkost terug, maar één keer', () => {
  const a = berekenAanpassing(best(), regels(), { soort: 'afhalen' });
  assert.equal(a.totaal_cent, 650);
  assert.equal(a.terug.length, 0);
  assert.equal(berekenAanpassing(best({ leverkost_terug: 1 }), regels(), { soort: 'afhalen' }).totaal_cent, 0);
  assert.ok(fout(() => berekenAanpassing(best({ levering: 'afhalen' }), regels(), { soort: 'afhalen' })).soort);
});

test('annuleren geeft alles terug wat nog niet terug is', () => {
  const b = best({ korting_cent: 265 });
  assert.equal(berekenAanpassing(b, regels(), { soort: 'annuleren' }).totaal_cent, 2650 - 265 + 650);
  const r = regels(); r[0].terug = 1;
  const na = berekenAanpassing({ ...b, worsten_terug_cent: 450, leverkost_terug: 1 }, r, { soort: 'annuleren' });
  assert.equal(na.totaal_cent, 2650 - 265 - 450);
  assert.deepEqual(na.terug.map((x) => [x.id, x.aantal]), [[1, 1], [2, 3]]);
});

test('gratis bestelling: niets terug te storten', () => {
  const b = best({ korting_cent: 2650, leverkost_cent: 0, levering: 'afhalen', totaal_cent: 0 });
  assert.equal(berekenAanpassing(b, regels(), { soort: 'retour', terug: { 1: 1 } }).totaal_cent, 0);
  assert.equal(berekenAanpassing(b, regels(), { soort: 'annuleren' }).totaal_cent, 0);
});

const factuur = { id: 1, nummer: 'W2026-0007', datum: '2026-12-10', reeks: 'W', b2b: 1, btw_procent: 6,
  gegevens: JSON.stringify({ verkoper: { naam: 'Dongo Worsten', adres: 'Bruggesteenweg 14, 8340 Damme', btw: 'BE 1042.302.513' }, klant: { naam: 'Slagerij Peeters', btw: 'BE 1042.302.513', adres: ['Markt 2', '8000 Brugge'] } }) };

test('creditnota: PDF, export met minteken en mail', async () => {
  const b = { ...best({ korting_cent: 265 }), nummer: 'DW-2026-0030', naam: 'An Peeters', email: 'an@voorbeeld.be', kortingscode: 'KERST10', bedrijf_naam: 'Slagerij Peeters' };
  const a = berekenAanpassing(b, regels(), { soort: 'retour', terug: { 1: 1 } });
  const g = creditGegevens(factuur, b, a, 'Pak beschadigd');
  assert.equal(g.factuur_nummer, 'W2026-0007');
  assert.equal(g.korting_cent, 50);
  const cn = { id: 5, nummer: 'C2026-0001', reeks: 'C', datum: '2026-12-15', b2b: 1, maatstaf_cent: 425, btw_cent: 25, totaal_cent: 450, btw_procent: 6, gegevens: JSON.stringify(g) };
  const pdf = await factuurPdf(cn);
  assert.equal(String.fromCharCode(...pdf.slice(0, 5)), '%PDF-');
  const csv = facturenCsv([creditAlsRij(cn)]);
  assert.match(csv, /C2026-0001;15\/12\/2026;DW-2026-0030;Slagerij Peeters;BE 1042\.302\.513;ja;-4,25;6;-0,25;-4,50;nee/);
  const m = mailCreditnota(b, cn, { bedrijf: {} }, 'https://x');
  assert.match(m.onderwerp, /Creditnota C2026-0001/);
  assert.match(m.tekst, /€ 4,50 terug/);
  assert.match(m.tekst, /1 × Naturel gaat terug/);
});
