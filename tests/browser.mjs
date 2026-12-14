import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import clock from '../engine/clock.cjs';

// Run against npm run dev or a public deployment. Use generated tones and a
// color test card so that no recording, login or live video provider is needed.
const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:8787').origin;
const tmp = mkdtempSync(join(tmpdir(), 'riftbook-test-'));
const wav = join(tmp, 'test.wav'), video = join(tmp, 'test.webm');
const browser = await chromium.launch();
const issues = [];
try {
  const signal = new Float32Array(8000 * 32);
  let seed = 25;
  for (let i = 0; i < signal.length; i += 2000) {
    seed = seed * 16807 % 2147483647;
    const f = 220 * 2 ** ((seed % 23) / 12);
    for (let j = 0; j < 1900; j++) signal[i+j] = Math.sin(j * f * Math.PI / 4000) * Math.exp(-j/850);
  }
  const ffmpeg = (args, input) => execFileSync('ffmpeg', ['-v', 'error', ...args], { input });
  ffmpeg(['-f', 'f32le', '-ar', '8000', '-ac', '1', '-i', '-', wav], Buffer.from(signal.buffer));
  ffmpeg(['-f', 'lavfi', '-i', 'testsrc2=s=160x90:r=10', '-i', wav, '-t', '12', '-c:v', 'libvpx', '-c:a', 'libopus', video]);

  const concertWav = join(tmp, 'concert.wav');
  ffmpeg(['-f','lavfi','-i','sine=frequency=220:sample_rate=8000:duration=328',concertWav]);
  const songs = ['deal','brown-eyed-women','against-the-wind'];
  for (const width of [1366, 390]) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 960 } });
    page.setDefaultTimeout(8000);
    const loc = s => page.locator(s);
    const click = s => loc(s).click();
    const shot = async name => {
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + ' overflows');
      if (process.env.SCREENSHOTS) await page.screenshot({ path: join(process.env.SCREENSHOTS, name + '-' + width + '.png') });
    };
    page.on('pageerror', error => issues.push(error.message));
    page.on('console', msg => {
      if (['error', 'warning'].includes(msg.type())) issues.push(msg.text().slice(0, 160));
    });
    page.on('response', res => {
      if (res.url().startsWith(origin + '/') && res.status() >= 400) issues.push(new URL(res.url()).pathname);
    });
    // Simulate providers that disallow embedding. Check direct links and
    // native playback independently of YouTube's consent or ad screens.
    await page.route('https://www.youtube.com/iframe_api', r => r.fulfill({
      contentType: 'application/javascript',
      body: `window.YT = {Player: class {
        constructor(el, {events}) {
          queueMicrotask(() => events.onError({data: 150}));
        }
        destroy() {}
      }};
      window.onYouTubeIframeAPIReady();`
    }));
    await page.route('https://www.youtube-nocookie.com/**', r => r.fulfill({ contentType: 'text/html', body: '' }));
    await page.goto(origin + '/');
    assert.match(await page.title(), /Songbook/);
    assert.equal(await loc('.poster').count(), songs.length);
    assert.match(await loc('#countLabel').innerText(), /3 songs/);
    // The concert begins 52 seconds in. Model the Archive's byte ranges
    // so seeking the test track works before the full file is buffered.
    const bytes = readFileSync(concertWav);
    await page.route('https://archive.org/download/**', r => {
      const range = /^bytes=(\d+)-(\d*)$/.exec(r.request().headers().range ?? '');
      const headers = { 'Accept-Ranges':'bytes' };
      let body = bytes;
      if (range) {
        const start = Number(range[1]), end = Number(range[2] || bytes.length - 1);
        headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + bytes.length;
        body = bytes.subarray(start,end + 1);
      }
      return r.fulfill({status:range ? 206 : 200, headers, contentType:'audio/wav', body});
    });
    await shot('songbook');
    // Maker material has its own page. The songbook keeps to songs and progress.
    assert.equal(await loc('header .sourceCode').count(), 0);
    await click('.makeLink');
    await page.waitForURL('**/make*');
    assert.equal(await loc('.repo').getAttribute('href'), 'https://github.com/procload/spellbooks-riftbook');
    await click('summary');
    assert.match(await loc('blockquote').innerText(), /\$riftbook-lesson/);
    await shot('make');
    await click('.brandLink');
    await page.waitForURL(origin + '/');
    for (const song of songs) {
      const brown = song === 'brown-eyed-women', wind = song === 'against-the-wind';
      const preview = '[data-song="' + (wind ? 'wind' : brown ? 'brown' : 'deal') + '"]';
      await click(preview);
      await page.waitForFunction(() => document.querySelector('#previewAudio').currentTime > .05);
      await click(preview);
      await click('a.poster[href*="' + song + '"]');
      await page.waitForURL('**/*?song=' + song);
      assert.match(await page.title(), wind ? /Against the Wind/ : brown ? /Brown-Eyed/ : /Deal/);
      assert.ok(await loc('#queue .cut').count() > 2);
      const link = await loc('#sourceLink').getAttribute('href');
      assert.match(link, /^https:\/\/www\.youtube\.com\/watch\?v=.+&t=\d+s$/);
      await shot(song + '-watch');
      if (brown || wind) {
        assert.match(await loc('#planMessage').innerText(), wind ? /Brown-Eyed Women/ : /Deal/);
        await click('#viewPlan');
        assert.equal(await loc('.planList li').count(), 3);
        await click('#later');
      }
      await click('#lessonMode');
      await loc('.tabNote').nth(3).click();
      const fret = await loc('#noteInfo').innerText();
      assert.match(fret, /fret/);
      await click('#neckBtn');
      await loc('.marker.now').first().waitFor();
      assert.ok((await loc('.marker.now').allTextContents()).includes(fret.match(/fret (\d+)/)[1]));
      await click('#rate');
      await loc('#speeds button').filter({ hasText: '0.65×' }).click();
      if (await loc('#loop').getAttribute('aria-pressed') === 'true') await click('#loop');
      await click('#loop');
      assert.equal(await loc('#loop').getAttribute('aria-pressed'), 'true');
      const start = Number(await loc('#seek').inputValue());
      await click('#play');
      await page.waitForFunction(t => {
        const a = document.querySelector('#trackAudio');
        return a.playbackRate === .65 && !a.paused && a.readyState >= 2 && a.currentTime > t + .1 &&
          Math.abs(a.currentTime - Number(document.querySelector('#seek').value)) < .15;
      }, start);
      await click('#play');
      await shot(song + '-neck');
      await click('#tabBtn');
      await shot(song + '-tab');
      await click('#practiceMode');
      for (const i of [0, 1]) {
        await click('[data-heard="' + i + '"]');
        await loc('[data-heard="' + i + '"].heard').waitFor();
      }
      const correct = await loc('[data-file$="-good"][data-heard]').getAttribute('data-heard');
      await click('[data-choice="' + correct + '"]');
      await loc('[data-fret]').filter({ hasText: wind ? 'Fret 4' : brown ? 'Fret 17' : 'Fret 12' }).click();
      await loc('#band').waitFor();
      await click('#band');
      if (wind) {
        await page.waitForFunction(() => document.querySelector('#trackAudio').src.startsWith('blob:'));
        await click('#film');
        await page.waitForFunction(() => document.querySelector('#cMedia')?.readyState >= 1);
        await page.waitForFunction(() => document.querySelector('#cMedia').currentTime > 51);
        await click('#cPlay');
        await loc('#cGuide').selectOption('both');
        await loc('#cTab .cGroup span').first().click();
        // Review tools wait behind More so the film has the screen.
        if (await loc('#cMore').getAttribute('aria-expanded') !== 'true') assert.ok(await loc('#flag').isHidden());
        await click('#cMore');
        await click('#flag');
        assert.match(await loc('.spot').innerText(), /0:52/);
        await click('.remove');
        await click('#all summary');
        await loc('#score .cGroup').first().waitFor();
        assert.equal(await loc('#score .cGroup').count(), 374);
        await click('#all summary');
        await shot(song + '-audio');
      } else {
        await page.waitForFunction(() => document.querySelector('#trackAudio').src.endsWith('/band.mp3'));
        await click('#film');
        await loc('#cTryAudio').waitFor();
        assert.equal(await loc('#watchOriginal').getAttribute('href'), await loc('#filmSource').getAttribute('href'));
        await shot(song + '-film-fallback');
        assert.match(await loc('#filmSource').getAttribute('href'), /youtube\.com/);
      }
      if (brown) {
        // A matching synthetic reference exercises the real Worker and decoder.
        // The shipped Capitol reference is checked separately by its digest.
        const ref = Buffer.alloc(602880);
        ref.set(clock.fingerprint(signal));
        await page.route('**/capitol.bin', r => r.fulfill({ body: ref, contentType: 'application/octet-stream' }));
      }
      await loc('#cFile').setInputFiles(wind ? concertWav : brown ? wav : video);
      await page.waitForFunction(() => document.querySelector('#cMedia')?.readyState >= 1);
      if (brown) {
        await loc('#matchTools.aligned').waitFor();
        await click('.cRates [data-tempo="0.75"]');
        assert.equal(await loc('#cMedia').evaluate(el => el.playbackRate), .75);
      } else {
        if (!wind) assert.equal(await loc('#cMedia').evaluate(el => el.videoWidth), 160);
        await click('#cTiming');
      }
      await click('#cLate');
      assert.equal(await loc('#cOffset').innerText(), '+0.1 s');
      await click('#cReset');
      await click('#cTiming');
      await click('#cNextBar');
      await page.waitForFunction(() => document.querySelector('#cMedia').currentTime > 1);
      await click('#cLoop');
      assert.equal(await loc('#cLoop').getAttribute('aria-pressed'), 'true');
      const loopStart = Number(await loc('#cSeek').inputValue());
      await click('#cPlay');
      await page.waitForFunction(t => {
        const audio = document.querySelector('#cMedia'), seek = document.querySelector('#cSeek');
        return !audio.paused && audio.currentTime > t + .25 && Math.abs(audio.currentTime - Number(seek.value)) < .15;
      }, loopStart);
      assert.equal(await loc('#cBoard svg').count(), 1);
      await shot(song + '-concert');
      // Observe the actual media clock wrapping back into the same measure.
      await page.waitForFunction(t => document.querySelector('#cMedia').currentTime < t + .19, loopStart);
      await click('#dismiss');
      await click('.brandLink');
      await page.waitForURL(origin + '/');
      await click('#historyBtn');
      assert.match(await loc('#dialogBody').innerText(), /Found by ear/);
      assert.equal(await loc('.historyList').count(), 3);
      if (wind) assert.match(await loc('#countLabel').innerText(), /3 of 18/);
      await click('#dismiss');
      console.log(width, song, 'practice, progression, playback, timing and fretboard passed');
    }
    for (const song of songs) {
      await page.goto(origin + '/engine/' + song + '/');
      if (song !== 'against-the-wind') await loc('#lanes button').first().waitFor();
      await click('#next');
      assert.match(await loc('#bar').innerText(), /^2 \/ /);
      await click('#loop');
      await loc('#file').setInputFiles(song === 'against-the-wind' ? concertWav : song === 'deal' ? wav : video);
      await page.waitForFunction(() => document.querySelector('#media').readyState >= 1);
      await loc('#speed').selectOption('.75');
      await click('#play');
      await page.waitForFunction(() => {
        const media = document.querySelector('#media');
        return !media.paused && media.playbackRate === .75 && Math.abs(Number(document.querySelector('#seek').value) - media.currentTime) < .15;
      });
      await click('#reset');
      assert.ok(await loc('#media').isHidden());
    }
    console.log(width, 'all three offline examples passed');
    await page.goto(origin + '/against-the-wind#retired');
    await page.waitForURL('**/lesson?song=against-the-wind&film=audio');
    assert.equal(new URL(page.url()).hash, '');
    await loc('#cTab').waitFor();
    await page.close();
  }
  assert.deepEqual([...new Set(issues)], []);
} finally {
  if (issues.length) console.warn([...new Set(issues)].slice(0, 5));
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}
