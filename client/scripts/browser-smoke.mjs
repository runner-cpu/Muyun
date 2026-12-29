// Exercise the shipped HTML, bundles, saved slots and Worker, with no game-state hooks.
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright';
import { preview } from 'vite';

// Keep the default Chromium output stable for the evidence verifier.
const engine = process.argv[2] ?? 'chromium';
const provider = [chromium, firefox, webkit].find(type => type.name() === engine);
assert.ok(provider, 'Expected chromium, firefox or webkit');
const output = engine === 'chromium' ? 'reports/browser' : `reports/browser/${engine}`;
await mkdir(output, { recursive: true });
const server = await preview({ preview: { host: '127.0.0.1', port: 5191 } });
const base = server.resolvedUrls.local[0];
const errors = [];
let browser;
let page;
try {
  browser = await provider.launch();
  console.log(`${engine} ${browser.version()}`);
  page = await browser.newPage({ viewport: { width: 1280, height: 720 }, colorScheme: 'light', locale: 'zh-CN' });
  page.setDefaultTimeout(12000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  const el = selector => page.locator(selector);
  const click = selector => el(selector).click();
  const esc = () => page.keyboard.press('Escape');
  const assertReachable = async (control, label) => {
    assert.equal(await el('#rotate-hint').isVisible(), false, `Rotation hint obscures ${label}`);
    assert.ok(await control.evaluate(node => {
      const r = node.getBoundingClientRect();
      return node.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    }), `Cannot reach ${label} at its center`);
  };
  const shot = name => page.screenshot({ path: `${output}/${name}.png` });
  const save = (key = 'muyun-save') => page.evaluate(key => JSON.parse(localStorage.getItem(key))?.data.run ?? null, key);
  const winter = () => save('muyun-save-winter');
  const title = async (width, height, label) => {
    await page.setViewportSize({ width, height });
    await el('#btn-tutorial').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const clipped = await el('#title-screen').evaluate(root => [...root.querySelectorAll('button, #save-status')]
      .filter(element => !element.hidden).filter(element => {
        const r = element.getBoundingClientRect();
        return r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth;
      }).map(element => element.id));
    await shot(`${label}-${width}`);
    assert.deepEqual(clipped, [], `Clipped title controls at ${width} × ${height}: ${clipped}`);
  };
  await page.goto(`${base}?ref=demo#tutorial`);
  await el('#tutorial-graze').waitFor();
  await el('#tutorial-journey').waitFor();
  assert.equal(await el('.tutorial-journey-step').count(), 3);
  assert.equal(page.url(), `${base}?ref=demo`);
  await esc();
  await page.goto(`${base}?ref=demo#untouched`);
  assert.equal(new URL(page.url()).hash, '#untouched');
  await page.reload(); // Capture a fresh title without the tutorial return focus.
  await el('#btn-tutorial').waitFor();
  assert.equal(await save(), null);
  assert.equal(await winter(), null);
  assert.equal(await el('#btn-continue, #btn-continue-winter').filter({ visible: true }).count(), 0);
  assert.equal(await el('#btn-daily').isVisible(), true);
  assert.equal(await el('#btn-archive').isVisible(), true);
  assert.equal(await el('#btn-lang').isVisible(), true);
  for (const [width, height] of [[390,844],[667,375],[844,390],[1280,720]]) await title(width, height, 'title');
  console.log('PASS isolated tutorial link, empty slots and four menu sizes');

  await click('#btn-new');
  await el('#tutorial-invitation-skip').waitFor();
  for (const scheme of ['dark', 'light']) {
    await page.emulateMedia({ colorScheme: scheme });
    const ratios = await el('#tutorial-invitation').evaluate(host => {
      function luminance(rgb) {
        const [r, g, b] = rgb.match(/\d+/g).slice(0, 3).map(value => Number(value) / 255)
          .map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4);
        return r * .2126 + g * .7152 + b * .0722;
      }
      const bg = luminance(getComputedStyle(host).backgroundColor);
      return ['p', 'p span'].map(selector => {
        const fg = luminance(getComputedStyle(host.querySelector(selector)).color);
        return (Math.max(bg, fg) + .05) / (Math.min(bg, fg) + .05);
      });
    });
    console.log(`Invitation contrast (${scheme}): ${ratios.map(n => n.toFixed(2))}`);
    assert.ok(ratios.every(value => value >= 4.5));
  }
  await shot('invitation');
  await click('#tutorial-invitation-skip');
  await click('#hud-tools summary');
  await click('[data-panel=market]');
  await el('#custom-hay-kg').fill('');
  await page.keyboard.type('123');
  assert.equal(await el('#custom-hay-kg').inputValue(), '123');
  await esc();
  await page.keyboard.press('2');
  await el('#modal-title').getByText('草场安排').waitFor();
  // In WebKit the dialog itself can stay focused after Escape, swallowing the next shortcut.
  await el('#modal-card').focus();
  await esc();
  await page.keyboard.press('3');
  assert.equal(await el('#modal-title').textContent({ timeout: 2500 }), '集市', 'shortcut immediately after Escape');
  await click('[data-animal-filter=sheep]');
  const animal = el('[data-sell]').first();
  const id = await animal.getAttribute('data-sell');
  const beforeSale = await save();
  await animal.click();
  await shot('confirm-sale');
  await click('#sale-cancel');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.sell), id);
  assert.deepEqual(await save(), beforeSale);
  await animal.click();
  await click('#sale-confirm');
  const year = await save();
  assert.equal(year.animals.find(a => a.id === id).exitReason, 'sold');
  assert.equal(year.actionsLeft, beforeSale.actionsLeft - 1);
  assert.ok(year.money > beforeSale.money);
  console.log('PASS HUD shortcuts, input, sale preview, cancel, focus and confirmed sale');

  // Reload to enter the main menu, then follow an in-page fragment link.
  await page.reload();
  await el('#btn-continue').waitFor();
  await page.goto(`${base}?ref=demo#winter`);
  await el('#challenge-start').waitFor();
  assert.equal(await winter(), null);
  assert.deepEqual(await save(), year);
  await click('#challenge-start');
  await el('#app[data-playing=true]').waitFor();
  await el('#hud-quick-bar').waitFor();
  assert.ok(await el('#hud-quick-money').innerText());
  assert.ok(await el('#hud-quick-actions').innerText());
  const hudOverlap = await page.evaluate(() => {
    const rect = id => document.getElementById(id)?.getBoundingClientRect();
    const q = rect('hud-quick-bar'), s = rect('hud-status'), h = rect('hud-help');
    if (!q || !s || !h) return true;
    return q.bottom > s.top || q.bottom > h.top;
  });
  assert.equal(hudOverlap, false, 'quick HUD bar must not overlap corner drawers');
  if (await el('#onboarding-skip').isVisible()) await click('#onboarding-skip');
  const untouched = await winter();
  await click('#hud-note > summary');
  await click('#btn-overview');
  await click('#overview-reference > summary');
  await click('#overview-strategy');
  await click('#strategy-run');
  await el('#strategy-export').waitFor();
  const weeklyDownload = page.waitForEvent('download');
  await click('#strategy-export');
  const weekly = await weeklyDownload;
  assert.equal(weekly.suggestedFilename(), 'muyun-week-20261030-w10.json');
  await weekly.saveAs(`${output}/week-experiment.json`);
  const experiment = JSON.parse(await readFile(`${output}/week-experiment.json`, 'utf8'));
  assert.equal(experiment.plannerVersion, 'beam-profile-v3');
  assert.equal(experiment.output.plans.length, 3);
  assert.deepEqual(await winter(), untouched);
  await esc();
  let purchases = 0;
  for (let week = 10; week <= 13; week++) {
    const before = await winter();
    assert.equal(before.week, week);
    await page.keyboard.press('3');
    await el('#custom-hay-kg').waitFor();
    assert.ok(await el('.modal-context').innerText());
    assert.match(await el('.modal-context').innerText(), /现金/);
    if (await el('#fill-hay-gap').isVisible()) {
      const quantity = Number(await el('#fill-hay-gap').getAttribute('data-kg'));
      await click('#fill-hay-gap');
      assert.equal(await el('#custom-hay-kg').inputValue(), String(quantity));
      assert.match(await el('#custom-hay-cost').innerText(), /扣除周费后结余/);
      assert.deepEqual(await winter(), before);
      if (!purchases) {
        await shot('market');
        await page.setViewportSize({ width: 667, height: 375 });
        await shot('market-short');
        await page.setViewportSize({ width: 390, height: 844 });
        await el('#custom-hay-kg').scrollIntoViewIfNeeded();
        await shot('market-portrait');
        await assertReachable(el('#custom-hay-kg'), 'portrait market');
        assert.ok(await el('#modal-card').evaluate(card => card.scrollWidth <= card.clientWidth));
        await page.setViewportSize({ width: 1280, height: 720 });
      }
      await click('#buy-custom-hay');
      const bought = await winter();
      assert.equal(bought.hayKg, before.hayKg + quantity);
      assert.equal(bought.actionsLeft, before.actionsLeft - 1);
      assert.equal(bought.money, before.money - Math.round(quantity * (before.weather === 'blizzard' ? 4.8 : 2.4)));
      purchases++;
    }
    await esc();
    if (week === 10) {
      await page.setViewportSize({ width: 390, height: 844 });
      await el('#rotate-hint').waitFor();
      await page.setViewportSize({ width: 1280, height: 720 });
    }
    await click('#hud-turn summary');
    await click('#btn-end-week');
    await click('#week-confirm');
    await click('#week-next');
    const choice = el('[data-choice]:not(:disabled)').first();
    if (await choice.isVisible()) await choice.click();
  }
  assert.ok(purchases > 0);
  await el('#challenge-copy').waitFor();
  await click('#result-asset-changes > summary');
  await el('.outcome-postcard').waitFor();
  assert.equal(await el('.outcome-bar').count(), 3);
  await el('.outcome-turning-point').waitFor();
  await el('#result-postcard-png').waitFor();
  await shot('result');
  assert.equal(await el('.asset-changes dd').count(), 3);
  const time = el('.history-trends select');
  const finalState = await winter();
  await time.focus();
  await time.press('Home');
  assert.equal(await el('[data-sample="money"]').innerText(), '¥6,000');
  await time.press('ArrowDown');
  const recorded = finalState.tracking.weeks[0].metrics;
  assert.equal(await el('[data-sample="money"]').innerText(), `¥${recorded.money.toLocaleString('zh-CN')}`);
  assert.equal(await el('[data-sample="grassKg"]').innerText(), `${Math.round(recorded.grassKg).toLocaleString('zh-CN')} kg`);
  assert.equal(await el('[data-sample="aliveCount"]').innerText(), `${recorded.aliveCount} 头`);
  await time.selectOption({label:'第 12 周末'});
  for (const [width, height] of [[1280,720],[667,375],[390,844]]) {
    await page.setViewportSize({width, height});
    await el('.history-trends').evaluate(node => node.scrollIntoView({block:'start'}));
    await shot(`history-${width}`);
    await assertReachable(time, `review at ${width} × ${height}`);
    if (width === 390) {
      await time.press('Home');
      assert.equal(await el('[data-sample="money"]').innerText(), '¥6,000');
      await time.press('End');
      assert.equal(await el('[data-sample="money"]').innerText(), `¥${finalState.money.toLocaleString('zh-CN')}`);
    }
    assert.ok(await el('.history-trends').evaluate(node => node.scrollWidth <= node.clientWidth));
    assert.ok(await el('#modal-card').evaluate(card => card.scrollWidth <= card.clientWidth));
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  assert.deepEqual(await winter(), finalState);
  console.log('PASS recorded time series, keyboard selection and read-only history');
  let copied;
  if (engine === 'chromium') {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await click('#challenge-copy');
    await el('#challenge-copy-status').getByText(/已复制/).waitFor();
    copied = await page.evaluate(() => navigator.clipboard.readText()).then(text => text.replaceAll('\r\n', '\n'));
  }
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await click('#challenge-copy');
  await el('#challenge-text').waitFor();
  const shared = await el('#challenge-text').inputValue();
  assert.ok(shared.endsWith(`${base}#winter`) && !shared.includes('ref=demo'));
  if (engine === 'chromium') assert.equal(shared, copied);
  await click('#result-compare');
  await el('#comparison-title').waitFor({ timeout: 60000 });
  assert.equal(await el('.decision-comparison-table tbody tr').count(), 4);
  const comparison = el('.decision-comparison-table');
  assert.match(await comparison.innerText(), /轮牧与繁育/);
  assert.match(await comparison.innerText(), /期末现金/);
  const rotationRow = comparison.locator('tbody tr').last();
  assert.match(await rotationRow.innerText(), /维持经营/);
  assert.match(await rotationRow.innerText(), /¥18,257/);
  assert.match(await el('.decision-comparison-notes').innerText(), /实际放牧 0 次、配种 0 次/);
  await el('#comparison-title').evaluate(node => node.scrollIntoView({block:'start'}));
  await shot('comparison');
  await click('#result-title');
  await el('#btn-continue-winter').waitFor();
  assert.match(await el('#btn-continue').innerText(), /第 1 周/);
  assert.match(await el('#btn-continue-winter').innerText(), /结局/);
  assert.deepEqual(await save(), year);
  for (const [width, height] of [[390,844],[667,375],[1280,720]]) await title(width, height, 'both-saves');
  const completed = await winter();
  assert.equal(completed.tracking.weeks.length, 4);
  await click('#btn-continue-winter');
  await el('#result-title').waitFor();
  assert.equal(await el('#challenge-copy').isVisible(), true, 'share survives save restoration');
  assert.match(await el('.decision-ending-copy').innerText(), /越冬使命已达成/);
  await click('#result-title');
  await el('#btn-continue-winter').waitFor();
  await page.goto(`${base}#winter`);
  await el('#challenge-start').waitFor();
  await esc();
  assert.deepEqual(await winter(), completed);
  assert.deepEqual(await save(), year);
  assert.deepEqual(errors, []);
  console.log('PASS four winter weeks, feed preview and prices, comparison, share, fallback and separate saves');

  // Paired demonstration, separate from the three benchmark policies. Only the
  // week 10 breeding action differs. All decisions go through the production UI.
  const playWinter = async breed => {
    await click('#btn-winter');
    await click('#challenge-start');
    await el('#app[data-playing=true]').waitFor();
    for (let week = 10; week <= 13; week++) {
      if (week === 10 && breed) {
        await page.keyboard.press('1');
        await click('#panel-breed');
        await esc();
      }
      if (week < 13) {
        await page.keyboard.press('2');
        await click(`[data-graze="P${week - 9}"]`);
        await esc();
      }
      await click('#hud-turn summary');
      await click('#btn-end-week');
      await click('#week-confirm');
      await click('#week-next');
      const choice = ['comply', 'poison', 'buy'][week - 10];
      if (choice) await click(`[data-choice="${choice}"]`);
    }
    await el('#result-export').waitFor();
    if (breed) {
      await click('#result-asset-changes > summary');
      assert.match(await el('#result-asset-changes').innerText(), /13 头幼畜计入畜群估值 ¥14,700/);
      await el('#result-asset-changes').evaluate(node => node.scrollIntoView({block:'end'}));
      await shot('winter-goal');
    } else assert.match(await el('#modal-card').innerText(), /试着只改一次配种安排/);
    const download = page.waitForEvent('download');
    await click('#result-export');
    const file = await download;
    assert.equal(file.suggestedFilename(), 'muyun-winter-challenge-v1-20261030.json');
    const path = `${output}/winter-${breed ? 'breed' : 'control'}.json`;
    await file.saveAs(path);
    const run = JSON.parse(await readFile(path, 'utf8'));
    assert.equal(run.seed, 20261030);
    assert.equal(run.weeks.length, 4);
    assert.equal(run.result.ending, breed ? 'cooperative' : 'subsistence');
    assert.equal(run.result.assessment.births, breed ? 13 : 0);
    assert.equal(run.result.metrics.money, 1998);
    assert.equal(run.result.metrics.netAssets, breed ? 103748 : 89048);
    if (engine !== 'chromium') {
      const expected = await readFile(`../docs/evidence/winter-${breed ? 'breed' : 'control'}.json`, 'utf8');
      assert.deepEqual(run, JSON.parse(expected), `${engine} winter export`);
    }
    assert.deepEqual(await save(), year);
    await click('#result-title');
    await el('#btn-continue-winter').waitFor();
    return run.weeks.flatMap(week => week.decisions);
  };
  const withBreeding = await playWinter(true);
  assert.deepEqual(withBreeding[0], {kind: 'action', action: {kind: 'breed'}});
  assert.deepEqual(withBreeding.slice(1), await playWinter(false));
  assert.deepEqual(errors, []);
  console.log('PASS default winter goal and paired control through real UI actions and both JSON downloads');
} catch (error) {
  if (page) {
    await page.screenshot({ path: `${output}/failure.png` }).catch(() => {});
    console.error(await page.locator('#modal-title').allTextContents(), errors);
  }
  throw error;
} finally {
  await browser?.close();
  await server.close();
}
