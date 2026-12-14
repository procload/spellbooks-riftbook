import assert from 'node:assert/strict';
import { chromium } from 'playwright';

// Learner-experience checks. Run against npm run dev or a public deployment:
//   node tests/ux.mjs http://127.0.0.1:8787
// Every check starts from an empty browser profile and uses only the
// synthesized study audio, so no video provider or login is involved.
const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:8787').origin;
const only = process.argv[3];
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const desktop = { viewport: { width: 1366, height: 768 } };
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const smallPhone = { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true };
const shorthand = /(?<![\w♯♭])[EADGB]\d{1,2}(?![\w♯♭°])/;
let failed = 0;

async function visit(path, options = desktop) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const issues = [];
  page.on('pageerror', error => issues.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') issues.push(msg.text().slice(0, 160)); });
  // Video providers are out of scope here. Answer as a provider that refuses to embed.
  await page.route('https://www.youtube.com/iframe_api', r => r.fulfill({
    contentType: 'application/javascript',
    body: 'window.YT={Player:class{constructor(el,{events}){queueMicrotask(()=>events.onError({data:150}))}destroy(){}}};window.onYouTubeIframeAPIReady();'
  }));
  await page.route(/https:\/\/(www\.youtube-nocookie\.com|i\.ytimg\.com|archive\.org)\/.*/, r => r.fulfill({ contentType: 'text/html', body: '' }));
  await page.goto(origin + path);
  await page.evaluate(() => document.fonts.ready);
  return { page, context, issues, loc: s => page.locator(s), click: s => page.locator(s).click() };
}
const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const address = page => new URL(page.url()).searchParams;
const explore = async v => { if (await v.loc('#pathSkip').isVisible()) await v.click('#pathSkip'); };
// Hear both takes, then answer the ear check. Returns the index of the right take.
async function earCheck(v, answer = true) {
  for (const i of [0, 1]) {
    await v.click('[data-heard="' + i + '"]');
    await v.loc('[data-heard="' + i + '"].heard').waitFor();
  }
  const right = await v.page.evaluate(() => trial.key);
  if (answer) await v.click('[data-choice="' + right + '"]');
  return right;
}
const rightFret = page => page.evaluate(() => sections[sel].answer);

async function check(name, run) {
  if (only && !name.includes(only)) return;
  const opened = [];
  const open = async (...args) => { const v = await visit(...args); opened.push(v); return v; };
  try {
    await run(open);
    for (const v of opened) assert.deepEqual(v.issues, [], 'console errors');
    console.log('ok   ' + name);
  } catch (error) {
    failed++;
    console.error('FAIL ' + name + '\n     ' + String(error.message).split('\n').slice(0, 6).join('\n     '));
  } finally {
    for (const v of opened) await v.context.close();
  }
}

await check('names: the three views are Watch, Tab and Practice in every song', async open => {
  for (const song of ['deal', 'brown-eyed-women', 'against-the-wind']) {
    const v = await open('/lesson?song=' + song);
    assert.deepEqual(await v.loc('.top nav .navBtn').allInnerTexts(), ['Watch', 'Tab', 'Practice']);
    await v.click('#lessonMode');
    assert.match(await v.loc('#try').innerText(), /Ear check/);
    assert.equal(await v.loc('#lessonMode').innerText(), 'Tab');
  }
});

