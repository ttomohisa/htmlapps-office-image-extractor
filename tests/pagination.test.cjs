const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture, office, action } = require('./app-harness.cjs');

function entries(prefix, count) {
  return Object.fromEntries(Array.from({ length: count }, (_, i) => [
    'word/media/' + prefix + String(i).padStart(3, '0') + '.png', prefix + i
  ]));
}

async function imported(files) {
  const f = await fixture();
  f.api.addFiles(await Promise.all(files));
  for (let i = 0; i < 5000 && f.api.records.some(r => !r.completed && !r.error); ++i) {
    await new Promise(resolve => setImmediate(resolve));
  }
  assert.ok(f.api.records.every(r => r.completed && !r.error));
  return f;
}
const pageNumber = f => f.get('#page-number').textContent;
const panel = (f, index) => f.get('#file-list').innerHTML.split('<article class="file-group">')[index + 1];
const rowCount = (f, index) => (panel(f, index).match(/class="image-row"/g) || []).length;

async function filter(f, selector, value) {
  const field = f.get(selector);
  field.value = value;
  await field.dispatch('input');
}

test('opening a document reveals its first available page without disturbing selection or expansion', async () => {
  const f = await imported([
    office('A.docx', entries('hit-a', 100)),
    office('B.docx', entries('hit-b', 101))
  ]);
  assert.equal(pageNumber(f), '1 / 3');
  assert.equal(rowCount(f, 1), 0);

  await action(f, '[data-expand-index="1"]');
  assert.equal(pageNumber(f), '2 / 3');
  assert.equal(rowCount(f, 1), 100);
  assert.equal(f.api.records[1].expanded, true);
  assert.equal(f.api.records[0].expanded, false);
  assert.match(f.get('#selected-summary').textContent, /^201 \/ 201/);
  assert.equal(f.document.activeElement.dataset.expandIndex, '1');

  // Manual pagination is respected even when reopening a document spanning pages.
  await f.get('#next-page').click();
  assert.equal(rowCount(f, 1), 1);
  await action(f, '[data-expand-index="1"]');
  await action(f, '[data-expand-index="1"]');
  assert.equal(pageNumber(f), '3 / 3');

  await action(f, '[data-expand-index="0"]');
  assert.equal(pageNumber(f), '1 / 3');
  assert.equal(rowCount(f, 0), 100);
  assert.match(panel(f, 1), /Show images on page 2/);
  assert.ok(f.api.records.every(r => r.expanded));

  // The unavailable-page link works after ordinary page changes as well.
  f.api.setLanguage('ja');
  assert.match(panel(f, 1), /2ページ目の画像を表示/);
  await action(f, '[data-document-page-index="1"]');
  assert.equal(pageNumber(f), '2 / 3');
  assert.equal(rowCount(f, 1), 100);
  assert.equal(f.document.activeElement.dataset.expandIndex, '1');

  // Clearing a document's selection still means all its occurrences, not just its current page.
  await action(f, '[data-select-none="1"]');
  assert.equal(f.api.records[0].images.filter(i => i.selected).length, 100);
  assert.equal(f.api.records[1].images.filter(i => i.selected).length, 0);
  assert.equal(pageNumber(f), '2 / 3');
  assert.equal(f.get('#hidden-selection').hidden, true);

  await filter(f, '#filter-text', 'hit-b');
  assert.equal(pageNumber(f), '1 / 2');
  assert.equal(rowCount(f, 1), 100);
  assert.match(panel(f, 0), /条件に合う画像はありません/);
  await action(f, '[data-expand-index="0"]');
  await action(f, '[data-expand-index="0"]');
  assert.equal(pageNumber(f), '1 / 2');
  assert.equal(f.get('#filter-text').value, 'hit-b');
  assert.equal(f.api.records[0].images.filter(i => i.selected).length, 100);
  assert.equal(f.api.records[1].images.filter(i => i.selected).length, 0);
  f.api.setLanguage('en');
  assert.match(panel(f, 0), /No images match the filters/);
  await f.get('#reset-filters').click();
  assert.equal(pageNumber(f), '1 / 3');
  assert.match(panel(f, 1), /Show images on page 2/);
  assert.equal(f.get('#filter-text').value, '');
  assert.match(f.get('#selected-summary').textContent, /^100 \/ 201/);

  // Removing earlier documents recalculates pagination automatically.
  await action(f, '[data-remove-index="0"]');
  assert.equal(pageNumber(f), '1 / 2');
  assert.equal(rowCount(f, 0), 100);
  assert.match(f.get('#selected-summary').textContent, /^0 \/ 101/);
});

test('grouped occurrences do not acquire extra rows, and a document filter can reveal its representative', async () => {
  const f = await imported([
    office('A.docx', entries('hit-a', 100)),
    office('B.docx', { 'word/media/shared.png': 'hit-a0' })
  ]);
  await f.get('#group-button').click();
  assert.equal(pageNumber(f), '1 / 1');
  await action(f, '[data-expand-index="1"]');
  assert.equal(rowCount(f, 1), 0);
  assert.match(panel(f, 1), /Identical images are grouped under other documents/);
  assert.doesNotMatch(panel(f, 1), /data-document-page-index=/);
  assert.equal(f.get('#hidden-selection').hidden, true);
  f.api.setLanguage('ja');
  assert.match(panel(f, 1), /同一画像はほかの文書にまとめて表示しています/);
  await filter(f, '#filter-document', String(f.api.records[1].id));
  assert.equal(rowCount(f, 1), 1);
  assert.match(panel(f, 1), /data-group-id=/);
  assert.match(f.get('#selected-summary').textContent, /^101 \/ 101/);
  await f.get('#reset-filters').click();
  await f.get('#group-button').click();
  assert.equal(pageNumber(f), '1 / 2');
  assert.match(panel(f, 1), /2ページ目の画像を表示/);
  await action(f, '[data-document-page-index="1"]');
  assert.equal(rowCount(f, 1), 1);
  assert.equal(f.get('#hidden-selection').hidden, true);
});
