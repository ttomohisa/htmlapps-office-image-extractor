const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=()=>{const p=__dirname+'/../src/office-view.js';const v=fs.existsSync(p)?require(p):{};assert.equal(typeof v.previewEligible,'function','bounded preview policy must exist');return v;};
test('raster dimension guards remain and bounded SVG is eligible',()=>{const v=api();assert.equal(v.previewEligible({mime:'image/png',width:100000,height:100000,bytes:32}),false);assert.equal(v.previewEligible({mime:'image/svg+xml',width:null,height:null,bytes:32}),true);assert.equal(v.previewEligible({mime:'image/svg+xml',bytes:16777217}),false);assert.equal(v.previewEligible({mime:'image/svg+xml',bytes:32,readError:'CORRUPT'}),false);assert.equal(v.previewEligible({mime:'',width:null,height:null,bytes:32}),false);assert.equal(v.previewEligible({mime:'image/png',width:800,height:600,bytes:10000}),true);});
test('previewCleanup evicts and releases each resource once',()=>{const {PreviewCache}=api(),disposed=[],c=new PreviewCache(100,v=>disposed.push(v.url));c.set('a',{url:'a',cost:60});c.set('b',{url:'b',cost:60});assert.equal(c.get('a'),undefined);assert.deepEqual(disposed,['a']);c.delete('b');c.clear();assert.deepEqual(disposed,['a','b']);assert.equal(c.bytes,0);});
test('oversized cache insertion releases resource rather than exceeding ceiling',()=>{const {PreviewCache}=api(),a=[],c=new PreviewCache(100,v=>a.push(v.url));c.set('x',{url:'x',cost:101});assert.equal(c.bytes,0);assert.deepEqual(a,['x']);});
test('preview rasterization is a worker operation, never a main-thread decode',()=>{const source=fs.readFileSync(__dirname+'/../src/index.template.html','utf8');assert.doesNotMatch(source,/await createImageBitmap\(/);assert.match(source,/jobs\.run\("preview"/);});

test('ordinary thumbnail batch opens the archive once and returns independent results',async()=>{
 const {office,JSZip}=require('./app-harness.cjs'),{sax}=require('./engine-harness.cjs'),{createEngine}=require('../src/office-worker.js');
 const file=await office('icons.docx',Object.fromEntries(Array.from({length:8},(_,i)=>['word/media/'+i+'.svg','<svg xmlns="http://www.w3.org/2000/svg" width="20" height="30"><rect width="20" height="30"/></svg>'])));
 let completeReads=0;
 const wrapped={size:file.length,slice(a,b){if(a===0&&b===file.length)completeReads++;return new Blob([file.subarray(a,b)]);}};
 const worker=createEngine(JSZip,sax),paths=Array.from({length:7},(_,i)=>'word/media/'+i+'.svg').concat('word/media/not-present.svg');
 const result=await worker.previewBatch(wrapped,paths);
 assert.equal(completeReads,file.length<=65557?2:1); // Small ZIPs are also read in full by the end-record scan.
 assert.equal(result.filter(x=>x.blob?.type==='image/svg+xml').length,7);
 assert.equal(result[7].error,'MISSING');
});
test('JPEG rotation swaps axes without weakening other preview dimensions',async()=>{
 const {office,JSZip}=require('./app-harness.cjs'), {sax}=require('./engine-harness.cjs'),{createEngine}=require('../src/office-worker.js');
 const bytes=fs.readFileSync(__dirname+'/fixtures/orientation-6.jpg');
 const file=await office('photo.docx',{'word/media/a.jpg':bytes},'<Default Extension="jpg" ContentType="image/jpeg"/>');
 const worker=createEngine(JSZip,sax);assert.deepEqual(worker.dimensions(bytes),{width:60,height:40,mime:'image/jpeg'});
 const prevBitmap=global.createImageBitmap,prevCanvas=global.OffscreenCanvas;
 let bitmapSize=[40,60],closed=0;
 try{
  global.createImageBitmap=async()=>({width:bitmapSize[0],height:bitmapSize[1],close(){closed++;}});
  global.OffscreenCanvas=class{constructor(w,h){this.width=w;this.height=h;}getContext(){return {drawImage(){}};}async convertToBlob(){return new Blob(['preview'],{type:'image/png'});}};
  const value=await worker.preview(file,'word/media/a.jpg',30);
  assert.equal(value.cost,20*30*4+7);assert.equal(closed,1);
  bitmapSize=[41,60];await assert.rejects(worker.preview(file,'word/media/a.jpg'),{code:'PREVIEW'});assert.equal(closed,2);
  assert.deepEqual(Buffer.from(await worker.readImage(file,'word/media/a.jpg')),bytes);
 }finally{global.createImageBitmap=prevBitmap;global.OffscreenCanvas=prevCanvas;}
});
