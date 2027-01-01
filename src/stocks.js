import {noticesFor,saveFilings} from './filings.js';
import {ensureUS,usSymbol} from './us-stocks.js';
import {syncMicrosoft, msftCoverage} from './msft.js';
import {monthBefore,addSources,extraEvents,revenueNotice} from './stock-dates.js';
const base = 'https://investor.tsmc.com/chinese/';
const ir = base+'financial-calendar', div = base+'dividends';
const news = 'https://openapi.twse.com.tw/v1/opendata/t187ap04_L';
const ex = 'https://openapi.twse.com.tw/v1/exchangeReport/TWT48U_ALL';
const types = ['report','monthly','ex','pay'];
const pad = n=>String(n).padStart(2,'0');
function date(y,m,d) {
  const s = [+y<100?2000+(+y):+y<1000?1911+(+y):+y,pad(m),pad(d)].join('-');
  if (Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s)) return s;
}
function quarter(day,lag) {
  const n = +day.slice(0,4)*4+Math.floor((+day.slice(5,7)-1)/3)-lag;
  return Math.floor(n/4)+'Q'+(n%4+1);
}
function event(kind,period,day,source,amount='',label='除息') {
  const name = {report:'季報法說會',monthly:'月營收',ex:label+'交易日',pay:'股息發放'}[kind];
  return {kind,period,day,source,title:'台積電｜'+period+' '+name+(+amount>0?' · 每股 '+Number((+amount).toFixed(4))+' 元':'')};
}
export function calendar(html) {
  const rows=[];
  const str=html.replace(/<[^>]*>|&nbsp;/g,' ').replace(/\s+/g,' ');
  for (const m of str.matchAll(/(?:(\d{4})-(\d\d)-(\d\d)|(\d{1,2})\/(\d{1,2})\/(\d\d))(?:(?!\d{4}-\d\d-\d\d|\d{1,2}\/\d{1,2}\/\d\d).){0,200}?(20\d\d)\s*年\s*(?:第\s*([一二三四1-4])\s*季營運報告|(\d{1,2})\s*月份營業額報告)/g)){
    const day=date(m[1]||m[6],m[2]||m[4],m[3]||m[5]);
    const q=Number(m[8])||' 一二三四'.indexOf(m[8]);
    if(day) rows.push(event(m[8]?'report':'monthly',m[7]+(m[8]?'Q'+q:'-'+pad(m[9])),day,ir));
  }
  return rows;
}
export function dividends(html) {
  const rows=[];
  for(const row of html.split(/<\/tr>/i)){
    const s=row.replace(/<[^>]*>|&nbsp;/g,' ').replace(/\s+/g,' ');
    const p=s.match(/\b([1-4])Q(\d\d)\b/i);
    const dates=[...s.matchAll(/(20\d\d)\/(\d\d)\/(\d\d)/g)].map(m=>date(...m.slice(1)));
    if(!p||!dates[0]||!s.includes('NT$'))continue;
    const period='20'+p[2]+'Q'+p[1], amount=s.match(/NT\$\s*([\d.]+)/)?.[1];
    rows.push(event('ex',period,dates[0],div,amount));
    if(dates[2])rows.push(event('pay',period,dates[2],div,amount));
  }
  return rows;
}
export function exchange(data,url,symbol="2330") {
  const rows=[];
  if(!Array.isArray(data)||!data.length)throw Error('empty feed');
  for(const r of data){
    if(url===ex && r.Code==='2330'){
      const d=date(r.Date.slice(0,-4),r.Date.slice(-4,-2),r.Date.slice(-2));
      if(d) rows.push(event('ex',quarter(d,2),d,ex,r.CashDividend,'除'+r.Exdividend));
    }
    if(url!==news||(r.公司代號||r.SecuritiesCompanyCode)!==symbol)continue;
    const s=String(r.說明), subject=r['主旨 ']||r.主旨||'';
    if(/取消|撤銷/.test(subject))continue;
    for(const [kind,re] of [
      ['report',/召開法人說明會之日期/],['ex',/除權息交易日|除息交易日|除權交易日|除權[（(]息[）)]交易日/],
      ['pay',/現金股利發放日|現金股利發放日期/]
    ]){
      if(kind==='report'&&!/營運成果|財務報告|季.*(?:業績|營運|財務)|季度財報/.test(subject+s))continue;
      const m=s.match(new RegExp('(?:'+re.source+')'+String.raw`[^\d\r\n]{0,12}(\d{3,4})[年\/.-](\d{1,2})[月\/.-](\d{1,2})`));
      const d=m&&date(...m.slice(1));
      if(!d) continue;
      const p=(subject+s).match(/(\d{3,4})年度?第([一二三四1-4])季/);
      const period=p?(+p[1]+(p[1].length===3?1911:0))+'Q'+(+p[2]||' 一二三四'.indexOf(p[2])):quarter(d,kind==='report'?1:kind==='pay'?3:2);
      rows.push(event(kind,period,d,news,s.match(/每股\s*(?:配發)?(?:現金股利)?(?:新臺幣|新台幣|NT\$)?\s*([\d.]+)\s*元/)?.[1],/除權息交易日/.test(subject)?'除權息':/除權交易日/.test(subject+s)?'除權':'除息'));
    }
  }
  return rows;
}
const feeds = {news,ex,ir,div};
async function syncTSMC(db) {
  const now=Date.now();
  const lock=await db.prepare("INSERT INTO stock_sync(symbol,started) VALUES('2330',?) ON CONFLICT(symbol) DO UPDATE SET started=excluded.started WHERE started<?").bind(now,now-300000).run();
  if(!lock.meta.changes)return false;
  const status={}, events=new Map();
  const results=await Promise.all(Object.entries(feeds).map(async ([key,url])=>{
    try{
      const r=await fetch(url,{signal:AbortSignal.timeout(13000)});
      if(!r.ok)throw Error('HTTP '+r.status);
      const rows=key==='ir'?calendar(await r.text()):key==='div'?dividends(await r.text()):exchange(await r.json(),url);
      if((key==='ir'||key==='div')&&!rows.length)throw Error('format');
      status[key]=rows.length;
      return rows;
    }catch(e){status[key]=false;console.warn('2330',key,e.message);return []}
  }));
  // Prefer the dated exchange filing over a potentially stale IR page.
  for(const e of [results[2],results[3],results[1],results[0]].flat())if(e.day>='2026-01-01')events.set(e.kind+e.period,e);
  const ops=[...events.values()].map(e=>db.prepare("INSERT INTO stock_events VALUES('2330',?,?,?,?,?) ON CONFLICT(symbol,kind,period) DO UPDATE SET day=excluded.day,title=excluded.title,source=excluded.source WHERE day<>excluded.day OR title<>excluded.title").bind(e.kind,e.period,e.day,e.title,e.source));
  ops.push(db.prepare("UPDATE stock_sync SET checked=?,status=? WHERE symbol='2330'").bind(Date.now(),JSON.stringify(status)));
  await db.batch(ops);
  return true;
}
// One shared snapshot per market. Only the signed-in user's symbols leave the Worker.
const sources = {
  sii:['https://openapi.twse.com.tw/v1/opendata/t187ap03_L',news],
  otc:['https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap03_O','https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap04_O']
};
const mops='https://mops.twse.com.tw/mops/';
const boardLink=mops+'#/web/t170sb01';
async function getJSON(url,options={}){
  const response=await fetch(url,{...options,signal:AbortSignal.timeout(11000)});
  if(!response.ok)throw Error('HTTP '+response.status);
  return response.json();
}
export async function marketSnapshot(market,previous={},today=new Date(Date.now()+28800000).toISOString().slice(0,10),symbols=[]){
  const [directory,announcements]=sources[market];
  const names=previous.names||{}, dates=previous.dates||{}, errors=[];
  const tasks=[];
  const attempt=(key,fn)=>tasks.push(()=>fn().catch(err=>{
    errors.push(key);console.warn(market,key,err.message);
  }));
  const extra=previous.extra||{payouts:{},revenue:{},last:{}};
  addSources(market,extra,today,symbols,attempt);
  if(previous.listDay!==today)attempt('公司名單',async()=>{
    const rows=await getJSON(directory);
    const entries=rows.map(r=>[r.公司代號||r.SecuritiesCompanyCode,r.公司簡稱||r.CompanyAbbreviation])
      .filter(([id,name])=>/^\d{4}$/.test(id)&&name);
    if(entries.length<100)throw Error('incomplete directory');
    Object.assign(names,Object.fromEntries(entries));
    previous.listDay=today;
  });
  for(const period of [quarter(today,1),quarter(today,0)]){
    attempt(period+' 董事會',async()=>{
      const year=String(+period.slice(0,4)-1911), season='0'+period.at(-1);
      const {result}=await getJSON(mops+'api/t170sb01',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({TYPEK:market,year,season})});
      if(!Array.isArray(result?.data)||+result.reportYear!==+year||+result.reportQuarter!==+season)throw Error('invalid period');
      for(const row of result.data){
        const m=String(row.displayBoardDate||row.expectDate).match(/^(\d{3,4})[年/](\d{1,2})[月/](\d{1,2})/);
        const d=m&&date(...m.slice(1));
        if(d&&/^\d{4}$/.test(row.companyId)){
          const kind=season==='04'&&Number(row.expectSelfDt)>0&&!Number(row.expectReptDt)?'estimate':'board';
          const byCode=dates[row.companyId]??={};
          byCode[kind+period]=d;
        }
      }
    });
  }
  attempt('法說會',async()=>{
    const rows=await getJSON(announcements);
    if(!Array.isArray(rows)||!rows.length)throw Error('no filings');
    for(const r of rows){
      const id=r.公司代號||r.SecuritiesCompanyCode;
      if(!/^\d{4}$/.test(id)||id==='2330')continue;
      revenueNotice(extra.revenue,id,r['主旨 ']||r.主旨,r.發言日期?.replace(/^(\d{3})(\d{2})(\d{2})$/,'$1/$2/$3'));
      const body=(r['主旨 ']||r.主旨||'')+r.說明;
      if(!/財務報告|財報|[季年](?:度)?(?:合併)?(?:營運成果|財務業績|營運結果|業績發表)/.test(body))continue;
      const call=exchange([r],news,id).find(e=>e.kind==='report');
      if(call)(dates[id]??={})['report'+call.period]=call.day;
    }
  });
  for(let i=0;i<tasks.length;i+=3)await Promise.all(tasks.slice(i,i+3).map(run=>run()));
  for(const entries of Object.values(dates)){
    for(const [k,d] of Object.entries(entries))if(+today.slice(0,4)-(+d.slice(0,4))>1)delete entries[k];
  }
  for(const store of [extra.revenue,extra.payouts]){
    for(const records of Object.values(store)){
      for(const [key,value] of Object.entries(records)){
        const day=Array.isArray(value)?value[0]:value.pay||value.ex||value.right;
        if(day&&day<monthBefore(today,18)+'-01')delete records[key];
      }
    }
  }
  return {names,dates,errors,listDay:previous.listDay,extra};
}
export async function refreshMarkets(db){
  const now=Date.now();
  const lock=await db.prepare("INSERT INTO stock_sync(symbol,started) VALUES('TW',?) ON CONFLICT(symbol) DO UPDATE SET started=excluded.started WHERE started<?").bind(now,now-300000).run();
  if(!lock.meta.changes)return false;
  const watched=await db.prepare("SELECT DISTINCT symbol,json_extract(settings,'$.market') AS market FROM stock_preferences WHERE symbol!='2330' ORDER BY symbol").all();
  const batch=watched.results.filter(r=>/^\d{4}$/.test(r.symbol));
  batch.push({symbol:'2330',market:'sii'});
  await Promise.all(Object.keys(sources).map(async market=>{
    const old=await db.prepare('SELECT payload FROM stock_feeds WHERE feed=?').bind(market).first();
    const snapshot=await marketSnapshot(market,JSON.parse(old?.payload||'{}'),undefined,batch.filter(x=>x.market===market).map(x=>x.symbol));
    const notices=[];
    const today=new Date(now+28800000).toISOString().slice(0,10);
    const codes=batch.filter(x=>x.market===market).map(x=>x.symbol);
    for(let i=0;i<codes.length;i+=2){
      await Promise.all(codes.slice(i,i+2).map(async id=>{
        try {
          const rows=await noticesFor(id,snapshot.names[id]||(id==='2330'?'台積電':id),today);
          notices.push(...rows);
        } catch(e){snapshot.errors.push(id+' 重大訊息');console.warn('filing archive',e.message)}
      }));
    }
    await saveFilings(db,notices);
    await db.prepare('INSERT OR REPLACE INTO stock_feeds(feed,payload,checked) VALUES(?,?,?)').bind(market,JSON.stringify(snapshot),now).run();
  }));
  return true;
}
export async function watch(db,user,{action,symbol,kinds}){
  symbol=typeof symbol==='string'?symbol.trim().toUpperCase().replace('-','.'):'';
  const us=usSymbol.test(symbol);
  if(!us&&!/^\d{4}$/.test(symbol))return '請輸入四位數台股代碼或美股代碼，例如 AAPL';
  if(symbol==='2330'){
    // The shared reminder preferences must survive an explicit opt-out, even for admins.
    const current=await db.prepare("SELECT settings FROM stock_preferences WHERE symbol='2330' AND user_id=?").bind(user.id).first();
    const prefs=JSON.parse(current?.settings||'null')||{kinds:user.role==='admin'?types:[],days:[1]};
    if(action==='remove'){
      if(prefs.kinds.length)prefs.previousKinds=prefs.kinds;
      prefs.kinds=[];
    }else if(action==='add'){
      if(!prefs.kinds.length)prefs.kinds=prefs.previousKinds?.length?prefs.previousKinds:types;
      delete prefs.previousKinds;
    }else if(action==='configure'&&Array.isArray(kinds)){
      const chosen=types.filter(k=>kinds.includes(k));
      if(!chosen.length)return '請至少保留一項，或直接取消追蹤';
      prefs.kinds=chosen;
    }else return '操作無效';
    await db.prepare("INSERT INTO stock_preferences VALUES(?,'2330',?) ON CONFLICT(user_id,symbol) DO UPDATE SET settings=excluded.settings").bind(user.id,JSON.stringify(prefs)).run();
    return;
  }
  if(action==='remove'){
    await db.prepare('DELETE FROM stock_preferences WHERE user_id=? AND symbol=?').bind(user.id,symbol).run();
    return;
  }
  if(action==='configure'){
    if(!Array.isArray(kinds))return '請選擇顯示項目';
    const chosen=types.filter(k=>kinds.includes(k)&&(!us||k!=='monthly'));
    if(!chosen.length)return '請至少保留一項，或直接取消追蹤';
    const result=await db.prepare("UPDATE stock_preferences SET settings=json_set(settings,'$.kinds',json(?)) WHERE user_id=? AND symbol=?").bind(JSON.stringify(chosen),user.id,symbol).run();
    return result.meta.changes?undefined:'找不到追蹤公司';
  }
  if(action!=='add')return '操作無效';
  if(us){
    let name='微軟';
    if(symbol!=='MSFT'){
      try{name=(await ensureUS(db,symbol)).name}
      catch{return '無法取得美股資料，請確認代碼或稍後再試。'}
    }
    await db.prepare("INSERT OR IGNORE INTO stock_preferences(user_id,symbol,settings) VALUES(?,?,?)").bind(user.id,symbol,JSON.stringify({name,market:'US'})).run();
    return;
  }
  const last=await db.prepare("SELECT MIN(checked) AS ts FROM stock_feeds WHERE feed IN ('sii','otc')").first();
  if(!last?.ts||Date.now()-last.ts>86400000)await refreshMarkets(db);
  const {results}=await db.prepare("SELECT feed,json_extract(payload,?) AS name FROM stock_feeds WHERE feed IN ('sii','otc')").bind('$.names."'+symbol+'"').all();
  const company=results.find(r=>r.name);
  if(!company)return results.length<2?'公司資料暫時無法讀取，請稍後再試':'查無此代碼，請輸入上市或上櫃公司的四位數股票代碼';
  await db.prepare('INSERT OR IGNORE INTO stock_preferences(user_id,symbol,settings) VALUES(?,?,?)').bind(user.id,symbol,JSON.stringify({name:company.name,market:company.feed})).run();
}
export async function stocks(db,user) {
  const [prefs,state,tsmc,feeds]=await db.batch([
    db.prepare('SELECT symbol,settings FROM stock_preferences WHERE user_id=? ORDER BY symbol').bind(user.id),
    db.prepare("SELECT checked,status FROM stock_sync WHERE symbol='2330'"),
    db.prepare("SELECT * FROM stock_events WHERE symbol='2330' OR symbol IN (SELECT symbol FROM stock_preferences WHERE user_id=?)").bind(user.id),
    db.prepare("SELECT feed,payload,checked FROM stock_feeds WHERE feed IN ('sii','otc','MSFT') OR feed IN (SELECT 'US:'||symbol FROM stock_preferences WHERE user_id=?)").bind(user.id)
  ]);
  const settings=JSON.parse(prefs.results.find(r=>r.symbol==='2330')?.settings||'null')||{kinds:user.role==='admin'?types:[],days:[1]};
  const sync=state.results[0];
  const history=(id,kinds)=>tsmc.results.filter(e=>e.symbol===id&&kinds.includes(e.kind==='filing'?'report':e.kind));
  const items=history('2330',settings.kinds);
  const companies=[],warnings=[];
  const markets=Object.fromEntries(feeds.results.map(r=>[r.feed,JSON.parse(r.payload)]));
  const tw=markets.sii;
  if(tw?.errors.includes('2330 重大訊息')&&settings.kinds.length)warnings.push('台積電重大訊息');
  for(const e of extraEvents(tw?.extra,'2330','台積電',settings.kinds)){
    e.period=e.period.replace(/^(\d+)年第(\d)季$/,(_,year,q)=>(Number(year)+1911)+'Q'+q);
    const existing=items.findIndex(a=>a.kind===e.kind&&a.period===e.period);
    if(existing<0)items.push(e);
    else if(e.kind!=='monthly'||!e.title.includes('首次查得')&&e.title.includes('月營收公布'))items[existing]=e;
  }
  for(const {symbol,settings:raw} of prefs.results){
    if(symbol==='2330')continue;
    const pref=JSON.parse(raw), feed=markets[pref.market], name=feed?.names[symbol]||pref.name;
    if(pref.market==='US'){
      const ms=symbol==='MSFT'?markets.MSFT:null;
      const us=markets['US:'+symbol];
      const kinds=pref.kinds||['report','ex','pay'];
      companies.push({symbol,name:pref.name,market:'US',kinds});
      const combined=[...(ms?.items||[])];
      const archived=history(symbol,kinds);
      for(const e of archived)if(!combined.some(a=>a.kind===e.kind&&a.period===e.period))combined.push(e);
      for(const e of us?.items||[]){
        // Microsoft's own dated releases take priority over market calendars.
        if(symbol==='MSFT'&&combined.some(a=>a.kind===e.kind&&Math.abs(Date.parse(a.day)-Date.parse(e.day))<45*86400000))continue;
        if(symbol==='MSFT'&&e.estimate)continue;
        combined.push(e);
      }
      items.push(...combined.filter(e=>kinds.includes(e.kind)));
      if (symbol === "MSFT") {
        const coverage=ms?.coverage || msftCoverage((ms?.items||[]).filter(e=>!ms?.errors?.length ||
          (e.kind==="report" ? ms?.backups?.includes("SEC") : ms?.backups?.includes("股利紀錄"))));
        const other=msftCoverage(us?.items||[]);
        if(kinds.includes("report") && !coverage.report && !(other.report && !us.errors?.includes("財報")))warnings.push("MSFT 財報");
        if(kinds.some(k=>k==="ex"||k==="pay") && !coverage.dividend && !(other.dividend && !us.errors?.includes("除息與股息")))warnings.push("MSFT 除息與股息");
      } else if (!us) warnings.push(symbol + " 公告");
      else for(const note of us.errors) warnings.push(symbol + " " + note);
      continue;
    }
    const kinds=pref.kinds||types;
    companies.push({symbol,name,market:pref.market,kinds});
    const saved=history(symbol,kinds);
    const recent=extraEvents(feed?.extra,symbol,name,kinds);
    items.push(...recent,...saved.filter(e=>!recent.some(a=>a.kind===e.kind&&a.period===e.period)));
    const errors=feed?.errors.filter(msg=>!/^\d{4} (月營收|重大訊息)$/.test(msg)||msg.startsWith(symbol));
    if(!feed||errors.length)warnings.push((pref.market==='sii'?'上市':'上櫃')+' '+(errors?.join('、')||'資料'));
    if(!kinds.includes('report'))continue;
    for(const [key,day] of Object.entries(feed?.dates[symbol]||{})){
      const period=key.slice(-6),kind=key.slice(0,-6);
      if(saved.some(e=>e.period===period&&(e.kind===kind||kind==='board'&&e.kind==='filing')))continue;
      const label={board:'財報董事會（預計）',estimate:'年度自結董事會（預計）',report:'財報法說會'}[kind];
      items.push({symbol,kind,period,day,title:name+'｜'+period+' '+label,source:kind==='report'?sources[pref.market][1]:boardLink});
    }
  }
  // One marker per company, event type and date, even if several feeds reported it.
  const byDay=new Map(items.map(e=>[e.symbol+'|'+e.kind+'|'+e.day,e]));
  items.splice(0,items.length,...byDay.values());
  items.sort((a,b)=>a.day.localeCompare(b.day));
  return {settings,companies,warnings:[...new Set(warnings)],marketChecked:feeds.results.find(r=>r.feed===(companies[0]?.market==='US'?'US:'+companies[0].symbol:companies[0]?.market))?.checked,checked:sync?.checked,status:JSON.parse(sync?.status||'null'),items};
}

export async function saveStocks(db,user,b) {
  if(!Array.isArray(b?.days))return false;
  if(b.kinds===undefined){
    const days=[1,3,7].filter(d=>b.days.includes(d));
    const initial={kinds:user.role==='admin'?types:[],days};
    await db.prepare("INSERT INTO stock_preferences VALUES(?,'2330',?) ON CONFLICT(user_id,symbol) DO UPDATE SET settings=json_set(settings,'$.days',json(?))").bind(user.id,JSON.stringify(initial),JSON.stringify(days)).run();
    return true;
  }
  if(!Array.isArray(b.kinds))return false;
  const settings={kinds:types.filter(k=>b.kinds.includes(k)),days:[1,3,7].filter(d=>b.days.includes(d))};
  await db.prepare("INSERT INTO stock_preferences VALUES(?,'2330',?) ON CONFLICT(user_id,symbol) DO UPDATE SET settings=excluded.settings").bind(user.id,JSON.stringify(settings)).run();
  return true;
}

export async function syncStocks(db){
  const changes=await Promise.all([syncTSMC(db),refreshMarkets(db),syncMicrosoft(db)]);
  return changes.some(Boolean);
}
