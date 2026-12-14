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
// A tap on a fret only plays it. Choosing it is a second, separate step.
async function chooseFret(v, k) {
  await v.click('[data-fret="' + k + '"]');
  await v.click('#fretChoose');
}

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

await check('concert: an exact bar link teaches an exercise even when the film is blocked', async open => {
  const { page,loc,click } = await open('/lesson?song=brown-eyed-women&film=1&bar=50', phone);
  await loc('#cTryAudio').waitFor();
  assert.match(await loc('#cCue').innerText(), /C♯.*high E.*fret 9.*C♯m.*fret 12/);
  assert.equal(await loc('#cRange').innerText(), 'Bars 50–51');
  assert.deepEqual(await loc('#cTab .cMeasure small').allInnerTexts(), ['50','51']);
  assert.equal(await loc('#cLoopIt').innerText(), 'Loop audio');
  assert.ok(await page.evaluate(() => {
    const modal = document.querySelector('#modal');
    return modal.scrollWidth <= modal.clientWidth &&
      document.querySelector('#cShow').getBoundingClientRect().bottom <= innerHeight;
  }));
  await click('#cHear');
  await page.waitForFunction(() => document.getElementById('cMode').textContent === 'Example');
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  assert.equal(await loc('#cHear').getAttribute('data-playing'),'false');
  await click('#cShow');
  await click('#cExercise button:last-child');
  await click('#cUnderstand');
  assert.match(await loc('#cCue').innerText(), /third of A.*root of C♯/);
  assert.match(await loc('#cExercise button:last-child').innerText(), /Hold/);
  await click('#cLike');
  assert.equal(await loc('#cBoard [fill="#ffab69"]').count(), 0);
  assert.match(await loc('#cCue').innerText(), /no verified tab/);
  await click('#cToStudy');
  await loc('#tabSurface').waitFor();
  assert.match(await loc('#studyCredit summary').innerText(), /Original exercise/);
  assert.equal(await loc('#modal').isVisible(),false);
  assert.equal(await page.evaluate(() => sel), 2);
  await page.goto(origin + '/lesson?song=brown-eyed-women&film=1&bar=63');
  await click('#cLike');
  await click('#cToStudy');
  await loc('#tabSurface').waitFor();
  assert.equal(await page.evaluate(() => sel), 4);
});

await check('concert: bad bar links keep the requested start or solo cue', async open => {
  const { page,loc } = await open('/lesson?song=brown-eyed-women&film=solo&bar=50');
  assert.equal(await loc('#cBar').textContent(), 'Bar 50');
  for (const value of ['0', '1.5', '140', 'invalid']) {
    await page.goto(origin + '/lesson?song=brown-eyed-women&film=solo&bar=' + value);
    assert.equal(await loc('#cBar').textContent(), 'Bar 47');
  }
  await page.goto(origin + '/lesson?song=deal&film=solo&bar=1');
  assert.equal(await loc('#cBar').textContent(), 'Bar 1');
  await page.goto(origin + '/lesson?song=deal&film=1&bar=64');
  assert.equal(await loc('#cBar').textContent(), 'Bar 64');
  await page.goto(origin + '/lesson?song=deal&film=1&bar=-1');
  assert.equal(await loc('#cBar').textContent(), 'Bar 1');
  await page.evaluate(() => {AudioContext.prototype.resume = () => Promise.reject(new Error('Blocked audio'))});
  await loc('#cHear').click();
  await loc('#cHint').waitFor();
  assert.match(await loc('#cHint').innerText(), /Example audio unavailable/);
  assert.equal(await loc('#cHear').getAttribute('data-playing'),'false');
});

