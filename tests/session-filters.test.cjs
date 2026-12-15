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
