import * as pdfjs from './lib/pdf/pdf.min.mjs';
const asset=path=>new URL(path,import.meta.url).href;
pdfjs.GlobalWorkerOptions.workerSrc=asset('./lib/pdf/pdf.worker.min.mjs');
let maps;
class LocalMaps{
 async fetch({name}){
  maps??=fetch(asset('./lib/pdf/cmaps/packed.json')).then(r=>r.json());
  const m=await maps;
  if(!Object.hasOwn(m,name))throw Error('Character map unavailable');
  return {cMapData:Uint8Array.from(atob(m[name]),c=>c.charCodeAt(0)),isCompressed:true};
 }
}
function textLayout(content,page){
 const view=page.getViewport({scale:1}),lines=[];
 for(const it of content.items){
   if(!it.str?.trim())continue;
   const t=pdfjs.Util.transform(view.transform,it.transform);
   const height=Math.max(Math.hypot(t[2],t[3]),3);
   const piece={x:t[4],y:t[5],h:height,w:it.width,text:it.str};
   let line=lines.slice(-8).find(l=>Math.abs(l.y-piece.y)<Math.min(height,l.h)*.38);
   if(!line){line={y:piece.y,h:height,items:[]};lines.push(line);}
   line.items.push(piece);
 }
 return lines.sort((a,b)=>a.y-b.y).map(row=>{
   let edge=-1,str='';
   for(const i of row.items.sort((a,b)=>a.x-b.x)){
     let gap=edge<0?0:i.x-edge;
     if(gap>i.h*.12&&!/\s$/.test(str))str+=' '.repeat(Math.min(50,Math.max(1,Math.round(gap/(i.h*.48)))));
     str+=i.text;edge=i.x+i.w;
   }
   return str.trimEnd();
 }).join('\n');
}
export class ReadError extends Error {}
export async function readPdf(data,opts,progress,signal){
 if(!data?.length||new TextDecoder().decode(data.subarray(0,5))!=='%PDF-')throw new ReadError('Choose a valid PDF file.');
 if(data.length>30*1024*1024)throw new ReadError('Choose a PDF smaller than 30 MB.');
 const task=pdfjs.getDocument({data,isEvalSupported:false,enableXfa:false,useWorkerFetch:false,
   standardFontDataUrl:asset('./lib/pdf/standard_fonts/'),wasmUrl:asset('./lib/pdf/wasm/'),
   CMapReaderFactory:LocalMaps,isOffscreenCanvasSupported:false,verbosity:0});
 let worker,doc,done=false;
 const release=async()=>{if(done)return;done=true;await Promise.allSettled([task.destroy(),worker?.terminate()]);};
 signal.addEventListener('abort',release,{once:true});
 try{
   doc=await task.promise;
   if(doc.numPages>75)throw new ReadError('This file has over 75 pages. Split it into smaller documents.');
   const pages=[],methods=[];let length=0;
   for(let i=1;i<=doc.numPages;i++){
     signal.throwIfAborted();
     progress('Reading page '+i+' of '+doc.numPages,(i-1)/doc.numPages);
     const page=await doc.getPage(i);
     let text=opts.mode==='all'?'':textLayout(await page.getTextContent(),page);
     let method='PDF text';
     if(opts.mode==='all'||(opts.mode==='auto'&&(text.match(/[\p{L}\p{N}]/gu)||[]).length<24)){
       progress('Preparing local OCR for page '+i,(i-.7)/doc.numPages);
       if(!worker){
         if(!window.Tesseract)throw new ReadError('OCR did not load. Refresh the site and try again.');
         try{
           worker=await window.Tesseract.createWorker(opts.lang,1,{
             langPath:asset('./lib/languages/'),corePath:asset('./lib/ocr/'),
             workerPath:asset('./lib/ocr/worker.min.js'),workerBlobURL:false,
             gzip:true,cacheMethod:'none',logger:m=>{
               if(m.status==='recognizing text')progress('Reading scanned text on page '+i,(i-.65+.65*m.progress)/doc.numPages);
             },errorHandler:()=>{}
           });
           if(signal.aborted){await worker.terminate();signal.throwIfAborted();}
           await worker.setParameters({preserve_interword_spaces:'1'});
         }catch{throw new ReadError('Cannot start the local OCR engine. Try a recent browser with sufficient free memory.');}
       }
       const base=page.getViewport({scale:1});
       const scale=Math.min(3.5,Math.sqrt(6000000/(base.width*base.height)),4096/Math.max(base.width,base.height));
       const viewport=page.getViewport({scale});
       const canvas=document.createElement('canvas');
       canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
       try{
         await page.render({canvas,canvasContext:canvas.getContext('2d'),viewport}).promise;
         const result=await worker.recognize(canvas);
         if(result.data.text.trim()){text=result.data.text;method='OCR';}
       }finally{canvas.height=canvas.width=0;}
     }
     signal.throwIfAborted();
     text=text.replace(/\r\n?|\f|\u2028|\u2029/g,'\n').replace(/[\u00ad\u200b\ufeff\u202a-\u202e\u2066-\u2069]/g,'').replace(/\u00a0/g,' ').trimEnd();
     if(!text.trim())throw new ReadError('No text on page '+i+'. Try OCR for every page or remove blank pages.');
     length+=text.length;
     if(text.length>45000||length>500000)throw new ReadError('There is too much text for this device. Split the PDF into smaller files.');
     pages.push(text);methods.push(method);page.cleanup();
   }
   return {pages,methods};
 }catch(err){
   if(err instanceof ReadError)throw err;
   if(err.name==='PasswordException')throw new ReadError('This PDF is locked. Use an unlocked copy from an approved source.');
   throw new ReadError('This PDF could not be read. Check the file or try a smaller copy.');
 }finally{signal.removeEventListener('abort',release);await release();}
}
