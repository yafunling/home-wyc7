import {dividendsFor} from './us-stocks.js';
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
export async function microsoftSnapshot(previous={}){
  const items=new Map((previous.items||[]).map(e=>[e.kind+e.period,e]));
  const errors=[];
  try{
    const {html}=await microsoftPage(faq);
    const reports=earnings(html);
    if(!reports.length&&!/Q1 TBA/.test(plain(html)))errors.push('財報');
    for(const e of reports)items.set(e.kind+e.period,e);
    const url=html.match(/pays a quarterly dividend of [^<]{1,80}<a\b[^>]*href="(https:\/\/(?:aka\.ms|news\.microsoft\.com)\/[^"]+)"/i)?.[1];
    if(!url)throw Error('MSFT dividend link');
    const press=await microsoftPage(url);
    for(const e of dividend(press.html,press.source))items.set(e.kind+e.period,e);
  }catch(err){errors.push('微軟公告');console.warn('MSFT',err.message)}
  const backups=[];
  if(errors.length){
    try{
      const data=await dividendsFor('MSFT');
      for(const row of data.rows.slice(0,8)){
        if(!row.pay||row.pay<row.ex||row.pay<'2026-01-01')continue;
        const period=row.pay.slice(0,4)+'Q'+Math.ceil(+row.pay.slice(5,7)/3);
        const dollars=Number(row.amount?.replace(/^\$/,''));
        const price=dollars?' · 每股 '+dollars+' 美元':'';
        for(const [kind,date,label] of [['ex',row.ex,'除息交易日'],['pay',row.pay,'股息發放']]){
          if(!items.has(kind+period))items.set(kind+period,item(kind,period,date,label+price,data.source));
        }
      }
      if(data.rows.length)backups.push('股利紀錄');
    }catch(e){console.warn('MSFT payouts',e.message)}

    try{
      const rows=await secMicrosoft();
      for(const e of rows)if(!items.has(e.kind+e.period))items.set(e.kind+e.period,e);
      backups.push('SEC');
    }catch(e){console.warn('SEC',e.message)}
  }
  return {items:[...items.values()],errors,backups};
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
