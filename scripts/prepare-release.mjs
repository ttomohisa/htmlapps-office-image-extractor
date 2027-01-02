import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync, utimesSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { assetNames, verifyDistribution, verifyReleaseFiles } from './check-publication.mjs';

export function prepareRelease({ version, revision, repository, site, output, root = '.', timestamp }) {
  const identity = { version, revision, repository };
  const [html, compact] = verifyDistribution(site, identity, { flat: true });
  assert.equal(JSON.parse(readFileSync(path.join(root, 'app.config.json'), 'utf8')).version, version);
  const [readable, wrapper, zip, sums] = assetNames(version);
  mkdirSync(output, { recursive: true });
  assert.deepEqual(readdirSync(output), [], 'Expected an empty release staging directory');
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'office-release-bundle-'));
  try {
    const files = [readable, wrapper, 'dependency-manifest.json', 'self-extract-manifest.json',
      'README.md', 'README.ja.md', 'CHANGELOG.md', 'APP_SPEC.md', 'VERIFY_OFFLINE.md', 'LICENSE',
      'THIRD_PARTY_NOTICES.md', 'assets/screenshot.png', 'assets/screenshot-en.png', 'docs/releases/v' + version + '.md'];
    writeFileSync(path.join(output, readable), html);
    writeFileSync(path.join(output, wrapper), compact);
    for (const name of files) {
      const target = path.join(tmp, name);
      mkdirSync(path.dirname(target), { recursive: true });
      const source = name === readable || name === wrapper ? path.join(output, name) :
        name.endsWith('-manifest.json') ? path.join(site, name) : path.join(root, name);
      copyFileSync(source, target);
      // Reconstruct the same ZIP from a retained build on a successful-job retry.
      utimesSync(target, timestamp, timestamp);
    }
    execFileSync('zip', ['-X', '-q', '-D', path.resolve(output, zip), '-@'], {
      cwd: tmp, input: files.sort().join('\n') + '\n', env: { ...process.env, TZ: 'UTC' }
    });
    const expected = [readable, wrapper, zip].map(name =>
      createHash('sha256').update(readFileSync(path.join(output, name))).digest('hex') + '  ' + name + '\n').join('');
    writeFileSync(path.join(output, sums), expected);
    const release = Object.fromEntries(assetNames(version).map(name => [name, readFileSync(path.join(output, name))]));
    verifyReleaseFiles(release, identity);
    console.log('Verified both HTML files, ZIP contents, embedded manifests and SHA-256 checksums.');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const [site, output] = process.argv.slice(2);
    const config = JSON.parse(readFileSync('app.config.json', 'utf8'));
    const revision = process.env.GITHUB_SHA;
    assert.match(revision, /^[0-9a-f]{40}$/i);
    const timestamp = new Date(execFileSync('git', ['show', '-s', '--format=%cI', revision], { encoding: 'utf8' }).trim());
    assert.ok(Number.isFinite(timestamp.valueOf()));
    prepareRelease({ version: config.version, revision, repository: process.env.GITHUB_REPOSITORY, site, output, timestamp });
  } catch (err) { console.error(err.message); process.exitCode = 1; }
}
