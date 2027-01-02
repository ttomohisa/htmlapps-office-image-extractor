import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { readFileSync, writeFileSync, appendFileSync, mkdtempSync, rmSync, lstatSync, readdirSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { changedBuildInputs } from './release-intent.mjs';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const execute = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
export const distributionNames = ['index.html', 'office-image-extractor.html', 'index.self-extract.html', 'dependency-manifest.json', 'self-extract-manifest.json', '.nojekyll'];

export function assetNames(version) {
  assert.match(version, stable);
  const base = 'htmlapps-office-image-extractor-v' + version;
  return [base + '.html', base + '.self-extract.html', base + '.zip', 'SHA256SUMS.txt'];
}

export function verifyPair(readable, wrapper, { version, revision, repository } = {}) {
  const source = readable.toString('utf8');
  const config = source.match(/const APP_CONFIG = (\{[^\n]+\});/);
  assert.ok(config && JSON.parse(config[1]).version === version, 'Published application version does not match');
  assert.ok(source.includes("connect-src 'none'"), 'Missing offline CSP');
  if (revision) {
    assert.ok(source.includes('data-revision="' + revision + '"'), 'Wrong source revision in app information');
    assert.ok(source.includes('data-bk-source href="https://github.com/' + repository + '/tree/' + revision + '"'), 'Wrong source link');
  }
  const payload = wrapper.toString('utf8').match(/<script\s+id="self-extract-payload"\s+type="application\/octet-stream">([A-Za-z0-9+/=\r\n]+)<\/script>/);
  assert.ok(payload, 'Missing self-extract payload');
  const compressed = Buffer.from(payload[1], 'base64');
  assert.ok(gunzipSync(compressed).equals(readable), 'Self-extract payload differs from the tested readable HTML');
  return compressed;
}

function filesAt(directory, names) {
  return Object.fromEntries(names.map(name => {
    const file = path.join(directory, name);
    assert.ok(lstatSync(file).isFile(), 'Expected regular file: ' + name);
    return [name, readFileSync(file)];
  }));
}

export function verifyReleaseFiles(files, identity) {
  const [readable, compact, zip, sums] = assetNames(identity.version);
  for (const name of [readable, compact, zip, sums]) assert.ok(Buffer.isBuffer(files[name]), 'Missing release asset: ' + name);
  const expected = [readable, compact, zip].map(name => sha(files[name]) + '  ' + name + '\n').join('');
  assert.equal(files[sums].toString('utf8').replace(/\r\n/g, '\n'), expected, 'Release checksum mismatch');
  verifyPair(files[readable], files[compact], identity);
  const dir = mkdtempSync(path.join(os.tmpdir(), 'office-zip-check-'));
  try {
    const archive = path.join(dir, 'bundle.zip');
    writeFileSync(archive, files[zip]);
    const list = execute('unzip', ['-Z1', archive]).trim().split(/\r?\n/);
    const required = [readable, compact, 'dependency-manifest.json', 'self-extract-manifest.json', 'README.md', 'README.ja.md', 'CHANGELOG.md', 'APP_SPEC.md', 'VERIFY_OFFLINE.md', 'LICENSE', 'THIRD_PARTY_NOTICES.md', 'assets/screenshot.png', 'assets/screenshot-en.png', 'docs/releases/v' + identity.version + '.md'];
    assert.deepEqual(list.sort(), required.sort(), 'Unexpected or missing ZIP member');
    const extract = name => execFileSync('unzip', ['-p', archive, name], { maxBuffer: 8 * 1024 * 1024 });
    for (const name of [readable, compact]) assert.ok(extract(name).equals(files[name]), 'ZIP HTML does not match individual asset: ' + name);
    const manifest = JSON.parse(extract('dependency-manifest.json').toString('utf8'));
    const wrapper = JSON.parse(extract('self-extract-manifest.json').toString('utf8'));
    checkManifests(files[readable], files[compact], manifest, wrapper, identity);
  } finally { rmSync(dir, { recursive: true, force: true }); }
  return [files[readable], files[compact], files[zip]];
}

function checkManifests(html, wrapper, manifest, compact, identity) {
  const compressed = verifyPair(html, wrapper, identity);
  const embedded = html.toString('utf8').match(/const BUILD_MANIFEST = ([^\n]+);/);
  assert.ok(embedded, 'Missing embedded build manifest');
  assert.deepEqual(JSON.parse(embedded[1]), manifest, 'External manifest differs from embedded one');
  assert.equal(manifest.app.version, identity.version);
  assert.ok(Number.isFinite(Date.parse(manifest.generatedAtUtc)), 'Invalid build timestamp');
  const utc = new Date(manifest.generatedAtUtc).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  assert.ok(html.toString('utf8').includes('data-built="' + utc + '"'), 'Embedded build timestamp differs from manifest');
  for (const [record, bytes, expectedPath] of [[compact.source, html, 'index.html'], [compact.output, wrapper, 'index.self-extract.html'], [compact.compressedPayload, compressed, null]]) {
    if (expectedPath) assert.equal(record.path, expectedPath);
    assert.equal(record.bytes, bytes.length);
    assert.equal(record.sha256, sha(bytes));
  }
}

export function verifyDistribution(directory, identity, { flat = false } = {}) {
  if (flat) assert.deepEqual(readdirSync(directory).sort(), [...distributionNames].sort(), 'Expected exactly the flat site-root files');
  const file = filesAt(directory, distributionNames);
  const manifest = JSON.parse(file['dependency-manifest.json'].toString('utf8'));
  const compact = JSON.parse(file['self-extract-manifest.json'].toString('utf8'));
  const html = file['index.html'], wrapper = file['index.self-extract.html'];
  checkManifests(html, wrapper, manifest, compact, identity);
  assert.ok(html.equals(file['office-image-extractor.html']), 'Legacy HTML alias differs from the verified build');
  assert.equal(file['.nojekyll'].length, 0);
  return [html, wrapper];
}

export function parseTagRefs(text, tag) {
  const refs = new Map();
  for (const line of text.trim().split(/\r?\n/).filter(Boolean)) {
    const [hash, ref] = line.split(/\s+/);
    assert.match(hash, /^[0-9a-f]{40}$/i);
    assert.ok(ref === 'refs/tags/' + tag || ref === 'refs/tags/' + tag + '^{}', 'Unexpected tag reference');
    assert.ok(!refs.has(ref), 'Duplicate tag reference');
    refs.set(ref, hash);
  }
  const direct = refs.get('refs/tags/' + tag), peeled = refs.get('refs/tags/' + tag + '^{}');
  assert.ok(!peeled || direct, 'Tag has no direct reference');
  return peeled || direct || null;
}
export function verifyTagState({ tagCommit, matchingReleases, expectedCommit, version }) {
  if (!tagCommit && matchingReleases.length === 0) return null;
  assert.equal(tagCommit, expectedCommit, 'Version tag points to a different commit or is absent; leave it untouched');
  assert.equal(matchingReleases.length, 1, 'Existing tag has no unique Release; inspect it without replacing the tag');
  const release = matchingReleases[0];
  assert.equal(release.tag_name, 'v' + version);
  assert.equal(release.draft, false, 'Existing Release is a draft; inspect it before retrying');
  assert.equal(release.prerelease, false, 'Existing Release is a prerelease');
  verifyAssetMetadata(release, version);
  return release;
}

export function verifyAssetMetadata(release, version) {
  const names = assetNames(version);
  assert.deepEqual(release.assets.map(a => a.name).sort(), [...names].sort(), 'Expected exactly the four release assets');
  for (const name of names) {
    const asset = release.assets.find(a => a.name === name);
    assert.equal(asset.state, 'uploaded', 'Incomplete published asset: ' + name);
    assert.ok(Number.isInteger(asset.size) && asset.size > 0, 'Invalid asset size: ' + name);
  }
}

export async function verifyPagesBytes(url, expected, request = fetch, wait = sleep) {
  for (let attempt = 1; ; attempt++) {
    try {
      const files = await Promise.all(['index.html', 'index.self-extract.html', 'office-image-extractor.html'].map(async name => {
        const response = await request(new URL(name, url), { cache: 'no-store', signal: AbortSignal.timeout(15000) });
        if (response.status === 401 || response.status === 403) throw Object.assign(new Error('Pages HTTP ' + response.status), { permanent: true });
        assert.equal(response.status, 200, 'Pages did not return ' + name);
        return Buffer.from(await response.arrayBuffer());
      }));
      assert.ok(files[0].equals(expected[0]) && files[1].equals(expected[1]) && files[2].equals(expected[0]), 'Live GitHub Pages bytes differ from the verified release HTML');
      return;
    } catch (error) {
      if (error.permanent || attempt >= 3) throw new Error('GitHub Pages parity could not be confirmed. Retry the failed deployment/publication job; do not overwrite a tag.', { cause: error });
      await wait(5000);
    }
  }
}

export function versionGreater(a, b) {
  assert.match(a, stable); assert.match(b, stable);
  const av = a.split('.').map(BigInt), bv = b.split('.').map(BigInt);
  for (let i = 0; i < av.length; i++) {
    if (av[i] !== bv[i]) return av[i] > bv[i];
  }
  return false;
}
function rejectStaleRun(identity) {
  const file = JSON.parse(execute('gh', ['api', 'repos/' + identity.repository + '/contents/app.config.json?ref=main']));
  assert.equal(file.encoding, 'base64', 'Could not verify current main version before retry');
  const current = JSON.parse(Buffer.from(file.content, 'base64').toString('utf8')).version;
  assert.ok(!versionGreater(current, identity.version), 'Main has a newer app version. Do not deploy or publish an old run.');
}
function releaseState(identity) {
  const tag = 'v' + identity.version;
  const tagCommit = parseTagRefs(execute('git', ['ls-remote', '--tags', 'origin', 'refs/tags/' + tag, 'refs/tags/' + tag + '^{}']), tag);
  const pages = JSON.parse(execute('gh', ['api', '--paginate', '--slurp', 'repos/' + identity.repository + '/releases?per_page=100']));
  assert.ok(Array.isArray(pages) && pages.every(Array.isArray), 'Unexpected GitHub release API response');
  const all = pages.flat();
  assert.ok(!all.some(item => item.draft === false && item.prerelease === false &&
    typeof item.tag_name === 'string' && item.tag_name.startsWith('v') &&
    stable.test(item.tag_name.slice(1)) && versionGreater(item.tag_name.slice(1), identity.version)),
  'A newer stable release already exists; do not restore an old distribution.');
  const matchingReleases = all.filter(item => item.tag_name === tag);
  return { tagCommit, matchingReleases };
}

function existingFiles(identity, release) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'office-release-'));
  try {
    const names = assetNames(identity.version);
    execute('gh', ['release', 'download', 'v' + identity.version, '--repo', identity.repository, '--dir', dir, ...names.flatMap(name => ['--pattern', name])]);
    const files = filesAt(dir, names);
    for (const name of names) {
      const asset = release.assets.find(a => a.name === name);
      assert.equal(asset.size, files[name].length, 'Wrong asset size: ' + name);
      if (asset.digest) assert.equal(asset.digest, 'sha256:' + sha(files[name]), 'Wrong published digest: ' + name);
    }
    return verifyReleaseFiles(files, identity);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
function assertSamePair(actual, expected) {
  assert.ok(expected.every((file, index) => actual[index].equals(file)), 'Existing published files differ from the verified artifact; leave the Release untouched');
}
async function main() {
  const [command, directory] = process.argv.slice(2);
  const config = JSON.parse(readFileSync('app.config.json', 'utf8'));
  const commit = process.env.GITHUB_SHA;
  const identity = { version: config.version, repository: process.env.GITHUB_REPOSITORY };
  assert.match(identity.version, stable);
  assert.match(identity.repository, /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/);
  assert.match(commit, /^[0-9a-f]{40}$/i);
  identity.revision = commit;
  const [owner, repo] = identity.repository.split('/');
  const pagesUrl = 'https://' + owner + '.github.io/' + repo + '/';
  const pagesReady = process.env.PAGES_READY === 'true';
  if (command === 'verify-artifact') {
    verifyDistribution(directory, identity, { flat: true });
    return;
  }
  if (command === 'preflight' || command === 'guard-deploy' || command === 'publish') rejectStaleRun(identity);
  const state = releaseState(identity);
  if (command === 'guard-deploy') {
    const artifact = verifyDistribution(directory, identity, { flat: true });
    const release = verifyTagState({ ...state, expectedCommit: commit, version: identity.version });
    if (release) {
      const published = existingFiles(identity, release);
      assertSamePair(published, artifact);
      await verifyPagesBytes(pagesUrl, published);
      console.log('Exact publication already complete; no repeat deployment needed.');
    }
    appendFileSync(process.env.GITHUB_OUTPUT, 'complete=' + Boolean(release) + '\n');
    return;
  }
  if (command === 'preflight') {
    const publish = process.env.PUBLISH_RELEASE === 'true';
    let expectedCommit = commit;
    // A manual Pages-only run may follow docs or CI-only commits.
    if (!publish && state.tagCommit && state.tagCommit !== commit) {
      assert.ok(!changedBuildInputs(state.tagCommit, commit), 'Current app differs from its version tag; bump the version instead of deploying different same-version bytes');
      expectedCommit = state.tagCommit;
      identity.revision = expectedCommit;
    }
    const release = verifyTagState({ ...state, expectedCommit, version: identity.version });
    assert.ok(publish || release, 'Manual Pages verification needs an existing Release. Use the versioned release workflow to publish an unreleased version.');
    if (release) {
      const published = existingFiles(identity, release);
      if (pagesReady) await verifyPagesBytes(pagesUrl, published);
      console.log('Existing tag, stable Release, assets and enabled Pages parity verified; no changes needed.');
    }
    appendFileSync(process.env.GITHUB_OUTPUT, 'complete=' + Boolean(release) + '\n');
    return;
  }
  assert.equal(command, 'publish');
  const [html, compact] = verifyDistribution('verified', identity, { flat: true });
  const names = assetNames(identity.version);
  const prepared = verifyReleaseFiles(filesAt(directory, names), identity);
  assertSamePair(prepared, [html, compact]);
  if (pagesReady) await verifyPagesBytes(pagesUrl, prepared);
  const release = verifyTagState({ ...state, expectedCommit: commit, version: identity.version });
  if (release) {
    assertSamePair(existingFiles(identity, release), prepared);
    console.log('Exact Release already published; no changes needed.');
    return;
  }
  const tag = 'v' + identity.version;
  execute('gh', ['release', 'create', tag, '--repo', identity.repository, '--target', commit, '--draft', '--title', 'Office Image Extractor ' + tag, '--notes-file', 'docs/releases/v' + identity.version + '.md', ...names.map(name => path.join(directory, name))]);
  // Check for a conflicting ref before publishing a draft. Never move or delete it.
  const draftState = releaseState(identity);
  assert.ok(!draftState.tagCommit || draftState.tagCommit === commit, 'Conflicting tag appeared; leave the draft for inspection');
  assert.equal(draftState.matchingReleases.length, 1, 'Expected a unique draft');
  assert.equal(draftState.matchingReleases[0].draft, true, 'Expected a draft before publishing');
  assert.equal(draftState.matchingReleases[0].target_commitish, commit, 'Draft target does not match the build');
  const draft = draftState.matchingReleases[0];
  verifyAssetMetadata(draft, identity.version);
  assertSamePair(existingFiles(identity, draft), prepared);
  rejectStaleRun(identity);
  execute('gh', ['release', 'edit', tag, '--repo', identity.repository, '--draft=false', '--latest']);
  const published = verifyTagState({ ...releaseState(identity), expectedCommit: commit, version: identity.version });
  assert.ok(published, 'Release was not published');
  assertSamePair(existingFiles(identity, published), prepared);
  console.log('Tag, public Release and exact artifact bytes verified.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main().catch(error => { console.error(error.message, error.cause?.message || ''); process.exitCode = 1; });
