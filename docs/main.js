import {layout,continuous} from './markdown.js';
import {parseDate} from './dates.js';
const $=id=>document.getElementById(id);
const icons={
 lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 15v2',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3 M12 17h.01',
 report:'M5 2h9l5 5v15H5z M14 2v6h5 M8 12h8 M8 16h6',
 sample:'M5 3h10l4 4v14H5z M14 3v5h5 M9 13h6 M12 10v6',
 down:'M6 9l6 6 6-6',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
 close:'M5 5l14 14M19 5 5 19',undo:'M9 5 3 11l6 6 M4 11h11a6 6 0 0 1 6 6',
 calendar:'M3 5h18v16H3z M3 10h18 M7 3v4 M17 3v4 M7 14h2 M13 14h3 M7 17h2',
 sliders:'M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9M6 4h4v4H6zM14 10h4v4h-4zM8 16h4v4H8z',
 shield:'M12 2 3 6v6q0 6 9 10 9-4 9-10V6z M8 12l3 3 5-6',check:'M4 12l5 5L20 6',
 download:'M4 16v5h16v-5M12 3v12m-5-5 5 5 5-5'
};
for(const el of document.querySelectorAll('[data-icon]')){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 const path=document.createElementNS(svg.namespaceURI,'path');
 path.setAttribute('d',icons[el.dataset.icon]);svg.append(path);el.append(svg);
}
function toggle(a,b,on){
 $(a).setAttribute('aria-pressed',String(on));$(b).setAttribute('aria-pressed',String(!on));
}
function example(red){
 toggle('after','before',red);
 const rows=[['Patient','Mira Sen','<PERSON_1>'],['JC number','RS-44107','<MRN_1>'],['Facility','TMC Kolkata','<Organisation_1>'],['Visit','26/09/2026','07/11/2026'],['Medication','Temozolomide']];
 $('example-data').replaceChildren();
 for(const [key,value,tag] of rows){
   const k=document.createElement('dt'),v=document.createElement('dd');
   k.textContent=key;
   if(tag){const mark=document.createElement('mark');mark.textContent=red?tag:value;mark.className=red?'':'old';v.append(mark);}
   else v.textContent=value;
   $('example-data').append(k,v);
 }
}
$('before').onclick=()=>example(false);$('after').onclick=()=>example(true);example(true);
const notes={
 help:['How it works',
 'Choose a PDF or try the two-page synthetic example. A text layer is read directly. Scans use optical character recognition (OCR) on your device. Change settings before selecting a file.',
 'A one-line Markdown copy is created in memory. The app looks for identifying details and applies a single random date shift of up to 90 days per report. Month-only entries use the first day for calculation.',
 'Review the extracted text and edited text against your original PDF. Tap a highlight to inspect it, or select missed text. Changes apply throughout the document. For date errors, enter the corrected date from the original.',
 'Mark each page reviewed, confirm the final check and download Markdown. No images, PDF metadata or lookup key are included. The sample uses fictional patient information.'],
 privacy:['Privacy & limits',
 'The app reads the file in your browser. It does not upload the PDF, extracted text, edits or results to a server. The hosting service receives normal requests for the site and its assets, including OCR language files. No analytics or external AI service is used by this app.',
 'Use only a trusted browser and an approved device. Browser extensions, cloud spelling tools, screen sharing and download folders can expose information. Clear the document when finished. Clearing does not erase downloads, browser caches or the original PDF.',
 'This is a review aid. It can miss names, IDs, dates, handwriting and unusual table layouts, or remove meaningful information. English forms work best. Never share a result without checking every page. Date shifting alone does not establish HIPAA Safe Harbor compliance. Review years that disclose ages over 89.',
 'For sensitive records, get institutional approval for this workflow first. The site is public. Never put a patient document in the source repository or use the public URL to share a report.'],
 credits:['Sources & acknowledgements',
 'oncoredact.io uses rules adapted from the local R Shiny project. The implementations can produce different suggestions, especially when extracting columns or reading scans.',
 'PDF.js reads PDFs. Tesseract.js provides OCR using English, Bengali and Hindi language models. Downloaded assets are hosted with this site.',
 'Reference terms come from the Indian Medicine Dataset by JuniorAlive, additional oncology terms, GeoNames and geographic name lists. The medicine reference is incomplete and is not a prescription guide.']
};
for(const id of Object.keys(notes))$(id).onclick=()=>{
 const [title,...paragraphs]=notes[id];$('info-title').textContent=title;$('info-body').replaceChildren();
 for(const text of paragraphs){const p=document.createElement('p');p.textContent=text;$('info-body').append(p);}
 if(id==='credits')for(const [file,caption] of [['data/SOURCES.txt','Data sources'],['data/LICENSE-medicines.txt','Medicine data licence'],['lib/NOTICES.txt','Software credits']]){
   const p=document.createElement('p'),a=document.createElement('a');a.href=file;a.textContent=caption;a.target='_blank';a.rel='noreferrer';p.append(a);$('info-body').append(p);
 }
 $('info').showModal();
};
$('dismiss').onclick=()=>$('info').close();
let run=null;
function show(view){for(const v of ['home','desk','loading'])$(v).hidden=view!==v;}
function say(id,text=''){$(id).hidden=!text;$(id).textContent=text;}
function clearEditor(){
 $('selected').value='';$('correct').value='';$('fix').hidden=true;$('type').selectedIndex=0;
 say('action-message');
}
function reset(){
 const old=run;run=null;
 old?.stop.abort();old?.worker?.terminate();clearTimeout(old?.timer);
 $('source').replaceChildren();$('output').replaceChildren();$('file').value='';
 $('confirm').checked=false;$('export').hidden=true;
 clearEditor();say('alert');say('error');show('home');
 window.getSelection()?.removeAllRanges();window.scrollTo(0,0);
}
$('clear').onclick=()=>{if(confirm('Clear this document and all unsaved edits from the current session?'))reset();};
$('cancel').onclick=reset;
window.addEventListener('pagehide',()=>{if(run)reset();});
function fail(message){
 reset();say('error',message);$('error').scrollIntoView({block:'nearest'});
}
function send(job,initial=false){
 job.awaiting=true;$('approve').disabled=true;$('download').disabled=true;
 for(const id of ['apply','undo','restore'])$(id).disabled=true;
 clearTimeout(job.timer);
 job.timer=setTimeout(()=>{if(job===run)fail('Review took too long. Split this file into smaller PDFs and retry.');},120000);
 job.worker.postMessage(initial?{pages:job.pages,options:job.options,edits:[]}:{edits:job.edits});
}
async function openFile(file){
 if(run)return;
 if(file?.size>30*1024**2)return fail('File exceeds 30 MB. Choose a smaller PDF.');
 const job=run={stop:new AbortController(),edits:[],checked:new Set(),index:0,sample:!file,options:{order:$('order').value,keepMonth:$('keepMonth').value==='month',mode:$('mode').value,lang:$('lang').value}};
 const progress=(text,value)=>{if(run===job){$('progress-text').textContent=text;$('progress').value=value*90;}};
 progress('Opening PDF',.02);show('loading');window.scrollTo(0,0);
 try{
   if(!window.DecompressionStream)throw Error('browser');
   const {readPdf}=await import('./pdf.js');
   const bytes=file?await file.arrayBuffer():await (await fetch('./assets/sample.pdf')).arrayBuffer();
   if(run!==job)return;
   const {pages,methods}=await readPdf(new Uint8Array(bytes),job.options,progress,job.stop.signal);
   if(run!==job)return;
   job.pages=pages;job.methods=methods;
   progress('Checking the Markdown for identifiers',1);
   job.worker=new Worker(new URL('./detector.js',import.meta.url),{type:'module'});
   const error=()=>{if(run===job)fail('The review engine could not start. Refresh the page in a recent browser and try again.');};
   job.worker.onerror=error;
   job.worker.onmessage=({data})=>{
     if(job!==run)return;
     if(data.failed)return error();
     clearTimeout(job.timer);job.awaiting=false;
     const first=!job.results;job.results=data.results;job.total=data.total;
     if(first){
       $('type').replaceChildren(...data.types.map(t=>new Option(t==='ORGANIZATION'?'Organisation':t,t)));
       $('doc-label').textContent=job.sample?'Synthetic sample':'Document review';
       show('desk');setTab(false);window.scrollTo(0,0);
     }
     for(const id of ['apply','restore','approve'])$(id).disabled=false;
     $('undo').disabled=!job.edits.length;render(first);
     if(first)$('count').focus({preventScroll:true});
   };
   send(job,true);
 }catch(e){
   if(job!==run)return;
   const {ReadError}=await import('./pdf.js').catch(()=>({}));
   if(job===run)fail(ReadError&&e instanceof ReadError?e.message:'Could not start PDF reading. Use a recent browser, check your connection and try again.');
 }
}
$('choose').onclick=()=>$('file').click();$('sample').onclick=()=>openFile(null);
$('file').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)openFile(file);};
document.addEventListener('dragover',e=>e.preventDefault());
document.addEventListener('drop',e=>e.preventDefault());
for(const evt of ['drop','dragover','dragleave'])$('drop').addEventListener(evt,e=>{
 e.preventDefault();$('drop').classList.toggle('over',evt==='dragover');
 if(evt==='drop'){
   if(e.dataTransfer.files.length!==1)return fail('Choose one PDF at a time.');
   openFile(e.dataTransfer.files[0]);
 }
});
function setTab(edited){toggle('showOutput','showSource',edited);$('compare').classList.toggle('switched',edited);}
$('showOutput').onclick=()=>setTab(true);$('showSource').onclick=()=>setTab(false);
function pick(h){
 if(!run)return;
 $('selected').value=run.pages[run.index].slice(h.a,h.b);$('type').value=h.type;
 $('correct').value='';$('fix').hidden=h.type!=='DATE';say('action-message');
 if(h.tag==='[Review date]')$('correct').focus();
}
function fill(el,s,hits,red){
 const frag=document.createDocumentFragment();
 let pos=0;
 for(const h of hits){
   frag.append(s.slice(pos,h.a));const mark=document.createElement('mark');
   mark.className=red?'':'old';mark.textContent=red?h.tag:s.slice(h.a,h.b);mark.title=h.type+' · '+h.rule;
   mark.tabIndex=0;mark.setAttribute('role','button');
   mark.onclick=()=>{if(!window.getSelection()?.toString())pick(h);};
   mark.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(h);}};
   frag.append(mark);pos=h.b;
 }
 frag.append(s.slice(pos));el.replaceChildren(frag);
}
function render(resetScroll=false){
 const i=run.index,n=run.pages.length,r=run.results[i];
 $('count').textContent=run.total+(run.total===1?' change to review':' changes to review');
 $('page-no').textContent='Page '+(i+1)+' of '+n;
 $('prev').disabled=i===0;$('next').disabled=i===n-1;
 $('method').textContent=run.methods[i]+' · '+r.hits.length+' changes'+(run.checked.has(i)?' · Reviewed':'');
 $('review-count').textContent=run.checked.size+' of '+n+' pages reviewed';
 $('summary').textContent=r.overlap?'Check highlighted medication terms for false positives.':'Check all dates, identifiers and clinical details against the original.';
 say('alert',[r.invalid?'Select [Review date] and correct the source date before approving.':'',r.uncertain?'The Doctor Id. column needs a manual check.':'',run.methods[i]==='OCR'?'OCR can misread characters. Compare with the original scan.':''].filter(Boolean).join(' '));
 fill($('source'),run.pages[i],r.hits,false);fill($('output'),run.pages[i],r.hits,true);
 if(resetScroll){$('source').scrollTop=$('output').scrollTop=0;clearEditor();}
 $('export').hidden=run.checked.size!==n;
 $('download').disabled=!$('confirm').checked||$('export').hidden||run.awaiting;
}
function move(k){
 if(!run||run.awaiting)return;
 run.index=Math.max(0,Math.min(run.pages.length-1,run.index+k));render(true);
}
$('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);
$('approve').onclick=()=>{
 if(!run||run.awaiting||run.results[run.index].invalid)return $('alert').scrollIntoView({block:'center'});
 run.checked.add(run.index);
 const next=run.pages.findIndex((_,i)=>!run.checked.has(i));
 if(next>=0){run.index=next;render(true);$('page-no').scrollIntoView({block:'nearest'});}
 else{render();$('export').scrollIntoView({behavior:'smooth',block:'center'});}
};
function selectText(){
 const selection=window.getSelection();
 if(!selection?.rangeCount||selection.isCollapsed||!$('source').contains(selection.anchorNode)||!$('source').contains(selection.focusNode))return;
 const v=selection.getRangeAt(0).toString();
 if(v.trim()){$('selected').value=v;$('correct').value='';}
}
$('source').addEventListener('mouseup',selectText);$('source').addEventListener('keyup',selectText);
document.addEventListener('selectionchange',selectText);
let syncing=false;
for(const [a,b] of [['source','output'],['output','source']])$(a).onscroll=()=>{
 if(syncing||!$('sync').checked||window.innerWidth<=810)return;
 syncing=true;$(b).scrollTop=($(b).scrollHeight-$(b).clientHeight)*$(a).scrollTop/Math.max(1,$(a).scrollHeight-$(a).clientHeight);
 requestAnimationFrame(()=>syncing=false);
};
$('type').onchange=()=>{$('fix').hidden=$('type').value!=='DATE';$('correct').value='';};
$('selected').oninput=()=>{$('correct').value='';};
function edit(type){
 if(!run||run.awaiting)return;
 if(type==='UNDO')run.edits.pop();
 else{
   const value=$('selected').value.trim();
   if(!value||!run.pages.some(p=>p.toLowerCase().includes(value.toLowerCase())))return say('action-message','Select an exact passage from the original text.');
   const ed={type,value};
   if(type==='DATE'){
     ed.corrected=$('correct').value.trim()||value;
     const date=parseDate(ed.corrected,run.options.order);
     if(!date||date.yearOnly||/^\d{4}$/.test(value))return say('action-message','Select a full date or month and year. Enter a corrected source date when necessary.');
   }
   run.edits.push(ed);
 }
 run.checked.clear();$('confirm').checked=false;$('export').hidden=true;
 clearEditor();window.getSelection()?.removeAllRanges();send(run);
 say('action-message',type==='UNDO'?'Last edit undone.':'Applied to all matches. Review each change again.');
}
$('apply').onclick=()=>edit($('type').value);$('restore').onclick=()=>edit('KEEP');$('undo').onclick=()=>edit('UNDO');
$('confirm').onchange=()=>{$('download').disabled=!$('confirm').checked||run.awaiting;};
$('download').onclick=()=>{
 if(!run||run.awaiting||!$('confirm').checked||run.checked.size!==run.pages.length||run.results.some(p=>p.invalid))return;
 const pages=run.results.map(r=>r.red),preserve=$('format').value==='layout';
 const result=preserve?layout(pages):continuous(pages);
 const url=URL.createObjectURL(new Blob([result],{type:'text/markdown;charset=UTF-8'}));
 const a=document.createElement('a');a.href=url;a.download=preserve?'reviewed-layout.md':'reviewed.md';
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
};
$('wait-js').hidden=true;$('sample').disabled=$('choose').disabled=false;