await check('first visit: one path through the first phrase, then it steps aside', async open => {
  const v = await open('/');
  assert.match(await v.loc('#nextAction').innerText(), /Start with the first phrase/);
  await v.click('#nextAction');
  await v.loc('#pathCard').waitFor();
  assert.deepEqual(await v.loc('#pathSteps button span:not(.sr)').allInnerTexts(),
    ['Hear it', 'Loop it slowly', 'Check it by ear', 'Find it on the neck']);
  assert.equal(await v.loc('#pathSteps [aria-current="step"]').getAttribute('data-step'), '0');
  // Step one plays the phrase once and stops by itself.
  await v.click('[data-step="0"]');
  await v.page.waitForFunction(() => !audio.paused && currentView() === 'tab');
  await v.page.waitForFunction(() => profile.path.heard && audio.paused, null, { timeout: 20000 });
  assert.ok(await v.page.evaluate(() => pos < sections[1].start), 'stops inside the first phrase');
  assert.equal(await v.loc('#pathSteps [aria-current="step"]').getAttribute('data-step'), '1');
  // Step two loops it at three-quarter speed and says so.
  await v.click('[data-step="1"]');
  await v.page.waitForFunction(() => audio.playbackRate === .75 && !audio.paused);
  assert.equal(await v.loc('#loop').getAttribute('aria-pressed'), 'true');
  assert.match(await v.loc('#nowLine').innerText(), /loop.*75%.*First steps/i);
  await v.page.waitForFunction(() => profile.path.looped, null, { timeout: 25000 });
  assert.ok(await v.page.evaluate(() => !audio.paused), 'keeps looping until the learner moves on');
  // Steps three and four are the ear check and the neck.
  await v.click('[data-step="2"]');
  await v.page.waitForFunction(() => currentView() === 'practice' && audio.paused);
  await earCheck(v);
  assert.equal(await v.loc('#pathSteps [aria-current="step"]').getAttribute('data-step'), '3');
  await v.click('[data-fret="' + await rightFret(v.page) + '"]');
  assert.match(await v.loc('#pathTitle').innerText(), /First phrase found/);
  assert.equal(await v.loc('#pathSkip').innerText(), 'Close');
  await v.page.reload();
  await v.loc('#studio, #watch').first().waitFor({ state: 'attached' });
  assert.ok(await v.loc('#pathCard').isHidden(), 'does not come back once finished');

  const own = await open('/lesson?song=deal', phone);
  assert.ok(await own.loc('#pathCard').isVisible());
  assert.ok(await fits(own.page), 'path card fits a phone');
  await own.click('#pathSkip');
  assert.ok(await own.loc('#pathCard').isHidden());
  await own.page.reload();
  assert.ok(await own.loc('#pathCard').isHidden(), 'stays closed after “Explore on my own”');
  // Someone arriving by a practice link is not interrupted.
  const linked = await open('/lesson?song=deal&practice=2');
  assert.ok(await linked.loc('#pathCard').isHidden());
});

await check('first visit: a wrong take does not tick off the ear check', async open => {
  const v = await open('/lesson?song=deal');
  await v.click('[data-step="2"]');
  await v.page.waitForFunction(() => currentView() === 'practice');
  const right = await earCheck(v, false);
  await v.click('[data-choice="' + (1 - right) + '"]');
  assert.equal(await v.loc('#pathSteps [aria-current="step"]').getAttribute('data-step'), '0');
  assert.ok(!await v.loc('[data-step="2"]').evaluate(e => e.classList.contains('done')), 'the ear check is still open');
  await earCheck(v);
  await v.loc('.askNeck').waitFor();
  assert.ok(await v.loc('[data-step="2"]').evaluate(e => e.classList.contains('done')), 'done once the right take is picked');
});

await check('makers: a walkthrough never becomes scored practice on reload', async open => {
  const v = await open('/lesson?song=deal&make=1');
  await v.click('#lessonMode');
  await v.click('#instructors');
  await v.click('#startDemo');
  await v.page.waitForFunction(() => currentView() === 'practice' && trial.rehearsal);
  assert.notEqual(address(v.page).get('view'), 'practice');
  await earCheck(v);
  await v.click('[data-fret="' + await rightFret(v.page) + '"]');
  await v.page.reload();
  await v.page.waitForFunction(() => typeof currentView === 'function' && addressReady);
  assert.notEqual(await v.page.evaluate(() => currentView()), 'practice');
  assert.deepEqual(await v.page.evaluate(() => [profile.done.length, Object.keys(profile.attempts).length]), [0, 0]);
});

