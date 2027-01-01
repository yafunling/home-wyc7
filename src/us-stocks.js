// US events keep the exchange's civil date. Avoid timezone conversion for all-day entries.
export const usSymbol=/^[A-Z]{1,6}(?:\.[A-Z]{1,2})?$/;
const nasdaq='https://api.nasdaq.com/api/';
const sa=s=>'https://stockanalysis.com/stocks/'+s.toLowerCase()+'/';
const nq=s=>'https://www.nasdaq.com/market-activity/stocks/'+s.toLowerCase()+'/';
function day(value){
 const raw=String(value||'').trim();
 if(!/^(?:\d{1,2}\/\d{1,2}\/20\d\d|[a-z]{3,9} \d{1,2}, 20\d\d|20\d\d-\d\d-\d\d)$/i.test(raw))return;
 const time=Date.parse(raw+' 00:00:00 UTC');
 if(Number.isFinite(time))return new Date(time).toISOString().slice(0,10);
}
const clean=s=>s.replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&#(?:39|x27);/gi,"'").replace(/&nbsp;/g,' ').trim();
function verifiedName(html,id){
 const title=clean(html.match(/<title>([^<]*)/i)?.[1]||'');
 const suffix=' ('+id+')';
 const pos=title.toUpperCase().indexOf(suffix);
 if(pos<1)throw Error('unknown symbol');
 return title.slice(0,pos).slice(0,70);
}
export function statistics(html,id){
 const name=verifiedName(html,id);
 const m=clean(html.match(/<p\b[^>]*>The (?:next|last) (?:estimated )?earnings date [\s\S]{1,250}?<\/p>/i)?.[0]||'');
 const d=day(m.match(/[A-Za-z]+ \d{1,2}, 20\d{2}/)?.[0]);
 if(!d)throw Error('no earnings date');
 return {name,day:d,estimate:/estimat|expect|forecast/i.test(m),last:/last earnings/i.test(m),source:sa(id)+'statistics/'};
}
export function dividendTable(html,id){
 const name=verifiedName(html,id);
 if(/there is no dividend history available/i.test(html))return {name,rows:[]};
 const table=html.match(/<table\b[^>]*>[\s\S]*?<\/table>/i)?.[0]||'';
 if(!/Pay Date/i.test(clean(table)))throw Error('no dividend table');
 const rows=[];
 for(const row of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
   const cols=[...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(c=>clean(c[1]));
   if(cols.length===4&&day(cols[0]))rows.push({ex:day(cols[0]),pay:day(cols[3]),amount:cols[1]});
 }
 if(!rows.length)throw Error('dividend format');
 return {name,rows,source:sa(id)+'dividend/'};
}
export async function get(url,json=false){
 const r=await fetch(url,{signal:AbortSignal.timeout(7500),redirect:'manual',headers:{Accept:json?'application/json':'text/html'}});
 if(!r.ok)throw Error('HTTP '+r.status);
 if(!json)return r.text();
 const data=(await r.json())?.data;
 if(!data)throw Error('no data');
 return data;
}
async function reportFor(id){
 try{return statistics(await get(sa(id)+'statistics/'),id)}catch{
   const data=await get(nasdaq+'analyst/'+id+'/earnings-date',true);
   const text=data.reportText||'';
   const d=day(text.match(/\d{1,2}\/\d{1,2}\/20\d{2}/)?.[0]);
   if(!d&&!/hasn't provided|not available/i.test(text))throw Error('earnings format');
   return {day:d,estimate:!/\bconfirmed\b/i.test(text),source:nq(id)+'earnings'};
 }
}
export async function dividendsFor(id){
 try{return dividendTable(await get(sa(id)+'dividend/'),id)}catch{
   const data=await get(nasdaq+'quote/'+id+'/dividends?assetclass=stocks',true);
   if(!data.dividends)throw Error('no history');
   const rows=(data.dividends.rows||[]).filter(x=>day(x.exOrEffDate)).map(x=>({ex:day(x.exOrEffDate),pay:day(x.paymentDate),amount:x.currency==='USD'?x.amount:''}));
   return {rows,source:nq(id)+'dividend-history'};
 }
}
export function usEvents(id,name,old,report,div,today){
 const events=new Map();
 const add=e=>events.set(e.kind+':'+e.period,e);
 for(const e of old?.items||[]){
   if(report&&e.kind==='report'&&(e.estimate||e.day>=today||Math.abs(Date.parse(report.day)-Date.parse(e.day))<35*86400000))continue;
   if(div?.rows?.length&&e.kind!=='report'&&e.day>=today)continue;
   add(e);
 }
 function put(kind,period,day,label,source,estimate=false){
   if(day)add({symbol:id,kind,period,day,title:name+' '+id+'｜'+label+'（美國日期）',source,estimate});
 }
 if(report?.day&&(!report.estimate||report.day>=today)){
   put('report',report.day,report.day,report.estimate?'財報公布（預估）':'財報公布',report.source,report.estimate);
 }
 for(const row of div?.rows?.slice(0,12)||[]){
   const dollars=String(row.amount||'').match(/^\$\s*(\d+(?:\.\d+)?)$/);
   const amount=dollars?' · 每股 '+Number(dollars[1])+' 美元':'';
   put('ex',row.ex,row.ex,'除息交易日'+amount,div.source);
   if(row.pay>=row.ex)put('pay',row.ex,row.pay,'股息發放'+amount,div.source);
 }
 return [...events.values()].filter(e=>e.day>=today||Date.parse(today)-Date.parse(e.day)<=190*86400000);
}
export async function loadUS(id,old){
 if(!usSymbol.test(id))throw Error('invalid ticker');
 const [report,div]=await Promise.all([reportFor(id).catch(()=>null),dividendsFor(id).catch(()=>null)]);
 let name=report?.name||div?.name||old?.name;
 if(!name){
   const info=await get(nasdaq+'quote/'+id+'/info?assetclass=stocks',true);
   if(info.symbol!==id||!info.companyName)throw Error('invalid ticker');
   name=info.companyName.replace(/ (?:Class [A-Z] )?Common Stock.*$/i,'').slice(0,70);
 }
 const errors=[];
 if(!report)errors.push('財報');
 if(!div)errors.push('除息與股息');
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'America/New_York'});
 return {name,items:usEvents(id,name,old,report,div,today),errors};
}
export async function ensureUS(db,id,minAge=3600000){
 if(!usSymbol.test(id))return;
 const key='US:'+id;
 const row=await db.prepare('SELECT payload,checked FROM stock_feeds WHERE feed=?').bind(key).first();
 const old=row&&JSON.parse(row.payload);
 if(row&&Date.now()-row.checked<minAge)return old;
 const feed=await loadUS(id,old);
 await db.prepare('INSERT OR REPLACE INTO stock_feeds(feed,payload,checked) VALUES(?,?,?)').bind(key,JSON.stringify(feed),Date.now()).run();
 return feed;
}
// Scheduled runs cover the entire watchlist. Manual requests can limit the batch.
export async function refreshUS(db,limit=-1,userId=null,daily=false){
 const rows=await db.prepare("SELECT DISTINCT p.symbol,COALESCE(f.checked,0) AS ts FROM stock_preferences p LEFT JOIN stock_feeds f ON f.feed='US:'||p.symbol WHERE json_extract(p.settings,'$.market')='US' AND (? IS NULL OR p.user_id=?) ORDER BY ts,p.symbol LIMIT ?").bind(userId,userId,limit).all();
 const due=rows.results.filter(r=>usSymbol.test(r.symbol)&&(daily||Date.now()-r.ts>300000));
 for(let i=0;i<due.length;i+=2){
   await Promise.all(due.slice(i,i+2).map(r=>ensureUS(db,r.symbol,daily?0:300000).catch(()=>console.warn('US feed unavailable'))));
 }
 return due.length>0;
}
