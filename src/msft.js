import {dividendsFor, get as getMarketData} from './us-stocks.js';
import {secMicrosoft} from './filings.js';
const faq='https://www.microsoft.com/en-us/investor/faq';
const months='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const plain=s=>s.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<[^>]*>|&nbsp;|&#160;/gi,' ').replace(/\s+/g,' ').trim();
function day(s){
  const m=s.match(/\b([a-z]{3,9})\.?\s+(\d{1,2}),\s*(20\d{2})\b/i);
  if(!m)return;
  const month=months.indexOf(m[1].slice(0,3).toLowerCase())+1;
  const iso=m[3]+'-'+String(month).padStart(2,'0')+'-'+m[2].padStart(2,'0');
  if(month&&Number.isFinite(Date.parse(iso))&&new Date(iso).toISOString().startsWith(iso))return iso;
}
function item(kind,period,day,label,source){
  return {symbol:'MSFT',kind,period,day,title:'微軟 MSFT｜'+label+'（美國日期）',source};
}
export function earnings(html){
  const rows=[];
  for(const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
    const cols=[...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m=>plain(m[1]));
    if(!/^Q[1-4]$/.test(cols[0]))continue;
    const iso=day(cols[1]||'');
    if(!iso)continue;
    const period='FY'+(+iso.slice(0,4)+(cols[0]==='Q1'?1:0))+' '+cols[0];
    rows.push(item('report',period,iso,period+' 財報公布',faq));
  }
  return rows;
}
export function dividend(html,source){
  const text=plain(html);
  const ex=day(text.match(/ex-dividend date (?:will be|is|of|has been set for)\s+(.{10,26})/i)?.[1]||'');
  const pay=day(text.match(/(?:dividend is |dividend will be )?payable (?:on )?(.{10,26})/i)?.[1]||'');
  const amount=text.match(/quarterly dividend of \$([\d.]+) per share/i)?.[1];
  if(!ex||!pay||ex>pay||!(Number(amount)>0))throw Error('MSFT dividend format');
  const period=pay.slice(0,4)+'Q'+Math.ceil(Number(pay.slice(5,7))/3);
  const price=' · 每股 '+amount+' 美元';
  return [item('ex',period,ex,'除息交易日'+price,source),item('pay',period,pay,'股息發放'+price,source)];
}
async function microsoftPage(url){
  for(let i=0;i<5;i++){
    const u=new URL(url);
    if(u.protocol!=='https:'||!['aka.ms','news.microsoft.com','www.microsoft.com'].includes(u.host))throw Error('invalid IR URL');
    const r=await fetch(u.href,{redirect:'manual',signal:AbortSignal.timeout(10000)});
    if(r.ok)return {html:await r.text(),source:u.href};
    if(!r.headers.has('location'))throw Error('MSFT HTTP '+r.status);
    url=new URL(r.headers.get('location'),u).href;
  }
  throw Error('MSFT redirect');
}
async function msOther(url,chart) {
  const html=await getMarketData(url);
  if(!/\bMSFT\b/i.test(plain(html)))throw Error("ticker missing");
  const rows=[];
  for(const m of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const c=Array.from(m[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi),x=>plain(x[1]));
    if(c.length!==(chart?5:3))continue;
    const [ex,amount,pay]=chart?[c[0],c[1],c[4]]:[c[1],c[0],c[2]];
    const iso=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d);
    if(iso(ex)&&iso(pay)&&pay>=ex&&/^\$\s*\d+\.\d+$/.test(amount))rows.push({ex,amount,pay});
  }
  if(!rows.length)throw Error("no payout dates");
  return {source:url,rows};
}
async function msPayouts(){
  const recent=async promise=>{
    const data=await promise;
    if(!data.rows.some(r=>r.ex&&r.pay&&r.ex<=r.pay&&Date.parse(r.pay)>=Date.now()-105*864e5&&Date.parse(r.pay)<=Date.now()+150*864e5&&Number(String(r.amount).replace(/^\$\s*/,""))>0))throw Error("no recent pair");
    return data;
  };
  try{return await recent(dividendsFor("MSFT"))}catch{
    return Promise.any([
      recent(msOther("https://chartexchange.com/symbol/nasdaq-msft/historical/dividends/",true)),
      recent(msOther("https://www.slickcharts.com/symbol/MSFT/dividend",false))
    ]);
  }
}
export function msftCoverage(items, now = Date.now()) {
  const recent=(date,age,ahead)=> {
    const diff=(Date.parse(date)-now)/86400000;
    return diff>=-age && diff<=ahead;
  };
  return {
    report:items.some(e=>e.kind==="report" && !e.estimate && recent(e.day,120,100)),
    dividend:items.some(e=>e.kind==="pay" && recent(e.day,105,150) &&
      items.some(x=>x.kind==="ex" && x.period===e.period && x.day<=e.day && recent(x.day,160,150)))
  };
}
export async function microsoftSnapshot(previous = {}) {
  const items=new Map((previous.items||[]).map(e=>[e.kind+e.period,e]));
  const backups=[], errors=[], fresh=[];
  function record(e,official=false) {
    fresh.push(e);
    const key=e.kind+e.period, prior=items.get(key);
    if(official || !prior || prior.estimate || !/^https:\/\/(?:www|news)\.microsoft\.com\//i.test(prior.source||"")) items.set(key,e);
  }
  try {
    const {html}=await microsoftPage(faq);
    const reports=earnings(html);
    for(const e of reports) record(e,true);
    const link=html.match(/pays a quarterly dividend of [\s\S]{1,350}?<a\b[^>]*href=["'](https:\/\/(?:aka\.ms|news\.microsoft\.com)\/[^"']+)["']/i)?.[1];
    if(!link) throw Error("no dividend link");
    const press=await microsoftPage(link);
    for(const e of dividend(press.html,press.source))record(e,true);
  } catch(err) { console.warn("MSFT investor relations",err.message); }
  const primary=msftCoverage(fresh);
  await Promise.all([
    primary.report ? null : secMicrosoft().then(rows=>{
      for(const e of rows)record(e);
      if(msftCoverage(rows).report)backups.push("SEC");
    }).catch(err=>console.warn("MSFT SEC",err.message)),
    primary.dividend ? null : msPayouts().then(data=>{
      const pairs=[];
      for(const row of data.rows.slice(0,8)) {
        if(!row.ex || !row.pay || row.pay<row.ex || row.pay<"2026-01-01" || Date.parse(row.pay)-Date.parse(row.ex)>90*86400000)continue;
        const period=row.pay.slice(0,4)+"Q"+Math.ceil(+row.pay.slice(5,7)/3);
        const amount=Number(String(row.amount||"").replace(/^\$\s*/,""));
        const price=Number.isFinite(amount)&&amount>0?" · 每股 "+amount+" 美元":"";
        for(const [kind,date,label] of [["ex",row.ex,"除息交易日"],["pay",row.pay,"股息發放"]]){
          const e=item(kind,period,date,label+price,data.source);
          pairs.push(e);record(e);
        }
      }
      if(msftCoverage(pairs).dividend) backups.push("股利紀錄");
    }).catch(err=>console.warn("MSFT dividends",err.message))
  ]);
  const valid=msftCoverage(fresh);
  if(!valid.report)errors.push("財報");
  if(!valid.dividend)errors.push("除息與股息");
  return {items:[...items.values()],errors,backups,coverage:valid};
}
export async function syncMicrosoft(db){
  const now=Date.now();
  const lock=await db.prepare("INSERT INTO stock_sync(symbol,started) VALUES('MSFT',?) ON CONFLICT(symbol) DO UPDATE SET started=excluded.started WHERE started<?").bind(now,now-300000).run();
  if(!lock.meta.changes)return false;
  const old=await db.prepare("SELECT payload FROM stock_feeds WHERE feed='MSFT'").first();
  const snapshot=await microsoftSnapshot(JSON.parse(old?.payload||'{}'));
  await db.prepare("INSERT OR REPLACE INTO stock_feeds(feed,payload,checked) VALUES('MSFT',?,?)").bind(JSON.stringify(snapshot),now).run();
  return true;
}
