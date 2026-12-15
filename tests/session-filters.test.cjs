const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture, office, action, settled, html } = require('./app-harness.cjs');

async function filter(f, selector, value) {
  const field = f.get(selector);
  field.value = value;
  await field.dispatch('input');
}

async function imported() {
  const f = await fixture();
  f.api.addFiles([
    await office('A.docx', { 'word/media/a.png': 'a', 'word/media/a.gif': 'gif' }),
    await office('B.xlsx', { 'xl/media/b.png': 'b' })
  ]);
  await settled(f);
  return f;
}

test('removing the filtered document restores all documents and retains an available format', async () => {
  const f = await imported();
  await filter(f, '#filter-document', String(f.api.records[0].id));
  await filter(f, '#filter-format', 'png');
  await action(f, '[data-remove-index="0"]');
  assert.equal(f.get('#filter-document').value, '');
  assert.equal(f.get('#filter-format').value, 'png');
  assert.match(f.get('#file-list').innerHTML, /b\.png/);
  assert.match(f.get('#selected-summary').textContent, /1 \/ 1/);
});

test('removing the last image of a format clears only that filter', async () => {
  const f = await imported();
  const remaining = String(f.api.records[1].id);
  await filter(f, '#filter-document', remaining);
  await filter(f, '#filter-format', 'gif');
  await filter(f, '#filter-text', 'b.png');
  await action(f, '[data-remove-index="0"]');
  assert.equal(f.get('#filter-format').value, '');
  assert.equal(f.get('#filter-document').value, remaining);
  assert.equal(f.get('#filter-text').value, 'b.png');
  assert.match(f.get('#file-list').innerHTML, /b\.png/);
});

for (const end of ['confirmed clear', 'removing the last file']) {
  test(end + ' starts the next import with default filters, sort and ZIP options', async () => {
    const f = await imported();
    await action(f, '[data-remove-index="1"]');
    const fields = ['#filter-text', '#filter-width', '#filter-height', '#filter-min-bytes', '#filter-max-bytes'];
    for (const field of fields) await filter(f, field, '987');
    await filter(f, '#filter-document', String(f.api.records[0].id));
    await filter(f, '#filter-format', 'gif');
    f.get('#image-sort').value = 'size';
    await f.get('#image-sort').dispatch('change');
    f.get('#filter-details').open = true;
    f.get('#unique-export').checked = true;
    if (end === 'confirmed clear') {
      const pending = f.get('#clear-button').dispatch('click');
      await f.get('#appConfirmOk').dispatch('click');
      await pending;
    } else {
      await action(f, '[data-remove-index="0"]');
    }
    f.api.addFiles([await office('new.pptx')]);
    await settled(f);
    for (const field of [...fields, '#filter-document', '#filter-format']) {
      assert.equal(f.get(field).value, '', field);
    }
    assert.equal(f.get('#image-sort').value, 'source');
    assert.equal(f.get('#filter-details').open, false);
    assert.equal(f.get('#unique-export').checked, false);
    assert.match(f.get('#file-list').innerHTML, /image1\.png/);
    assert.match(f.get('#filter-summary').textContent, /^1 matching/);
  });
}

