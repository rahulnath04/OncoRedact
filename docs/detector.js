import {makeEngine,review} from './engine.js';
import {layout,fromMarkdown} from './markdown.js';
const read=async f=>{
 const response=await fetch('./data/'+f);
 if(!response.ok)throw Error('Unavailable reference file');
 return response;
};
const list=async f=>(await (await read(f)).text()).trim().split(/\r?\n/);
async function terms(){
 const r=await read('medicines.bin');
 const data=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text();
 return data.trim().split('\n');
}
async function setup(){
 const [rules,geo,locations,meds,custom]=await Promise.all([read('rules.json').then(x=>x.json()),list('places.txt'),list('countries.txt'),terms(),list('formulary.txt')]);
 return makeEngine(rules,geo,locations,new Set([...meds,...custom.filter(x=>!x.startsWith('#')).map(x=>x.toLowerCase())]));
}
let model,doc;
self.onmessage=async({data:m})=>{
 try{
   if(m.pages){
     model=await setup();
     const md=new File([layout(m.pages)],'source.md',{type:'text/markdown'});
     const pages=fromMarkdown(await md.text());
     if(pages.length!==m.pages.length||pages.some((p,i)=>p!==m.pages[i]))throw Error('Conversion');
     doc=model.analyse(pages,m.options);
   }
   self.postMessage({...review(doc,m.edits),types:model.types});
 }catch{self.postMessage({failed:true});}
};
