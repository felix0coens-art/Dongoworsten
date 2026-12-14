import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rekenMandje } from '../src/lib/bestelling.js';
import { normaliseerCode, codeProbleem } from '../src/lib/korting.js';
import { controleerKortingscode, controleerInstelling } from '../src/lib/validatie.js';
import { Ongeldig } from '../src/lib/http.js';

const instelling = { leveren_aan: true, leverkost_cent: 650, gratis_vanaf_cent: 5000, minimum_cent: 0, postcodes: [], afhalen_aan: true, afhaal_adres: 'x' };
const producten = new Map([[1, { id: 1, naam: 'Naturel', eenheid: '2 worsten', prijs_cent: 1000, voorraad: null, zichtbaar: true }]]);
const code = (k) => ({ id: 1, code: 'TEST', actief: 1, tot: '', max_keer: null, per_klant: 0, minimum_cent: 0, ...k });
const reken = (aantal, k, extra = {}) => rekenMandje({
  regels: [{ id: 1, aantal }], producten, levering: 'leveren', instelling: { ...instelling, ...extra.instelling },
  korting: k === null ? null : { code: 'TEST', k, gebruikt: extra.gebruikt ?? 0, doorKlant: extra.doorKlant ?? 0 },
});

test('code normaliseren', () => {
  assert.equal(normaliseerCode(' kerst 10 '), 'KERST10');
  assert.equal(normaliseerCode('a;b'), '');
  assert.equal(normaliseerCode('x'.repeat(31)), '');
});

test('percentage gaat af van de worsten, niet van de levering', () => {
  const r = reken(3, code({ soort: 'procent', waarde: 10 }));
  assert.equal(r.subtotaal_cent, 3000);
  assert.equal(r.korting_cent, 300);
  assert.equal(r.leverkost_cent, 650);
  assert.equal(r.totaal_cent, 3350);
  assert.equal(r.kortingscode.code, 'TEST');
  assert.deepEqual(r.problemen, {});
});

test('vast bedrag; volledig gratis kan, bijna gratis wordt € 1', () => {
  assert.equal(reken(2, code({ soort: 'bedrag', waarde: 500 })).totaal_cent, 2000 - 500 + 650);
  const veel = rekenMandje({ regels: [{ id: 1, aantal: 1 }], producten, levering: 'afhalen', instelling,
    korting: { code: 'TEST', k: code({ soort: 'bedrag', waarde: 5000 }), gebruikt: 0, doorKlant: 0 } });
  assert.equal(veel.korting_cent, 1000);
  assert.equal(veel.totaal_cent, 0);
  const alles = rekenMandje({ regels: [{ id: 1, aantal: 1 }], producten, levering: 'afhalen', instelling,
    korting: { code: 'TEST', k: code({ soort: 'procent', waarde: 100 }), gebruikt: 0, doorKlant: 0 } });
  assert.equal(alles.totaal_cent, 0);
  // 100 % op de worsten maar wel leverkost: de leverkost blijft te betalen.
  assert.equal(reken(1, code({ soort: 'procent', waarde: 100 })).totaal_cent, 650);
  // Bijna gratis (€ 0,50 over): dan blijft er € 1 te betalen.
  const bijna = rekenMandje({ regels: [{ id: 1, aantal: 1 }], producten, levering: 'afhalen', instelling,
    korting: { code: 'TEST', k: code({ soort: 'bedrag', waarde: 950 }), gebruikt: 0, doorKlant: 0 } });
  assert.equal(bijna.totaal_cent, 100);
  assert.equal(bijna.korting_cent, 900);
});

test('gratis levering met een code', () => {
  const r = reken(1, code({ soort: 'levering', waarde: 0 }));
  assert.equal(r.leverkost_cent, 0);
  assert.equal(r.korting_cent, 0);
  assert.equal(r.totaal_cent, 1000);
  assert.equal(r.gratis_vanaf_cent, null);
});

