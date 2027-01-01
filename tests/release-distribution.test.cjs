const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createHash } = require('node:crypto');
const { gzipSync } = require('node:zlib');
const { pagesReady } = require('../scripts/check-pages.cjs');
const publication = import('../scripts/check-publication.mjs');
const intent = import('../scripts/release-intent.mjs');
const revision = 'a'.repeat(40);
const version = '1.2.1';
const identity = { revision, version, repository: 'example/office' };

test('version increase is required for build input changes in PR and main', async () => {
  const { decideRelease } = await intent;
  for (const eventName of ['push', 'pull_request']) {
    const v = { eventName, currentVersion: version, previousVersion: '1.2.0', inputsChanged: true };
    assert.equal(decideRelease(v).publish, true);
    assert.throws(() => decideRelease({ ...v, previousVersion: version }), /increase/);
    assert.throws(() => decideRelease({ ...v, previousVersion: '1.3.0' }), /increase/);
    assert.equal(decideRelease({ ...v, previousVersion: version, inputsChanged: false }).publish, false);
    assert.throws(() => decideRelease({ ...v, tagExists: true }), /already exists/);
  }
});
test('manual requests verify current release unless the exact version is explicitly requested', async () => {
  const { decideRelease } = await intent;
  const m = { eventName: 'workflow_dispatch', currentVersion: version };
  assert.equal(decideRelease(m).publish, false);
  assert.equal(decideRelease({ ...m, requestedVersion: version }).publish, true);
  assert.throws(() => decideRelease({ ...m, requestedVersion: '1.2.0' }), /exactly match/);
  assert.throws(() => decideRelease({ ...m, requestedVersion: version, tagExists: true }), /already exists/);
  for (const currentVersion of ['1.2.1-beta', '1.2', '01.2.1']) assert.throws(() => decideRelease({ ...m, currentVersion }), /stable/);
});
test('monotonic version comparison recognizes newer major, minor and patch releases', async () => {
  const { versionGreater } = await publication;
  for (const newVersion of ['1.2.2', '1.3.0', '2.0.0']) assert.ok(versionGreater(newVersion, version));
  for (const oldVersion of ['1.2.0', '1.1.99', '0.99.99', version]) assert.ok(!versionGreater(oldVersion, version));
});

function response(status, body = {}, headers = {}) {
  return { status, headers: new Headers(headers), json: async () => body };
}
function probe(...entries) {
  let count = 0;
  return { call: () => pagesReady({ api: 'https://example.invalid', repository: 'example/office',
    token: 'mock', wait: async () => {}, request: async () => {
      const v = entries[count++]; if (v instanceof Error) throw v;
      assert.ok(v, 'Unexpected probe request'); return v;
    }}), count: () => count };
}
test('Pages settings success and positively confirmed disabled state', async () => {
  assert.equal(await probe(response(200, { html_url: 'https://example.invalid/office/' })).call(), true);
  assert.equal(await probe(response(404), response(200, { has_pages: false })).call(), false);
});
test('Pages query authorization or ambiguous not-found fails closed', async () => {
  for (const status of [401, 403]) await assert.rejects(probe(response(status)).call(), /HTTP/);
  for (const fallback of [response(404), response(200, { has_pages: true }), response(200, {})]) {
    await assert.rejects(probe(response(404), fallback).call(), /did not confirm/);
  }
  await assert.rejects(probe(response(200, {})).call(), /malformed/);
});
test('Pages transient errors retry only within a bounded budget', async () => {
  const retry = probe(response(503), new Error('temporary network error'), response(200, { html_url: 'https://example.invalid/' }));
  assert.equal(await retry.call(), true);
  assert.equal(retry.count(), 3);
  await assert.rejects(probe(response(503), response(503), response(503)).call(), /HTTP 503/);
  await assert.rejects(probe(response(429, {}, { 'retry-after': '60' })).call(), /Retry the job later/);
});

