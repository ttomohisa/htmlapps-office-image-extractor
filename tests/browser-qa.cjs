// Real Chromium coverage of the built file:// artifacts, never user documents.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {office,JSZip}=require('./app-harness.cjs');
const {verifyPagination}=require('./pagination.browser.cjs');
const {name, version, repository} = require('../app.config.json');
const out=path.resolve('browser-qa');fs.mkdirSync(out,{recursive:true});
function crc(b){let c=-1;for(const x of b){c^=x;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;}return(c^-1)>>>0;}
function png(){const chunk=(name,data)=>{const t=Buffer.from(name),size=Buffer.alloc(4),checksum=Buffer.alloc(4);size.writeUInt32BE(data.length);checksum.writeUInt32BE(crc(Buffer.concat([t,data])));return Buffer.concat([size,t,data,checksum]);};const h=Buffer.alloc(13);h.writeUInt32BE(80,0);h.writeUInt32BE(60,4);h[8]=8;h[9]=6;const pixels=Buffer.alloc(60*(1+80*4),0);for(let y=0;y<60;y++)for(let x=0;x<80;x++){const at=y*321+1+x*4;pixels[at]=30;pixels[at+1]=160;pixels[at+2]=100;pixels[at+3]=255;}return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',h),chunk('IDAT',zlib.deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]);}
async function verifyPreviewControls(page, original) {
  const failed = page.locator('img[data-thumb-id][data-failed="true"]').first();
  assert.equal(await failed.isVisible(), false, 'never display a broken-image glyph');
  assert.equal(await failed.locator('..').innerText(), 'No preview');
  const opener = page.locator('[data-preview-id="1:0"]');
  await opener.press('Enter');
  assert.equal(await page.locator('#previewPrevious').isDisabled(), true);
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.querySelector('#previewImage').naturalWidth === 80);
  assert.equal(await page.locator('#previewPosition').textContent(), '2 / 4');
  await page.locator('#previewSelected').uncheck();
  const pending = page.waitForEvent('download');
  await page.locator('#previewSave').click();
  const download = await pending;
  assert.equal(download.suggestedFilename(), 'b.png');
  assert.deepEqual(fs.readFileSync(await download.path()), original);
  assert.equal(await page.locator('#previewDialog').isVisible(), true);
  assert.equal(await page.locator('#previewSelected').isChecked(), false);
  await page.locator('#previewSelected').check();
  await page.locator('#previewPrevious').click();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#previewImage').hasAttribute('src') &&
    document.activeElement?.dataset.previewId === '1:0');
}
async function verifyVersionCopy(page, lang) {
  const ja = lang === 'ja';
  const info = page.locator('#helpDialog [data-bk-info]');
  const button = info.getByRole('button', {name: ja ? 'バージョン情報をコピー' : 'Copy version info', exact: true});
  const status = info.getByRole('status');
  const manual = info.locator('[data-bk-select]');
  const {variant, revision} = await info.evaluate(el => ({...el.dataset}));
  assert.match(revision, /^(?:[0-9a-f]{40})?$/);
  const source = `https://github.com/${repository.owner}/${repository.name}` + (revision ? '/tree/' + revision : '');
  assert.equal(await info.locator('[data-bk-source]').innerText(), source);
  assert.equal(await info.locator('[data-bk-source]').getAttribute('href'), source);
  const built = await page.locator('#buildDate').innerText();
  assert.match(built, /^\d{4}-\d\d-\d\d \d\d:\d\d UTC$/);
  const expected = [name, 'v' + version, built, variant, revision].filter(Boolean).join(' / ');

  // Exercise both outcomes with a document loaded, without touching the system clipboard.
  await page.evaluate(() => {
    window.copyAttempts = [];
    Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {
      async writeText(text) {
        window.copyAttempts.push(text);
        if (window.copyAttempts.length > 1) throw new DOMException('Denied', 'NotAllowedError');
      }
    }});
  });
  assert.equal(await status.textContent(), '');
  assert.equal(await manual.inputValue(), '');
  await button.press('Enter');
  assert.equal(await status.innerText(), ja ? 'コピーしました' : 'Copied');
  assert.equal(await manual.isVisible(), false);
  await button.click();
  await manual.waitFor({state: 'visible'});
  assert.deepEqual(await page.evaluate(() => window.copyAttempts), [expected, expected]);
  assert.equal(await status.innerText(), ja ? '選択した文字を手動でコピーしてください。' : 'Copy the selected text manually.');
  assert.equal(await manual.getAttribute('aria-label'), ja ? 'バージョン情報' : 'Version info');
  assert.equal(await manual.inputValue(), expected);
  assert.ok(await manual.evaluate(el => el.readOnly && document.activeElement === el
    && el.selectionStart === 0 && el.selectionEnd === el.value.length));
  await page.evaluate(() => { delete navigator.clipboard; delete window.copyAttempts; });
}

