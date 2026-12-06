import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fotoUitRij, fotoSleutels } from '../src/lib/db.js';

const rij = { id: 7, sleutel: 'producten/3/0f8e6a2c-1111-2222-3333-444455556666.jpg', alt: 'Gebakken', volgorde: 0, soort: 'gebakken',
  varianten: JSON.stringify({ breed: 1600, jpg: [400, 800], webp: [400, 800, 1600] }) };

test('foto met webversies: srcsets in de juiste volgorde', () => {
  const f = fotoUitRij(rij);
  assert.equal(f.soort, 'gebakken');
  assert.equal(f.url, '/fotos/producten/3/0f8e6a2c-1111-2222-3333-444455556666.jpg');
  assert.equal(f.srcset_jpg, '/fotos/producten/3/0f8e6a2c-1111-2222-3333-444455556666-400.jpg 400w, /fotos/producten/3/0f8e6a2c-1111-2222-3333-444455556666-800.jpg 800w, /fotos/producten/3/0f8e6a2c-1111-2222-3333-444455556666.jpg 1600w');
  assert.match(f.srcset_webp, /-1600\.webp 1600w$/);
});

test('oude foto zonder webversies blijft werken', () => {
  const f = fotoUitRij({ ...rij, soort: undefined, varianten: undefined });
  assert.equal(f.soort, '');
  assert.equal(f.srcset_jpg, undefined);
});

test('verwijderen neemt alle versies mee', () => {
  assert.equal(fotoSleutels(rij).length, 6);
  assert.deepEqual(fotoSleutels({ sleutel: 'producten/1/x.jpg', varianten: '' }), ['producten/1/x.jpg']);
});