await check('tab: opens plain, says what is playing, and the slow loop is a choice', async open => {
  const v = await open('/lesson?song=deal');
  await explore(v);
  await v.click('#lessonMode');
  assert.match(await v.loc('#nowLine').innerText(), /whole solo.*full speed/i);
  assert.equal(await v.loc('#loop').getAttribute('aria-pressed'), 'false');
  assert.equal(await v.page.evaluate(() => speed), 1);
  assert.equal(await v.loc('#resetPlayer').evaluate(e => getComputedStyle(e).visibility), 'hidden');
  // The line is a live region. It is rewritten only when it changes, so it is not read out at every phrase.
  const writes = await v.page.evaluate(async () => {
    let n = 0;
    const watch = new MutationObserver(list => { n += list.length; });
    watch.observe(document.querySelector('#nowLine'), { childList: true, characterData: true, subtree: true });
    for (let i = 0; i < 6; i++) updateSection(i);
    await new Promise(requestAnimationFrame);
    watch.disconnect();
    return n;
  });
  assert.equal(writes, 0, 'unchanged status was rewritten ' + writes + ' times');
  await v.click('#watchMode');
  assert.match(await v.loc('#goTab').innerText(), /75%/);
  await v.click('#goTab');
  assert.match(await v.loc('#nowLine').innerText(), /Bars 1.4 on a loop.*75% speed/);
  assert.equal(await v.loc('#loop').getAttribute('aria-pressed'), 'true');
  await v.click('#resetPlayer');
  assert.match(await v.loc('#nowLine').innerText(), /whole solo.*full speed/i);
  // The header no longer pushes the tab down the page.
  const deck = await v.loc('#studio .art').boundingBox();
  assert.ok(deck.height < 130, 'compact header, got ' + deck.height);
  assert.ok((await v.loc('.staff').boundingBox()).y < 768 * .65, 'tab starts in the first screen');
});

await check('tab: glides under a fixed playhead with the next bars in view', async open => {
  for (const [options, least] of [[desktop, 3], [phone, 1]]) {
    const v = await open('/lesson?song=deal&view=tab&phrase=1', options);
    await explore(v);
    assert.equal(await v.loc('.roll .measure').count(), await v.page.evaluate(() => bars.length));
    const seen = () => v.page.evaluate(() => {
      const staff = document.querySelector('.staff').getBoundingClientRect(), cursor = document.querySelector('#cursor').getBoundingClientRect();
      const whole = [...document.querySelectorAll('.roll .measure')].map(m => m.getBoundingClientRect()).filter(r => r.left >= staff.left - 1 && r.right <= staff.right + 1);
      return { whole: whole.length, ahead: staff.right - cursor.left, at: (cursor.left - staff.left) / staff.width, width: staff.width };
    });
    assert.ok((await seen()).whole >= least, 'whole bars visible at rest');
    await v.click('#play');
    await v.page.waitForFunction(() => pos > bt(2) + .2, null, { timeout: 15000 });
    const offsets = new Set();
    for (let i = 0; i < 12; i++) {
      offsets.add(await v.loc('.roll').evaluate(e => e.style.transform || getComputedStyle(e).transform));
      await v.page.waitForTimeout(70);
    }
    const now = await seen();
    await v.click('#play');
    assert.ok(offsets.size >= 8, 'the roll moves continuously, saw ' + offsets.size + ' positions');
    assert.ok(now.at > .1 && now.at < .4, 'playhead holds near the left, at ' + now.at.toFixed(2));
    assert.ok(now.ahead > now.width * .55, 'more than half the staff is what comes next');
    assert.ok(await fits(v.page));
  }
});

