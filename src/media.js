export function videoId(value) {
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== 'https:' || url.port || url.username || url.password ||
      !['www.bilibili.com','m.bilibili.com','bilibili.com'].includes(url.hostname)) return null;
  const id = url.pathname.match(/^\/(?:zh-(?:Hant|Hans)\/)?video\/(BV[a-zA-Z0-9]{10}|av[1-9]\d{0,17})\/?$/)?.[1];
  const page = url.searchParams.get('p') ?? '1';
  if (!id || !/^[1-9]\d{0,3}$/.test(page)) return null;
  return page === '1' ? id : id+'-'+page;
}

async function resolveId(value) {
  if (!/^https:\/\/b23\.tv\/[a-zA-Z0-9]{3,24}\/?(?:\?.*)?$/.test(value)) return videoId(value);
  try {
    const short = await fetch(value.split('?')[0],{method:'HEAD',redirect:'manual',signal:AbortSignal.timeout?.(5000)});
    return videoId(short.headers.get('location'));
  } catch { return null; }
}

export async function media(request, env, json) {

  const url = new URL(request.url);
  const download = url.pathname === '/api/media/file';
  if (request.method !== (download ? 'POST' : 'GET')) return json({error:'不支援此方法'},405);
  if (url.pathname === '/api/media/session') return json({ok:true});
  const id = await resolveId(url.searchParams.get('url'));
  if (!id) return json({error:'請貼上 Bilibili 單支影片網址，例如 https://www.bilibili.com/video/BV…/。'},400);
  if (!download && url.pathname !== '/api/media/info') return json({error:'找不到頁面'},404);
  const base = env.MEDIA_ORIGIN;
  const format = url.searchParams.get('format');
  const configured = /^(https:\/\/[a-z0-9.-]+|http:\/\/127\.0\.0\.1:\d{1,5})$/i.test(base) &&
    env.MEDIA_TOKEN?.length >= 32;
  if (download) {
    if (request.headers.get('Origin') !== url.origin || request.headers.get('X-Media') !== 'download')
      return json({error:'請從本站操作。'},403);
    if (!['mp4','mp3'].includes(format)) return json({error:'僅支援 MP4 和 MP3。'},400);
    if (!configured)
      return json({error:'下載服務尚未連線，請稍後再試。'},503);
  }
  const [code, page] = id.split('-');
  const watch = 'https://www.bilibili.com/video/'+code+'/'+(page ? '?p='+page : '');
  const query = code.startsWith('BV') ? 'bvid='+code : 'aid='+code.slice(2);
  let title = '', author = '', thumbnail = '';
  let data;
  const sources = [['https://api.bilibili.com/x/web-interface/view?'+query,{}]];
  if (configured) sources.push([base+'/info/'+code,{
    method:'POST',headers:{Authorization:'Bearer '+env.MEDIA_TOKEN}
  }]);
  for (const [address, options] of sources) {
    try {
      const res = await fetch(address,{...options,signal:AbortSignal.timeout?.(options.method ? 60000 : 5500),redirect:'manual'});
      if (!res.ok) { await res.body?.cancel(); continue; }
      const result = await res.json();
      if (result.code === 0 && result.data) {
        data = result.data;
        break;
      }
    } catch { /* Try the next metadata source. */ }
  }
  if (data) {
    if (data.rights?.download === 0) return json({error:'此影片未開放下載。'},403);
    const part = page && data.pages?.find(item=>item.page === Number(page));
    if (page && !part) return json({error:'找不到所選分集。'},400);
    title = data.title + (part ? ' · P'+page+' '+part.part : '');
    author = data.owner?.name || '';
    if (/^https?:\/\/i\d+\.hdslb\.com\//.test(data.pic)) thumbnail = data.pic.replace(/^http:/,'https:');
  }
  if (download) {
    if (data?.rights?.download !== 1) return json({error:'暫時無法確認影片下載權限，請稍後再試。'},503);
    const mime = format === 'mp4' ? 'video/mp4' : 'audio/mpeg';
    try {
      const file = await fetch(base+'/file/'+id+'.'+format,{
        method:'POST', headers:{Authorization:'Bearer '+env.MEDIA_TOKEN},
        redirect:'manual'
      });
      if (file.status === 200 && file.headers.get('content-type') === mime && file.body) {
        const size = Number(file.headers.get('content-length'));
        return new Response(file.body,{headers:{
          'Content-Type':mime,'Cache-Control':'private, no-store',
          'Content-Disposition':'attachment; filename="'+id+'.'+format+'"',
          'X-Content-Type-Options':'nosniff',
          ...(size > 0 ? {'X-Media-Size':String(size)} : {})
        }});
      }
      const reason = file.headers.get('content-type')?.startsWith('application/json')
        ? (await file.json().catch(()=>null))?.status : null;
      if (!file.bodyUsed) await file.body?.cancel();
      const messages = {
        413:'檔案超過 80 MB，請改選較短的影片。',
        422:'無法取得影片。請確認影片公開、非直播、長度在 20 分鐘內，且來源允許下載。',
        424:'Bilibili 要求伺服器登入或驗證，目前無法下載這支影片。',
        429:'目前有人正在處理影片，請稍後再試。',
        504:'處理時間過長，請改試較短的影片。'
      };
      if (messages[file.status]) return json({error:messages[file.status]},file.status);
      const code = reason === 'forbidden' ? 'AUTH' : String(file.status);
      return json({error:'下載服務未能處理請求（'+code+'）。'},502);
    } catch {}
    return json({error:'下載服務暫時無法連線。'},502);
  }
  return json({id,title,author,thumbnail,watch});
}
