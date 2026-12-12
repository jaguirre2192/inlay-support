import assert from 'node:assert/strict';
const { webkit } = await import(process.env.INLAY_PLAYWRIGHT_MODULE || 'playwright');
const browser = await webkit.launch();
const base = process.env.INLAY_SITE || 'http://127.0.0.1:63054/';
try {
  for (const [width, height, country] of [[390,844,'Italy'], [1440,900,'Japan'], [320,568,'France'], [844,390,'Spain'], [768,1024,'Portugal']]) {
    const page = await browser.newPage({
      viewport: { width, height }, colorScheme: width === 390 ? 'dark' : 'light', reducedMotion: 'reduce'
    });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
    const shot = async name => {
      if (process.env.ATLAS_SHOTS) await page.screenshot({ path: process.env.ATLAS_SHOTS + '/ink-' + width + '-' + name + '.jpg', quality: 94 });
    };
    const tap = name => page.getByRole('button', { name, exact: true }).click();
    if (width === 390) await page.route('**/print/assets/art/**', async route => {
      await new Promise(resolve => setTimeout(resolve, 450));
      await route.continue();
    });
    await page.goto(base + 'atlas/');
    await page.waitForSelector('.panel');
    if (width === 390) {
      const misses = await page.evaluate(async () => {
        const { contains } = await import('./js/inlr.js');
        const { visitInk } = await import('./js/visit-ink.js');
        const offshore = [];
        for (const [id, place] of window.__atlas.world.places) {
          const ink = visitInk(place, false, null, () => true, null, () => {});
          ink.complete();
          if (!contains(place.rings, ...ink.centre)) offshore.push(id);
        }
        return offshore;
      });
      assert.deepEqual(misses, []);
    }
    await tap('Find a place');
    await page.getByPlaceholder('Find a place').fill(country);
    await tap(country);
    await page.waitForFunction(() => window.__atlas.state.selected && window.__atlas.view.scale > 0.06);
    if (width !== 320) await page.emulateMedia({ reducedMotion: 'no-preference' });
    const camera = () => page.evaluate(() => ({...window.__atlas.view}));
    const before = await camera();
    await tap('Mark as visited');
    if (width === 844) {
      await tap('Undo');
      await page.waitForTimeout(1700);
      assert.equal(await page.locator('.visit-seal,.ms-banner').count(), 0);
    } else {
      if (width !== 320) {
        await page.waitForFunction(() => {
          const map = window.__atlas;
          const progress = map.renderer.state.reveals.get(map.state.selected)?.progress;
          return progress > 0.2 && progress < 0.7;
        });
        assert((await camera()).scale > before.scale);
        await shot('bloom');
      }
      await page.waitForSelector('.visit-seal');
      await page.waitForFunction(() => !window.__atlas.renderer.state.reveals.size && !window.__atlas.anim);
      assert.deepEqual(await camera(), before);
      await page.waitForTimeout(500);
      await shot('seal');
      assert.equal(await page.locator('.ms-banner').count(), 0);
      assert(await page.locator('.banner').evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().top >= 0));
      await tap('Undo');
    }
    await page.waitForFunction(() => !window.__atlas.renderer.state.reveals.size && !window.__atlas.state.visited.size);
    assert.equal(await page.locator('.visit-seal,.ms-banner').count(), 0);
    await tap('Mark as visited');
    await page.waitForFunction(() => window.__atlas.state.visited.size && !window.__atlas.renderer.state.reveals.size);
    assert.equal(await page.locator('.visit-seal,.ms-banner').count(), 0);
    assert.deepEqual(errors, []);
    console.log(width, country, 'PASS');
    await page.close();
  }
} finally { await browser.close(); }
