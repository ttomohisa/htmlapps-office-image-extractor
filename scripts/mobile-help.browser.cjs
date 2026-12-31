'use strict';
// Run against the official generated files in the unprivileged PR build job.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const buildSelector = 'details.build-info-details';
const {version} = require('../app.config.json');

async function main() {
  const results = path.resolve(__dirname, '..', 'test-results', 'mobile-help');
  fs.mkdirSync(results, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const file of ['dist/index.html', 'dist/index.self-extract.html', 'office-image-extractor.html', 'index.html']) {
      for (const language of ['ja', 'en']) {
        for (const [width, height] of [[1360, 900], [821, 800], [820, 800], [521, 568], [520, 568], [360, 640], [320, 568], [393, 252]]) {
          const context = await browser.newContext({ offline: true, viewport: { width, height }, locale: language, reducedMotion: 'reduce' });
          const page = await context.newPage();
          const errors = [], requests = [];
          page.on('pageerror', error => errors.push(error.message));
          page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
          page.on('request', request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
          const label = `${file} ${language} ${width}x${height}`;
          try {
            await page.goto(pathToFileURL(path.resolve(__dirname, '..', file)).href);
            await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
            if (await page.locator('html').getAttribute('lang') !== language) await page.locator('#languageButton').click();
            const mobile = width <= 520;
            const badge = page.locator('.local-badge [data-i18n="localBadge"]');
            assert.equal(await badge.innerText(), language === 'en' ? 'Fully local processing' : '完全ローカル処理', label);
            assert.equal(await badge.isVisible(), !mobile, label);
            assert.equal(await page.locator('.brand-meta').isVisible(), !mobile, label);
            assert.equal(await page.locator('#dropTitle').isVisible(), !mobile, label);
            assert.equal(await page.locator('header .version-badge, #heroTitle').count(), 0, label);
            assert.equal(await page.locator('h1.brand-name').innerText(), 'Office Image Extractor', label);
            assert.equal(await page.locator('#footerVersion').textContent(), 'v' + version, label);
            assert.ok(await page.evaluate(() => {
              const title = document.querySelector('h1.brand-name');
              const controls = document.querySelector('.header-actions').getBoundingClientRect();
              const header = document.querySelector('.app-header').getBoundingClientRect();
              const range = document.createRange();
              range.selectNodeContents(title);
              return title.scrollWidth <= title.clientWidth + 1 && controls.right <= innerWidth
                && [...range.getClientRects()].every(r => r.left >= 0 && r.right <= controls.left + 1 && r.top >= header.top && r.bottom <= header.bottom);
            }), label + ': title is not clipped');
            if (height >= 568) {
              const picker = await page.locator('#choose-button').boundingBox();
              assert.ok(picker && picker.height >= 44 && picker.y + picker.height <= height, label + ': usable picker above fold');
            }
            if (!mobile) assert.ok(await page.locator('.local-badge').evaluate(el => {
              const box = el.getBoundingClientRect();
              const range = document.createRange();
              range.selectNodeContents(el.querySelector('[data-i18n="localBadge"]'));
              return box.left >= 0 && box.right <= innerWidth && el.scrollWidth <= el.clientWidth + 1
                && [...range.getClientRects()].every(rect => rect.left >= box.left - 1 && rect.right <= box.right + 1 && rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1);
            }), label + ': badge text fits');
            assert.equal(await page.locator('main').locator(buildSelector).count(), 0, label);
            assert.equal(await page.locator('[data-bk-footer]').isVisible(), width > 820, label);

            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), label + ': page width');

            await page.locator('#helpButton').click();
            const body = page.locator('#helpDialog .dialog-body');
            assert.ok(await body.evaluate(el => el.lastElementChild.matches('details.build-info-details')), label);
            assert.equal(await page.locator(buildSelector).count(), 1, label);
            assert.equal(await page.locator(buildSelector).isVisible(), true, label);
            for (const id of ['buildVersion', 'buildDate', 'buildDeps']) assert.equal(await page.locator('#' + id).count(), 1, label);

            {
              const summary = page.locator(buildSelector).locator(':scope > summary');
              assert.equal((await summary.innerText()).trim(), language === 'ja' ? 'アプリ情報' : 'About this app', label);
              if (mobile) assert.doesNotMatch(await body.innerText(), /ドラッグ|ドロップ|drag|drop/i, label);
              await summary.focus();
              await page.keyboard.press('Enter');
              assert.equal(await page.locator(buildSelector).getAttribute('open'), '', label);
              assert.equal(await page.locator('#buildVersion').innerText(), version, label);
              assert.match(await page.locator('#buildDate').innerText(), /^\d{4}-\d\d-\d\d \d\d:\d\d UTC$/, label);
              assert.ok(await page.locator('#helpDialog .about-list').innerText().then(t => t.includes('MIT License')), label);
              assert.equal(await page.locator('#buildDeps').innerText(), String(require('../dependencies.json').dependencies.length), label);
              assert.ok(!['', '-', '—'].includes(await page.locator('#buildDate').innerText()), label + ': build date populated');
            }
            const license = body.locator('[data-bk-license]');
            const notices = body.locator('[data-bk-notices]:last-child');
            assert.equal(await notices.count(), 1, label + ': notices end the About section');
            await notices.locator(':scope > summary').scrollIntoViewIfNeeded();
            if (file === 'dist/index.html' && [1360, 320].includes(width)) {
              await page.screenshot({ path: path.join(results, `help-${language}-${width}.png`) });
            }
            await license.locator(':scope > summary').press('Enter');
            assert.match(await license.innerText(), /MIT License/, label);
            assert.ok(await body.evaluate(el => el.scrollWidth <= el.clientWidth + 1), label + ': license width');
            await license.locator(':scope > summary').press('Enter');
            await notices.locator(':scope > summary').press('Enter');
            assert.match(await notices.innerText(), /JSZip[\s\S]+sax[\s\S]+Blue Oak/i, label);
            for (const summary of await notices.locator(':scope > details > summary').all()) {
              await summary.press('Enter');
            }
            // Check the last rendered line, even when the final license spans many screens.
            await body.evaluate(el => { el.scrollTop = el.scrollHeight; });
            assert.ok(await notices.locator('pre').last().evaluate(pre => {
              const body = pre.closest('.dialog-body').getBoundingClientRect();
              const end = pre.textContent.trimEnd().length;
              const range = document.createRange();
              range.setStart(pre.firstChild, end - 1);
              range.setEnd(pre.firstChild, end);
              const line = range.getBoundingClientRect();
              return line.height > 0 && line.top >= Math.max(0, body.top) - 1
                && line.bottom <= Math.min(innerHeight, body.bottom) + 1;
            }), label + ': last line of the final license is reachable');
            assert.ok(await body.evaluate(el => el.scrollWidth <= el.clientWidth + 1), label + ': Help width');
            const headerBox = await page.locator('#helpDialog .dialog-header').boundingBox();
            assert.ok(headerBox && headerBox.y >= 0 && headerBox.y + headerBox.height <= height, label + ': header visible');
            const beforeScroll = await page.evaluate(() => scrollY);
            await page.mouse.move(2, Math.floor(height / 2));
            await page.mouse.wheel(0, 400);
            await page.waitForTimeout(100);
            assert.equal(await page.evaluate(() => scrollY), beforeScroll, label + ': background locked');
            await page.keyboard.press('Escape');
            assert.equal(await page.locator('#helpDialog').isVisible(), false, label + ': Escape');
            assert.ok(await page.locator('#helpButton').evaluate(el => document.activeElement === el), label + ': Help focus restored');
            await page.locator('#helpButton').click();
            await page.locator('#closeHelpButton').click();
            assert.equal(await page.locator('#helpDialog').isVisible(), false, label + ': reopen and Close');
            await page.locator('#helpButton').click();
            await page.mouse.click(2, Math.floor(height / 2));
            assert.equal(await page.locator('#helpDialog').isVisible(), false, label + ': backdrop');
            assert.deepEqual(errors, [], label + ': console errors');
            assert.deepEqual(requests, [], label + ': external runtime requests');
            console.log('PASS ' + label);
          } catch (error) {
            await page.screenshot({ path: path.join(results, `failure-${file.replace(/[^a-z0-9]/gi, '-')}-${language}-${width}x${height}.png`) }).catch(() => {});
            throw error;
          } finally {
            await context.close();
          }
        }
      }
    }
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
