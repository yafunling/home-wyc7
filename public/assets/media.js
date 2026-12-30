(() => {
  const el = name => document.getElementById('media'+name);
  const limit = 80*1024*1024;
  let account, lookup, job, worker, output, saved;
  let previewTimer, preview;
  function resetResult(keepPreview = false) {
    clearTimeout(previewTimer);
    lookup?.abort();
    if (saved) URL.revokeObjectURL(saved);
    saved = null;
    el('Retry').hidden = true;
    el('Retry').removeAttribute('href');
    downloading(false);
    if (!keepPreview) {
      preview = null;
      el('Result').hidden = true;
      el('Cover').onerror = null;
      el('Cover').removeAttribute('src');
    }
    el('Status').textContent = '';
  }
  function busy(value) {
    for (const key of ['Convert','File']) el(key).disabled = value;
    el('Cancel').hidden = !value;
    el('Bar').hidden = !value;
  }
  function clear() {
    job?.abort();
    worker?.terminate();
    if (output) URL.revokeObjectURL(output);
    output = null;
    el('Download').hidden = true;
    el('Download').removeAttribute('href');
    el('Progress').textContent = '';
    busy(false);
  }
  window.mediaAuth = (user, login) => {
    el('Login').onclick = login;
    el('Gate').hidden = !!user;
    el('Tools').hidden = !user;
    if (account !== user?.username) {
      account = user?.username;
      resetResult();
      clear();
      el('Form').reset();
      el('File').value = '';
    }
  };
  async function request(path, signal, options={}) {
    const res = await fetch('/api/media/'+path,{signal,cache:'no-store',...options});
    if (res.status === 401) throw Error('登入已過期，請重新整理頁面並登入。');
    if (!res.ok) throw Error((await res.json().catch(()=>({}))).error || '服務暫時無法使用。');
    return res;
  }
  function downloading(value) {
    el('Save').disabled = el('Audio').disabled = value;
    el('Transfer').hidden = el('Stop').hidden = !value;
    el('Transfer').removeAttribute('value');
  }
  async function loadPreview(signal) {
    const input = el('URL').value;
    if (preview?.input === input && preview.title) return preview;
    const url = new URL(input);
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) if (key !== 'p') url.searchParams.delete(key);
    const info = await (await request('info?url='+encodeURIComponent(url.href),signal)).json();
    signal.throwIfAborted();
    const cover = el('Cover');
    cover.alt = 'Bilibili 影片縮圖';
    cover.hidden = !info.thumbnail;
    cover.onerror = () => { cover.hidden = true; };
    if (info.thumbnail) cover.src = info.thumbnail;
    el('Title').textContent = info.title || '無法取得標題 · '+info.id;
    el('Author').textContent = info.author || '';
    el('Watch').href = info.watch;
    el('Result').hidden = false;
    preview = {...info,input};
    return preview;
  }
  el('URL').oninput = () => {
    resetResult();
    if (!el('URL').value || !el('URL').validity.valid) return;
    previewTimer = setTimeout(async () => {
      lookup = new AbortController();
      const {signal} = lookup;
      try { await loadPreview(signal); }
      catch (e) { if (!signal.aborted) el('Status').textContent = e.message; }
    },350);
  };
  el('Stop').onclick = () => resetResult();
  el('Form').onsubmit = async event => {
    event.preventDefault();
    if (el('Actions').hidden) return;
    resetResult(true);
    lookup = new AbortController();
    const {signal} = lookup;
    const fmt = event.submitter?.value || 'mp4';
    const status = el('Status');
    downloading(true);
    status.textContent = '正在準備 '+fmt.toUpperCase()+'，首次啟動可能需要一分鐘…';
    try {
      const info = await loadPreview(signal);
      if (signal.aborted) return;
      const res = await request('file?format='+fmt+'&url='+encodeURIComponent(info.watch),
        signal,{method:'POST',headers:{'X-Media':'download'}});
      const total = Number(res.headers.get('X-Media-Size'));
      const reader = res.body.getReader();
      let size = 0;
      const parts = [];
      while (true) {
        const {done,value} = await reader.read();
        if (signal.aborted) return;
        if (done) break;
        size += value.length;
        if (size > limit) {
          await reader.cancel();
          throw Error('檔案超過 80 MB。');
        }
        parts.push(value);
        status.textContent = '已接收 '+(size/1048576).toFixed(1)+' MB';
        if (total) el('Transfer').value = size*100/total;
      }
      if (!size || (total && total !== size)) throw Error('傳輸未完成，請再試一次。');
      saved = URL.createObjectURL(new Blob(parts,{type:res.headers.get('content-type')}));
      const link = el('Retry');
      link.download = (info.title || info.id).replace(/[\\/:*?"<>|]/g,'_').slice(0,100)+'.'+fmt;
      link.href = saved;
      link.hidden = false;
      link.click();
      status.textContent = '檔案已備妥。若瀏覽器未自動下載，請按「再次儲存」。';
    } catch (e) {
      if (!signal.aborted) status.textContent = e.message;
    } finally {
      if (!signal.aborted) downloading(false);
    }
  };
  async function convert() {
    clear();
    const file = el('File').files[0];
    const status = el('Progress');
    if (!file) { status.textContent = '請先選擇檔案。'; return; }
    job = new AbortController();
    const {signal} = job;
    busy(true);
    el('Bar').removeAttribute('value');
    status.textContent = '準備音訊中…';
    try {
      await request('session',signal);
      const input = file;
      if (input.size > limit) throw Error('超過 80 MB，請改用較小的檔案。');
      const context = new OfflineAudioContext(2,1,44100);
      const audio = await context.decodeAudioData(await input.arrayBuffer()).catch(() => {
        throw Error('無法讀取音軌，請試用瀏覽器支援的 MP4（AAC）或 WAV。');
      });
      if (signal.aborted) return;
      const channels = Array.from({length:Math.min(2,audio.numberOfChannels)},(_,i)=>audio.getChannelData(i));
      worker = new Worker('/assets/mp3.js',{type:'module'});
      worker.onerror = () => {
        if (signal.aborted) return;
        clear();
        status.textContent = '編碼失敗，請重新整理或試用較短的影片。';
      };
      worker.onmessage = ({data}) => {
        if (signal.aborted) return;
        if (!data.blob) {
          el('Bar').value = data.percent;
          status.textContent = '正在轉檔 '+data.percent+'%';
          return;
        }
        worker.terminate();
        busy(false);
        output = URL.createObjectURL(data.blob);
        el('Download').href = output;
        el('Download').download = (file.name.replace(/\.[^.]+$/,'')).replace(/[\\/:*?"<>|]/g,'_')+'.mp3';
        el('Download').hidden = false;
        status.textContent = '轉檔完成 · '+(data.blob.size/1048576).toFixed(2)+' MB';
      };
      worker.postMessage({channels,rate:audio.sampleRate});
    } catch (e) {
      if (!signal.aborted) { clear(); status.textContent = e.message; }
    }
  }
  el('File').onchange = clear;
  el('Cancel').onclick = clear;
  el('Convert').onclick = convert;

})();

