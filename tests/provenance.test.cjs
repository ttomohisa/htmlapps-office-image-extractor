const test=require('node:test'),assert=require('node:assert/strict');
const {office,JSZip}=require('./app-harness.cjs');const {createEngine}=require('../src/office-worker.js');const sax=require('./engine-harness.cjs').sax;
const engine=()=>createEngine(JSZip,sax),R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const rels=items=>`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items.map(([Id,Target,kind='image',mode=''])=>`<Relationship Id="${Id}" Target="${Target}" Type="${R}/${kind}"${mode?' TargetMode="'+mode+'"':''}/>`).join('')}</Relationships>`;
const refs=(id)=>`<root xmlns:r="${R}" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:blip r:embed="${id}"/></root>`;
test('slideOrderNotFilename and shared/master usage preserve actual order',async()=>{const f=await office('slides.pptx',{'ppt/media/a.png':'original','ppt/presentation.xml':`<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:q="${R}"><p:sldIdLst><p:sldId q:id="second"/><p:sldId q:id="first"/></p:sldIdLst></p:presentation>`,'ppt/_rels/presentation.xml.rels':rels([['second','slides/slide9.xml','slide'],['first','slides/slide1.xml','slide']]),'ppt/slides/slide9.xml':refs('img'),'ppt/slides/slide1.xml':refs('img'),'ppt/slides/_rels/slide9.xml.rels':rels([['img','../media/a.png']]),'ppt/slides/_rels/slide1.xml.rels':rels([['img','../media/a.png']])});const r=await engine().inspect(f);assert.deepEqual(r.images[0].usages.map(u=>u.order),[1,2]);assert.match(r.images[0].usages[0].part,/slide9/);});
test('sheetDrawingVmlShared maps names via workbook and drawing references',async()=>{const f=await office('sheets.xlsx',{'xl/media/a.png':'x','xl/workbook.xml':`<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets><sheet name="売上" r:id="s2"/><sheet name="Hidden" state="hidden" r:id="s1"/></sheets></workbook>`,'xl/_rels/workbook.xml.rels':rels([['s2','worksheets/sheet9.xml','worksheet'],['s1','worksheets/sheet1.xml','worksheet']]),'xl/worksheets/sheet9.xml':`<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><drawing r:id="d"/></worksheet>`,'xl/worksheets/sheet1.xml':`<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><legacyDrawing r:id="v"/></worksheet>`,'xl/worksheets/_rels/sheet9.xml.rels':rels([['d','../drawings/drawing1.xml','drawing']]),'xl/worksheets/_rels/sheet1.xml.rels':rels([['v','../drawings/vml1.vml','vmlDrawing']]),'xl/drawings/drawing1.xml':refs('im'),'xl/drawings/vml1.vml':refs('im'),'xl/drawings/_rels/drawing1.xml.rels':rels([['im','../media/a.png']]),'xl/drawings/_rels/vml1.vml.rels':rels([['im','../media/a.png']])});const r=await engine().inspect(f);assert.deepEqual(r.images[0].usages.map(u=>[u.label,!!u.hidden]),[['売上',false],['Hidden',true]]);});
test('wordSectionHeaderFooter identifies stories without inventing pages',async()=>{const f=await office('word.docx',{'word/media/a.png':'x','word/document.xml':`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${R}"><w:body><a:blip xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" r:embed="im"/><w:sectPr><w:headerReference r:id="h"/></w:sectPr><a:blip xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" r:embed="im"/></w:body></w:document>`,'word/_rels/document.xml.rels':rels([['im','media/a.png'],['h','header1.xml','header']]),'word/header1.xml':refs('im'),'word/_rels/header1.xml.rels':rels([['im','media/a.png']])});const u=(await engine().inspect(f)).images[0].usages;assert.ok(u.some(x=>x.kind==='body'&&x.order===1));assert.ok(u.some(x=>x.kind==='body'&&x.order===2));assert.ok(u.some(x=>x.kind==='header'));assert.ok(u.every(x=>!('page' in x)));});
test('external/escaping/missing relationships never become a false usage',async()=>{const f=await office('x.docx',{'word/media/a.png':'x','word/document.xml':refs('im'),'word/_rels/document.xml.rels':rels([['im','https://evil.test/a.png','image','External']])});const r=await engine().inspect(f);assert.equal(r.images[0].usages.length,0);});
module.exports={rels,refs,R};
test('foreign image element and foreign relationship type cannot claim provenance',async()=>{const f=await office('evil.docx',{'word/media/a.png':'x','word/document.xml':`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:evil="https://evil.test/ns" xmlns:r="${R}"><evil:not-a-real-image r:embed="r1"/></w:document>`,'word/_rels/document.xml.rels':`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Target="media/a.png" Type="https://evil.test/image"/></Relationships>`});assert.equal((await engine().inspect(f)).images[0].usages.length,0);});

