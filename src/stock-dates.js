const mops='https://mops.twse.com.tw/mops/';
const payoutUrl=mops+'#/web/t108sb27';
const revenueUrl=mops+'#/web/t05st10_ifrs';
const announcements=mops+'#/web/t51sb10';
const code=/^\d{4}$/;
const pad=n=>String(n).padStart(2,'0');
function parsedDay(value){
 const match=String(value).match(/(?:^|\D)(\d{3,4})[年/.-](\d{1,2})[月/.-](\d{1,2})(?!\d)/);
 if(!match)return;
 const [,yr,m,d]=match;
 const iso=(+yr+(yr.length===3?1911:0))+'-'+pad(m)+'-'+pad(d);
 if(Number.isFinite(Date.parse(iso))&&new Date(iso).toISOString().startsWith(iso))return iso;
}
export function monthBefore(day,n=1){
 const date=new Date(day.slice(0,7)+'-01T00:00:00Z');
 date.setUTCMonth(date.getUTCMonth()-n);
 return date.toISOString().slice(0,7);
}
export function parsePayouts(html){
 if(/查無資料|查無相符資料|無符合條件/.test(html))return [];
 if(!html.includes('現金股利發放日')||!html.includes('除息交易日'))throw Error('unexpected payout table');
 const rows=[];
 for(const row of html.split(/<\/tr>/i)){
   const c=Array.from(row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi),m=>m[1].replace(/<[^>]*>|&nbsp;|&#160;/g,'').trim());
   if(!code.test(c[0]))continue;
   if(c.length!==19)throw Error('unexpected payout columns');
   const announced=parsedDay(c[16]),right=parsedDay(c[6]),ex=parsedDay(c[10]),pay=parsedDay(c[11]);
   if(!announced||!(right||ex||pay))continue;
   const title=c[2]&&c[2]!=='不適用'?c[2]:'';
   const period=title||parsedDay(c[3])||announced;
   const amount=[c[7],c[8]].reduce((n,x)=>n+(Number(x.replaceAll(',',''))||0),0);
   rows.push({id:c[0],key:period,stamp:announced+' '+c[17],title,amount,right,ex,pay});
 }
 if(!rows.length)throw Error('no payout rows parsed');
 return rows;
}
export async function payoutMonth(market,ym){
 const [year,month]=ym.split('-');
 const body=new URLSearchParams({TYPEK:market,year:String(+year-1911),month:String(+month),step:'1',firstin:'1',off:'1',encodeURIComponent:'1'});
 const r=await fetch('https://mopsov.twse.com.tw/mops/web/ajax_t108sb27',{method:'POST',body,signal:AbortSignal.timeout(14000)});
 if(!r.ok)throw Error('HTTP '+r.status);
 return parsePayouts(await r.text());
}
export function mergePayouts(store,rows){
 for(const {id,key,...data} of rows){
   if(['__proto__','constructor','prototype'].includes(key))continue;
   const company=store[id]??={};
   // Rights and cash dividends may be declared separately for the same period.
   const old=company[key];
   if(!old){company[key]=data;continue}
   const [prior,latest]=old.stamp<=data.stamp?[old,data]:[data,old];
   company[key]={...latest,right:latest.right||prior.right,ex:latest.ex||prior.ex,pay:latest.pay||prior.pay,
     amount:latest.ex||latest.pay?latest.amount:prior.amount};
 }
}
function recordRevenue(revenue,id,period,day,status){
 if(!code.test(id)||!day||!/^\d{4}-(0[1-9]|1[0-2])$/.test(period))return;
 const months=revenue[id]??={};
 const old=months[period];
 if(old?.[1]==='published'&&(status!=='published'||day>=old[0]))return;
 if(old&&status==='observed'&&old[1]==='observed')return;
 months[period]=[day,status];
}
export function revenueNotice(revenue,id,text,time,datedFeed=false){
 const subject=String(text).replace(/\s+/g,'');
 if(!/(營收|營業收入|營業額)/.test(subject)||/更正|修正|澄清|代子公司|代重要子公司/.test(subject))return;
 const m=subject.match(/(\d{3,4})年(?:度)?(\d{1,2})月(?!\d)(?=.{0,15}(?:營收|營業收入|營業額))/);
 const published=parsedDay(time);
 if(!published)return;
 const period=m?(+m[1]+(m[1].length===3?1911:0))+'-'+pad(m[2]):monthBefore(published);
 const planned=subject.match(/(?:預計|將於|訂於)(?:於)?(?:民國)?(\d{3,4}[年/.-]\d{1,2}[月/.-]\d{1,2})日?.{0,12}(?:發布|公布|公告|發佈)/);
 if(planned){
   const day=parsedDay(planned[1]);
   if(day)recordRevenue(revenue,id,m?period:monthBefore(day),day,'planned');
 }
 else if(!/預計|預告|將於|訂於/.test(subject)&&(datedFeed||m&&/公告|公布|自結/.test(subject)))recordRevenue(revenue,id,period,published,'published');
}
async function api(path,body){
 const r=await fetch(mops+'api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(11000)});
 if(!r.ok)throw Error('HTTP '+r.status);
 const j=await r.json();
 if(j.code!==200)throw Error('no MOPS data');
 return j.result;
}
export function observeRevenue(extra,id,yymm,today){
 const m=String(yymm).match(/^(\d{3,4})(0[1-9]|1[0-2])$/);
 if(!m)throw Error('invalid month');
 const period=(+m[1]+(m[1].length===3?1911:0))+'-'+m[2];
 const old=extra.last[id];
 // Establish a baseline without backdating a report to the day someone subscribed.
 if(old&&old<period&&period===monthBefore(today))recordRevenue(extra.revenue,id,period,today,'observed');
 if(!old||old<period)extra.last[id]=period;
}
export function addSources(market,extra,today,symbols,attempt){
 for(const month of [monthBefore(today,0),monthBefore(today)]){
   attempt(month+' 除權息與發放日',async()=>mergePayouts(extra.payouts,await payoutMonth(market,month)));
 }
 attempt('月營收公告',async()=>{
   const result=await api('home_page/t51sb10',{count:'0',marketKind:market});
   if(!Array.isArray(result.data))throw Error('invalid revenue feed');
   for(const row of result.data){
     const time=String(row.time||'');
     revenueNotice(extra.revenue,String(row.companyId),row.subject,time,true);
   }
 });
 for(const id of symbols){
   attempt(id+' 月營收',async()=>{
     const result=await api('t05st10_ifrs',{companyId:id,dataType:'1',year:'',month:'',subsidiaryCompanyId:''});
     observeRevenue(extra,id,result.yymm,today);
   });
 }
}
export function extraEvents(extra,symbol,name,kinds){
 const items=[];
 const push=(kind,period,day,label,source)=>{
   if(day&&kinds.includes(kind))items.push({symbol,kind,period,day,title:name+'｜'+label,source});
 };
 for(const [key,p] of Object.entries(extra?.payouts?.[symbol]||{})){
   const amount=p.amount>0?' · 每股 '+Number(p.amount.toFixed(4))+' 元':'';
   if(p.right&&p.right!==p.ex)push('ex',key+'R',p.right,'除權交易日',payoutUrl);
   push('ex',key,p.ex,(p.right===p.ex?'除權息':'除息')+'交易日'+amount,payoutUrl);
   push('pay',key,p.pay,'股息發放'+amount,payoutUrl);
 }
 for(const [period,[day,status]] of Object.entries(extra?.revenue?.[symbol]||{})){
   const label={published:'月營收公布',planned:'月營收（預告）',observed:'月營收（首次查得）'}[status];
   push('monthly',period,day,period+' '+label,status==='published'?announcements:revenueUrl);
 }
 return items;
}
