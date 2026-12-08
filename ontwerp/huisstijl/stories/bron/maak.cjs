const { chromium } = require('playwright');
(async () => {
  const dir = process.argv[2];
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto('file://' + dir + '/stories.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(800);
  console.log('lettertype ok:', await p.evaluate(() => document.fonts.check('800 100px "Bricolage Grotesque"')));
  for (const [i, n] of [[1, 'online'], [2, 'link'], [3, 'details']]) await (await p.$('#s' + i)).screenshot({ path: `${dir}/story-${i}-${n}.png` });
  await b.close();
})();
