// Run against a local copy in a disposable browser context.
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { readFile } from 'node:fs/promises';
const { webkit } = await import(process.env.INLAY_PLAYWRIGHT_MODULE || 'playwright');
const base = 'http://127.0.0.1:63054/';
const browser = await webkit.launch();
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => {
    if (r.url().includes('INLAYP1-')) errors.push('Print data in request');
  });
  await page.goto(base);
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [[320,568], [390,844], [820,1024], [1440,800]]) {
    await page.setViewportSize({width, height});
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
      document.querySelector('.stores').getBoundingClientRect().bottom <= innerHeight &&
      !document.querySelector('.orb').src), 'Store links and reduced motion at ' + width);
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForFunction(() => document.querySelector('.orb').currentTime > 0);
  for (const [top, label] of [[140,'Map'], [265,'Framed print'], [0,'Globe']]) {
    await page.evaluate(top => scrollTo({top,behavior:'instant'}), top);
    await page.waitForFunction(text => document.querySelector('.views [aria-pressed=true]').textContent === text, label);
    const box = await page.locator('.stage [aria-hidden=false]').boundingBox();
    assert(box.y >= 0 && box.y + box.height <= 800, label + ' fully visible');
  }
  await page.getByRole('button', {name:'Framed print'}).click();
  assert(await page.locator('.hero-print').isVisible());
  await page.locator('.scan').click();
  assert.equal(await page.locator('dialog[open] img').count(), 2);
  await page.keyboard.press('Escape');

  const {version} = JSON.parse(await readFile('print/data/catalog.json', 'utf8'));
  const date = '2026-01-01T00:00:00Z';
  const snapshot = {
    schema:1, purpose:'print', policy:'countries+territories', catalog:version,
    snapshotID:'fe11b5e3-3687-4425-bf35-b72265d11723', createdAt:date,
    people:[{name:'Test visitor', ids:['PT'], source:'own', updatedAt:date}]
  };
  const code = deflateRawSync(JSON.stringify(snapshot)).toString('base64url');
  await page.goto(base + 'print/?sample=1#INLAYP1-' + code);
  await page.waitForSelector('#download-proof:enabled');
  assert.equal(await page.locator('#name-0').inputValue(), 'Test visitor');
  await page.fill('#dedication', 'Original dedication');
  await page.waitForFunction(() => document.querySelector('#storage-note').textContent.includes('Draft saved'));
  await page.goto(base+'print/?sample=1');
  await page.waitForSelector('#download-proof:enabled');
  await page.click('#sample-toggle');
  assert.match(await page.innerText('#sample-feedback'), /Italy removed/);
  await page.fill('#dedication', 'Sample only');
  await page.waitForSelector('#download-proof:enabled');
  const [file] = await Promise.all([page.waitForEvent('download'),page.click('#download-proof')]);
  const png = await readFile(await file.path());
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)], [3600,2400]);
  await page.click('#exit-sample');
  await page.waitForSelector('#name-0');
  assert.equal(await page.inputValue('#dedication'), 'Original dedication');
  assert.deepEqual(errors, []);
  console.log('PASS gallery, private import, sample PNG, draft recovery');
} finally { await browser.close(); }
