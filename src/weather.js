// Representative towns near the calendar's existing forecast coordinates.
const towns = {
  臺北市:'6300200', 新北市:'6500100', 基隆市:'1001704', 桃園市:'6800100',
  新竹市:'1001801', 新竹縣:'1000401', 苗栗縣:'1000501', 臺中市:'6600600',
  彰化縣:'1000701', 南投縣:'1000801', 雲林縣:'1000901', 嘉義市:'1002001',
  嘉義縣:'1001001', 臺南市:'6703600', 高雄市:'6400800', 屏東縣:'1001301',
  宜蘭縣:'1000201', 花蓮縣:'1001501', 臺東縣:'1001401', 澎湖縣:'1001601',
  金門縣:'0902001', 連江縣:'0900701'
};

// CWA publishes temperatures hourly. A single sky/rain cell may cover three hours.
// Match the explicit column IDs so a shortened first interval never shifts later rows.
export function readForecast(html, day) {
  const dates = new Map();
  for (const [,id,date] of html.matchAll(/<th id="PC3_(D\d+)"[^>]*>(\d\d\/\d\d)/g)) {
    dates.set(id,date);
  }
  const hours = {};
  for (const [,field,headers,body] of html.matchAll(/<td[^>]*headers="PC3_(T|Wx|Po) ([^"]+)">([\s\S]*?)<\/td>/g)) {
    for (const [,id,clock] of headers.matchAll(/PC3_(D\d+)H(\d\d)/g)) {
      if (dates.get(id) !== day.slice(5).replace('-','/') || +clock < 7 || +clock > 19) continue;
      const row = hours[+clock] ??= {};
      if (field === 'T') {
        const temp = body.match(/class="tem-C[^"]*">(-?\d+)</);
        if (temp) row.temp = Number(temp[1]);
      } else if (field === 'Po') {
        const rain = body.match(/^(\d{1,3})%$/);
        if (rain && +rain[1] <= 100) row.rain = Number(rain[1]);
      } else {
        const sky = body.match(/title="([^"<>]{1,40})"/);
        if (sky) row.sky = sky[1];
      }
    }
  }
  return hours;
}

export async function calendarWeather(request) {
  if (request.method !== 'GET') return new Response(null,{status:405});
  const url = new URL(request.url);
  const city = url.searchParams.get('city');
  if (!Object.hasOwn(towns,city)) return new Response(null,{status:400});
  const town = towns[city];
  const day = new Date(Date.now()+8*3600000).toISOString().slice(0,10);
  const key = new Request(url.origin+'/api/calendar/weather/cache/'+town+'/'+day);
  const cache = globalThis.caches?.default;
  const previous = await cache?.match(key).then(r=>r?.json()).catch(()=>null);
  if (previous && Date.now() - previous.updated < 60 * 60 * 1000) return Response.json(previous);
  try {
    const res = await fetch('https://www.cwa.gov.tw/V8/C/W/Town/MOD/3hr/'+town+'_3hr_PC.html',
      {signal:AbortSignal.timeout(4500)});
    if (!res.ok) throw Error();
    const fresh = readForecast(await res.text(),day);
    const hours = previous?.hours || {};
    for (const [hour,row] of Object.entries(fresh)) hours[hour] = {...hours[hour],...row};
    const forecast = {day,town,hours,updated:Date.now()};
    // Keep earlier forecasts for the same Taiwan day as CWA rolls the table forward.
    await cache?.put(key,Response.json(forecast,{headers:{'Cache-Control':'public, max-age=86400'}})).catch(()=>{});
    return Response.json(forecast);
  } catch {
    return previous ? Response.json(previous) : new Response(null,{status:503});
  }
}
