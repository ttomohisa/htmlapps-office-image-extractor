const test=require('node:test');
const assert=require('node:assert/strict');
const {fixture,office,settled,html}=require('./app-harness.cjs');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8').replaceAll('\r', '').trim();
test('open modal dialogs lock root and page scrolling',()=>assert.match(html,/html:has\(dialog:modal\),\s*body:has\(dialog:modal\)\s*\{\s*overflow:\s*hidden/));
test('confirmation keeps its header fixed and scrolls its constrained body',()=>{assert.match(html,/#appConfirmDialog\[open\]\s*\{[^}]*display:\s*flex[^}]*flex-direction:\s*column/);assert.match(html,/#appConfirmDialog\s+\.app-confirm-header\s*\{[^}]*flex:\s*0 0 auto/);assert.match(html,/#appConfirmDialog\s+\.app-confirm-body\s*\{[^}]*min-height:\s*0[^}]*overflow:\s*auto/);});
test('title can wrap without clipping or shrinking header actions', () => {
  assert.match(html, /\.brand-name\s*\{[^}]*overflow-wrap:\s*anywhere/);
  assert.doesNotMatch(html, /\.brand-name\s*\{[^}]*(?:text-overflow:\s*ellipsis|white-space:\s*nowrap|overflow:\s*hidden)/);
  assert.match(html, /\.header-actions\s*\{[^}]*flex-shrink:\s*0/);
});
test('native picker button is the only interactive control in the drop target', () => {
  const zone = html.match(/<section id="drop-zone"[\s\S]*?<\/section>/)[0];
  assert.doesNotMatch(zone, /role="button"|tabindex="0"/);
  assert.equal(zone.match(/<button\b/g)?.length, 1);
  assert.match(zone, /<button id="choose-button"/);
  assert.match(html, /<input id="file-picker" type="file" multiple/);
});
async function begin(){const f=await fixture();f.api.addFiles([await office()]);await settled(f);f.get('#clear-button').focus();const clearing=f.get('#clear-button').dispatch('click');return {f,clearing};}
test('affirmative Clear focuses the enabled Choose files control after rendering',async()=>{const {f,clearing}=await begin();await f.get('#appConfirmOk').dispatch('click');await clearing;assert.equal(f.api.records.length,0);assert.equal(f.get('#clear-button').disabled,true);assert.equal(f.document.activeElement,f.get('#choose-button'));assert.notEqual(f.document.activeElement.focusOptions?.preventScroll,true);});
for(const action of ['#appConfirmCancel','#appConfirmClose'])test(`${action} preserves files and original Clear focus`,async()=>{const {f,clearing}=await begin();await f.get(action).dispatch('click');await clearing;assert.equal(f.api.records.length,1);assert.equal(f.document.activeElement,f.get('#clear-button'));});
for(const blocked of ['modal','hidden','disconnected'])test(`successful Clear does not steal focus when ${blocked}`,async()=>{const {f,clearing}=await begin();const chosen=f.get('#choose-button');if(blocked==='hidden')chosen.hidden=true;if(blocked==='disconnected')chosen.isConnected=false;const owner=f.get('#helpDialog');if(blocked==='modal')owner.showModal();await f.get('#appConfirmOk').dispatch('click');await clearing;assert.notEqual(f.document.activeElement,chosen);});

// These source contracts are paired with native Chromium geometry checks in PR CI.
function mobileHelpMedia(width) {
  const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
  const marker = new RegExp('@media\\s*\\(max-width:\\s*' + width + 'px\\)\\s*\\{').exec(css);
  assert.ok(marker, `missing ${width}px media query`);
  const start = marker.index + marker[0].length;
  let depth = 1, end = start;
  while (depth && end < css.length) { if (css[end] === '{') depth++; if (css[end] === '}') depth--; end++; }
  return css.slice(start, end - 1);
}
test('the badge and subtitle hide at 520px and the informational footer at 820px', () => {
  assert.match(mobileHelpMedia(520), /\.local-badge,\s*\.brand-meta\s*\{[^}]*display:\s*none/);
  assert.match(mobileHelpMedia(820), /\[data-bk-footer\]\s*\{[^}]*display:\s*none/);
});
test('About is the final Help item and contains license texts, not a separate sibling disclosure', () => {
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1] || '';
  const help = html.match(/<dialog\b[^>]*id="helpDialog"[^>]*>([\s\S]*?)<\/dialog>/)?.[1] || '';
  assert.doesNotMatch(main, /data-i18n="buildInfo"|id="buildInfo"/);
  assert.doesNotMatch(html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)[0], /id="buildInfo"/);
  const about = help.slice(help.indexOf('<details data-bk-about class="build-info-details">'));
  assert.match(about, /^<details data-bk-about class="build-info-details">\s*<summary>[\s\S]*?data-i18n="buildInfo"[\s\S]*?<\/details>\s*<\/div>\s*$/);
  assert.match(about, /class="about-icon"[^>]*>.*<circle cx="12" cy="12" r="9"\/><path d="M12 11v5"\/><circle cx="12" cy="8" r="\.8" fill="currentColor" stroke="none"\/>/);
  assert.match(about, /<dd>(?:MIT License|<!--BK:LICENSE-->)<\/dd>/);
  assert.equal(about.match(/data-bk-license\b/g)?.length, 1);
  assert.equal(about.match(/data-bk-notices\b/g)?.length, 1);
  assert.doesNotMatch(about, /class="license-notices"/);
  for (const id of ['buildVersion', 'buildDate', 'buildDeps']) assert.equal(html.split(`id="${id}"`).length, 2, id);
});

test('Help keyboard descendant clicks stay open and genuine backdrop clicks dismiss', () => {
  const handler = html.match(/helpDialog\.addEventListener\(["']click["'], (?:\(event\)|event) => \{([\s\S]*?)\n      \}\);/)[1];
  const dialog = {open:true, getBoundingClientRect:()=>({left:100,top:100,right:740,bottom:700}),close(){this.open=false;}};
  const click = new Function('helpDialog', 'event', handler);
  click(dialog, {target:{},clientX:0,clientY:0}); assert.equal(dialog.open,true);
  click(dialog, {target:dialog,clientX:0,clientY:0}); assert.equal(dialog.open,false);
});

test('Help retains its header while only its allocated body scrolls to build details', () => {
  assert.match(html, /#helpDialog\[open\]\s*\{[^}]*display:\s*flex[^}]*flex-direction:\s*column/);
  assert.match(html, /#helpDialog \.dialog-header\s*\{[^}]*flex:\s*0 0 auto/);
  assert.match(html, /#helpDialog \.dialog-body\s*\{[^}]*min-height:\s*0[^}]*flex:\s*1 1 auto[^}]*max-height:\s*none[^}]*overflow:\s*auto/);
});

test('standalone Help includes the original license, notices and each bundled license once', () => {
  const notices = read('THIRD_PARTY_NOTICES.md');
  assert.equal(read('THIRD-PARTY-NOTICES.txt'), notices);
  for (const name of ['JSZip', 'pako', 'zlib', 'immediate', 'lie', 'setimmediate', 'sax']) {
    assert.match(notices, new RegExp('^(?:## )?' + name + '\\b', 'm'));
  }
  // Inspect the builder's output, since the template only contains placeholders.
  const help = read('office-image-extractor.html').match(/<dialog id="helpDialog"[^>]*>([\s\S]*?)<\/dialog>/)[1];
  const texts = [...help.matchAll(/<pre\b[^>]*>([\s\S]*?)<\/pre>/g)].map(([, text]) =>
    text.replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
      .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&').trim()
  );
  const allText = texts.join('\n');
  assert.equal(texts[0], read('LICENSE'));
  assert.equal(texts[1], notices);
  for (const {name, file} of require('../src/app-info.json').bundled) {
    assert.equal(allText.split(read(file)).length - 1, 1, name);
  }
});