test('grens voor gratis levering: na of vóór de korting (instelling)', () => {
  const k = code({ soort: 'procent', waarde: 10 });
  const na = reken(5, k); // 5000 - 500 = 4500 < 5000
  assert.equal(na.leverkost_cent, 650);
  assert.equal(na.gratis_basis_cent, 4500);
  const voor = reken(5, k, { instelling: { gratis_na_korting: false } });
  assert.equal(voor.leverkost_cent, 0);
  assert.equal(voor.totaal_cent, 4500);
});

test('ongeldige codes geven een probleem en geen korting', () => {
  const p = (k, extra) => reken(3, k, extra).problemen.kortingscode;
  assert.match(rekenMandje({ regels: [{ id: 1, aantal: 1 }], producten, levering: 'leveren', instelling, korting: { code: 'ONBEKEND', k: null, gebruikt: 0, doorKlant: 0 } }).problemen.kortingscode, /bestaat niet/);
  assert.match(p(code({ soort: 'procent', waarde: 10, actief: 0 })), /niet meer geldig/);
  assert.match(p(code({ soort: 'procent', waarde: 10, tot: '2020-01-01' })), /verlopen/);
  assert.match(p(code({ soort: 'procent', waarde: 10, max_keer: 2 }), { gebruikt: 2 }), /al op/);
  assert.equal(p(code({ soort: 'procent', waarde: 10, max_keer: 2 }), { gebruikt: 1 }), undefined);
  assert.match(p(code({ soort: 'procent', waarde: 10, per_klant: 1 }), { doorKlant: 1 }), /al eens gebruikt/);
  assert.match(p(code({ soort: 'procent', waarde: 10, minimum_cent: 4000 })), /vanaf € 40,00/);
  const r = reken(3, code({ soort: 'procent', waarde: 10, actief: 0 }));
  assert.equal(r.korting_cent, 0);
  assert.equal(r.totaal_cent, 3650);
});

test('laatste dag van de code telt nog mee', () => {
  assert.equal(codeProbleem(code({ soort: 'procent', waarde: 5, tot: '2026-12-24' }), { subtotaal: 1000, vandaag: '2026-12-24' }), null);
  assert.match(codeProbleem(code({ soort: 'procent', waarde: 5, tot: '2026-12-24' }), { subtotaal: 1000, vandaag: '2026-12-25' }), /verlopen/);
});

test('beheer: kortingscode controleren', () => {
  const ok = controleerKortingscode({ code: 'kerst 10', soort: 'procent', waarde: 10, tot: '2026-12-31', max_keer: null, per_klant: true, minimum_cent: 0 });
  assert.equal(ok.code, 'KERST10');
  assert.equal(ok.tot, '2026-12-31');
  const fout = (k) => { try { controleerKortingscode(k); } catch (e) { assert.ok(e instanceof Ongeldig); return e.velden; } assert.fail('geen fout'); };
  assert.ok(fout({ code: 'ab', soort: 'procent', waarde: 10 }).code);
  assert.ok(fout({ code: 'ABC', soort: 'procent', waarde: 101 }).waarde);
  assert.ok(fout({ code: 'ABC', soort: 'bedrag', waarde: 0 }).waarde);
  assert.ok(fout({ code: 'ABC', soort: 'iets', waarde: 1 }).soort);
  assert.ok(fout({ code: 'ABC', soort: 'levering', tot: '31/12/2026' }).tot);
  assert.equal(controleerKortingscode({ code: 'GRATIS', soort: 'levering', waarde: 99 }).waarde, 0);
});

test('instelling levering: gratis_na_korting staat standaard aan', () => {
  const basis = { leveren_aan: true, leverkost_cent: 650, gratis_vanaf_cent: 5000, minimum_cent: 0, postcodes: [], leveren_info: '', afhalen_aan: false, afhaal_adres: '', afhaal_info: '' };
  assert.equal(controleerInstelling('levering', basis).gratis_na_korting, true);
  assert.equal(controleerInstelling('levering', { ...basis, gratis_na_korting: false }).gratis_na_korting, false);
});