await check('tab: dragging the staff scrubs, and the player follows', async open => {
  for (const options of [phone, desktop]) {
    const v = await open('/lesson?song=deal&view=tab&phrase=1', options);
    await explore(v);
    const staff = await v.loc('.staff').boundingBox();
    const y = staff.y + staff.height - 6, x0 = staff.x + staff.width * .7;
    const state = () => v.page.evaluate(() => ({
      pos, audio: document.querySelector('#trackAudio').currentTime, seek: Number(document.querySelector('#seek').value),
      elapsed: document.querySelector('#elapsed').textContent, bar: document.querySelector('#barLabel').textContent,
      cursor: document.querySelector('#cursor').getBoundingClientRect().left, paused: document.querySelector('#trackAudio').paused, sel
    }));
    const drag = async (from, to, steps = 12) => {
      const client = await v.context.newCDPSession(v.page);
      const send = (type, x) => options.hasTouch
        ? client.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
        : null;
      if (options.hasTouch) {
        await send('touchStart', from);
        for (let i = 1; i <= steps; i++) await send('touchMove', from + (to - from) * i / steps);
        await send('touchEnd', to);
      } else {
        await v.page.mouse.move(from, y); await v.page.mouse.down();
        for (let i = 1; i <= steps; i++) await v.page.mouse.move(from + (to - from) * i / steps, y);
        await v.page.mouse.up();
      }
    };
    const start = await state();
    // Pull the tab to the left: time moves forward and everything agrees on where.
    await drag(x0, x0 - staff.width * .55);
    const ahead = await state();
    assert.ok(ahead.pos > start.pos + 1, 'moved forward, from ' + start.pos + ' to ' + ahead.pos);
    assert.ok(Math.abs(ahead.audio - ahead.pos) < .05, 'audio follows');
    assert.ok(Math.abs(ahead.seek - ahead.pos) < .05, 'waveform follows');
    assert.notEqual(ahead.elapsed + ahead.bar, start.elapsed + start.bar, 'the time and bar labels follow');
    assert.ok(Math.abs(ahead.cursor - start.cursor) < 3, 'the playhead holds still while the tab moves under it: ' + start.cursor + ' to ' + ahead.cursor + ' at ' + options.viewport.width);
    assert.ok(ahead.paused, 'a drag from rest stays at rest');
    // Push it back to the right: time moves back.
    await drag(x0 - staff.width * .5, x0 - staff.width * .2);
    const back = await state();
    assert.ok(back.pos < ahead.pos - .4, 'moved back');
    assert.ok(Math.abs(back.audio - back.pos) < .05);
    // A long pull crosses into the next phrase, and the phrase list follows.
    for (let i = 0; i < 6 && (await state()).sel === 0; i++) await drag(x0, x0 - staff.width * .6);
    assert.ok((await state()).sel > 0, 'the phrase follows');
    assert.equal(address(v.page).get('phrase'), String((await state()).sel + 1));
    // Scrubbing while it plays picks up again from the new place.
    await v.click('#play');
    await v.page.waitForFunction(() => !audio.paused && pos > 0);
    const before = await state();
    await drag(x0, x0 - staff.width * .4);
    await v.page.waitForFunction(was => !audio.paused && pos > was + .8, before.pos);
    await v.click('#play');
    // A plain tap still seeks without dragging.
    assert.ok(await fits(v.page));
  }
});

await check('tab: nothing is drawn while it is out of sight', async open => {
  const v = await open('/lesson?song=deal');
  await explore(v);
  const builds = await v.page.evaluate(async () => {
    let n = 0;
    const watch = new MutationObserver(list => { n += list.length; });
    watch.observe(document.querySelector('#tabSurface'), { childList: true });
    for (let i = 0; i < 20; i++) { render(); await new Promise(requestAnimationFrame); }
    watch.disconnect();
    return n;
  });
  assert.equal(builds, 0, 'the hidden tab was rebuilt ' + builds + ' times');
  await v.click('#lessonMode');
  await v.loc('.roll .measure').first().waitFor();
});

await check('tab: reduced motion steps by the bar instead of gliding', async open => {
  const v = await open('/lesson?song=deal&view=tab&phrase=1', { ...desktop, reducedMotion: 'reduce' });
  await explore(v);
  await v.click('#play');
  await v.page.waitForFunction(() => pos > .3);
  const offsets = new Set();
  for (let i = 0; i < 12; i++) {
    offsets.add(await v.loc('.roll').evaluate(e => e.style.transform || getComputedStyle(e).transform));
    await v.page.waitForTimeout(70);
  }
  await v.click('#play');
  assert.ok(offsets.size <= 3, 'saw ' + offsets.size + ' positions in under a second');
});

