const test=require('node:test'),assert=require('node:assert/strict');const {office,JSZip}=require('./app-harness.cjs');const {createEngine}=require('../src/office-worker.js');const sax=require('./engine-harness.cjs').sax;
test('byte identical grouping preserves every source and rejects near duplicates',async()=>{const e=createEngine(JSZip,sax);assert.equal(typeof e.identifyDuplicates,'function');const f=await office('a.docx',{'word/media/a.png':'abc','word/media/b.png':'abc','word/media/c.png':'abd'});const groups=await e.identifyDuplicates(['a','b','c'].map(id=>({id,file:f,path:'word/media/'+id+'.png'})));assert.deepEqual(groups,[['a','b'],['c']]);});
test('CRC fingerprint collision still requires exact bytes',async()=>{const e=createEngine(JSZip,sax),f=await office('c.docx',{'word/media/a.png':'plumless','word/media/b.png':'buckeroo'});assert.deepEqual(await e.identifyDuplicates(['a','b'].map(id=>({id,file:f,path:'word/media/'+id+'.png'}))),[['a'],['b']]);});

test('grouping across pages reads each contiguous document once, including exact comparisons', async () => {
  const entries = Object.fromEntries(Array.from({ length: 103 }, (_, i) =>
    ['word/media/image' + i + '.png', 'original-' + i]));
  entries['word/media/copy.png'] = 'original-0';
  const first = await office('report.docx', entries);
  const other = await office('report.docx', { 'word/media/image0.png': 'different!' });
  const candidates = Object.keys(entries).map((path, id) => ({ id, path, file: first }));
  candidates.push({ id: 104, path: 'word/media/image0.png', file: other });

  let opens = 0;
  const worker = createEngine({ loadAsync(bytes) { opens++; return JSZip.loadAsync(bytes); } }, sax);
  const groups = await worker.identifyDuplicates(candidates);
  assert.equal(groups.length, 104);
  assert.deepEqual(groups[0], [0, 103]);
  assert.deepEqual(groups.at(-1), [104]);
  assert.equal(opens, 2, 'one JSZip load per contiguous file, not per image');
  await worker.identifyDuplicates(candidates.slice(0, 1));
  assert.equal(opens, 3, 'a new grouping job cannot retain a previous archive');
});

test('cross-document grouping compares the right bytes even with identical names and paths', async () => {
  const path = 'word/media/logo.png';
  const a = await office('report.docx', { [path]: 'plumless' });
  const b = await office('report.docx', { [path]: 'buckeroo' });
  const c = await office('report.docx', { [path]: 'plumless' });
  const worker = createEngine(JSZip, sax);
  const groups = await worker.identifyDuplicates([a,b,c,b,a].map((file, id) => ({ id, path, file })));
  assert.deepEqual(groups, [[0, 2, 4], [1, 3]]);
});

test('group failure reports corrupt bytes without promising a save or changing selections', async () => {
  const { fixture, settled } = require('./app-harness.cjs');
  const file = await office('damaged.docx', { 'word/media/good.png': 'good', 'word/media/bad.png': 'damage' });
  const at = Buffer.from(file).indexOf(Buffer.from('damage'));
  assert.ok(at >= 0);
  file[at] ^= 1;
  for (const lang of ['en', 'ja']) {
    const f = await fixture();
    f.api.setLanguage(lang);
    f.api.addFiles([file]);
    await settled(f);
    const { images } = f.api.records[0];
    images[1].selected = false;
    await f.get('#group-button').dispatch('click');
    assert.equal(f.get('#toast').textContent, f.api.translations[lang].errorCORRUPT);
    assert.equal(f.get('#group-button').textContent, f.api.translations[lang].groupIdentical);
    assert.equal(f.get('#group-button').disabled, false);
    assert.deepEqual(Array.from(images, image => image.selected), [true, false]);
    assert.equal(f.downloads.length, 0);
  }
});

test('the duplicate job sends one shared document wrapper per source across the worker boundary', async () => {
  const { fixture, settled } = require('./app-harness.cjs');
  const f = await fixture();
  const first = await office('report.docx', { 'word/media/a.png': 'one', 'word/media/b.png': 'two' });
  const second = await office('report.docx', { 'word/media/a.png': 'three' });
  f.api.addFiles([first, second]);
  await settled(f);
  let items;
  const identify = f.engine.identifyDuplicates;
  f.engine.identifyDuplicates = candidates => { items = candidates; return identify(candidates); };
  await f.get('#group-button').dispatch('click');
  assert.equal(items.length, 3);
  assert.ok(items[0].source);
  assert.equal(items[0].source.file, first);
  assert.equal(items[1].source, items[0].source);
  assert.equal(items[2].source.file, second);
  assert.notEqual(items[2].source, items[0].source);
  assert.ok(items.every(item => !('file' in item)));
  assert.equal(f.get('#group-button').textContent, f.api.translations.en.ungroup);
});