await check('names: the three views are Watch, Tab and Practice in every song', async open => {
  for (const song of ['deal', 'brown-eyed-women']) {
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
  assert.match(await v.loc('#nowLine').innerText(), /loop.*75%.*Loop it slowly/i);
  await v.page.waitForFunction(() => profile.path.looped, null, { timeout: 25000 });
  assert.ok(await v.page.evaluate(() => !audio.paused), 'keeps looping until the learner moves on');
  // Steps three and four are the ear check and the neck.
  await v.click('[data-step="2"]');
  await v.page.waitForFunction(() => currentView() === 'practice' && audio.paused);
  await earCheck(v);
  assert.equal(await v.loc('#pathSteps [aria-current="step"]').getAttribute('data-step'), '3');
  await chooseFret(v, await rightFret(v.page));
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
  await v.loc('.askNeck:not(.start)').waitFor();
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
  await chooseFret(v, await rightFret(v.page));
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
  await v.loc('.askNeck:not(.start)').waitFor();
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
  // Trying a fret is not an answer: every fret can be heard before one is chosen.
  assert.ok(await v.loc('#fretChoose').isDisabled());
  for (const k of [0, 1, 2]) {
    await v.click('[data-fret="' + k + '"]');
    assert.equal(await v.loc('[data-fret="' + k + '"]').getAttribute('aria-pressed'), 'true');
  }
  assert.match(await v.loc('#fretChoose').innerText(), /^Choose fret \d+$/);
  assert.doesNotMatch(await v.loc('#fretFeedback').innerText(), /Not that one/);
  assert.ok(await v.page.evaluate(() => !profile.attempts[sel]?.needsFret), 'listening leaves no mark');
  const box = await v.loc('#fretChoose').boundingBox();
  assert.ok(box.y >= 0 && box.y + box.height <= 844, 'the choose button is on screen once a fret is picked');
  await chooseFret(v, wrong[0]);
  assert.ok(await v.loc('#fretChoose').isDisabled(), 'a miss clears the pick');
  const nudge = await v.loc('#fretFeedback').innerText();
  assert.match(nudge, /^Not that one\..*Try another fret\.$/);
  assert.ok(nudge.length < explain.length + 40 && !nudge.includes(explain), 'the first miss is a nudge, not the whole answer');
  assert.ok(await v.loc('.askNeck .neckString.lit').count(), 'the string lights up');
  assert.ok(await v.page.evaluate(() => !profile.done.includes(sel)));
  await chooseFret(v, wrong[1]);
  assert.ok((await v.loc('#fretFeedback').innerText()).includes(explain), 'the second miss explains');
  await chooseFret(v, answer);
  await v.loc('#band').waitFor();
  assert.ok(await v.page.evaluate(() => profile.done.includes(0)));
  assert.equal(await v.page.evaluate(() => Memory.status(profile, 0)), 'guided');
  assert.match(await v.loc('#practice').innerText(), /hint/i);
  assert.ok(await fits(v.page));
});

await check('wording: no string-and-fret shorthand anywhere in practice', async open => {
  for (const song of ['deal', 'brown-eyed-women']) {
    const v = await open('/lesson?song=' + song + '&view=practice&phrase=1');
    await explore(v);
    for (let i = 0; i < 6; i++) {
      await v.loc('.phraseRow').nth(i).click();
      await v.page.waitForFunction(n => sel === n && trial && trial.stage !== 'move', i);
      assert.doesNotMatch(await v.loc('#practice').innerText(), shorthand, song + ' phrase ' + (i + 1) + ' ear check');
      await earCheck(v);
      await v.loc('.askNeck:not(.start)').waitFor();
      assert.doesNotMatch(await v.loc('#practice').innerText(), shorthand, song + ' phrase ' + (i + 1) + ' neck');
      await chooseFret(v, await rightFret(v.page));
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
  await chooseFret(v, await rightFret(v.page));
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
  assert.equal(await home.loc('a[href*="make=1"]').count(), 2);
  await home.loc('a[href*="song=deal"][href*="make=1"]').click();
  await home.page.waitForLoadState('load');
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
  for (const song of ['deal', 'brown-eyed-women'])
    assert.ok(await (await open('/lesson?song=' + song)).loc('#noSong').isHidden());
  assert.ok(await (await open('/lesson')).loc('#noSong').isHidden());
});

// Text against its nearest solid background. Cover art, film frames and the
// drawn neck keep their own palette and are checked by eye.
const contrast = (skip = '.sr,.record,.projection,.poster,.concert,.neck,.askNeck') => {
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
    if (el.closest(skip)) continue;
    const cs = getComputedStyle(el), bg = behind(el);
    if (!bg) continue;
    const a = lum(parse(cs.color)), b = lum(bg), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    if (ratio < 4.5) low.push(ratio.toFixed(2) + ' ' + el.tagName + '.' + el.className + ' “' + el.textContent.trim().slice(0, 24) + '”');
  }
  const page = parse(getComputedStyle(document.body).backgroundColor);
  return { low: [...new Set(low)], page: lum(page), text: lum(parse(getComputedStyle(document.body).color)) };
};

// Seed stored progress, as a returning learner would have it.
async function remember(v, key, value) {
  await v.page.evaluate(([k, x]) => localStorage.setItem(k, JSON.stringify(x)), [key, value]);
}
const DEAL = 'riftbook.deal.sessions.v1', BROWN = 'riftbook.brown.sessions.v1';

await check('first visit: every step stays readable on a phone', async open => {
  for (const size of [phone, smallPhone]) {
    const v = await open('/lesson?song=deal', size);
    await v.page.evaluate(() => { profile.path.heard = profile.path.looped = true; save(); firstSteps.refresh(); });
    await v.click('[data-step="2"]');
    await v.page.waitForFunction(() => currentView() === 'practice');
    await earCheck(v);
    await v.loc('.askNeck:not(.start)').waitFor();
    assert.equal(await v.loc('#pathSteps [aria-current="step"]').getAttribute('data-step'), '3');
    const card = await v.loc('#pathCard').boundingBox(), skip = await v.loc('#pathSkip').boundingBox();
    for (const b of await v.loc('#pathSteps button').all()) {
      const box = await b.boundingBox();
      assert.ok(box.x >= card.x && box.x + box.width <= card.x + card.width + .5, 'each step sits inside the card');
      const apart = box.x + box.width <= skip.x || box.x >= skip.x + skip.width || box.y + box.height <= skip.y || box.y >= skip.y + skip.height;
      assert.ok(apart, 'no step sits under “Explore on my own”');
    }
    const label = v.loc('#pathSteps .current span:not(.sr)');
    assert.equal(await label.innerText(), 'Find it on the neck');
    assert.ok(await label.evaluate(e => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= innerWidth), 'the current step is not cut off');
    assert.ok(await fits(v.page));
  }
  // On a laptop the steps card is not cut off at the top when a step scrolls to the tab.
  const v = await open('/lesson?song=deal');
  await v.click('[data-step="0"]');
  await v.page.waitForFunction(() => !audio.paused && currentView() === 'tab');
  await v.page.waitForTimeout(400);
  assert.ok((await v.loc('#pathCard').boundingBox()).y >= -1, 'the whole steps card is in view');
  assert.ok((await v.loc('.staff').first().boundingBox()).y < 768, 'and so is the tab');
});

await check('practice: a found phrase has one main action and stays in the song', async open => {
  const v = await open('/lesson?song=deal&view=practice&phrase=1');
  await explore(v);
  await earCheck(v);
  await chooseFret(v, await rightFret(v.page));
  await v.loc('#band').waitFor();
  assert.equal(await v.loc('#practice .cta').count(), 1, 'one main action');
  assert.match(await v.loc('#proceed').innerText(), /^Next phrase/);
  assert.equal(await v.loc('#practice .handoff').count(), 0, 'another song is not offered after one phrase');
  await v.click('#proceed');
  await v.page.waitForFunction(() => sel === 1 && trial.stage === 'listen');
  // Once half the song is found, the next song is offered.
  const half = await open('/');
  await remember(half, DEAL, { done: [0, 1], attempts: {}, path: { closed: true } });
  await half.page.goto(origin + '/lesson?song=deal&view=practice&phrase=3');
  await earCheck(half);
  await chooseFret(half, await rightFret(half.page));
  await half.loc('#band').waitFor();
  assert.match(await half.loc('#practice .handoff').innerText(), /Brown-Eyed Women/);
  assert.equal(await half.loc('#proceed').getAttribute('data-next'), '3', 'next is the first phrase still open');
});

await check('three-phrase practice: survives a reload, names a slower take honestly, and the songbook knows when it is done', async open => {
  const v = await open('/');
  await remember(v, DEAL, { done: [0], attempts: { 0: { help: true, at: 1 } }, path: { closed: true } });
  await v.page.reload();
  assert.match(await v.loc('#nextAction').innerText(), /Practice three phrases/);
  await v.click('#nextAction');
  await v.page.waitForFunction(() => typeof trial === 'object' && trial?.plan);
  const plan = await v.page.evaluate(() => trial.plan);
  assert.match(await v.loc('.pathLabel').innerText(), /1 \/ 3/);
  // The page chose the slower pair. Answering it right first time is not a hint.
  assert.ok(await v.page.evaluate(() => trial.carry && trial.easy));
  await earCheck(v);
  await chooseFret(v, await rightFret(v.page));
  await v.loc('#band').waitFor();
  assert.equal(await v.page.evaluate(() => Memory.status(profile, sel)), 'slow');
  assert.match(await v.loc('.finishLine').innerText(), /slower take/);
  assert.doesNotMatch(await v.loc('.finishLine').innerText(), /hint/i);
  await v.click('#proceed');
  await v.page.waitForFunction(n => sel === n && trial.stage === 'listen', plan[1]);
  assert.equal(address(v.page).get('plan'), '1', 'the practice stays in the address');
  await v.page.reload();
  await v.page.waitForFunction(() => typeof currentView === 'function' && addressReady && currentView() === 'practice');
  assert.equal(await v.page.evaluate(() => sel), plan[1]);
  assert.match(await v.loc('.pathLabel').innerText(), /2 \/ 3/, 'a reload keeps the place in the three');
  // Asking for the three phrases again returns to the same three, at the first one still open.
  const began = await v.page.evaluate(() => profile.plan.at);
  await v.page.evaluate(() => transfer.begin());
  assert.deepEqual(await v.page.evaluate(() => [profile.plan.at, profile.plan.sequence, sel, trial.stage]), [began, plan, plan[1], 'listen']);
  for (const n of [1, 2]) {
    await earCheck(v);
    await chooseFret(v, await rightFret(v.page));
    await v.loc('#band').waitFor();
    if (n === 1) { await v.click('#proceed'); await v.page.waitForFunction(k => sel === k && trial.stage === 'listen', plan[2]); }
  }
  assert.match(await v.loc('.finishLine').innerText(), /Three-phrase practice complete/);
  assert.equal(await v.page.evaluate(() => profile.plan.done), true, 'the finish is remembered');
  assert.match(await v.loc('#proceed').innerText(), /Next phrase/, 'the rest of this song is still offered');
  assert.equal(await v.loc('#practice .handoff').count(), 0);
  // A reload after the third phrase is plain practice, not the three begun again.
  assert.equal(address(v.page).get('plan'), '1');
  await v.page.reload();
  await v.page.waitForFunction(() => typeof currentView === 'function' && addressReady && currentView() === 'practice');
  assert.deepEqual(await v.page.evaluate(() => [sel, !!trial.plan, profile.plan.at]), [plan[2], false, began]);
  assert.equal(await v.loc('.pathLabel').count(), 0);
  const open3 = await v.page.evaluate(() => sections.findIndex((_, i) => !profile.done.includes(i)));
  await v.page.goto(origin + '/');
  assert.match(await v.loc('#carryBody').innerText(), /Three-phrase practice complete\. 3 of 6 phrases found here\. Next, /);
  assert.match(await v.loc('#nextAction').innerText(), /Practice the next phrase/);
  assert.match(await v.loc('#nextAction').getAttribute('href'), new RegExp('view=practice&phrase=' + (open3 + 1) + '$'));
  // The cover offers a phrase still open, not the one just found.
  const cover = v.loc('.album').nth(1);
  assert.match(await cover.locator('a.poster').getAttribute('href'), new RegExp('view=practice&phrase=(?!' + (plan[2] + 1) + '$)\\d$'));
  await v.click('#historyBtn');
  assert.match(await v.loc('.historyList').nth(1).innerText(), /Found by ear, slower take/);
  await v.page.keyboard.press('Escape');
  await v.click('#nextAction');
  await v.page.waitForFunction(k => typeof currentView === 'function' && currentView() === 'practice' && sel === k, open3);
  assert.equal(await v.loc('.pathLabel').count(), 0, 'the next phrase is not counted as part of the finished three');
});

await check('practice: a starting shape far from the choices is still drawn', async open => {
  const v = await open('/lesson?song=brown-eyed-women&view=practice&phrase=1', phone);
  await earCheck(v);
  await v.loc('.askNeck:not(.start)').waitFor();
  assert.ok(await v.loc('.askNeck.start .marker.ghost').count() >= 2, 'the shape has a neck of its own');
  assert.equal(await v.loc('.askNeck.start button').count(), 0, 'which cannot be mistaken for the question');
  assert.match(await v.loc('.askNeck.start').getAttribute('aria-label'), /^Starting shape: /);
  // The neck says aloud which frets it draws, and they are the ones numbered on it.
  const drawn = await v.loc('.askNeck:not(.start) .fretNum').allInnerTexts();
  assert.equal(await v.loc('.askNeck:not(.start)').getAttribute('aria-label'), 'Fretboard, frets ' + drawn[0] + ' to ' + drawn.at(-1) + '. Choose on the ' + await v.page.evaluate(() => stringNames[sections[sel].string]) + ' string.');
  assert.ok(await fits(v.page));
  // Inlays are smaller than any note marker.
  const inlay = await v.loc('.askNeck:not(.start) .inlay').first().boundingBox(), mark = await v.loc('.marker.ask').first().boundingBox();
  assert.ok(inlay.width <= 9 && inlay.width < mark.width / 3);
});

await check('concert: follows the dark setting, says what each tab is, and leaves the address when closed', async open => {
  for (const [path, size] of [['/lesson?song=deal&film=solo', desktop], ['/lesson?song=brown-eyed-women&film=1&bar=50', phone]]) {
    const v = await open(path, { ...size, colorScheme: 'dark' });
    await v.loc('#cTryAudio').waitFor();
    assert.ok(await v.loc('#modal').evaluate(e => { const c = getComputedStyle(e).backgroundColor.match(/\d+/g).map(Number); return c[0] + c[1] + c[2] < 150; }), 'the concert view is dark');
    await v.click('#cShow');
    await v.loc('#cExercise').waitFor();
    const seen = await v.page.evaluate(contrast, '.sr,.cCinema,.record,.projection,.poster,main,header,footer');
    assert.deepEqual(seen.low, [], 'concert text is readable in the dark');
    // The solo itself, with a note lit as it is while playing.
    if (path.includes('film=solo')) {
      await v.loc('.cModes button').nth(1).click();
      await v.loc('.cGroup').first().waitFor({ state: 'attached' });
      await v.page.evaluate(() => document.querySelector('.cGroup').classList.add('hit'));
      const lit = await v.page.evaluate(contrast, '.sr,.cCinema,.record,.projection,.poster,main,header,footer');
      assert.deepEqual(lit.low, [], 'a lit note is readable in the dark');
    }
    assert.deepEqual(await v.loc('.cModes small').allInnerTexts(), ['A short exercise', 'The solo itself', 'A listening question']);
    // An older browser has no URLSearchParams.size. The song must still stay in the address.
    await v.page.evaluate(() => { delete URLSearchParams.prototype.size; history.replaceState(null, '', location.search + '#here'); });
    await v.page.keyboard.press('Escape');
    // Closing takes the film out of the address.
    await v.page.waitForFunction(() => !document.querySelector('#modal').open && !/film=|bar=/.test(location.search));
    assert.ok(address(v.page).has('song'));
    assert.equal(new URL(v.page.url()).hash, '#here', 'and anything after the query stays');
    await v.page.reload();
    await v.loc('#watch, #studio').first().waitFor({ state: 'attached' });
    assert.ok(!await v.loc('#modal').evaluate(e => e.open), 'a reload stays in the lesson');
  }
});

await check('guide: opens on the view you are in, with the rest one tap away', async open => {
  const v = await open('/lesson?song=deal&view=tab&phrase=1');
  await explore(v);
  await v.click('#help');
  assert.equal(await v.loc('#dialogTitle').innerText(), 'Follow the tab');
  assert.ok(await v.loc('.guideMore details').count() >= 4);
  assert.equal(await v.loc('.guideMore details[open]').count(), 0);
  const first = (await v.loc('#dialogBody').innerText()).split('Watch the lesson')[0];
  assert.doesNotMatch(first, /YouTube|Concert film/, 'the tab guide does not open with other views');
  assert.ok(await v.loc('.guideMore .guide-keys').isVisible());
  await v.page.keyboard.press('Escape');
  await v.click('#practiceMode');
  await v.click('#help');
  assert.equal(await v.loc('#dialogTitle').innerText(), 'Practice one phrase');
  const touch = await open('/lesson?song=deal', phone);
  await explore(touch);
  await touch.click('#help');
  assert.equal(await touch.loc('#dialogTitle').innerText(), 'Watch the lesson');
  assert.ok(await touch.loc('.guideMore .guide-keys').isHidden(), 'no keyboard shortcuts on a touch screen');
});

await check('wording: credits, labels and note names speak to the learner', async open => {
  const v = await open('/lesson?song=deal&view=tab&phrase=1');
  await explore(v);
  const credit = v.loc('#studyCredit');
  assert.doesNotMatch(await credit.locator('summary').innerText(), /performance check/i);
  assert.match(await credit.locator('summary').innerText(), /Not yet checked$/, 'an unchecked tab says so before it is opened');
  assert.match(await credit.locator('details').evaluate(e => e.textContent), /No one has yet checked this against the performance/);
  assert.match(await v.loc('#songDots').getAttribute('title'), /0 of 6 phrases found/);
  const brown = await open('/lesson?song=brown-eyed-women&view=tab&phrase=1');
  await explore(brown);
  assert.match(await brown.loc('#studyCredit summary').innerText(), /^Original exercise/);
  assert.doesNotMatch(await brown.loc('#studyCredit summary').innerText(), /checked/i);
  assert.match(await brown.loc('#studyCredit details').evaluate(e => e.textContent), /not a transcription of the performance/);
  // The same fret has one name under the same harmony.
  const names = await v.page.evaluate(() => notes.filter(n => /^[CF]#(?!m(?!aj)|dim)/.test(bars[atBar(n[0])][1])).map(n => noteName(n, bars[atBar(n[0])][1])));
  assert.ok(names.includes('E♯') && !names.includes('F'));
  // Minor and diminished harmony keeps the plain name.
  assert.deepEqual(await v.page.evaluate(() => { const n = notes.find(n => (tuning[n[1]] + (n[4] ?? n[2])) % 12 === 5); return ['C#7', 'F#', 'F#maj7', 'F#7', 'F#sus4', 'C#m', 'F#m7', 'C#dim', 'A7'].map(c => noteName(n, c)); }), ['E♯', 'E♯', 'E♯', 'E♯', 'E♯', 'F', 'F', 'F', 'F']);
  // The speed button keeps its width, so the waveform beside it does not move.
  const before = (await v.loc('#seek').boundingBox()).width;
  await v.page.evaluate(() => changeSpeed(.75));
  assert.ok(Math.abs((await v.loc('#seek').boundingBox()).width - before) < 1);
  await v.click('#watchMode');
  await v.loc('button.cut').nth(2).click();
  assert.match(await v.loc('#chordLine, .chordLine').first().innerText(), /High E string/);
});

await check('address: the Watch chapter is kept and can be linked', async open => {
  const v = await open('/lesson?song=deal');
  await explore(v);
  await v.loc('button.cut').nth(3).click();
  await v.page.waitForFunction(() => new URLSearchParams(location.search).get('chapter') === '4');
  const linked = await open('/lesson?song=deal&chapter=3');
  assert.ok(await linked.loc('button.cut').nth(2).getAttribute('aria-current'), 'the linked chapter is selected');
  await linked.loc('button.cut').first().click();
  await linked.page.waitForFunction(() => !new URLSearchParams(location.search).has('chapter'));
  const bad = await open('/lesson?song=deal&chapter=99');
  assert.ok(await bad.loc('button.cut').first().getAttribute('aria-current'), 'an unknown chapter falls back to the first');
  // Back returns to the chapter the address names.
  await linked.loc('button.cut').nth(1).click();
  await linked.page.waitForFunction(() => new URLSearchParams(location.search).get('chapter') === '2');
  await linked.click('#lessonMode');
  await linked.click('#watchMode');
  await linked.loc('button.cut').nth(2).click();
  await linked.page.waitForFunction(() => new URLSearchParams(location.search).get('chapter') === '3');
  await linked.page.goBack();
  await linked.page.goBack();
  await linked.page.waitForFunction(() => !document.querySelector('#watch').hidden && new URLSearchParams(location.search).get('chapter') === '2');
  assert.ok(await linked.loc('button.cut').nth(1).getAttribute('aria-current'), 'the chapter shown matches the address');
  // In a learner's own chapter order the number would mean another clip, so it is neither written nor followed.
  await bad.page.evaluate(() => videoLesson.replace([...videoLesson.list].reverse()));
  await bad.loc('button.cut').nth(3).click();
  await bad.page.waitForFunction(() => document.querySelectorAll('button.cut')[3].getAttribute('aria-current'));
  assert.ok(!address(bad.page).has('chapter'));
  await bad.page.goto(origin + '/lesson?song=deal&chapter=2');
  await bad.loc('button.cut').nth(3).waitFor();
  assert.ok(await bad.loc('button.cut').nth(3).getAttribute('aria-current'), 'the remembered chapter wins over a number');
  // Back in the default order, the number is written again without a reload.
  await bad.page.evaluate(() => videoLesson.replace([...videoLesson.list].reverse()));
  await bad.loc('button.cut').nth(2).click();
  await bad.page.waitForFunction(() => new URLSearchParams(location.search).get('chapter') === '3');
});


for (const scheme of ['light', 'dark']) {
  await check(scheme + ' theme: follows the system setting and keeps text readable', async open => {
    for (const path of ['/', '/make', '/lesson?song=deal', '/lesson?song=deal&view=tab&phrase=1', '/lesson?song=brown-eyed-women&view=tab&phrase=1', '/lesson?song=deal&make=1']) {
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
    await v.loc('.askNeck:not(.start)').waitFor();
    assert.deepEqual((await v.page.evaluate(contrast)).low, [], 'neck question');
    const answer = await rightFret(v.page);
    await chooseFret(v, answer ? 0 : 1);
    assert.deepEqual((await v.page.evaluate(contrast)).low, [], 'after a miss');
    await chooseFret(v, answer);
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
