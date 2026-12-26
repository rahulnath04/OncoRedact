import {parseDate,shifted,chooseShift} from './dates.js';
const norm=x=>x.toLowerCase().trim().replace(/\s+/gu,' ');
const esc=x=>x.replace(/[.*+?^$()|[\]\\]/g,'\\$&');
const toJS=s=>s.replaceAll('(?i)','').replaceAll('\\h','[ \\t]').replaceAll('[\\p{L}&&[^T]]','(?!T)\\p{L}');
const regex=s=>new RegExp(toJS(s),'giu');
const span=(a,b,type,p,rule)=>({a,b,type,p,rule});
const overlaps=(u,v)=>u.a<v.b&&u.b>v.a;
const tmc=/\b(?:tata\s+medical\s+cent(?:er|re)|t\.?m\.?c)(?:[ \t]*[,-]?[ \t]*\bkolkata\b)?\b(?![-/]\d)/giu;
const titles=/^(?:dr|mr|ms|mrs|sri|prof|shri|smt)\.?\s+/i;
const idLabel=/\bdoctor\s+i\.?d\.?/i;
const labelGuard=/\b(?:sex\s*\/\s*age\s*\/\s*(?:catg\.?|category)|(?:medical |radiation |surgical )?oncologists?(?:['’]s?)?\s+details?|doctor\s+(?:id\.?|name)|jc\s*(?:number|no\.?))\b/giu;
const literal=(s,v)=>Array.from(s.matchAll(new RegExp(esc(v),'giu')));
const positions=(s,re)=>Array.from(s.matchAll(re),m=>({a:m.index,b:m.index+m[0].length,text:m[0]}));
function cut(list,protectedSpans,s){
 if(!protectedSpans.length)return list;
 const out=[];
 for(const h of list){
   let parts=[h];
   for(const q of protectedSpans){
     if(!overlaps(h,q))continue;
     parts=parts.flatMap(p=>!overlaps(p,q)?[p]:[p.a<q.a?{...p,b:q.a}:null,p.b>q.b?{...p,a:q.b}:null].filter(Boolean));
   }
   for(const p of parts){
     let {a,b}=p;while(a<b&&/\s/.test(s[a]))a++;while(b>a&&/\s/.test(s[b-1]))b--;
     if(b>a)out.push({...p,a,b});
   }
 }
 return out;
}
function cells(line){
 let re=line.includes('|')?/\|/g:line.includes('\t')?/\t/g:/ {2,}/g;
 let start=0,c=[];
 for(const gap of [...positions(line,re),{a:line.length,b:line.length}]){
   const v=line.slice(start,gap.a),t=v.trim(),a=start+v.indexOf(t);
   if(t)c.push({a,b:a+t.length,text:t});start=gap.b;
 }
 return c;
}
function clinicians(s){
 const lines=positions(s,/[^\n]+/g),hits=[],guard=[];let uncertain=false;
 for(let i=0;i<lines.length;i++){
   const line=lines[i];if(!idLabel.test(line.text)||/doctor\s+id\.?\s*[:=#-]/i.test(line.text))continue;
   const direct=line.text.match(/doctor\s+id\.?\s+([\w./-]*\d[\w./-]*)/i);
   if(direct){const end=line.a+direct.index+direct[0].length;hits.push(span(end-direct[1].length,end,'DOCTOR_REGN_NUMBER',1,'doctor ID'));continue;}
   let header=cells(line.text);
   if(header.length===1) {
     const split=positions(line.text,/\b(?:doctor\s+id\.?|(?:doctor|consultant|oncologist)\s+name|name|s[lr]\.?\s*no\.?|speciali?ty|department|designation|discipline|qualification|role|type|unit|signature|date|status|remarks)\b\.?/gi);
     if(split.length>1)header=split;
   }
   const ix=header.findIndex(c=>idLabel.test(c.text));
   if(ix<0)continue;
   const name=header.findIndex(c=>/\bname\b|^(?:doctor|oncologist|consultant)$/i.test(c.text));
   if(!/\d|[:：]/.test(line.text))guard.push(line);
   let count=0;
   for(let j=i+1;j<lines.length;j++){
     const row=lines[j],txt=row.text.trim();
     if(!txt||/^[-|+:=_. ]+$/.test(txt))continue;
     if(idLabel.test(txt)||/^[^:]{1,55}:\s*[^0-9]?/i.test(txt)||/^(?:next visit|clinical summary|diagnosis|treatment plan|investigations|impression|medication|radiotherapy|notes|plan|review|history|prescriptions?|page\s+\d|signature|advice|follow.up)\b/i.test(txt))break;
     let c=cells(row.text),v=c[ix],aligned=c.length===header.length;
     if(aligned&&c.length===1&&!/\d/.test(txt)&&txt.split(/\s+/).length>2)break;
     if(!aligned){
       uncertain=true;
       const parts=positions(row.text,/[^\s|]+/g);
       v=ix===0?parts[0]:ix===header.length-1?parts.at(-1):parts.filter(t=>/\d/.test(t.text)).sort((a,b)=>Math.abs(a.a-header[ix].a)-Math.abs(b.a-header[ix].a))[0];
     }
     if(!v)break;
     hits.push(span(row.a+v.a,row.a+v.b,'DOCTOR_REGN_NUMBER',1,'doctor ID'));count++;
     if(aligned&&name>=0)hits.push(span(row.a+c[name].a,row.a+c[name].b,'PERSON',3,'doctor name'));
   }
   if(!count)uncertain=true;
 }
 return {hits,guard,uncertain};
}
export function makeEngine(rules,places,countries,meds){
 const labels=Object.entries(rules.fields);
 const field=regex('(?<![\\p{L}\\p{N}_])(?:'+labels.map(([,p])=>'('+p+')').join('|')+')\\h*[:：=\\-#]\\h*');
 const pats=Object.entries(rules.patterns).map(([k,v])=>[k,regex(v)]);
 const cal=regex(rules.date),clock=regex(rules.clock);
 const country=regex('(?<!\\p{L})(?:'+countries.filter(x=>x!=='US').sort((a,b)=>b.length-a.length).map(esc).join('|')+')(?!\\p{L})');
 const ignore=new Set(rules.ignore),names=new Set(rules.surnames),locations=new Set(places);
 function detect(s){
   const table=clinicians(s),h=[],protectedSpans=[...table.guard,...positions(s,labelGuard)];
   const fields=Array.from(s.matchAll(field),m=>({a:m.index,b:m.index+m[0].length,text:m[0],type:labels[m.slice(1).findIndex(x=>x!==undefined)][0]}));
   const cleanFields=fields.filter((l,j)=>!(j>0&&idLabel.test(fields[j-1].text)&&l.a===fields[j-1].b&&l.type==='DOCTOR_REGN_NUMBER'));
   const hospitals=positions(s,tmc),dates=positions(s,cal);
   const times=positions(s,clock).filter(c=>!dates.some(d=>overlaps(c,d))&&!s.slice(Math.max(0,c.a-8),c.a).endsWith(':')&&s[c.b]!==':');
   protectedSpans.push(...times);
   const add=(a,b,t,p,rule)=>{if(b>a)h.push(span(a,b,t,p,rule));};
   let lastCountry=0;
   for(const end of positions(s,country)){
     const fieldsHere=cleanFields.filter(f=>f.a>=lastCountry&&f.a<end.a);
     const addr=fieldsHere.find(f=>f.type==='LOCATION');
     let colon=Math.max(s.lastIndexOf(':',end.a),s.lastIndexOf('：',end.a));
     if(addr&&!fieldsHere.some(f=>f.a>addr.a&&!['LOCATION','PINCODE','BLOCK_LABEL'].includes(f.type)&&!/^(country|state)\b/i.test(f.text)))colon=addr.b-1;
     if(colon>=lastCountry){
       const owner=fieldsHere.find(f=>f.a<=colon&&f.b>colon),val=s.slice(colon+1,end.b);
       const match=owner?.type==='LOCATION'||(!owner&&val.length<550&&val.split('\n').length<=7)||/^(?:country|state|pin)/i.test(owner?.text||'');
       if(match&&val.trim())add(colon+1+val.search(/\S/),end.b,'LOCATION',1,'address');
     }
     lastCountry=end.b;
   }
   for(const [i,f] of cleanFields.entries()){
     if(['STOP','DATE'].includes(f.type))continue;
     const stop=cleanFields[i+1]?.a??s.length;
     const text=s.slice(f.b,stop),pad=text.search(/\S/);if(pad<0)continue;
     const a=f.b+pad;
     if(h.some(o=>o.rule==='address'&&o.a<=a&&a<o.b))continue;
     let v=s.slice(a,stop);
     if(f.type!=='LOCATION')v=v.split(/[\n|;]/,1)[0];
     if(f.type==='PERSON'){
       v=v.split(/\s+(?:aged?|male|female|sex|dob|phone|contact|mrn|uhid|who|was|has|is|with|presented|reports|underwent|on|and|s\/o|d\/o|w\/o)\b|(?:\s+|,)\d/i)[0];
       const cont=text.slice(pad).match(/^[^\n|;]+\n[ \t]*([\p{L}\p{M}.'’\-]+(?: +[\p{L}\p{M}.'’\-]+){0,2})[ \t]*(?=\n|$)/u);
       if(cont&&names.has(norm(cont[1]).split(' ').at(-1)))v=cont[0];
     }
     if(f.type==='MRN')v=v.split(/[ \t]{2,}/,1)[0];
     const org=hospitals.find(g=>g.a===a);
     if(f.type==='ORGANIZATION'&&org)v=org.text;
     v=v.replace(/[\s,;|]+$/g,'');
     if(!v||/^[-.]+$/.test(v))continue;
     const id=f.type==='DOCTOR_REGN_NUMBER'&&idLabel.test(f.text);
     add(a,a+v.length,f.type,id?1:5,id?'doctor ID':'field');
   }
   for(const x of hospitals)add(x.a,x.b,'ORGANIZATION',3,'TMC');
   for(const x of s.matchAll(/\bj\.?\s*c\.?\s*(?:number|no\.?|#)[ \t]+([\w/.-]*\d[\w/.-]*)/gi)){
     const b=x.index+x[0].length;add(b-x[1].length,b,'MRN',3,'field');
   }
   for(const d of dates)add(d.a,d.b,'DATE',9,'calendar');
   for(const [type,pat] of pats)for(const g of positions(s,pat)){
     const weak=['PERSON','LOCATION','ORGANIZATION'].includes(type);
     if(weak&&(cleanFields.some(l=>overlaps(l,g))||hospitals.some(l=>overlaps(l,g))||table.hits.some(l=>overlaps(l,g))))continue;
     if(['CREDIT_CARD','IN_AADHAAR','IN_ABHA','PHONE_NUMBER','OTHER_ID','PINCODE'].includes(type)){
       let rest=g.text;
       for(const d of dates.filter(d=>overlaps(d,g)).reverse())rest=rest.slice(0,Math.max(0,d.a-g.a))+rest.slice(Math.min(rest.length,d.b-g.a));
       if(!/\d/.test(rest.replace(/\b(?:18|19|20|21)\d{2}\b/g,'')))continue;
     }
     let hit=g.text.trimEnd();
     if(type==='PERSON')hit=hit.split(/[ \t]{2,}|\s+(?:who|was|has|is|had|treated|advised|started|prescribed|presented|reported|attended|with|on|for|from|and|at|aged?|sex|visited|underwent|received|today|came|denies|met|reviewed|during|to|took|by|in|saw|complained|reports)\b/i)[0];
     if(type==='PERSON'&&/^(?:dr|mr|mrs|ms|prof|doctor)\.?$/i.test(hit))continue;
     const p=weak?35:type==='OTHER_ID'?48:['PINCODE','IN_UPI'].includes(type)?25:15;
     add(g.a,g.a+hit.length,type,p,'pattern');
   }
   for(const m of s.matchAll(/\b(?:age(?:d|[ \t]*\/[ \t]*(?:sex|gender))?|yrs?)[ \t]*[:=-]?[ \t]*(9\d|1[01]\d|12\d)\b/gi)){
     let b=m.index+m[0].length;add(b-m[1].length,b,'AGE_90_PLUS',15,'age');
   }
   const words=positions(s,/\p{L}[\p{L}\p{M}\d'’-]*/gu);
   const med=[];
   for(let i=0;i<words.length;i++){
     const w=words[i];
     for(let n=0;n<=2&&i+n<words.length;n++){
       const b=words[i+n].b,txt=norm(s.slice(w.a,b));
       if(txt.length>=4&&meds.has(txt))med.push({a:w.a,b});
       else if(locations.has(txt))add(w.a,b,'LOCATION',45,'place');
     }
   }
   const phrases=positions(s,/(?<!\p{L})(?:\p{Lu}[\p{L}.’'-]*[ \t]+){1,4}\p{Lu}[\p{L}.’'-]+(?!\p{L})/gu);
   for(const g of phrases){
     const parts=positions(g.text,/\S+/g);
     let chunk=[];
     const flush=()=>{
       if(chunk.length>=2){
         const u={a:g.a+chunk[0].a,b:g.a+chunk.at(-1).b};
         if(!cleanFields.some(f=>overlaps(u,f))&&!hospitals.some(f=>overlaps(u,f))&&!table.hits.some(f=>overlaps(u,f)))
           add(u.a,u.b,'PERSON',60,'name candidate');
       }chunk=[];
     };
     for(const part of parts){
       const t=norm(part.text);
       if(ignore.has(t)||locations.has(t)||meds.has(t)&&!names.has(t))flush();
       else chunk.push(part);
     }flush();
   }
   for(const m of s.matchAll(/(?:accompanied by|signed by|daughter of|son of|wife of|husband of|referred by|patient named)\s+([\p{L}.'’\-]+(?:[ \t]+[\p{L}.'’\-]+){0,2})/giu)){
     const b=m.index+m[0].length;add(b-m[1].length,b,'PERSON',33,'narrative');
   }
   const soft=h.filter(x=>x.type==='PERSON'||x.p>=30&&['ORGANIZATION','LOCATION'].includes(x.type));
   const hard=h.filter(x=>!soft.includes(x));
   // A country such as Sri Lanka may also match the name heuristic.
   // The address boundary takes precedence over a trailing sentence stop.
   const addresses=hard.filter(x=>x.rule==='address');
   for(const v of soft){
     const address=addresses.find(x=>x.a<=v.a&&v.a<x.b&&v.b>x.b);
     if(address&&/^[.,;:!?]+$/.test(s.slice(address.b,v.b)))v.b=address.b;
   }
   return {hits:cut([...hard,...cut(soft,dates,s),...table.hits],protectedSpans,s),med,guard:protectedSpans,uncertain:table.uncertain};
 }
 function analyse(pages,opts={}){
   const raw=pages.map(detect),aliases=new Map();
   let partial=false;
   for(const [i,r] of raw.entries())for(const h of r.hits){
     let val=pages[i].slice(h.a,h.b);
     if(h.type==='DATE'){partial ||= !!parseDate(val,opts.order)?.monthOnly;continue;}
     if(h.p>=10||['AGE_90_PLUS','ALLERGY','IN_RELIGION','PINCODE'].includes(h.type))continue;
     if(h.type==='PERSON')val=val.replace(titles,'');
     if(val.length>=4&&val.length<180&&!/^\d{1,5}$/.test(val))aliases.set(val,h.type);
   }
   for(const [i,r] of raw.entries()){
     const s=pages[i],repeat=[];
     for(const [val,type] of aliases){
       if(!s.toLowerCase().includes(val.toLowerCase()))continue;
       for(const m of literal(s,val)){
         const a=m.index,b=a+m[0].length;
         if(/[\p{L}\d]/u.test(s[a-1]||'')||/[\p{L}\d]/u.test(s[b]||''))continue;
         if(meds.has(norm(val))&&(/\b(?:drug|medication|medicine|treatment|regimen|tab|inj)\s*[:=-]?\s*$/i.test(s.slice(Math.max(0,a-40),a))||/^\s*\d+\s*(?:mg|mcg|ml|g)\b/i.test(s.slice(b))))continue;
         if(!r.hits.some(h=>h.a<=a&&h.b>=b))repeat.push(span(a,b,type,12,'repeat'));
       }
     }
     r.hits.push(...cut(repeat,r.guard,s));
   }
   return {pages,raw,opts,offset:opts.fixedShift??chooseShift(partial)};
 }
 return {analyse,types:rules.types};
}
export function review(doc,edits=[]){
 const maps=new Map(),{pages,raw,opts,offset}=doc;
 let total=0;
 const results=pages.map((s,i)=>{
   let hits=raw[i].hits.slice();
   for(const ed of edits)for(const m of literal(s,ed.value)){
     const a=m.index,b=a+m[0].length;
     hits=hits.filter(x=>!(x.a>=a&&x.b<=b));
     if(ed.type!=='KEEP')hits.push({...span(a,b,ed.type,0,'manual'),corrected:ed.corrected});
   }
   hits.sort((a,b)=>a.a-b.a||a.p-b.p||b.b-a.b);
   const merged=[];
   for(const h of hits){
     const prev=merged.at(-1);
     if(!prev||prev.b<=h.a)merged.push({...h});
     else{
       const a=prev.a,b=Math.max(prev.b,h.b);
       if(h.p<prev.p)Object.assign(prev,h);
       prev.a=a;prev.b=b;
     }
   }
   let red='',pos=0,invalid=0,overlap=0;
   for(const h of merged){
     const val=s.slice(h.a,h.b);
     if(h.type==='DATE'){
       h.tag=shifted(h.corrected||val,offset,opts);
       if(!h.tag){h.tag='[Review date]';invalid++;}
     }else if(h.rule==='doctor ID')h.tag='<DOCTOR_REGN_NUMBER>';
     else{
       if(!maps.has(h.type))maps.set(h.type,h.type==='ORGANIZATION'?new Map([['tmc',1]]):new Map());
       const tags=maps.get(h.type);
       let key=norm(val);
       if(h.type==='PERSON')key=key.replace(titles,'');
       if(h.type==='ORGANIZATION'&&positions(key,tmc).some(m=>m.text===key))key='tmc';
       if(!tags.has(key))tags.set(key,tags.size+1);
       h.tag='<'+(h.type==='ORGANIZATION'?'Organisation':h.type)+'_'+tags.get(key)+'>';
     }
     if(raw[i].med.some(m=>overlaps(m,h)))overlap++;
     red+=s.slice(pos,h.a)+h.tag;pos=h.b;
   }
   total+=merged.length;
   return {red:red+s.slice(pos),hits:merged,invalid,overlap,uncertain:raw[i].uncertain};
 });
 return {results,total};
}