test('sheet names stay literal in the UI while the v1 ZIP manifest keeps its original hidden marker', async () => {
  const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const file = await office('names.xlsx', {
    'xl/media/a.png': 'original',
    'xl/workbook.xml': `<workbook xmlns="${ns}" xmlns:r="${R}"><sheets>
      <sheet name="North (hidden)" state="visible" r:id="n"/>
      <sheet name="East" state="veryHidden" r:id="e"/>
    </sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': rels([['n','worksheets/n.xml','worksheet'],['e','worksheets/e.xml','worksheet']]),
    'xl/worksheets/n.xml': refs('img'),
    'xl/worksheets/e.xml': refs('img'),
    'xl/worksheets/_rels/n.xml.rels': rels([['img','../media/a.png']]),
    'xl/worksheets/_rels/e.xml.rels': rels([['img','../media/a.png']]),
  });
  const worker = engine();
  const { images: [image] } = await worker.inspect(file);
  assert.deepEqual(image.usages.map(u => [u.label, !!u.hidden]), [['North (hidden)', false], ['East', true]]);
  const { blob } = await worker.exportImages([{ ...image, id: '1', file, documentId: 1, documentName: file.name }], { unique: true });
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  const manifest = JSON.parse(await zip.file('_office-image-provenance.json').async('string'));
  assert.equal(manifest.version, 1);
  assert.deepEqual(manifest.outputs[0].sources[0].usages, [
    { kind: 'sheet', label: 'North (hidden)', order: 1, part: 'xl/worksheets/n.xml' },
    { kind: 'sheet', label: 'East (hidden)', order: 2, part: 'xl/worksheets/e.xml' },
  ]);
  assert.equal(await zip.file('names/a.png').async('string'), 'original');
  assert.equal(image.usages[1].label, 'East');
});

test('native Excel in-cell images map to visible/hidden sheets and preserve all originals', async () => {
 const fs=require('node:fs'),file=fs.readFileSync(__dirname+'/fixtures/native-in-cell.xlsx');
 const worker=engine(),{images,warnings}=await worker.inspect(file);
 assert.deepEqual(warnings,[]);
 assert.equal(images.length,3);
 assert.deepEqual(images.map(i=>i.usages.map(u=>[u.label,!!u.hidden])), [[['Inventory',false]],[['Archive',true]],[['Inventory',false]]]);
 const zip=await JSZip.loadAsync(file);
 for(const image of images)assert.deepEqual(Buffer.from(await worker.readImage(file,image.path)),await zip.file(image.path).async('nodebuffer'));
 const output=await worker.exportImages(images.map((image,id)=>({...image,id,file,documentId:1,documentName:'native-in-cell.xlsx'})),{unique:true});
 const saved=await JSZip.loadAsync(await output.blob.arrayBuffer()),manifest=JSON.parse(await saved.file('_office-image-provenance.json').async('string'));
 assert.equal(manifest.version,1);
 assert.equal(manifest.outputs.flatMap(x=>x.sources).filter(x=>x.usages.some(u=>u.label==='Archive (hidden)')).length,1);
});

test('mixed in-cell descriptions and unrelated metadata preserve shared and hidden sheet names',async()=>{
 const file=require('node:fs').readFileSync(__dirname+'/fixtures/native-in-cell-mixed.xlsx');
 const {images,warnings}=await engine().inspect(file);
 assert.deepEqual(warnings,[]);
 assert.equal(images.length,5);
 const byName=Object.fromEntries(images.map(i=>[i.name,i.usages.map(u=>[u.label,!!u.hidden])]));
 assert.deepEqual(byName['image1.png'],[['在庫 Visible',false]]);
 assert.deepEqual(byName['image2.png'],[['在庫 Visible',false],['保管 Hidden',true]]);
 assert.deepEqual(byName['image3.png'],[['保管 Hidden',true]]);
 assert.deepEqual(byName['image4.png'],[['在庫 Visible',false]]);
 assert.deepEqual(byName['image5.png'],[['保管 Hidden',true]]);
});
