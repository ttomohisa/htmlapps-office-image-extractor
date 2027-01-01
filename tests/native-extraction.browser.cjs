const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSZip}=require('./app-harness.cjs');
module.exports=async function verifyNativeExtraction(page){
 const fixture=name=>path.join(__dirname,'fixtures',name);
 await page.locator('#file-picker').setInputFiles([fixture('oriented-photos.docx'),fixture('native-in-cell-mixed.xlsx')]);
 await page.waitForFunction(()=>!document.querySelector('#download-button').disabled);
 await page.locator('[data-expand-index="0"]').click();
 const first=page.locator('[data-preview-id]').first();
 await first.scrollIntoViewIfNeeded();
 await page.waitForFunction(()=>[...document.querySelectorAll('img[data-thumb-id]')].some(i=>i.naturalWidth===40&&i.naturalHeight===60));
 await first.click();
 await page.waitForFunction(()=>document.querySelector('#previewImage').naturalWidth===40&&document.querySelector('#previewImage').naturalHeight===60);
 const downloadPromise=page.waitForEvent('download');await page.locator('#previewSave').click();
 assert.deepEqual(fs.readFileSync(await (await downloadPromise).path()),fs.readFileSync(fixture('orientation-6.jpg')));
 await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('#previewDialog').open);
 await page.locator('[data-expand-index="1"]').click();
 await page.locator('#filter-details > summary').click();
 await page.locator('#filter-text').fill('在庫 Visible');
 assert.equal(await page.locator('.image-row').count(),3);
 await page.locator('#filter-text').fill('保管 Hidden');
 assert.equal(await page.locator('.image-row').count(),3);
 assert.match(await page.locator('.image-row').first().innerText(),/hidden/i);
 await page.locator('#languageButton').click();
 assert.equal(await page.locator('.image-row').count(),3);
 assert.match(await page.locator('.image-row').first().innerText(),/非表示/);
 await page.locator('#languageButton').click();
 await page.locator('#select-matching').click();
 const savedPromise=page.waitForEvent('download');await page.locator('#download-button').click();
 const saved=await JSZip.loadAsync(fs.readFileSync(await (await savedPromise).path()));
 const original=await JSZip.loadAsync(fs.readFileSync(fixture('native-in-cell-mixed.xlsx')));
 const actualNames=Object.keys(saved.files).filter(k=>/\.png$/.test(k));
 assert.equal(actualNames.length,3);
 for(const name of ['image2.png','image3.png','image5.png']){
  const file=saved.file('native-in-cell-mixed/'+name);assert.ok(file,name);
  assert.deepEqual(await file.async('nodebuffer'),await original.file('xl/media/'+name).async('nodebuffer'));
 }
 await page.locator('#clear-button').click();await page.locator('#appConfirmOk').click();
 // Earlier browser cases expect first document ID to be 1.
 await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.ready==='true');
 if(await page.locator('html').getAttribute('lang')==='ja')await page.locator('#languageButton').click();
};
