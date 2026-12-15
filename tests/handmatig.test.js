import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rekenMandje, handmatigeInstelling } from '../src/lib/bestelling.js';
import { mailKlant } from '../src/lib/mail.js';
import { maakFactuur } from '../src/lib/factuur.js';

const instelling = { leveren_aan: false, afhalen_aan: false, leverkost_cent: 650, gratis_vanaf_cent: 5000, minimum_cent: 3000, postcodes: ['8340'], afhaal_adres: 'x' };
const producten = new Map([
  [1, { id: 1, naam: 'Boerenworst', eenheid: 'Pak van 4', prijs_cent: 720, voorraad: 3, zichtbaar: true }],
  [2, { id: 2, naam: 'Geheim', eenheid: '', prijs_cent: 100, voorraad: null, zichtbaar: false }],
]);

test('handmatig: geen postcodelijst, minimum of gesloten levering, wel leverkost', () => {
  const op = rekenMandje({ regels: [{ id: 1, aantal: 1 }], producten, levering: 'leveren', postcode: '9000', instelling });
  assert.ok(op.problemen.levering && op.problemen.minimum && op.problemen.postcode);
  const h = rekenMandje({ regels: [{ id: 1, aantal: 1 }], producten, levering: 'leveren', postcode: null, instelling: handmatigeInstelling(instelling) });
  assert.deepEqual(h.problemen, {});
  assert.equal(h.leverkost_cent, 650);
  assert.equal(h.totaal_cent, 1370);
  assert.deepEqual(rekenMandje({ regels: [{ id: 1, aantal: 1 }], producten, levering: 'afhalen', instelling: handmatigeInstelling(instelling) }).problemen, {});
  assert.equal(instelling.leveren_aan, false); // origineel blijft ongewijzigd
});

test('handmatig: voorraad en verborgen producten blijven gelden', () => {
  const h = rekenMandje({ regels: [{ id: 1, aantal: 4 }, { id: 2, aantal: 1 }], producten, levering: 'afhalen', instelling: handmatigeInstelling(instelling) });
  assert.match(h.problemen['regel-1'], /nog maar 3/);
  assert.ok(h.problemen['regel-2']);
});

test('bevestigingsmail handmatig: genoteerd, niets over betalen of factuur', () => {
  const b = { id: 1, nummer: 'DW-2026-0100', naam: 'An Peeters', levering: 'afhalen', mollie_status: 'handmatig', subtotaal_cent: 720, leverkost_cent: 0, totaal_cent: 720, opmerking: '', notitie: '' };
  const m = mailKlant(b, [{ naam: 'Boerenworst', eenheid: '', prijs_cent: 720, aantal: 1 }], { bedrijf: {}, levering: { afhaal_adres: 'Damme' } }, 'https://x');
  assert.match(m.html, /Je bestelling is genoteerd/);
  assert.doesNotMatch(m.html + m.tekst, /betaling|factuur/i);
});

test('handmatige bestelling krijgt nooit een factuur', async () => {
  let ingevoegd = false;
  const env = { DB: { prepare: (sql) => ({ bind: () => ({ first: async () => { if (/INSERT/i.test(sql)) ingevoegd = true; return null; }, all: async () => ({ results: [] }), run: async () => { ingevoegd = true; } }), all: async () => ({ results: [] }) }) } };
  assert.equal(await maakFactuur(env, { id: 1, status: 'geleverd', mollie_status: 'handmatig', totaal_cent: 720 }), null);
  assert.equal(ingevoegd, false);
});
