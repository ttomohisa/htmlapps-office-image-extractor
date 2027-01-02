// Real offline browser regression for opening a document across the 100-row boundary.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { pathToFileURL } = require('node:url');
const { office, JSZip } = require('./app-harness.cjs');

function crc32(buffer) {
  let crc = -1;
  for (const byte of buffer) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ -1) >>> 0;
}

function solidPng(tone) {
  const chunk = (name, data) => {
    const type = Buffer.from(name), length = Buffer.alloc(4), crc = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    crc.writeUInt32BE(crc32(Buffer.concat([type, data])));
    return Buffer.concat([length, type, data, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(8, 0);
  header.writeUInt32BE(6, 4);
  header[8] = 8; header[9] = 2;
  const pixels = Buffer.alloc(6 * (1 + 8 * 3));
  for (let y = 0; y < 6; y++) {
    for (let x = 0; x < 8; x++) {
      const at = y * 25 + 1 + x * 3;
      pixels[at] = tone; pixels[at + 1] = 160; pixels[at + 2] = 70;
    }
  }
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))
  ]);
}

async function verifyPagination(browser, artifact, out) {
  const first = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [
    'word/media/a-' + String(i).padStart(3, '0') + '.png', solidPng(i)
  ]));
  const b0 = solidPng(150), b1 = solidPng(151);
  const docs = await Promise.all([
    office('A.docx', first),
    office('B.docx', { 'word/media/b-000.png': b0, 'word/media/b-001.png': b1 })
  ]);
  const files = docs.map((doc, i) => ({
    name: ['A.docx', 'B.docx'][i], mimeType: 'application/octet-stream', buffer: Buffer.from(doc)
  }));
  for (const [width, height, touch] of [[320, 568, true], [844, 390, true], [1360, 820, false]]) {
    for (const lang of ['ja', 'en']) {
      const context = await browser.newContext({
        offline: true, acceptDownloads: true, viewport: { width, height }, hasTouch: touch, isMobile: touch
      });
      try {
        const page = await context.newPage();
        const errors = [], requests = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('request', request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
        const activate = locator => touch ? locator.tap() : locator.press('Enter');
        const assertPage = async (current, total) => assert.equal(await page.locator('#page-number').textContent(), current + ' / ' + total);
        await page.goto(pathToFileURL(artifact).href);
        await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
        if (await page.locator('html').getAttribute('lang') !== lang) await activate(page.locator('#languageButton'));
        await page.locator('#file-picker').setInputFiles(files);
        await page.waitForFunction(() => !document.querySelector('#download-button').disabled);

        const a = page.locator('.file-group').nth(0), b = page.locator('.file-group').nth(1);
        const aToggle = a.locator('[data-expand-index]'), bToggle = b.locator('[data-expand-index]');
        const bRows = b.locator('li.image-row:visible');
        const bPageLink = b.locator('[data-document-page-index]');
        await assertPage(1, 2);
        await activate(bToggle);
        await assertPage(2, 2);
        assert.equal(await bRows.count(), 2);
        assert.equal(await aToggle.getAttribute('aria-expanded'), 'false');
        assert.match(await page.locator('#selected-summary').innerText(), /^102 \/ 102/);
        if (!touch) assert.equal(await bToggle.evaluate(el => document.activeElement === el), true);

        const opener = bRows.first().locator('[data-preview-id]');
        await activate(opener);
        await page.waitForFunction(() => !document.querySelector('#previewImage').hidden && document.querySelector('#previewImage').naturalWidth === 8);
        assert.equal(await page.locator('#previewPosition').textContent(), '101 / 102');
        await page.keyboard.press('ArrowRight');
        await page.waitForFunction(() => document.querySelector('#previewPosition').textContent === '102 / 102');
        assert.equal(await page.locator('#previewNext').isDisabled(), true);
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => !document.querySelector('#previewDialog').open &&
          !document.querySelector('#previewCurrentName').textContent);
        if (!touch) assert.equal(await opener.evaluate(el => document.activeElement === el), true);

        // A manual page change cannot leave the expanded document unexplained.
        await activate(page.locator('#previous-page'));
        await assertPage(1, 2);
        assert.equal(await bRows.count(), 0);
        assert.equal(await bPageLink.isVisible(), true);
        assert.equal(await bPageLink.innerText(), lang === 'ja' ? '2ページ目の画像を表示' : 'Show images on page 2');
        assert.ok((await bPageLink.boundingBox()).height >= 44);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        if (out && width === 320) {
          await bPageLink.scrollIntoViewIfNeeded();
          await page.screenshot({ path: path.join(out, 'pagination-link-320-' + lang + '.png') });
        }
        await activate(bPageLink);
        await assertPage(2, 2);
        assert.equal(await bRows.count(), 2);
        if (!touch) {
          assert.equal(await bToggle.evaluate(el => document.activeElement === el), true);
          // Deterministically exercise native close's queued event arriving
          // after the user has already focused and activated paging controls.
          await activate(opener);
          await page.waitForFunction(() => !document.querySelector('#previewImage').hidden &&
            document.querySelector('#previewImage').naturalWidth === 8);
          const focus = await page.evaluate(() => new Promise(resolve => {
            const dialog = document.querySelector('#previewDialog');
            const key = () => document.activeElement?.dataset.focusKey;
            dialog.addEventListener('close', () => resolve({ before, after: key() }), { once: true });
            dialog.close();
            const previous = document.querySelector('#previous-page');
            previous.focus(); previous.click();
            const jump = document.querySelector('.file-group:nth-child(2) [data-document-page-index]');
            jump.focus(); jump.click();
            const before = key();
          }));
          assert.deepEqual(focus, { before: 'expand-2', after: 'expand-2' });
          await assertPage(2, 2);
          assert.equal(await bRows.count(), 2);
          assert.equal(await bToggle.evaluate(el => document.activeElement === el), true);
        }
        if (out && width === 320) {
          await bToggle.scrollIntoViewIfNeeded();
          await page.screenshot({ path: path.join(out, 'pagination-images-320-' + lang + '.png') });
        }

        const checkbox = bRows.first().locator('input[type=checkbox]');
        if (touch) await checkbox.tap(); else await checkbox.press('Space');
        assert.equal(await checkbox.isChecked(), false);
        assert.match(await page.locator('#selected-summary').innerText(), /^101 \/ 102/);
        assert.equal(await page.locator('#hidden-selection').isVisible(), false);

        // Opening the earlier document jumps back, without losing the later one's expansion.
        await activate(aToggle);
        await assertPage(1, 2);
        assert.equal(await a.locator('li.image-row:visible').count(), 100);
        assert.equal(await bPageLink.isVisible(), true);
        await activate(page.locator('#filter-details > summary'));
        await page.locator('#filter-text').fill('b-001.png');
        await assertPage(1, 1);
        assert.equal(await bRows.count(), 1);
        assert.match(await a.innerText(), lang === 'ja' ? /条件に合う画像はありません/ : /No images match the filters/);
        assert.match(await page.locator('#selected-summary').innerText(), /^101 \/ 102/);
        await activate(page.locator('#select-matching'));
        assert.match(await page.locator('#selected-summary').innerText(), /^1 \/ 102/);
        const downloading = page.waitForEvent('download');
        await activate(page.locator('#download-button'));
        const zip = await JSZip.loadAsync(fs.readFileSync(await (await downloading).path()));
        assert.deepEqual(Object.keys(zip.files).filter(key => !zip.files[key].dir), ['B/b-001.png']);
        assert.deepEqual(await zip.file('B/b-001.png').async('nodebuffer'), b1);

        // Zero matches must not look like a page-jump problem or drop the selection.
        await page.locator('#filter-text').fill('no-picture-by-this-name');
        assert.equal(await bRows.count(), 0);
        assert.equal(await bPageLink.count(), 0);
        assert.match(await b.innerText(), lang === 'ja' ? /条件に合う画像はありません/ : /No images match the filters/);
        assert.match(await page.locator('#selected-summary').innerText(), /^1 \/ 102/);
        await activate(page.locator('#reset-filters'));
        await assertPage(1, 2);
        assert.equal(await bPageLink.isVisible(), true);
        assert.match(await page.locator('#selected-summary').innerText(), /^1 \/ 102/);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.deepEqual(errors, []);
        assert.deepEqual(requests, []);
        console.log('Pagination passed:', width + 'x' + height, lang, touch ? 'touch' : 'keyboard');
      } finally {
        await context.close();
      }
    }
  }
}

module.exports = { verifyPagination };

if (require.main === module) {
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
  (async () => {
    const browser = await chromium.launch({
      headless: true, ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {})
    });
    const out = path.resolve('browser-qa');
    fs.mkdirSync(out, { recursive: true });
    try {
      await verifyPagination(browser, path.resolve(process.env.APP_HTML || 'dist/index.html'), out);
    } finally {
      await browser.close();
    }
  })().catch(error => { console.error(error); process.exitCode = 1; });
}
