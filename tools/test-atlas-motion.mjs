import assert from 'node:assert/strict';
const { webkit } = await import(process.env.INLAY_PLAYWRIGHT_MODULE || 'playwright');
const browser = await webkit.launch();
try {
  for (const [width, height] of [[390,844], [1440,900], [320,568], [844,390], [768,1024]]) {
    const page = await browser.newPage({
      viewport: { width, height }, colorScheme: width === 390 ? 'dark' : 'light',
      reducedMotion: width === 320 ? 'reduce' : 'no-preference'
    });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
    const shot = async name => {
      if (process.env.ATLAS_SHOTS) await page.screenshot({ path: process.env.ATLAS_SHOTS + '/web' + width + name + '.jpg', quality: 93 });
    };
    await page.goto((process.env.INLAY_SITE || 'http://127.0.0.1:63054/') + 'atlas/');
    const button = name => page.getByRole('button', { name, exact: true });
    await button('Show globe').waitFor();
    await page.waitForFunction(() => !document.querySelector('.globe-launch'));
    assert.equal(await page.locator('.mini-map').count(), 6);
    assert(await page.evaluate(() => document.querySelector('.count-card').getBoundingClientRect().right < document.querySelector('.rail').getBoundingClientRect().left));
    await shot('flat');
    await button('Show globe').click();
    if (width !== 320) {
      await page.waitForFunction(() => {
        const opacity = +getComputedStyle(document.querySelector('.globe-view')).opacity;
        return opacity >= 0 && opacity < 1;
      });
    }
    await page.waitForTimeout(950);
    await shot('globe');
    await button('Show flat map').click();
    if (width !== 320) {
      await page.waitForTimeout(300);
      await button('Show globe').click();
      await page.waitForTimeout(850);
      assert(await page.locator('.globe-view').isVisible());
      await button('Show flat map').click();
    }
    await page.locator('.globe-hidden').waitFor({state:'attached'});
    await button('Find a place').click();
    await page.getByPlaceholder('Find a place').fill('Italy');
    await button('Italy').click();
    await button('Mark as visited').waitFor();
    await page.waitForFunction(() => window.__atlas.state.selected && !window.__atlas.anim && window.__atlas.view.scale > 0.06);
    await page.waitForTimeout(400);
    await shot('italy');
    await button('Mark as visited').click();
    await button('Unmark').waitFor();
    await page.locator('.crumb').first().click();
    await page.waitForSelector('.mini-map');
    assert(await page.locator('.mini-map').first().evaluate(svg => !!svg.lastChild.getAttribute('d')));
    if (width === 390) {
      await button('Show globe').click();
      await page.waitForFunction(() => {
        const globe = getComputedStyle(document.querySelector('.globe-view'));
        return globe.visibility === 'visible' && globe.opacity === '1';
      });
      await page.waitForTimeout(800);
      await shot('visited');
      await button('Show flat map').click();
    }
    await button('Undo').click();
    await page.waitForFunction(() => !document.querySelector('.mini-map').lastChild.getAttribute('d'));
    assert.deepEqual(errors, []);
    console.log(width, 'PASS');
    await page.close();
  }
} finally { await browser.close(); }