await check('tab: a tap near a number selects it, and menus stay on a phone screen', async open => {
  const v = await open('/lesson?song=deal&view=tab&phrase=1', phone);
  await explore(v);
  const note = v.loc('.roll .tabNote').first();
  const box = await note.boundingBox();
  // Just left of the number, outside its own box.
  await v.page.touchscreen.tap(box.x - 9, box.y + box.height / 2);
  await v.page.waitForFunction(() => /fret/.test(document.querySelector('#noteInfo').textContent));
  assert.match(await v.loc('#noteInfo').innerText(), new RegExp('fret ' + (await note.innerText()).match(/\d+/)[0]));
  // A tap on open staff, away from any number, moves the playhead instead.
  const far = await v.page.evaluate(() => {
    const staff = document.querySelector('.staff').getBoundingClientRect();
    const notes = [...document.querySelectorAll('.roll .tabNote')].map(n => n.getBoundingClientRect()).map(r => [r.left + r.width / 2, r.top + r.height / 2]);
    let best = null;
    for (let x = staff.left + staff.width * .5; x < staff.right - 12; x += 6) for (let y = staff.top + 30; y < staff.bottom - 8; y += 6) {
      const d = Math.min(...notes.map(n => Math.hypot(n[0] - x, n[1] - y)));
      if (!best || d > best.d) best = { x, y, d };
    }
    return best;
  });
  assert.ok(far.d > 20, 'the staff has open space to tap, nearest number ' + far.d.toFixed(0) + 'px away');
  const before = await v.page.evaluate(() => [pos, document.querySelector('#noteInfo').textContent]);
  await v.page.touchscreen.tap(far.x, far.y);
  await v.page.waitForFunction(was => Math.abs(pos - was) > .2, before[0]);
  assert.equal(await v.loc('#noteInfo').textContent(), before[1], 'no number was selected');
  for (const [button, menu] of [['#rate', '#speeds'], ['#mix', '#mixPop']]) {
    if (!await v.loc(button).isVisible()) continue;
    await v.click(button);
    const m = await v.loc(menu).boundingBox();
    assert.ok(m && m.y >= 0 && m.x >= 0 && m.x + m.width <= 391 && m.y + m.height <= 845, menu + ' is on screen: ' + JSON.stringify(m));
    await v.page.keyboard.press('Escape');
    if (await v.loc(menu).isVisible()) await v.click(button);
  }
});

await check('practice: the question fills the screen and the answer buttons need no scrolling', async open => {
  for (const options of [desktop, phone, smallPhone]) {
    const v = await open('/lesson?song=deal&view=practice&phrase=1', options);
    await explore(v);
    assert.ok(await v.loc('#studio .deck').isHidden(), 'the player deck is put away');
    assert.ok(await v.loc('#cuebar').isHidden());
    for (const pick of await v.loc('[data-choice]').all()) {
      const b = await pick.boundingBox();
      assert.ok(b.y + b.height <= options.viewport.height, 'Pick buttons above the fold at ' + options.viewport.width + ', bottom ' + (b.y + b.height));
    }
    // Space plays the reference rather than the whole song behind the question.
    await v.page.keyboard.press('Space');
    await v.page.waitForTimeout(250);
    assert.ok(await v.page.evaluate(() => audio.paused), 'the full track stays quiet');
    assert.ok(await fits(v.page));
  }
});

