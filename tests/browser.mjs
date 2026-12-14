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
  const songs = ['deal','brown-eyed-women'];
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
    assert.match(await loc('#countLabel').innerText(), /2 songs/);
    const [cream, radius, text, corners] = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement);
      return ['--foundation-cream', '--foundation-radius-lg', '--cream', '--r']
        .map(name => root.getPropertyValue(name).trim());
    });
    assert.match(cream, /^#[\da-f]{6}$/i, 'the local cream pin is missing from the build');
    assert.equal(radius, '', 'panel corners belong to the songbook');
    assert.equal(text, cream);
    assert.equal(corners, width === 390 ? '13px' : '16px');
    // Model the Archive's byte ranges at a mid-concert solo cue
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
    // If the new source rejects the embed before ready, keep the speed for
    // Hear it and a retry on the same performance's audio.
    await page.goto(origin + '/lesson?song=brown-eyed-women&film=audio&bar=50');
    await page.waitForFunction(() => document.querySelector('#cMedia')?.currentTime > 100);
    assert.equal(await loc('#cBar').innerText(), 'Bar 50');
    await click('.cRates [data-tempo="0.5"]');
    if (await loc('#cSwitch').isHidden()) await click('#cMore');
    await click('#cSwitch');
    await loc('#cRetry').waitFor();
    assert.equal(await loc('.cRates [data-tempo="0.5"]').getAttribute('aria-pressed'), 'true');
    await click('#cLoopIt');
    await page.waitForFunction(() => document.querySelector('#cMedia')?.currentTime > 100);
    assert.equal(await loc('#cMedia').evaluate(el => el.playbackRate), .5);
    await page.goto(origin + '/');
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
      const brown = song === 'brown-eyed-women';
      const preview = '[data-song="' + (brown ? 'brown' : 'deal') + '"]';
      await click(preview);
      await page.waitForFunction(() => document.querySelector('#previewAudio').currentTime > .05);
      await click(preview);
      await click('a.poster[href*="' + song + '"]');
      await page.waitForURL('**/*?song=' + song);
      assert.match(await page.title(), brown ? /Brown-Eyed/ : /Deal/);
      assert.ok(await loc('#queue .cut').count() > 2);
      const link = await loc('#sourceLink').getAttribute('href');
      assert.match(link, /^https:\/\/www\.youtube\.com\/watch\?v=.+&t=\d+s$/);
      await shot(song + '-watch');
      if (brown) {
        assert.match(await loc('#planMessage').innerText(), /Deal/);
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
      await loc('[data-fret]').filter({ hasText: brown ? 'Fret 17' : 'Fret 12' }).click();
      await click('#fretChoose');
      await loc('#band').waitFor();
      await click('#band');
      assert.match(await loc('#studyCredit summary').textContent(), brown ? /Original exercise/ : /AmarGuitar/);
      await page.waitForFunction(() => document.querySelector('#trackAudio').dataset.track === 'band' && !document.querySelector('#trackAudio').paused);
      await click('#film');
      await loc('#cTryAudio').waitFor();
      assert.equal(await loc('#watchOriginal').getAttribute('href'), await loc('#filmSource').getAttribute('href'));
      await shot(song + '-film-fallback');
      assert.match(await loc('#filmSource').getAttribute('href'), /youtube\.com/);
      if (!brown) {
        assert.ok(await loc('#cTab .cGroup').count() > 1);
        assert.match(await loc('#concertCredit').innerText(), /AmarGuitar/);
        await click('#cView');
      }
      assert.equal(await loc('#cTab .cGroup').count(), 0);
      assert.match(await loc('#concertCredit').innerText(), /Position map/);
      assert.equal(await loc('#prevPitch,#nextPitch,#leadGuide').count(), 0);
      assert.equal(await loc('#cView').getAttribute('aria-pressed'), 'true');
      // The example works even when the film has refused to embed.
      await click('#cHear');
      await page.waitForFunction(() => document.querySelector('#cMode').textContent === 'Example');
      await click('#cShow');
      assert.equal(await loc('#cHear').getAttribute('data-playing'), 'true');
      assert.match(await loc('#cExerciseCredit summary').textContent(), /Original exercise by Riftbook/);
      await click('#cUnderstand');
      assert.equal(await loc('#cHear').getAttribute('data-playing'), 'false');
      await click('#cView');
      await click('#cShow');
      await loc('#cPosition').selectOption('12');
      await loc('#cDegree').selectOption('0');
      assert.match(await loc('#cBoard').getAttribute('aria-label'), /12 to 16/);
      await click('#hearPitch');
      await loc('#cSection').selectOption({index: brown ? 5 : 3});
      assert.equal(Number(await loc('#cSeek').inputValue()), brown ? 102.5 : 77.18);
      await click('#cTryAudio');
      await page.waitForFunction(() => document.querySelector('#cMedia')?.currentTime > 50);
      await click('#cHear');
      await page.waitForFunction(() => document.querySelector('#cMode').textContent === 'Example');
      await loc('#cMedia').evaluate(el => el.play());
      await page.waitForFunction(() => document.querySelector('#cHear').getAttribute('data-playing') === 'false');
      await click('#cHear');
      await click('#cSwitch');
      await loc('#cRetry').waitFor();
      assert.equal(await loc('#cHear').getAttribute('data-playing'), 'false');
      if (brown) {
        // A matching synthetic reference exercises the real Worker and decoder.
        // The shipped Capitol reference is checked separately by its digest.
        const ref = Buffer.alloc(602880);
        ref.set(clock.fingerprint(signal));
        await page.route('**/capitol.bin', r => r.fulfill({ body: ref, contentType: 'application/octet-stream' }));
      }
      await loc('#cFile').setInputFiles(brown ? wav : video);
      await page.waitForFunction(() => document.querySelector('#cMedia')?.readyState >= 1);
      if (brown) {
        await loc('#matchTools.aligned').waitFor();
        await click('.cRates [data-tempo="0.75"]');
        assert.equal(await loc('#cMedia').evaluate(el => el.playbackRate), .75);
      } else {
        assert.equal(await loc('#cMedia').evaluate(el => el.videoWidth), 160);
        await loc('#cMedia').evaluate(el => {el.currentTime = 11});
        await page.waitForFunction(() => Number(document.querySelector('#cSeek').value) >= 10);
        await click('#cLoopIt');
        assert.match(await loc('#cHint').innerText(), /whole phrase/);
        await click('#cShow');
        assert.match(await loc('#cHint').innerText(), /whole phrase/);
        await loc('#cSection').selectOption('0');
        await page.waitForFunction(() => document.querySelector('#cMedia').currentTime < 1);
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
      await click('#cPlay');
      await click('#cLoop');
      await click('#cAB');
      await click('#cAB');
      assert.equal(await loc('#cAB').textContent(), 'Set B');
      assert.match(await loc('#cState').textContent(), /half a second/);
      await click('#cNextBar');
      await click('#cAB');
      assert.equal(await loc('#cAB').getAttribute('aria-pressed'), 'true');
      await click('#cClear');
      assert.equal(await loc('#cAB').getAttribute('aria-pressed'), 'false');
      await click('#dismiss');
      await click('.brandLink');
      await page.waitForURL(origin + '/');
      await click('#historyBtn');
      assert.match(await loc('#dialogBody').innerText(), /Found by ear/);
      assert.equal(await loc('.historyList').count(), 2);
      if (brown) assert.match(await loc('#countLabel').innerText(), /2 of 12/);
      await click('#dismiss');
      console.log(width, song, 'practice, progression, playback, timing and fretboard passed');
    }
    for (const song of songs) {
      await page.goto(origin + '/engine/' + song + '/');
      assert.match(await loc('#credit').innerText(), /Riftbook/);
      await loc('#lanes button').first().waitFor();
      await click('#next');
      assert.match(await loc('#bar').innerText(), /^2 \/ /);
      await click('#loop');
      await loc('#file').setInputFiles(song === 'deal' ? wav : video);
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
    console.log(width, 'both offline examples passed');
    // Verify the YouTube clock adapter separately from native audio and video.
    // The test double advances only on explicit clock samples.
    for (const song of songs) {
      await page.goto(origin + '/');
      await click('.watchFilm[href*="' + song + '"]');
      await loc('#cRetry').waitFor();
      await page.evaluate(() => {
        window.YT.Player = class {
          constructor(el, {events}) {
            this.events = events;
            this.t = +new URL(el.src).searchParams.get('start');
            this.id = new URL(el.src).pathname.split('/').pop();
            this.state = 5;
            window.testFilm = this;
            queueMicrotask(() => events.onReady({target:this}));
          }
          getPlayerState() { return this.state; }
          getCurrentTime() { return this.t; }
          getAvailablePlaybackRates() { return [.5, .75, 1]; }
          setPlaybackRate(rate) { this.events.onPlaybackRateChange({data:rate}); }
          playVideo() { this.events.onStateChange({data:this.state = 1}); }
          pauseVideo() { this.events.onStateChange({data:this.state = 2}); }
          cueVideoById({startSeconds}) { this.t = startSeconds; }
          seekTo(t) { this.t = t; }
          destroy() {}
        };
      });
      await click('#cRetry');
      await page.waitForFunction(() => !document.querySelector('#cPlay').disabled);
      const brown = song === 'brown-eyed-women', base = brown ? 0 : 3461;
      assert.deepEqual(await page.evaluate(() => [testFilm.id,testFilm.t]),
        [brown ? 'tiGrgj7vw60' : 'A8rVM8GlD4c', base]);
      // Use the same passage for the example, its tab and the recorded loop.
      const from = brown ? 109.431 : 77.175, to = brown ? 114.041 : 80.683;
      await loc('#cSection').selectOption({ index: brown ? 5 : 3 });
      if (brown) for (let i = 0; i < 3; i++) await click('#cNextBar');
      await click('#cShow');
      assert.equal(await loc('#cRange').textContent(), brown ? 'Bars 50–51' : 'Bars 45–46');
      assert.deepEqual(await loc('.cStep b').allTextContents(), brown ? ['9','12'] : ['9','13']);
      await click('#cLoopIt');
      assert.equal(await page.evaluate(() => testFilm.t), base + from);
      assert.equal(await page.evaluate(() => testFilm.state), 1);
      await page.evaluate(t => {testFilm.t = t}, base + to - .5);
      await page.waitForFunction(() => document.querySelector('.cStep[aria-current=true]')?.dataset.step === '1');
      await page.evaluate(t => {testFilm.t = t}, base + to + .06);
      await page.waitForFunction(t => Math.abs(testFilm.t - t) < .01, base + from);
      await click('#cHear');
      assert.equal(await page.evaluate(() => testFilm.state), 2);
      await page.waitForFunction(() => document.querySelector('#cMode').textContent === 'Example' &&
        document.querySelector('.cStep[aria-current=true]')?.dataset.step === '1');
      assert.equal(await page.evaluate(() => testFilm.t), base + from);
      await page.waitForFunction(() => document.querySelector('#cMode').textContent === 'Now');
      assert.equal(await loc('#cLoopIt').getAttribute('aria-pressed'), 'true');
      if (await loc('#cTiming').isHidden()) await click('#cMore');
      await click('#cTiming');
      await click('#cLate');
      assert.equal(await loc('#cLoopIt').getAttribute('aria-pressed'), 'true');
      assert.ok(Math.abs(await page.evaluate(() => testFilm.t) - (base + from + .1)) < .01);
      await click('#cReset');
      await click('#cTiming');
      // Simulate a late PLAYING just before YouTube confirms our pause.
      await page.evaluate(() => {
        testFilm.events.onStateChange({ data: testFilm.state = 3 });
        testFilm.pauseVideo = function() { delete this.pauseVideo; };
        document.querySelector('#cHear').click();
        testFilm.playVideo();
      });
      await page.waitForFunction(() => document.querySelector('#cMode').textContent === 'Example');
      assert.equal(await page.evaluate(() => testFilm.state), 2);
      await page.evaluate(() => testFilm.playVideo());
      assert.equal(await loc('#cHear').getAttribute('data-playing'), 'false');
      await click('#cLoopIt');
      await click('#cUnderstand');
      assert.deepEqual(await loc('.cStep b').allTextContents(), brown ? ['9','9'] : ['12','13']);
      await click('#cLike');
      assert.equal(await loc('#cExample').isVisible(), false);
      if (brown) {
        assert.match(await loc('#cCue').innerText(), /no verified tab/);
        assert.equal(await loc('#cTab .cGroup').count(), 0);
        await click('#cShow');
      } else {
        assert.ok(await loc('#cTab .cGroup').count() > 0);
        await click('#cView');
      }
      if (brown) {
        await loc('#cSection').selectOption({ index: 14 });
        await click('#cLoopIt');
        await page.evaluate(() => {
          testFilm.t = 313.15;
          testFilm.events.onStateChange({ data: testFilm.state = 0 });
        });
        await page.waitForFunction(() => testFilm.state === 1 && Math.abs(testFilm.t - 301.215) < .01);
        await click('#cLoopIt');
        await loc('#cSection').selectOption({ index: 5 });
        for (let i = 0; i < 3; i++) await click('#cNextBar');
      }
      await loc('#cDegree').selectOption('0');
      assert.notDeepEqual(await loc('.cStep b').allTextContents(), brown ? ['9','12'] : ['9','13']);
      await click('#cHear');
      await click('.cRates [data-tempo="0.5"]');
      assert.equal(await loc('#cHear').getAttribute('data-playing'), 'false');
      assert.equal(await loc('.cRates [data-tempo="0.5"]').getAttribute('aria-pressed'), 'true');
      await loc('#cPosition').selectOption('12');
      await loc('#cDegree').selectOption('0');
      const firstFret = await loc('#cFret').textContent();
      await loc('#cDegree').selectOption('1');
      assert.notEqual(await loc('#cFret').textContent(), firstFret);
      await loc('#cPosition').selectOption('9');
      await click('#cCompare summary');
      for (const [button, start, change, end] of brown ?
        [['#cFirst',118.64,119.778,122.093], ['#cSecond',140.571,141.728,144.043]] :
        [['#cFirst',77.175,78.947,80.683], ['#cSecond',108.658,110.396,112.163]]) {
        await click(button);
        assert.equal(await loc('#cChord').innerText(), 'A');
        assert.ok(Math.abs(await page.evaluate(() => testFilm.t) - base - start) < .01);
        await page.evaluate(t => {testFilm.t = t}, base + change + .03);
        await page.waitForFunction(ch => document.getElementById('cChord').textContent === ch, brown ? 'E' : 'C♯7');
        assert.equal(await loc('#cPitch').textContent(), brown ? 'Try G♯' : 'Try E♯');
        await page.evaluate(t => {testFilm.t = t}, base + end + .1);
        await page.waitForFunction(t => Math.abs(testFilm.t - t) < .01, base + start);
      }
      // Change the recording mid-phrase and keep the score-time loop.
      if (await loc('#cSwitch').isHidden()) await click('#cMore');
      await click('#cSwitch');
      await page.waitForFunction(() => document.querySelector('#cMedia')?.currentTime > 90);
      assert.equal(await loc('#cAB').getAttribute('aria-pressed'), 'true');
      assert.match(await loc('#cClear').innerText(), brown ? /2:20–2:24/ : /1:48–1:52/);
      await loc('#cSection').selectOption('0');
      assert.equal(await loc('#cAB').getAttribute('aria-pressed'), 'false');
      await click('#dismiss');
      await click('#sources');
      assert.equal(await loc('#dialogBody details.provenance').count(), 3);
      await click('#dismiss');
    }
    console.log(width, 'both simulated film clocks, speed and comparison loops passed');
    // A slow first-party fetch must not consume the initial play gesture
    // or let a server with no byte ranges move the study back to phrase one.
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    await page.route('**/audio/study.mp3', async route => {
      // Return the entire recording even when the browser asks for a range.
      if (route.request().resourceType() === 'fetch') await pending;
      await route.fulfill({ status:200, contentType:'audio/wav', body:readFileSync(wav) });
    });
    await page.goto(origin + '/lesson?song=deal&view=tab&phrase=1');
    await page.evaluate(() => {
      const original = audio.play.bind(audio);
      audio.play = () => {
        window.firstURL ??= audio.src;
        return original();
      };
    });
    try {
      await loc('.phraseRow').nth(2).click();
      assert.match(await page.evaluate(() => window.firstURL), /\/audio\/study\.mp3$/);
    } finally { release(); }
    await page.waitForFunction(() => rolling && sel === 2 && pos > 14.25);
    assert.ok(await page.evaluate(() => audio.src.startsWith('blob:') || audio.seekable.end(0) > 14.25));
    assert.ok(Math.abs(await page.evaluate(() => audio.currentTime - pos)) < .15);
    // Paused mix changes must not resume the previous mix. Fail the first
    // warm-up, then verify a user tap can still start the selected track.
    await click('#play');
    await page.evaluate(() => {
      const fetchTrack = window.fetch;
      window.guitarRequests = 0;
      window.fetch = (url, options) => {
        if (String(url).endsWith('guitar.mp3') && ++window.guitarRequests === 1)
          return Promise.reject(new Error('Simulated connection loss'));
        return fetchTrack(url, options);
      };
    });
    await click('#mix');
    await click('[data-mix="guitar"]');
    assert.ok(await page.evaluate(() => audio.paused && !rolling && mix === 'guitar'));
    await click('#play');
    await page.waitForFunction(() => guitarRequests === 2 && rolling && audio.dataset.track === 'guitar' && sel === 2);
    await page.evaluate(() => audio.pause());
    await page.waitForFunction(() => !rolling);
    await page.evaluate(() => audio.play());
    await page.waitForFunction(() => rolling);
    await page.evaluate(() => {
      setLoop(true);
      audio.pause();
      audio.dispatchEvent(new Event('ended'));
    });
    await page.waitForFunction(() => rolling && sel === 2 && pos >= range()[0] && pos < range()[0] + 1);
    console.log(width, 'cold seek, mix retry, native resume and song-end loop passed');
    await page.close();
  }
  assert.deepEqual([...new Set(issues)], []);
} finally {
  if (issues.length) console.warn([...new Set(issues)].slice(0, 5));
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}
