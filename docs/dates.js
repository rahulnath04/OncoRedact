const months='January February March April May June July August September October November December'.split(' ');
const padded=n=>String(n).padStart(2,'0');
const isoYear=y=>String(y).padStart(4,'0');
export function parseDate(input,order='DMY'){
 const raw=input.trim();
 if(/^\d{4}$/.test(raw))return {yearOnly:true};
 if(!/^[a-z0-9'’\s/.,-]+$/i.test(raw))return null;
 const tokens=raw.match(/\d+|[a-z]+/ig)?.filter(t=>!/^(nd|st|rd|th)$/i.test(t))||[];
 const n=tokens.length;
 if(n<2||n>3)return null;
 const mi=tokens.findIndex(t=>/^[a-z]/i.test(t));
 let y=tokens.findIndex(t=>/^\d{4}$/.test(t));
 if(y<0){
   if(n===2&&(!/[-'’/]/.test(raw)||mi<0))return null;
   y=n-1;
 }
 if(!/^\d{4}$|^\d{2}$/.test(tokens[y]))return null;
 let year=+tokens[y]; if(tokens[y].length===2)year+=year>=69?1900:2000;
 const other=tokens.map((_,i)=>i).filter(i=>i!==y);
 let m=mi;
 if(m<0) m=n===2?other[0]:+tokens[other[0]]>12?other[1]:+tokens[other[1]]>12?other[0]:y===0||order==='MDY'?other[0]:other[1];
 const d=other.find(i=>i!==m);
 const month=mi>=0?months.findIndex(s=>s.toLowerCase().slice(0,3)===tokens[m].toLowerCase().slice(0,3))+1:+tokens[m];
 const day=n===2?1:+tokens[d];
 const date=new Date(Date.UTC(year,month-1,day));
 if(year<1000||date.getUTCFullYear()!==year||date.getUTCMonth()!==month-1||date.getUTCDate()!==day)return null;
 return {date,m,d,y,monthOnly:n===2,words:mi>=0,tokens,raw};
}
export function shifted(text,days,opts={}){
 const v=parseDate(text,opts.order);
 if(!v)return null;
 if(v.yearOnly)return text;
 const date=new Date(+v.date+days*86400000);
 const dd=padded(date.getUTCDate()),year=isoYear(date.getUTCFullYear());
 let mm=padded(date.getUTCMonth()+1);
 const sep=v.raw.match(/[- /.,'’\t]+/)?.[0]||'/';
 if(v.words){
   const old=v.tokens[v.m];
   mm=months[+mm-1];if(old.length<=3)mm=mm.slice(0,3);
   if(old.toUpperCase()===old)mm=mm.toUpperCase();if(old.toLowerCase()===old)mm=mm.toLowerCase();
   if(v.monthOnly&&opts.keepMonth!==false)return v.y===0?year+sep+mm:mm+sep+year;
   if(v.y===0)return [year,mm,dd].join(' ');
   if(!v.monthOnly&&v.m===0)return mm+' '+dd+', '+year;
   return [dd,mm,year].join(' ');
 }
 if(v.monthOnly&&opts.keepMonth===false)return (v.y===0?[year,mm,dd]:[dd,mm,year]).join(sep);
 let i=0;return v.raw.replace(/\d+/g,()=>{const k=i++;return k===v.m?mm:k===v.y?year:dd;});
}
export function chooseShift(partial){
 const days=Array.from({length:181},(_,i)=>i-90).filter(x=>x<0||x>=(partial?31:1));
 return days[crypto.getRandomValues(new Uint32Array(1))[0]%days.length];
}