test('tag parsing distinguishes absent, lightweight and annotated refs', async () => {
  const { parseTagRefs } = await publication;
  const tag = 'v' + version, ref = 'refs/tags/' + tag;
  assert.equal(parseTagRefs('', tag), null);
  assert.equal(parseTagRefs(revision + '\t' + ref + '\n', tag), revision);
  assert.equal(parseTagRefs('b'.repeat(40) + '\t' + ref + '\n' + revision + '\t' + ref + '^{}\n', tag), revision);
});
test('tag state accepts only absent or exact public release with all assets', async () => {
  const { verifyTagState, assetNames } = await publication;
  const state = { version, expectedCommit: revision };
  const release = { tag_name: 'v' + version, draft: false, prerelease: false,
    assets: assetNames(version).map(name => ({ name, state: 'uploaded', size: 100 })) };
  assert.equal(verifyTagState({ ...state, tagCommit: null, matchingReleases: [] }), null);
  assert.equal(verifyTagState({ ...state, tagCommit: revision, matchingReleases: [release] }), release);
  for (const tagCommit of [null, 'b'.repeat(40)]) assert.throws(() => verifyTagState({ ...state, tagCommit, matchingReleases: [release] }), /different commit/);
  assert.throws(() => verifyTagState({ ...state, tagCommit: revision, matchingReleases: [] }), /unique Release/);
  for (const patch of [{ draft: true }, { prerelease: true }, { assets: release.assets.slice(1) },
    { assets: [...release.assets, release.assets[0]] }, { assets: release.assets.map(a => ({ ...a, state: 'new' })) }]) {
    assert.throws(() => verifyTagState({ ...state, tagCommit: revision, matchingReleases: [{ ...release, ...patch }] }));
  }
});

const hash = b => createHash('sha256').update(b).digest('hex');
function fixture(t) {
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'office-release-tests-'));
  t.after(() => fs.rmSync(site, { recursive: true, force: true }));
  const manifest = { app: { version }, generatedAtUtc: '2027-01-01T23:00:00Z' };
  const html = Buffer.from('<div data-revision="' + revision + '" data-built="2027-01-01 23:00 UTC"><a data-bk-source href="https://github.com/example/office/tree/' + revision + '"></a></div>\n' +
      "connect-src 'none'\nconst APP_CONFIG = " + JSON.stringify({ version }) + ';\nconst BUILD_MANIFEST = ' + JSON.stringify(manifest) + ';\n');
  const compressed = gzipSync(html);
  const wrapper = Buffer.from('<script id="self-extract-payload" type="application/octet-stream">' + compressed.toString('base64') + '</script>');
  const info = (path, bytes) => ({ path, bytes: bytes.length, sha256: hash(bytes) });
  const compact = { source: info('index.html', html), output: info('index.self-extract.html', wrapper), compressedPayload: info('gzip', compressed) };
  const files = { 'index.html': html, 'office-image-extractor.html': html, 'index.self-extract.html': wrapper,
    'dependency-manifest.json': JSON.stringify(manifest), 'self-extract-manifest.json': JSON.stringify(compact), '.nojekyll': '' };
  for (const [name, data] of Object.entries(files)) fs.writeFileSync(path.join(site, name), data);
  return { site, html, wrapper };
}
test('transfer verification checks the six flat files and both HTML variants', async t => {
  const { site, html, wrapper } = fixture(t);
  const { verifyDistribution } = await publication;
  const verified = verifyDistribution(site, identity, { flat: true });
  assert.deepEqual(verified, [html, wrapper]);
});
test('transfer verification rejects a missing hidden file or an extra directory level', async t => {
  const { site } = fixture(t);
  const { verifyDistribution } = await publication;
  fs.unlinkSync(path.join(site, '.nojekyll'));
  assert.throws(() => verifyDistribution(site, identity, { flat: true }), /flat site-root/);
  fs.writeFileSync(path.join(site, '.nojekyll'), '');
  fs.mkdirSync(path.join(site, 'extra'));
  assert.throws(() => verifyDistribution(site, identity, { flat: true }), /flat site-root/);
});
test('transfer verification rejects different legacy alias or changed manifest', async t => {
  const { site, html } = fixture(t);
  const { verifyDistribution } = await publication;
  fs.writeFileSync(path.join(site, 'office-image-extractor.html'), 'old ordinary HTML');
  assert.throws(() => verifyDistribution(site, identity, { flat: true }), /alias differs/);
  fs.writeFileSync(path.join(site, 'office-image-extractor.html'), html);
  fs.writeFileSync(path.join(site, 'dependency-manifest.json'), '{}');
  assert.throws(() => verifyDistribution(site, identity, { flat: true }), /External manifest differs/);
});
test('public Pages verification includes the historical alias, not just root and self-extract', async () => {
  const { verifyPagesBytes } = await publication;
  const html = Buffer.from('readable'), wrapper = Buffer.from('compact');
  const request = wrongAlias => async url => ({ status: 200, arrayBuffer: async () =>
    url.pathname.endsWith('self-extract.html') ? wrapper : url.pathname.endsWith('office-image-extractor.html') && wrongAlias ? Buffer.from('stale') : html });
  await verifyPagesBytes('https://example.invalid/', [html, wrapper], request(false), async () => {});
  await assert.rejects(verifyPagesBytes('https://example.invalid/', [html, wrapper], request(true), async () => {}), /parity/);
});