async function verifyLayoutAndHelp(page) {
  for (const width of [320, 360, 520, 521, 600, 820, 821, 1100]) {
    await page.setViewportSize({width, height: 800});
    const metrics = [];
    for (const lang of ['en', 'ja']) {
      if (await page.locator('html').getAttribute('lang') !== lang) await page.locator('#languageButton').click();
      const label = `${lang} ${width}px`;
      metrics.push(await page.locator('h1.brand-name').evaluate(el => ({
        font: getComputedStyle(el).fontSize, line: getComputedStyle(el).lineHeight
      })));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), label);
      assert.equal(await page.locator('.local-badge').isVisible(), width > 520, label);
      assert.equal(await page.locator('.brand-meta').isVisible(), width > 520, label);
      assert.equal(await page.locator('[data-bk-footer]').isVisible(), width > 820, label);
      await page.screenshot({path: path.join(out, `${width}-${lang}.png`), fullPage: true});
      await page.locator('#helpButton').click();
      const about = page.locator('#helpDialog [data-bk-about]');
      await about.locator(':scope > summary').press('Enter');
      if (width === 320) await verifyVersionCopy(page, lang);
      const notices = about.locator('[data-bk-notices]');
      assert.equal(await notices.count(), 1, label);
      const summary = notices.locator(':scope > summary');
      assert.equal(await summary.innerText(), lang === 'ja' ? '第三者ライセンスと著作権表示' : 'Third-party licenses and credits', label);
      await summary.click();
      assert.match(await notices.innerText(), /JSZip[\s\S]+sax/i, label);
      await page.locator('#buildVersion').scrollIntoViewIfNeeded();
      assert.ok(await page.locator('#closeHelpButton').isVisible(), label);
      await page.locator('#closeHelpButton').click();
    }
    assert.deepEqual(metrics[0], metrics[1]);
  }
}
let browser;
(async()=>{browser=await chromium.launch({headless:true}),context=await browser.newContext({offline:true,acceptDownloads:true,viewport:{width:1100,height:900}});const requests=[],errors=[];context.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});const page=await context.newPage();page.setDefaultTimeout(30000);await page.addInitScript(()=>{const Native=window.Worker;window.__workerCount=0;window.__workerMax=0;window.Worker=class extends Native{constructor(...args){super(...args);window.__workerCount++;window.__workerMax=Math.max(window.__workerMax,window.__workerCount);}terminate(){if(!this.__done){this.__done=true;window.__workerCount--;}return super.terminate();}};});page.on('pageerror',e=>errors.push(e.message));
 const artifact=path.resolve(process.env.APP_HTML||'dist/index.html');await page.goto('file://'+artifact);await page.waitForFunction(()=>document.documentElement.dataset.ready==='true');assert.equal(await page.locator('#footerVersion').textContent(),'v'+version);
 // English start provides deterministic test control names.
 if(await page.locator('html').getAttribute('lang')==='ja')await page.locator('#languageButton').click();
 await require('./native-extraction.browser.cjs')(page);
 const original=png(),svg=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#16624f"/></svg>'),hostile=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><script>fetch("https://never.test")</script><image href="https://never.test/image"/></svg>');
 const f=await office('images.docx',{'word/media/a.png':original,'word/media/b.png':original,'word/media/vector.svg':svg,'word/media/hostile.svg':hostile},'<Default Extension="png" ContentType="image/png"/><Default Extension="svg" ContentType="image/svg+xml"/>');
 const chooserPromise = page.waitForEvent('filechooser');
 await page.locator('#choose-button').press('Enter');
 const chooser = await chooserPromise;
 assert.equal(chooser.isMultiple(), true);
 await chooser.setFiles({name:'images.docx',mimeType:'application/octet-stream',buffer:Buffer.from(f)});await page.waitForFunction(()=>document.querySelector('#download-button').disabled===false);await page.locator('[data-expand-index]').click();
 await page.waitForFunction(()=>[...document.querySelectorAll('img[data-thumb-id]')].some(i=>i.naturalWidth===80));
 await page.waitForFunction(()=>[...document.querySelectorAll('img[data-thumb-id]')].some(i=>i.alt==='vector.svg'&&i.naturalWidth===40));
 await page.waitForFunction(()=>[...document.querySelectorAll('img[data-thumb-id]')].some(i=>i.alt==='Cannot preview. You can still save the original.'&&i.dataset.failed==='true'));
 await verifyPreviewControls(page, original);
 assert.equal(await page.locator('#results-ui').isVisible(),true);
 assert.equal(await page.locator('.drop-zone.has-files').count(),1);
 await page.locator('[data-preview-id]').filter({has:page.locator('img[alt="vector.svg"]')}).click();
 await page.waitForFunction(()=>document.querySelector('#previewImage').naturalWidth===40);
 await page.keyboard.press('Escape');
 await page.waitForFunction(()=>!document.querySelector('#previewDialog').open);
 await page.locator('[data-preview-id]:enabled').first().click();await page.waitForFunction(()=>document.querySelector('#previewImage').naturalWidth===80);await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('#previewDialog').open&&!document.querySelector('#previewImage').hasAttribute('src'));assert.equal(await page.locator('#previewDialog').evaluate(e=>e.open),false);assert.equal(await page.locator('#previewImage').getAttribute('src'),null);
 await page.locator('#filter-details > summary').press('Enter');
 await page.locator('#filter-text').fill('a.png');
 assert.match(await page.locator('#hidden-selection').innerText(), /3 selected images hidden/);
 await page.locator('#filter-details > summary').click();
 assert.equal(await page.locator('#hidden-selection').isVisible(), true);
 await page.locator('#filter-details > summary').click();
 await page.locator('#select-matching').press('Enter');
 assert.match(await page.locator('#selected-summary').innerText(), /^1 \/ 4/);
 assert.equal(await page.locator('#hidden-selection').isVisible(), false);
 await page.locator('#filter-text').fill('b.png');
 await page.locator('#add-matching').click();
 assert.match(await page.locator('#selected-summary').innerText(), /^2 \/ 4/);
 await page.locator('#clear-matching').click();
 assert.match(await page.locator('#selected-summary').innerText(), /^1 \/ 4/);
 await page.locator('#advanced-toggle').press('Space');
 await page.locator('#filter-width').fill('81');
 assert.equal(await page.locator('#select-matching').isDisabled(), true);
 await page.locator('#advanced-toggle').press('Enter');
 assert.equal(await page.locator('#filter-width').isVisible(), false);
 assert.match(await page.locator('#advanced-count').innerText(), /1/);
 await page.locator('#reset-filters').click();
 assert.match(await page.locator('#selected-summary').innerText(), /^1 \/ 4/);
 await page.locator('#select-all-images').click();
 await page.locator('#group-button').click();
 await page.waitForFunction(()=>document.querySelector('#group-button').textContent==='Ungroup images');
 assert.equal(await page.locator('[data-group-id]').count(), 1);
 await page.locator('.image-row details summary').click();
 await page.locator('[data-member-id]').last().press('Space');
 assert.equal(await page.locator('[data-member-id]').last().isVisible(), true);
 assert.equal(await page.locator('[data-member-id]').last().evaluate(el=>document.activeElement===el), true);
 await page.locator('[data-member-id]').last().press('Space');
 await page.locator('.image-row details summary').click();
 await page.locator('#unique-export').check();
 const downloadPromise=page.waitForEvent('download');await page.locator('#download-button').click();const download=await downloadPromise;const zip=await JSZip.loadAsync(fs.readFileSync(await download.path()));assert.deepEqual(await zip.file('images/a.png').async('nodebuffer'),original);assert.deepEqual(await zip.file('images/vector.svg').async('nodebuffer'),svg);assert.deepEqual(await zip.file('images/hostile.svg').async('nodebuffer'),hostile);const manifest=JSON.parse(await zip.file('_office-image-provenance.json').async('string'));assert.equal(manifest.outputs.find(i=>i.path.endsWith('a.png')).sources.length,2);
 await verifyLayoutAndHelp(page);
 await page.locator('#clear-button').click();await page.locator('#appConfirmOk').click();assert.equal(await page.locator('img[data-thumb-id]').count(),0);await page.waitForFunction(()=>window.__workerCount===0);assert.equal(await page.evaluate(()=>window.__workerMax),1);
 // Cancellation is triggered while an actual large worker job is running.
 const large=await office('cancel.docx',{'word/media/large.png':Buffer.alloc(32*1024*1024,7)},undefined,{compression:'DEFLATE'});await page.locator('#file-picker').setInputFiles({name:'cancel.docx',mimeType:'application/octet-stream',buffer:Buffer.from(large)});await page.locator('#cancel-work').click();await page.waitForFunction(()=>document.querySelector('[data-retry-id]'));await page.locator('[data-retry-id]').click();await page.waitForFunction(()=>document.querySelector('#download-button').disabled===false);assert.equal(await page.locator('[data-remove-index]').count(),1);
 await verifyPagination(browser, artifact, out);
 // Self-extract restoration also boots without network access.
 await page.goto('file://'+path.resolve('dist/index.self-extract.html'));await page.waitForFunction(()=>document.documentElement.dataset.ready==='true');assert.equal(await page.locator('#footerVersion').textContent(),'v'+version);assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({passed:true,requests,errors,checks:['file and self-extract boot','real PNG preview and Escape cleanup','safe SVG thumbnail/dialog and blocked hostile SVG','filter selection','document pagination in JA/EN with keyboard and touch','identical grouping/provenance ZIP','exact original bytes','EXIF-oriented JPEG and Excel in-cell / hidden-sheet mapping','JA/EN badge and footer breakpoints','Help licenses/build','version copy and clipboard denial','cancel and retry']},null,2));await browser.close();console.log('Browser QA passed');
})().catch(async e=>{console.error(e);await browser?.close();process.exitCode=1;});
