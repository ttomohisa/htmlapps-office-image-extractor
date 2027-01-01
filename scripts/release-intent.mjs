import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const buildInputs = ['src', 'assets/favicon.svg', 'LICENSE', 'THIRD_PARTY_NOTICES.md', 'licenses', 'app.config.json', 'dependencies.json', 'build-standalone.ps1', 'scripts/expand-app-info.ps1', 'scripts/build-self-extract.ps1'];
function parts(version) {
  if (typeof version !== 'string' || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) throw new Error('Release versions must use stable MAJOR.MINOR.PATCH without a v prefix.');
  return version.split('.').map(BigInt);
}
export function decideRelease({ eventName, currentVersion, previousVersion, requestedVersion, tagExists = false, inputsChanged = false }) {
  const current = parts(currentVersion);
  if (eventName === 'workflow_dispatch') {
    if (!requestedVersion) return { publish: false, version: currentVersion, reason: 'Manual Pages verification requested.' };
    parts(requestedVersion);
    if (requestedVersion !== currentVersion) throw new Error('The requested version must exactly match app.config.json.');
    if (tagExists) throw new Error('The requested tag already exists; do not overwrite a release.');
    return { publish: true, version: currentVersion, reason: 'Manual release requested.' };
  }
  if (eventName !== 'push' && eventName !== 'pull_request') throw new Error('Unexpected release event.');
  const previous = parts(previousVersion);
  if (currentVersion === previousVersion) {
    if (inputsChanged) throw new Error('Build inputs changed; increase app.config.json version before publication.');
    return { publish: false, version: currentVersion, reason: 'The app version has not changed.' };
  }
  const comparison = current.findIndex((component, index) => component !== previous[index]);
  if (comparison < 0 || current[comparison] < previous[comparison]) throw new Error('The app version must increase before an automatic release.');
  if (tagExists) throw new Error('The version tag already exists; verify the existing release instead of overwriting it.');
  return { publish: true, version: currentVersion, reason: 'The main-branch app version increased.' };
}
export function changedBuildInputs(before, after = 'HEAD') {
  if (!/^[0-9a-f]{40}$/i.test(before) || /^0{40}$/.test(before)) throw new Error('Could not identify the previous main-branch commit.');
  return Boolean(execFileSync('git', ['diff', '--name-only', before, after, '--', ...buildInputs], { encoding: 'utf8' }).trim());
}
function run() {
  const eventName = process.env.RELEASE_EVENT;
  const currentVersion = JSON.parse(readFileSync('app.config.json', 'utf8')).version;
  let previousVersion, inputsChanged = false;
  if (eventName === 'push' || eventName === 'pull_request') {
    const before = process.env.RELEASE_BEFORE || '';
    inputsChanged = changedBuildInputs(before);
    previousVersion = JSON.parse(execFileSync('git', ['show', before + ':app.config.json'], { encoding: 'utf8' })).version;
  }
  const requestedVersion = process.env.RELEASE_INPUT || '';
  const result = decideRelease({ eventName, currentVersion, previousVersion, requestedVersion, inputsChanged });
  const deploy = result.publish || eventName === 'workflow_dispatch';
  console.log('Release: ' + (result.publish ? 'publish' : 'skip') + ' v' + result.version + ' — ' + result.reason);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'publish=' + result.publish + '\ndeploy=' + deploy + '\nversion=' + result.version + '\n');
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, '### Release decision\n' + result.reason + '\n');
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { run(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
