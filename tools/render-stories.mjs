// From the repo root, serve the site on localhost:63054. No personal atlas is read.
import { mkdir, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
const { webkit } = await import(process.env.INLAY_PLAYWRIGHT_MODULE || 'playwright');
const out = 'assets/collection/journey';
await mkdir(out, {recursive:true});
const browser = await webkit.launch();
try {
  const page = await browser.newPage({locale:'en-US'});
  await page.goto('http://127.0.0.1:63054/atlas/dev/yearinreview.html');
  await page.waitForFunction(() => window.harnessReady);
  const {ids, frames} = await page.evaluate(async () => {
    const {drawCard} = await import('/atlas/js/share.js');
    const review = await import('/atlas/js/yearinreview.js');
    const world = window.yir.world;
    const visits = {PT:{date:'2026-02'}, ES:{date:'2026-03'}, MA:{date:'2026-05'},
      IT:{date:'2026-08'}, GR:{date:'2026-10'}};
    const ids = Object.keys(visits);
    const atlas = {version:1, name:'', visits, trips:[], wanted:{}, prefs:{}};
    const visited = new Set(ids);
    const name = id => world.rows.get(id).name;
    const plan = review.reviewPlan(world, atlas, visited, 2026, name);
    const keys = new review.Keyframes(world, plan, {keep:6});
    const canvas = document.createElement('canvas');
    const small = document.createElement('canvas');
    function exportJpeg(height) {
      small.width = 720;
      small.height = height;
      small.getContext('2d').drawImage(canvas,0,0,720,height);
      return small.toDataURL('image/jpeg',.94).split(',')[1];
    }
    window.card = async placeID => {
      await drawCard(canvas, {world, atlas, visited, name}, {
        design:'passport', format:'post', tone:'paper', placeID, now:new Date(2026,10,1)
      });
      return exportJpeg(900);
    };
    window.film = async n => {
      const frame = review.frameAt(plan,n);
      await keys.prefetch(frame);
      canvas.width = review.SIZE.width;
      canvas.height = review.SIZE.height;
      review.drawReviewFrame(canvas.getContext('2d'),plan,frame,keys);
      return exportJpeg(1280);
    };
    return {ids,frames:review.frameCount(plan)};
  });
  for (const id of ids) {
    const card = await page.evaluate(id=>window.card(id),id);
    await writeFile(out+'/'+id+'.jpg',Buffer.from(card,'base64'));
  }
  const film = [];
  for (let n=0;n<frames;n++) {
    const bytes = Buffer.from(await page.evaluate(i=>window.film(i),n),'base64');
    film.push(bytes);
    if (n===frames-1) await writeFile(out+'/finale.jpg',bytes);
  }
  const result = spawnSync('ffmpeg',['-v','error','-y','-framerate','30','-f','image2pipe','-c:v','mjpeg',
    '-i','-','-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','18','-movflags','+faststart',out+'/year.mp4'],
    {input:Buffer.concat(film)});
  if (result.status !== 0) throw Error(result.stderr.toString());
  console.log(ids,frames);
} finally { await browser.close(); }
