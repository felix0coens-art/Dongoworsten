// Afmelden voor nieuws. Eerst een knop (zodat een virusscanner die links opent je niet per ongeluk afmeldt).
import { api, startPagina, esc } from './winkel.js';

startPagina();
const doel = document.getElementById('afmelden');
const code = new URLSearchParams(location.search).get('c') || '';

function toon(html) { doel.innerHTML = html; }

if (!code) {
  toon('<h1>Deze link klopt niet</h1><p class="lead">Gebruik de link onderaan een nieuwsmail van Dongo Worsten.</p><a class="btn" href="/">Naar de winkel</a>');
} else {
  toon(`<h1>Geen nieuws meer?</h1>
    <p class="lead">Klik op de knop en je krijgt geen nieuws meer van Dongo Worsten. Mails over een bestelling (bevestiging, levering) krijg je wel nog.</p>
    <button class="btn" type="button" id="knop">Afmelden</button>`);
  document.getElementById('knop').addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    try {
      await api('/api/afmelden', { methode: 'POST', body: { code } });
      toon('<h1>Je bent afgemeld</h1><p class="lead">Je krijgt geen nieuws meer van ons. Toch nog eens zin in worsten? Je bent altijd welkom.</p><a class="btn" href="/">Naar de winkel</a>');
    } catch (err) {
      toon(`<h1>Dat lukte niet</h1><p class="lead">${esc(err.bericht || 'Probeer het later opnieuw.')}</p><a class="btn" href="/">Naar de winkel</a>`);
    }
  });
}