test('unsupported-only batches announce the reason in both languages outside the hidden toolbar', async () => {
  const f = await fixture();
  f.api.addFiles([{name: 'unrelated.txt'}]);
  assert.equal(f.get('#results-ui').hidden, true);
  assert.match(f.get('#selection-notice').textContent, /1 unsupported file/);
  f.api.setLanguage('ja');
  assert.match(f.get('#selection-notice').textContent, /未対応 1件/);
  assert.match(html, /id="selection-notice"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.ok(html.indexOf('id="selection-notice"') < html.indexOf('id="results-ui"'));
});

function selected(f) {
  return Array.from(f.api.records).flatMap(r => r.images.filter(i => i.selected).map(i => i.name));
}

test('matching-only replaces selection while add and deselect deliberately preserve other matches', async () => {
  const f = await imported();
  await filter(f, '#filter-format', 'png');
  assert.deepEqual(selected(f), ['a.png', 'a.gif', 'b.png']);
  assert.match(f.get('#hidden-selection').textContent, /1 selected image hidden by filters/);
  await f.get('#select-matching').click();
  assert.deepEqual(selected(f), ['a.png', 'b.png']);
  assert.equal(f.get('#hidden-selection').hidden, true);
  await filter(f, '#filter-format', 'gif');
  assert.match(f.get('#hidden-selection').textContent, /2 selected images hidden by filters/);
  await f.get('#add-matching').click();
  assert.deepEqual(selected(f), ['a.png', 'a.gif', 'b.png']);
  await f.get('#clear-matching').click();
  assert.deepEqual(selected(f), ['a.png', 'b.png']);
  await f.get('#select-matching').click();
  await f.api.downloadExtractedImages();
  const zip = await f.JSZip.loadAsync(await f.downloads[0].blob.arrayBuffer());
  assert.deepEqual(Object.keys(zip.files).filter(k => !zip.files[k].dir), ['A/a.gif']);
  assert.equal(await zip.file('A/a.gif').async('string'), 'gif');
});

test('matching actions with zero results never discard selection', async () => {
  const f = await imported();
  await filter(f, '#filter-text', 'not found');
  for (const id of ['#select-matching', '#add-matching', '#clear-matching']) {
    assert.equal(f.get(id).disabled, true);
    await f.get(id).click();
  }
  assert.deepEqual(selected(f), ['a.png', 'a.gif', 'b.png']);
  assert.equal(f.get('#download-button').disabled, false);
  assert.match(f.get('#hidden-selection').textContent, /3 selected images hidden by filters/);
});

test('matching-only works across pages and collapsed documents, without selecting hidden identical copies', async () => {
  const f = await fixture();
  const entries = Object.fromEntries(Array.from({ length: 101 }, (_, i) => ['word/media/hit' + i + '.png', 'image' + i]));
  f.api.addFiles([await office('page.docx', entries), await office('other.xlsx', { 'xl/media/other.png': 'image0' })]);
  for (let i = 0; i < 2500 && f.api.records.some(r => !r.completed && !r.error); i++) {
    await new Promise(resolve => setImmediate(resolve));
  }
  assert.equal(selected(f).length, 102);
  assert.equal(f.get('#filter-details').open, false);
  assert.equal(f.get('#image-pagination').hidden, false);
  assert.equal(f.get('#page-number').textContent, '1 / 2');
  assert.ok(html.indexOf('id="image-pagination"') > html.indexOf('</details>', html.indexOf('id="filter-details"')));
  await f.get('#group-button').click();
  assert.match(f.get('#file-list').innerHTML, /data-group-id=/);
  await filter(f, '#filter-text', 'hit');
  await f.get('#next-page').click();
  assert.match(f.get('#file-list').innerHTML, /hit100\.png/);
  assert.match(f.get('#hidden-selection').textContent, /^1 selected image/);
  await f.get('#select-none-images').click();
  await f.get('#select-matching').click();
  assert.equal(selected(f).length, 101);
  assert.ok(selected(f).every(name => name.startsWith('hit')));
  assert.equal(f.get('#hidden-selection').hidden, true);
  assert.ok(f.api.records.every(r => !r.expanded));
  await f.get('#previous-page').click();
  assert.equal(f.get('#file-list').querySelector('[data-group-id]').indeterminate, true);
  await f.get('#group-button').click();
  assert.doesNotMatch(f.get('#file-list').innerHTML, /copies selected|data-group-id=/);
  assert.equal(selected(f).length, 101);
});

test('advanced filters stay active while collapsed; clearing filters preserves sort and selection', async () => {
  const f = await imported();
  await f.get('#select-none-images').click();
  f.get('#image-sort').value = 'size';
  await f.get('#image-sort').dispatch('change');
  assert.equal(f.get('#advanced-filters').hidden, true);
  await f.get('#advanced-toggle').click();
  assert.equal(f.get('#advanced-toggle').getAttribute('aria-expanded'), 'true');
  assert.equal(f.get('#advanced-filters').hidden, false);
  await filter(f, '#filter-format', 'gif');
  await filter(f, '#filter-min-bytes', '2');
  await filter(f, '#filter-max-bytes', '3');
  await f.get('#advanced-toggle').click();
  assert.equal(f.get('#advanced-toggle').getAttribute('aria-expanded'), 'false');
  assert.match(f.get('#advanced-count').textContent, /2/);
  assert.match(f.get('#filter-count').textContent, /3/);
  assert.match(f.get('#filter-summary').textContent, /^1 matching image/);
  await f.get('#select-matching').click();
  await f.get('#reset-filters').click();
  assert.equal(f.get('#filter-format').value, '');
  assert.equal(f.get('#filter-min-bytes').value, '');
  assert.equal(f.get('#filter-max-bytes').value, '');
  assert.equal(f.get('#advanced-count').textContent, '');
  assert.equal(f.get('#filter-count').textContent, '');
  assert.equal(f.get('#image-sort').value, 'size');
  assert.match(f.get('#filter-summary').textContent, /^3 matching images/);
  assert.deepEqual(selected(f), ['a.gif']);
  assert.doesNotMatch(f.get('#file-list').innerHTML, /data-expand-index=/);
});

test('usage searches understand both UI languages, slide numbers, sheet names and package paths', async () => {
  const f = await imported();
  // Exercise the UI with the same usage objects produced by the OOXML reader.
  const [a, b] = f.api.records;
  a.images[0].usages = [{ kind: 'slide', order: 2, part: 'ppt/slides/slide9.xml' }];
  a.images[1].usages = [{ kind: 'slide', order: 20, part: 'ppt/slides/slide2.xml' }, { kind: 'header', order: 1, detail: 'header' }];
  b.images[0].usages = [{ kind: 'sheet', label: '売上 (hidden)', order: 1, hidden: true }];
  for (const query of ['スライド 2', ' スライド　２ ', 'スライド2', 'SLIDE 2', 'slide2', 'ppt/slides/slide9.xml',
    'ヘッダー', 'Header', 'sheet 1', '売上 (hidden)', 'シート 売上 (hidden)（非表示）', 'Sheet 売上 (hidden) (hidden)']) {
    await filter(f, '#filter-text', query);
    for (const lang of ['ja', 'en']) {
      f.api.setLanguage(lang);
      const expected = /売上|sheet 1/.test(query) ? 'b.png' : /ヘッダー|Header/.test(query) ? 'a.gif' : 'a.png';
      const listed = Array.from(f.get('#file-list').innerHTML.matchAll(/class="image-name">([^<]+)/g), m => m[1].trim());
      assert.deepEqual(listed, [expected], query + ' (' + lang + ')');
      assert.equal(f.get('#filter-text').value, query);
      assert.equal(selected(f).length, 3);
      assert.match(f.get('#hidden-selection').textContent, /2/);
    }
  }
  f.api.setLanguage('ja');
  assert.match(f.get('#file-list').innerHTML, /シート 売上 \(hidden\)（非表示）/);
});

test('layout, master and notes labels can be searched as displayed or by their source token', async () => {
  const f = await imported();
  const image = f.api.records[0].images[0];
  for (const [token, ja, en] of [
    ['slideMaster', 'スライドマスター', 'Slide master'],
    ['slideLayout', 'レイアウト', 'Slide layout'],
    ['notesSlide', 'ノート', 'Notes'],
    ['notesMaster', 'ノートマスター', 'Notes master']
  ]) {
    image.usages = [{ kind: 'slide', order: 4, detail: token }];
    for (const [lang, label] of [['ja', ja], ['en', en]]) {
      f.api.setLanguage(lang);
      for (const query of [token, label]) {
        await filter(f, '#filter-text', query);
        const markup = f.get('#file-list').innerHTML;
        assert.ok(markup.includes(label), query + ' should find ' + label);
        assert.equal((markup.match(/class="image-name"/g) || []).length, 1);
      }
    }
  }
});