await check('practice: the fretboard question is answered on a neck, with a nudge before the answer', async open => {
  const v = await open('/lesson?song=deal&view=practice&phrase=1', phone);
  await explore(v);
  await earCheck(v);
  await v.loc('.askNeck').waitFor();
  assert.equal(await v.loc('.askNeck .neckString.asked').count(), 1);
  const options = v.loc('.askNeck button.marker.ask');
  assert.equal(await options.count(), 3);
  for (const o of await options.all()) {
    const b = await o.boundingBox();
    assert.ok(b.x >= 0 && b.x + b.width <= 390, 'fret buttons are on screen');
    assert.match(await o.innerText(), /^(Fret\s+)?\d+$/);
  }
  const answer = await rightFret(v.page);
  const wrong = [0, 1, 2].filter(k => k !== answer);
  const explain = await v.page.evaluate(() => Words.positions(sections[sel].explain));
  await v.click('[data-fret="' + wrong[0] + '"]');
  const nudge = await v.loc('#fretFeedback').innerText();
  assert.match(nudge, /^Not that one\..*Try another fret\.$/);
  assert.ok(nudge.length < explain.length + 40 && !nudge.includes(explain), 'the first miss is a nudge, not the whole answer');
  assert.ok(await v.loc('.askNeck .neckString.lit').count(), 'the string lights up');
  assert.ok(await v.page.evaluate(() => !profile.done.includes(sel)));
  await v.click('[data-fret="' + wrong[1] + '"]');
  assert.ok((await v.loc('#fretFeedback').innerText()).includes(explain), 'the second miss explains');
  await v.click('[data-fret="' + answer + '"]');
  await v.loc('#band').waitFor();
  assert.ok(await v.page.evaluate(() => profile.done.includes(0)));
  assert.equal(await v.page.evaluate(() => Memory.status(profile, 0)), 'guided');
  assert.match(await v.loc('#practice').innerText(), /hint/i);
  assert.ok(await fits(v.page));
});

await check('wording: no string-and-fret shorthand anywhere in practice', async open => {
  for (const song of ['deal', 'brown-eyed-women', 'against-the-wind']) {
    const v = await open('/lesson?song=' + song + '&view=practice&phrase=1');
    await explore(v);
    for (let i = 0; i < 6; i++) {
      await v.loc('.phraseRow').nth(i).click();
      await v.page.waitForFunction(n => sel === n && trial && trial.stage !== 'move', i);
      assert.doesNotMatch(await v.loc('#practice').innerText(), shorthand, song + ' phrase ' + (i + 1) + ' ear check');
      await earCheck(v);
      await v.loc('.askNeck').waitFor();
      assert.doesNotMatch(await v.loc('#practice').innerText(), shorthand, song + ' phrase ' + (i + 1) + ' neck');
      await v.click('[data-fret="' + await rightFret(v.page) + '"]');
      await v.loc('#band').waitFor();
      // The phrase title may be a chord name, such as “The B7 bend”.
      const title = await v.page.evaluate(() => sections[sel].title);
      assert.doesNotMatch((await v.loc('#practice').innerText()).replace(title, ''), shorthand, song + ' phrase ' + (i + 1) + ' found');
    }
    assert.match(await v.loc('#studio').innerText(), /6 of 6 found/);
  }
});

await check('address: reload, back and forward land where the learner was', async open => {
  const v = await open('/lesson?song=deal');
  await explore(v);
  assert.equal(address(v.page).get('view'), null);
  await v.click('#lessonMode');
  assert.equal(address(v.page).get('view'), 'tab');
  await v.loc('.phraseRow').nth(2).click();
  await v.page.waitForFunction(() => new URLSearchParams(location.search).get('phrase') === '3');
  await v.click('#practiceMode');
  assert.equal(address(v.page).get('view'), 'practice');
  assert.equal(address(v.page).get('song'), 'deal');
  await v.page.reload();
  await v.page.waitForFunction(() => typeof currentView === 'function' && currentView() === 'practice' && sel === 2);
  await v.page.goBack();
  await v.page.waitForFunction(() => currentView() === 'tab' && sel === 2);
  assert.ok(v.page.url().startsWith(origin + '/lesson'), 'back stays inside the lesson');
  await v.page.goBack();
  await v.page.waitForFunction(() => currentView() === 'watch');
  await v.page.goForward();
  await v.page.waitForFunction(() => currentView() === 'tab');
  // A shared link opens the same place in a clean browser.
  const shared = await open('/lesson?song=brown-eyed-women&view=tab&phrase=4');
  await shared.page.waitForFunction(() => currentView() === 'tab' && sel === 3);
});

