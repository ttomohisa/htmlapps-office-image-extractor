const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture, office, settled, action, JSZip } = require('./app-harness.cjs');

const svg = width => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="10"><rect width="5" height="5"/></svg>`;

async function imported(...files) {
  const f = await fixture();
  f.api.addFiles(await Promise.all(files));
  // The full-page fixture reads more entries than the small harness timeout assumes.
  for (let i = 0; i < 2000 && f.api.activeInspections; ++i) await new Promise(setImmediate);
  await settled(f);
  await action(f, '[data-expand-index="0"]');
  return f;
}

const open = (f, id) => action(f, `[data-preview-id="${id}"]`);
const arrow = (f, key, extra) => f.get('#previewDialog').dispatch('keydown', { key, ...extra });

test('preview follows filtered name order across pages without changing selection or the opening page', async () => {
  const entries = { 'word/media/not-a-match.emf': 'original' };
  for (let i = 100; i >= 0; --i) entries[`word/media/item${String(i).padStart(3, '0')}.svg`] = svg(i + 1);
  const f = await imported(office('many.docx', entries));
  f.get('#filter-text').value = 'item';
  await f.get('#filter-text').dispatch('input');
  f.get('#image-sort').value = 'name';
  await f.get('#image-sort').dispatch('change');
  const opener = f.api.records[0].images.find(i => i.name === 'item099.svg');
  await open(f, opener.id);
  assert.equal(f.get('#previewPosition').textContent, '100 / 101');
  await arrow(f, 'ArrowRight', { altKey: true });
  assert.match(f.get('#previewMeta').textContent, /item099/);
  await arrow(f, 'ArrowRight');
  assert.match(f.get('#previewMeta').textContent, /item100/);
  assert.equal(f.get('#previewPosition').textContent, '101 / 101');
  assert.equal(f.get('#previewNext').disabled, true);
  await arrow(f, 'ArrowRight');
  assert.match(f.get('#previewMeta').textContent, /item100/);
  await f.get('#previewPrevious').dispatch('click');
  assert.match(f.get('#previewMeta').textContent, /item099/);
  assert.equal(f.api.records[0].images.every(i => i.selected), true);
  assert.equal(f.get('#previous-page').disabled, true);
});

test('a non-previewable original in a collapsed document can be deselected and saved independently', async () => {
  const f = await imported(
    office('a.docx', { 'word/media/start.svg': svg(5) }),
    office('b.xlsx', { 'xl/media/diagram.emf': 'emf bytes' })
  );
  await open(f, '1:0');
  assert.equal(f.get('#previewPrevious').disabled, true);
  await arrow(f, 'ArrowLeft');
  assert.match(f.get('#previewMeta').textContent, /start\.svg/);
  await f.get('#previewNext').dispatch('click');
  assert.match(f.get('#previewMeta').textContent, /b\.xlsx/);
  assert.match(f.get('#previewMeta').textContent, /diagram\.emf/);
  assert.equal(f.get('#previewImage').hidden, true);
  assert.match(f.get('#previewStatus').textContent, /preview/i);
  assert.equal(f.get('#previewSelected').checked, true);
  f.get('#previewSelected').checked = false;
  await f.get('#previewSelected').dispatch('change');
  assert.equal(f.api.records[0].images[0].selected, true);
  assert.equal(f.api.records[1].images[0].selected, false);
  assert.match(f.get('#selected-summary').textContent, /1 \/ 2/);
  await f.get('#previewSave').dispatch('click');
  assert.equal(f.downloads[0].name, 'diagram.emf');
  assert.equal(await f.downloads[0].blob.text(), 'emf bytes');
  assert.equal(f.get('#previewDialog').open, true);
  assert.equal(f.get('#previewSelected').checked, false);
  assert.equal(f.get('#previewSaveStatus').textContent, f.api.translations.en.imageDownloaded);
  await arrow(f, 'ArrowLeft');
  assert.equal(f.get('#previewSaveStatus').textContent, '');
  assert.equal(f.get('#previewSelected').checked, true);
  f.get('#previewDialog').close();
  await f.get('#previewDialog').dispatch('close');
  assert.equal(f.document.activeElement, f.get('#file-list').querySelector('[data-preview-id="1:0"]'));
  assert.equal(f.api.records[1].expanded, false);
  await f.api.downloadExtractedImages();
  const zip = await JSZip.loadAsync(await f.downloads[1].blob.arrayBuffer());
  assert.equal(await zip.file('a/start.svg').async('string'), svg(5));
  assert.equal(zip.file('b/diagram.emf'), null);
});

test('grouped navigation has one row per group and only toggles the displayed copy', async () => {
  const f = await imported(office('copies.docx', {
    'word/media/z.svg': svg(5), 'word/media/a.svg': svg(5), 'word/media/other.svg': svg(7)
  }));
  await f.get('#group-button').dispatch('click');
  f.get('#image-sort').value = 'name';
  await f.get('#image-sort').dispatch('change');
  const target = f.api.records[0].images.find(i => i.name === 'a.svg');
  await open(f, target.id);
  assert.equal(f.get('#previewPosition').textContent, '1 / 2');
  assert.match(f.get('#previewSelectionText').textContent, /this copy/);
  f.get('#previewSelected').checked = false;
  await f.get('#previewSelected').dispatch('change');
  assert.deepEqual([...f.api.records[0].images.filter(i => !i.selected).map(i => i.name)], ['a.svg']);
  assert.equal(f.get('#file-list').querySelector('[data-group-id]').indeterminate, true);
  await arrow(f, 'ArrowRight');
  assert.match(f.get('#previewMeta').textContent, /other\.svg/);
  await arrow(f, 'ArrowLeft');
  assert.equal(f.get('#previewSelected').checked, false);
});

test('late preview and save results do not replace a newer image or its status', async () => {
  const f = await imported(office('race.docx', { 'word/media/first.svg': svg(5), 'word/media/second.svg': svg(7) }));
  let release;
  const original = f.engine.preview;
  const paused = new Promise(resolve => { release = resolve; });
  f.engine.preview = async (...args) => {
    if (args[1].endsWith('first.svg')) await paused;
    return original(...args);
  };
  const first = open(f, '1:0');
  await arrow(f, 'ArrowRight');
  release();
  await first;
  assert.equal(f.get('#previewStatus').textContent, '');
  assert.equal(await f.document.blobs.get(f.get('#previewImage').src).text(), svg(7));
  let finish;
  f.api.records[0].images[1].entry.async = () => new Promise(resolve => { finish = resolve; });
  const saving = f.get('#previewSave').dispatch('click');
  await arrow(f, 'ArrowLeft');
  finish(Buffer.from(svg(7)));
  await saving;
  assert.equal(f.downloads[0].name, 'second.svg');
  assert.equal(f.get('#previewSaveStatus').textContent, '');
  assert.equal(f.get('#previewSave').disabled, false);
  assert.equal(await f.document.blobs.get(f.get('#previewImage').src).text(), svg(5));
});

test('failed integrity checks never claim the original is available or start a download', async () => {
  const f = await imported(office('broken.docx', { 'word/media/broken.svg': svg(5) }));
  f.api.records[0].images[0].readError = 'CORRUPT';
  f.api.render();
  await open(f, '1:0');
  assert.equal(f.get('#previewDialog').open, true);
  assert.equal(f.get('#previewStatus').textContent, f.api.translations.en.errorCORRUPT);
  assert.equal(f.get('#previewSave').disabled, true);
  await f.get('#previewSave').dispatch('click');
  assert.equal(f.downloads.length, 0);
});

test('unpreviewable images honor the original-size ceiling, not the smaller preview ceiling', async () => {
  const f = await imported(office('large.docx', { 'word/media/large.emf': 'placeholder' }));
  const image = f.api.records[0].images[0];
  image.bytes = f.engine.limits.image;
  await open(f, image.id);
  assert.equal(f.get('#previewSave').disabled, false);
  f.get('#previewDialog').close();
  await f.get('#previewDialog').dispatch('close');
  image.bytes++;
  await open(f, image.id);
  assert.equal(f.get('#previewSave').disabled, true);
  assert.equal(f.get('#previewStatus').textContent, f.api.translations.en.errorRESOURCE_LIMIT);
});

test('a cancelled original download does not start when the reader settles late', async () => {
  const f = await imported(office('cancel.docx', { 'word/media/photo.svg': svg(5) }));
  await open(f, '1:0');
  let finish;
  f.api.records[0].images[0].entry.async = () => new Promise(resolve => { finish = resolve; });
  const saving = f.get('#previewSave').dispatch('click');
  await f.get('#cancel-work').dispatch('click');
  finish(Buffer.from(svg(5)));
  await saving;
  assert.equal(f.downloads.length, 0);
  assert.equal(f.get('#previewDialog').open, false);
});

test('rapid preview navigation updates the counter immediately but decodes only the final image', async () => {
  const f = await imported(office('many.docx', {
    'word/media/a.svg': svg(5), 'word/media/b.svg': svg(7), 'word/media/c.svg': svg(9)
  }));
  await open(f, '1:0');
  const requests = [];
  const preview = f.engine.preview;
  f.engine.preview = (...args) => { requests.push(args[1]); return preview(...args); };
  const moves = [arrow(f, 'ArrowRight'), arrow(f, 'ArrowLeft'), arrow(f, 'ArrowRight'), arrow(f, 'ArrowRight')];
  assert.equal(f.get('#previewPosition').textContent, '3 / 3');
  await Promise.all(moves);
  assert.deepEqual(requests, ['word/media/c.svg']);
  assert.equal(await f.document.blobs.get(f.get('#previewImage').src).text(), svg(9));
});

test('queued preview close does not steal a newer control focus and still restores a replaced opener', async () => {
  const f = await imported(office('images.docx', { 'word/media/photo.svg': svg(5) }));
  const dialog = f.get('#previewDialog');
  const input = f.get('#filter-text');
  input.focus();
  await open(f, '1:0');
  assert.equal(f.document.activeElement, f.get('#file-list').querySelector('[data-preview-id="1:0"]'));
  dialog.close();
  input.focus();
  await dialog.dispatch('close');
  assert.equal(f.document.activeElement, input);
  assert.equal(f.get('#previewCurrentName').textContent, '');
  assert.equal(f.get('#previewImage').hidden, true);

  await open(f, '1:0');
  const oldOpener = f.document.activeElement;
  // Selection changes replace the file-list DOM while the modal is open.
  await f.get('#previewSelected').dispatch('change');
  assert.equal(oldOpener.isConnected, false);
  dialog.close();
  await dialog.dispatch('close');
  assert.equal(f.document.activeElement, f.get('#file-list').querySelector('[data-preview-id="1:0"]'));
});
