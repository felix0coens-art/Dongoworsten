import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adresUit, kaartHtml, productHtml, verhaalHtml, titelHtml } from '../src/lib/seo-inhoud.js';
import { bedrijfData } from '../src/lib/seo.js';

const p = { id: 1, slug: 'boerenworst', naam: 'Boeren<worst>', eenheid: 'Pak van 4', gewicht_gram: 400, prijs_cent: 720, voorraad: 3,
  korte_tekst: 'Stevig', omschrijving: '# Smaak\nMet mosterdzaad', ingredienten: 'varkensvlees, *mosterd*', bevat: ['mosterd'], sporen: [],
  bewaren: 'In de diepvries', bereiden: 'Ontdooien\nBakken', fotos: [{ url: '/fotos/1.jpg', alt: '', soort: 'rauw' }, { url: '/fotos/2.jpg', alt: 'Gebakken', soort: 'gebakken' }] };

test('adres herkennen, met en zonder postcode', () => {
  assert.deepEqual(adresUit('Stationsstraat 26 Sijsele'), { '@type': 'PostalAddress', streetAddress: 'Stationsstraat 26', addressLocality: 'Sijsele', addressCountry: 'BE' });
  assert.deepEqual(adresUit('Bruggesteenweg 14, 8340 Damme'), { '@type': 'PostalAddress', streetAddress: 'Bruggesteenweg 14', postalCode: '8340', addressLocality: 'Damme', addressCountry: 'BE' });
  assert.equal(adresUit('bij Victor thuis'), null);
  assert.equal(adresUit(''), null);
});

test('productkaart: link, prijs, gebakken foto eerst, veilig', () => {
  const h = kaartHtml(p, { eerste: true });
  assert.match(h, /href="\/worst\/boerenworst"/);
  assert.match(h, /€ 7,20/);
  assert.match(h, /Boeren&lt;worst&gt;/);
  assert.match(h, /src="\/fotos\/2.jpg"/);
  assert.match(h, /Bijna op/);
  assert.match(kaartHtml({ ...p, voorraad: 0 }), /Uitverkocht/);
});

test('productpagina: h1, ingrediënten met vet, allergenen en stappen', () => {
  const h = productHtml(p);
  assert.match(h, /<h1>Boeren&lt;worst&gt;<\/h1>/);
  assert.match(h, /varkensvlees, <strong>mosterd<\/strong>/);
  assert.match(h, /<li class="yes">Mosterd<\/li>/);
  assert.match(h, /<ol class="steps"><li>Ontdooien<\/li><li>Bakken<\/li><\/ol>/);
  assert.match(h, /<h3>Smaak<\/h3><p>Met mosterdzaad<\/p>/);
});

test('verhaal en titel zoals in de browser', () => {
  assert.equal(titelHtml('Worsten, *met de hand*'), 'Worsten, <em>met de hand</em>');
  assert.equal(verhaalHtml('Eerst\n\n## 2020\nBegin\n\n"Lekker"'), '<p>Eerst</p><ol class="timeline"><li><div><h3>2020</h3><p>Begin</p></div></li></ol><p class="quote">&quot;Lekker&quot;</p>');
});

test('bedrijfsgegevens: afhaaladres, gebied, Instagram', () => {
  const d = bedrijfData('https://dongoworsten.be', {
    bedrijf: { handelsnaam: 'Dongo Worsten', naam: 'Coens, Victor', adres: 'Bruggesteenweg 14, 8340 Damme', telefoon: '+32 489', instagram: 'dongo_worsten' },
    levering: { afhalen_aan: true, afhaal_adres: 'Stationsstraat 26 Sijsele' },
  });
  assert.equal(d['@type'], 'LocalBusiness');
  assert.equal(d.address.addressLocality, 'Sijsele');
  assert.equal(d.founder.name, 'Victor Coens');
  assert.deepEqual(d.areaServed.map((x) => x.name), ['Damme', 'Brugge']);
  assert.deepEqual(d.sameAs, ['https://www.instagram.com/dongo_worsten/']);
  // afhalen uit: het bedrijfsadres
  assert.equal(bedrijfData('https://x', { bedrijf: { adres: 'Bruggesteenweg 14, 8340 Damme' }, levering: { afhalen_aan: false } }).address.postalCode, '8340');
});