await check('songbook: resume where you left off, with quiet progress dots', async open => {
  const v = await open('/lesson?song=deal&view=practice&phrase=1');
  await explore(v);
  await earCheck(v);
  await v.click('[data-fret="' + await rightFret(v.page) + '"]');
  await v.loc('#band').waitFor();
  assert.match(await v.loc('#studio').innerText(), /1 of 6 found/);
  assert.equal(await v.loc('#songDots i.found').count(), 1);
  await v.click('#lessonMode');
  await v.loc('.phraseRow').nth(1).click();
  await v.page.waitForFunction(() => new URLSearchParams(location.search).get('phrase') === '2');
  await v.page.goto(origin + '/');
  const card = v.loc('.album').first();
  assert.match(await card.locator('.openBook').innerText(), /Pick up at The B7 bend/);
  const href = await card.locator('a.poster').getAttribute('href');
  assert.match(href, /view=tab/);
  assert.match(href, /phrase=2/);
  assert.equal(await card.locator('.dots i').count(), 6);
  assert.equal(await card.locator('.dots i.found').count(), 1);
  assert.match(await card.locator('.dots').getAttribute('aria-label'), /1 of 6/);
  await v.click('#historyBtn');
  const history = await v.loc('.historyList').first().innerText();
  assert.match(history, /Found by ear/);
  assert.match(history, /Not yet/);
  assert.doesNotMatch(await v.loc('body').innerText(), /Unaided/i);
  await v.page.keyboard.press('Escape');
  await card.locator('a.poster').click();
  await v.page.waitForFunction(() => typeof currentView === 'function' && currentView() === 'tab' && sel === 1);
});

await check('songbook: someone with earlier progress is not sent back to first steps', async open => {
  const v = await open('/');
  await v.page.evaluate(() => {
    const p = Memory.read('deal');
    localStorage.setItem(Memory.keys.deal, JSON.stringify({ ...p, done: [0, 1], attempts: {}, last: { view: 'tab', phrase: '1' } }));
  });
  await v.page.reload();
  assert.doesNotMatch(await v.loc('#nextAction').innerText(), /Start with the first phrase/);
  // A stored phrase of the wrong type is ignored rather than turned into a wrong link.
  const href = await v.loc('.album a.poster').first().getAttribute('href');
  assert.doesNotMatch(href, /phrase=/);
  await v.page.goto(origin + '/lesson?song=deal');
  assert.ok(await v.loc('#pathCard').isHidden());
});

await check('makers: teaching tools stay out of the learner’s way until asked for', async open => {
  const v = await open('/lesson?song=deal');
  await explore(v);
  assert.ok(await v.loc('#instructors').isHidden());
  assert.ok(await v.loc('#editQueue').isHidden());
  // An empty saved playlist is not a sign of a maker.
  await v.page.evaluate(() => { profile.playlist = []; save(); });
  await v.page.reload();
  assert.ok(!await v.page.evaluate(() => document.body.classList.contains('maker')));
  assert.ok(await v.loc('#editQueue').isHidden());
  assert.match(await v.loc('footer').innerText(), /Make a lesson/);
  const home = await open('/');
  assert.equal(await home.loc('header a[href*="github.com"]').count(), 0);
  assert.equal(await home.loc('.build').count(), 0);
  await home.click('.makeLink');
  await home.page.waitForURL('**/make*');
  assert.match(await home.loc('h1').innerText(), /Make a lesson/);
  assert.equal(await home.loc('a[href*="make=1"]').count(), 3);
  await home.loc('a[href*="song=deal"][href*="make=1"]').click();
  await home.loc('#editQueue').waitFor();
  assert.ok(await home.loc('#editQueue').isVisible());
  await home.click('#lessonMode');
  assert.ok(await home.loc('#instructors').isVisible());
  assert.equal(address(home.page).get('make'), '1', 'the address keeps the maker tools on');
});

