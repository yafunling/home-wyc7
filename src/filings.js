// Public filings supply actual announcement dates when no board forecast was filed.
const root='https://mops.twse.com.tw/mops/';
export const filingPage=root+'#/web/t05st01';
function roc(s){
 const m=String(s).match(/^(\d{3,4})[年/](\d{1,2})[月/](\d{1,2})/);
 if(!m)return;
 const iso=(+m[1]+(m[1].length===3?1911:0))+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0');
 if(Number.isFinite(Date.parse(iso))&&new Date(iso).toISOString().startsWith(iso))return iso;
}
export function filing(row){
 const s=row.title.replace(/\s+/g,'');
 if(/代子|代本|代公|代重|代孫|子公司|受邀|參加|邀請|預計|取消|撤銷|海外財務|差異調節/.test(s))return;
 const year=s.match(/(\d{3,4})年/);
 const q=s.match(/第([一二三四1-4])季/);
 if(!year||!roc(row.day))return;
 const quarter=q?(+q[1]||' 一二三四'.indexOf(q[1])):s.includes('上半年度')?2:s.includes('年度')?4:0;
 if(!quarter)return;
 const period=(+year[1]+(year[1].length===3?1911:0))+'Q'+quarter;
 if(/財務報告|財報/.test(s)&&/董事會/.test(s)&&/通過|提報董事會/.test(s))
   return {kind:'filing',period,day:roc(row.day),label:'財報公告'};
 if(q&&/法人說明會|法說會/.test(s)){
   const day=roc(row.when||s.match(/(?:將於|訂於)(\d{3,4}年\d{1,2}月\d{1,2}日)/)?.[1]);
   return {kind:'report',period,day,label:'季度法說會'};
 }
}
export function filingItem(id,name,f){
 return {symbol:id,kind:f.kind,period:f.period,day:f.day,title:name+'｜'+f.period+' '+f.label,source:filingPage};
}
async function mops(path,body){
 const r=await fetch(root+'api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('MOPS '+r.status);
 const j=await r.json();
 if(j.code===406)return [];
 if(!Array.isArray(j.result?.data)||j.result.companyId!==body.companyId)throw Error('MOPS response');
 return j.result.data;
}
export async function noticesFor(symbol,name,today){
 const year=String(Number(today.slice(0,4))-1911);
 const rows=await mops('t05st01',{companyId:symbol,year,month:'all',firstDay:'',lastDay:''});
 const events=new Map();
 for(const [id,,day,,title,link] of rows){
   if(id!==symbol||!title)continue;
   if(symbol==='2330'&&/訂定.*現金股利除息交易日/.test(title)&&link?.apiName==='t05st01_detail'&&link.parameters?.companyId===symbol&&Date.parse(today)-Date.parse(roc(day))<=115*86400000){
     const p=title.match(/(\d{3,4})年度?第([一二三四1-4])季/);
     if(p){
       const period=(+p[1]+(p[1].length===3?1911:0))+'Q'+(+p[2]||' 一二三四'.indexOf(p[2]));
       const detail=await mops('t05st01_detail',link.parameters);
       const body=String(detail[0]?.[9]);
       const amount=Number(body.match(/每股\s*(?:NT\$)?\s*([\d.]+)\s*元/)?.[1]);
       for(const [kind,label,re] of [['ex','除息交易日',/除權[（(]息[）)]交易日[:：]\s*([\d/]+)/],['pay','股息發放',/普通股現金股利發放日期[:：]\s*([\d/]+)/]]){
         const date=roc(body.match(re)?.[1]);
         if(date)events.set(kind+period,filingItem(symbol,name,{kind,period,day:date,label:label+(amount?' · 每股 '+amount+' 元':'')}));
       }
     }
   }
   const f=filing({day,title});
   if(!f)continue;
   // Use the event date from the detail, never the date the meeting was announced.
   if(!f.day&&link?.apiName==='t05st01_detail'&&link.parameters?.companyId===id&&Date.parse(today)-Date.parse(roc(day))<=35*86400000){
     const detail=await mops('t05st01_detail',link.parameters);
     f.day=roc(String(detail[0]?.[9]).match(/召開法人說明會之日期[：:]\s*([\d/年月日]+)/)?.[1]);
   }
   if(f.day)events.set(f.kind+f.period,filingItem(symbol,name,f));
 }
 return [...events.values()];
}
export async function saveFilings(db,items){
 const ops=items.map(e=>db.prepare('INSERT INTO stock_events(symbol,kind,period,day,title,source) VALUES(?,?,?,?,?,?) ON CONFLICT(symbol,kind,period) DO UPDATE SET day=excluded.day,title=excluded.title,source=excluded.source WHERE day<>excluded.day').bind(e.symbol,e.kind,e.period,e.day,e.title,e.source));
 for(let i=0;i<ops.length;i+=40)await db.batch(ops.slice(i,i+40));
}
export async function secMicrosoft(){
 const r=await fetch('https://data.sec.gov/submissions/CIK0000789019.json',{headers:{'User-Agent':'AyangCalendar/1.0 (https://home.wyc7.workers.dev/)'},signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('SEC '+r.status);
 const a=(await r.json()).filings.recent;
 const items=[];
 for(let i=0;i<a.form.length;i++){
   const day=a.filingDate[i],acc=a.accessionNumber[i];
   if(day<'2026-01-01'||a.form[i]!=='8-K'||!a.items[i]?.split(',').map(x=>x.trim()).includes('2.02')||!/^\d{10}-\d{2}-\d{6}$/.test(acc))continue;
   const month=+day.slice(5,7);
   const period='FY'+(+day.slice(0,4)+(month>=10?1:0))+' Q'+(Math.floor((month-1)/3+1)%4+1);
   items.push({symbol:'MSFT',kind:'report',period,day,title:'微軟 MSFT｜'+period+' 財報公告（美國申報日）',source:'https://www.sec.gov/Archives/edgar/data/789019/'+acc.replaceAll('-','')+'/'+acc+'-index.htm'});
 }
 if(!items.length)throw Error('no SEC results');
 return items;
}
