import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dagBelgie, komendeRondes, huidigeRonde, datumTekst, bestelPeriode, wanneerVoorWijze } from '../public/js/rondes.js';
import { controleerInstelling } from '../src/lib/validatie.js';

const rondes = [
  { tot: '2026-12-14', leveren: 'ten laatste 20 december', afhalen: '19 december tussen 16u en 19u' },
  { tot: '', leveren: '24 januari 2027', afhalen: '24 januari 2027' },
];

test('Belgische dag: 14 december 23:30 in België is nog de 14de', () => {
  assert.equal(dagBelgie(new Date('2026-12-14T22:30:00Z')), '2026-12-14');
  assert.equal(dagBelgie(new Date('2026-12-14T23:30:00Z')), '2026-12-15');
});

test('juiste ronde voor en na de laatste besteldag', () => {
  assert.equal(huidigeRonde(rondes, new Date('2026-12-06T10:00:00Z')), rondes[0]);
  assert.equal(huidigeRonde(rondes, new Date('2026-12-14T22:59:00Z')), rondes[0]);
  assert.equal(huidigeRonde(rondes, new Date('2026-12-14T23:00:00Z')), rondes[1]);
  assert.equal(komendeRondes(rondes, new Date('2026-12-20T10:00:00Z')).length, 1);
  assert.equal(huidigeRonde([{ tot: '2026-01-01', leveren: 'x', afhalen: '' }], new Date('2026-12-06T10:00:00Z')), null);
});

test('teksten', () => {
  const nu = new Date('2026-12-06T10:00:00Z');
  assert.equal(datumTekst('2026-12-14', nu), '14 december');
  assert.equal(datumTekst('2027-01-24', nu), '24 januari 2027');
  assert.equal(bestelPeriode(rondes, rondes[0], nu), 'Bestel tot en met 14 december');
  assert.equal(bestelPeriode(rondes, rondes[1], nu), 'Bestel vanaf 15 december');
  assert.equal(wanneerVoorWijze(rondes[0], 'afhalen'), '19 december tussen 16u en 19u');
  assert.equal(wanneerVoorWijze(rondes[0], 'leveren'), 'ten laatste 20 december');
});

test('validatie van leverrondes', () => {
  const basis = { leveren_aan: true, leverkost_cent: 950, gratis_vanaf_cent: 7000, minimum_cent: 0, postcodes: [], leveren_info: '', afhalen_aan: true, afhaal_adres: 'Stationsstraat 26 Sijsele', afhaal_info: '' };
  assert.deepEqual(controleerInstelling('levering', { ...basis, rondes }).rondes, rondes);
  assert.deepEqual(controleerInstelling('levering', basis).rondes, []);
  const fout = (r) => { try { controleerInstelling('levering', { ...basis, rondes: r }); return null; } catch (e) { return e.velden?.rondes; } };
  assert.match(fout([{ tot: '', leveren: 'a', afhalen: '' }, { tot: '2026-12-14', leveren: 'b', afhalen: '' }]), /laatste ronde/);
  assert.match(fout([{ tot: '2026-12-14', leveren: 'a', afhalen: '' }, { tot: '2026-12-10', leveren: 'b', afhalen: '' }]), /na die van de vorige/);
  assert.match(fout([{ tot: '14/12', leveren: 'a', afhalen: '' }]), /ongeldige datum/);
  assert.match(fout([{ tot: '2026-12-14', leveren: '', afhalen: '' }]), /vul in/);
});
