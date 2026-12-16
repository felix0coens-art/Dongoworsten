import { test } from 'node:test';
import assert from 'node:assert/strict';
import { besteldag, rondeVoorDag, dagVoorRonde } from '../public/js/rondes.js';
import { kiesOntvangers } from '../src/lib/klantmail.js';
import { momentVan, mailVerschoven } from '../src/lib/mail.js';

const rondes = [
  { tot: '2026-12-14', leveren: 'zaterdag 20 december', afhalen: 'zondag 21 december' },
  { tot: '2027-01-10', leveren: 'zaterdag 24 januari', afhalen: 'zondag 25 januari' },
  { tot: '' , leveren: 'later', afhalen: 'later' },
];

test('besteldag: gekozen ronde wint, anders de dag in België', () => {
  assert.equal(besteldag({ aangemaakt: '2026-12-14 23:30:00' }), '2026-12-15'); // 00:30 in België
  assert.equal(besteldag({ aangemaakt: '2026-12-16 10:00:00', ronde_dag: '2026-12-14' }), '2026-12-14');
});

test('dag voor een ronde valt altijd in die ronde', () => {
  const nu = new Date('2026-12-16T10:00:00Z');
  for (let i = 0; i < rondes.length; i++) assert.equal(rondeVoorDag(rondes, dagVoorRonde(rondes, i, nu)), i);
  assert.equal(dagVoorRonde(rondes, 0, nu), '2026-12-14');
  assert.equal(dagVoorRonde(rondes, 2, nu), '2027-01-11');
  assert.equal(dagVoorRonde(rondes, 5, nu), null);
  assert.equal(dagVoorRonde([{ tot: '' }], 0, nu), '2026-12-16');
});

test('verschoven bestelling: in de juiste ronde bij Klanten mailen', () => {
  const b = { email: 'an@x.be', naam: 'An', levering: 'leveren', status: 'betaald', mollie_status: 'handmatig', aangemaakt: '2026-12-16 08:00:00', nieuws: 0 };
  const kies = (x, ronde) => kiesOntvangers([x], rondes, { ronde, wie: 'allebei', soort: 'praktisch' }).ontvangers.length;
  assert.equal(kies(b, 1), 1);
  assert.equal(kies({ ...b, ronde_dag: '2026-12-14' }, 0), 1);
  assert.equal(kies({ ...b, ronde_dag: '2026-12-14' }, 1), 0);
});

test('moment in de mail volgt de gekozen ronde', () => {
  const b = { naam: 'An Peeters', nummer: 'DW-2026-0030', levering: 'afhalen', aangemaakt: '2026-12-16 08:00:00' };
  assert.equal(momentVan(b, { rondes }), 'zondag 25 januari');
  assert.equal(momentVan({ ...b, ronde_dag: '2026-12-14' }, { rondes }), 'zondag 21 december');
  const m = mailVerschoven({ ...b, ronde_dag: '2026-12-14' }, { bedrijf: {}, levering: { rondes, afhaal_adres: 'Stationsstraat 26 Sijsele' } });
  assert.equal(m.onderwerp, 'Nieuw afhaalmoment voor je bestelling DW-2026-0030');
  assert.match(m.html, /Dag An,/);
  assert.match(m.html, /op een nieuw moment afhalen: <strong>zondag 21 december<\/strong>/);
  assert.match(m.tekst, /Waar: Stationsstraat 26 Sijsele/);
  const lev = mailVerschoven({ ...b, levering: 'leveren', ronde_dag: '2026-12-14' }, { bedrijf: {}, levering: { rondes } });
  assert.match(lev.tekst, /We leveren je bestelling DW-2026-0030 op een nieuw moment: zaterdag 20 december\./);
});