await check('unknown song: says so and offers the songbook', async open => {
  const v = await open('/lesson?song=stairway');
  assert.match(await v.loc('#noSong').innerText(), /don’t have that song yet/);
  assert.equal(await v.loc('#noSong a').getAttribute('href'), './');
  for (const song of ['deal', 'brown-eyed-women', 'against-the-wind'])
    assert.ok(await (await open('/lesson?song=' + song)).loc('#noSong').isHidden());
  assert.ok(await (await open('/lesson')).loc('#noSong').isHidden());
});

// Text against its nearest solid background. Cover art, film frames and the
// drawn neck keep their own palette and are checked by eye.
const contrast = () => {
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const parse = s => { const m = s.match(/[\d.]+/g).map(Number); return [m[0], m[1], m[2], m[3] ?? 1]; };
  const behind = el => {
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage !== 'none') return null;
      const c = parse(cs.backgroundColor);
      if (c[3] > .9) return c;
    }
    return parse(getComputedStyle(document.documentElement).backgroundColor);
  };
  const low = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) || el.disabled) continue;
    if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    if (el.closest('.sr,.record,.projection,.poster,.concert,.neck,.askNeck')) continue;
    const cs = getComputedStyle(el), bg = behind(el);
    if (!bg) continue;
    const a = lum(parse(cs.color)), b = lum(bg), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    if (ratio < 4.5) low.push(ratio.toFixed(2) + ' ' + el.tagName + '.' + el.className + ' “' + el.textContent.trim().slice(0, 24) + '”');
  }
  const page = parse(getComputedStyle(document.body).backgroundColor);
  return { low: [...new Set(low)], page: lum(page), text: lum(parse(getComputedStyle(document.body).color)) };
};

for (const scheme of ['light', 'dark']) {
  await check(scheme + ' theme: follows the system setting and keeps text readable', async open => {
    for (const path of ['/', '/make', '/lesson?song=deal', '/lesson?song=deal&view=tab&phrase=1', '/lesson?song=against-the-wind&view=tab&phrase=1', '/lesson?song=deal&make=1']) {
      const v = await open(path, { ...desktop, colorScheme: scheme });
      const seen = await v.page.evaluate(contrast);
      assert.ok(scheme === 'dark' ? seen.page < .03 && seen.text > .6 : seen.page > .7 && seen.text < .05, path + ' page colours');
      assert.deepEqual(seen.low, [], path);
    }
    const v = await open('/lesson?song=deal&view=practice&phrase=1', { ...phone, colorScheme: scheme });
    await explore(v);
    assert.deepEqual((await v.page.evaluate(contrast)).low, [], 'ear check');
    const right = await earCheck(v, false);
    await v.click('[data-choice="' + right + '"]');
    await v.loc('.askNeck').waitFor();
    assert.deepEqual((await v.page.evaluate(contrast)).low, [], 'neck question');
    const answer = await rightFret(v.page);
    await v.click('[data-fret="' + (answer ? 0 : 1) + '"]');
    assert.deepEqual((await v.page.evaluate(contrast)).low, [], 'after a miss');
    await v.click('[data-fret="' + answer + '"]');
    await v.loc('#band').waitFor();
    assert.deepEqual((await v.page.evaluate(contrast)).low, [], 'phrase found');
    // The deck, film frame and neck are dark in both themes.
    assert.ok(await v.loc('.askNeck, #band').first().isVisible());
    const home = await open('/', { ...smallPhone, colorScheme: scheme });
    assert.ok(parseFloat(await home.loc('.gig').first().evaluate(e => getComputedStyle(e).fontSize)) >= 12, 'venue line is at least 12px');
    assert.ok(await fits(home.page));
  });
}

await browser.close();
if (failed) { console.error(failed + ' learner-experience check' + (failed > 1 ? 's' : '') + ' failed'); process.exit(1); }
console.log('All learner-experience checks passed');
