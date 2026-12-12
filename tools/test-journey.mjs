import assert from 'node:assert/strict';
const {webkit}=await import(process.env.INLAY_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.INLAY_SITE || 'http://127.0.0.1:63054/';
const browser=await webkit.launch();
try {
  for (const width of [1440,390,320,860]) {
    const page=await browser.newPage({
      viewport:{width,height:width===320?568:844},
      reducedMotion:width===320?'reduce':'no-preference'
    });
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const snap=async name=>{
      if (process.env.JOURNEY_SHOTS) await page.screenshot({path:process.env.JOURNEY_SHOTS+'/journey-'+width+name+'.jpg',quality:92});
    };
    await page.goto(base+'#journey');
    await page.evaluate(async()=>{
      await document.fonts.ready;
      document.querySelector('#journey').scrollIntoView({behavior:'instant'});
      await document.querySelector('.leaves img').decode();
    });
    const button=name=>page.getByRole('button',{name,exact:true});
    const label=page.locator('.page-turn span');
    const settled=async name=>{
      await page.waitForFunction(s=>document.querySelector('.page-turn span').textContent.startsWith(s),name);
      await page.waitForFunction(()=>document.querySelectorAll('.leaves img').length===1);
    };
    await page.waitForFunction(()=>document.querySelector('#journey-heading').getBoundingClientRect().top >= 0);
    await snap('folio');
    await button('Next passport page').click();
    await settled('Spain');
    await button('Next passport page').press('ArrowLeft');
    await settled('Portugal');
    await page.locator('.leaves').scrollIntoViewIfNeeded();
    const card=await page.locator('.leaves').boundingBox();
    const x=card.x+card.width*.8,y=card.y+card.height/2;
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x-100,y,{steps:8});
    await page.mouse.up();
    await settled('Spain');
    await page.evaluate(()=>{for(let n=0;n<3;n++) document.querySelector('.page-turn button:last-child').click()});
    await settled('Greece');
    assert.match(await label.innerText(),/5 of 5/);
    await button('Milestones').click();
    await button('Mark Greece as visited').click();
    await page.waitForFunction(()=>document.querySelector('#award').getAnimations({subtree:true}).every(a=>a.playState==='finished'));
    await snap('seal');
    assert.match(await page.locator('.certificate p').innerText(),/Collected/);
    await button('Reset sample').click();
    assert.match(await page.locator('.certificate p').innerText(),/4 of 5/);
    await button('Year in Review').click();
    await page.locator('#reel video').evaluate(v=>v.play());
    await page.waitForFunction(()=>document.querySelector('#reel video').currentTime>.7);
    await page.locator('#reel video').evaluate(v=>{v.currentTime=4.4});
    await page.waitForFunction(()=>document.querySelector('#reel video').readyState>=2 && !document.querySelector('#reel video').seeking && document.querySelector('#reel video').currentTime>=4.4);
    await snap('film');
    await button('Passport').click();
    assert(await page.locator('#reel video').evaluate(v=>v.paused));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    console.log(width,'passed');
    await page.close();
  }
} finally {await browser.close()}
