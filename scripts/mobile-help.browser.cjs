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
        for (const [width, height] of [[1360, 900], [521, 568], [520, 568], [360, 640], [320, 568], [393, 252]]) {
          const context = await browser.newContext({ viewport: { width, height }, locale: language, reducedMotion: 'reduce' });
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
            assert.equal(await page.locator('[data-i18n="localBadge"]').innerText(), language === 'en' ? 'Fully local processing' : '完全ローカル処理', label);
            const mobile = width <= 520;
            assert.equal(await page.locator('.local-badge').isVisible(), width > 820, label);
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
            assert.equal(await page.locator('footer').isVisible(), page.viewportSize().width > 820, label);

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
            await body.evaluate(el => { el.scrollTop = el.scrollHeight; });
            const finalItem = page.locator('#helpDialog .license-notices > summary');
            await finalItem.scrollIntoViewIfNeeded();
            const finalBox = await finalItem.boundingBox(), bodyBox = await body.boundingBox();
            assert.ok(finalBox && bodyBox && finalBox.y >= 0 && finalBox.y + finalBox.height <= height && finalBox.y >= bodyBox.y - 1 && finalBox.y + finalBox.height <= bodyBox.y + bodyBox.height + 1, label + ': final Help item reachable');
            assert.ok(await body.evaluate(el => el.scrollWidth <= el.clientWidth + 1), label + ': Help width');
            const headerBox = await page.locator('#helpDialog .dialog-header').boundingBox();
            assert.ok(headerBox && headerBox.y >= 0 && headerBox.y + headerBox.height <= height, label + ': header visible');
            if (file === 'dist/index.html' && [1360, 320].includes(width)) {
              await page.screenshot({ path: path.join(results, `help-${language}-${width}.png`) });
            }
            for (const [selector, match] of [['.license-details', /MIT License/], ['.license-notices', /JSZip[\s\S]+sax/i]]) {
              const details = page.locator('#helpDialog ' + selector);
              const toggle = details.locator(':scope > summary');
              await toggle.click();
              assert.match(await details.innerText(), match, label);
              assert.ok(await body.evaluate(el => el.scrollWidth <= el.clientWidth + 1), label + ': license width');
              await toggle.click();
            }
            const beforeScroll = await page.evaluate(() => scrollY);
            await page.mouse.move(2, Math.floor(height / 2));
            await page.mouse.wheel(0, 400);
            await page.waitForTimeout(100);
            assert.equal(await page.evaluate(() => scrollY), beforeScroll, label + ': background locked');
            await page.keyboard.press('Escape');
            assert.equal(await page.locator('#helpDialog').isVisible(), false, label + ': Escape');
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
