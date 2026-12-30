import test from 'node:test';
import assert from 'node:assert/strict';
import app from './src/index.js';
import {videoId} from './src/media.js';
import {encode} from './public/assets/mp3.js';

const id = 'BV1234567890';
const url = 'https://www.bilibili.com/video/'+id;
const env = {DB:{prepare:()=>({bind:()=>({first:async()=>({
  username:'guest',role:'member',id:4,expires_at:'2099-01-01'
})})})}};
const call = (route, config=env) => app.fetch(new Request('https://home.example/api/media/'+route,
  {headers:{cookie:'ayang_session=local-test-only-token'}}),config);

test('Accept video links only',()=>{
  assert.equal(videoId(url+'/?p=3'),'BV1234567890-3');
  assert.equal(videoId('https://bilibili.com/video/av123/'),'av123');
  assert.equal(videoId(url+'?p=0'),null);
  assert.equal(videoId('https://www.bilibili.com/zh-Hant'),null);
  for (const link of [url,'https://www.bilibili.com/zh-Hant/video/'+id,'https://m.bilibili.com/video/'+id])
    assert.equal(videoId(link),id);
  for (const link of [url+'x','https://bilibili.com.example/video/'+id,'file:///tmp','https://youtube.com/playlist?list='+id])
    assert.equal(videoId(link),null);
});
test('All media routes require a session',async()=>{
  for (const path of ['info','file','session'])
    assert.equal((await call(path,{})).status,401);
});
const config = {...env,MEDIA_ORIGIN:'https://media.example',MEDIA_TOKEN:'x'.repeat(40)};
const download = (fmt,config,origin='https://home.example') => app.fetch(new Request(
  'https://home.example/api/media/file?url='+encodeURIComponent(url)+'&format='+fmt,
  {method:'POST',headers:{origin,'X-Media':'download',cookie:'ayang_session=local-test-only-token'}}),config);

test('No anonymous, cross-origin, malformed or unconfigured transfers',async()=>{
  assert.equal((await download('mp3',{})).status,401);
  assert.equal((await download('mp4',config,'https://unrelated.example')).status,403);
  assert.equal((await download('mkv',config)).status,400);
  assert.equal((await download('mp3',env)).status,503);
  assert.equal((await call('file?url='+url)).status,405);
});
test('Guest can request MP4 and MP3 by ID, without forwarding cookies',async t=>{
  t.mock.method(globalThis,'fetch',async (target,options)=>{
    if (target.startsWith('https://api.bilibili.com/x/web-interface/view?')) return Response.json({code:0,data:{rights:{download:1},title:'Demo'}});
    const fmt = target.slice(-3);
    assert.equal(target,config.MEDIA_ORIGIN+'/file/'+id+'.'+fmt);
    assert.deepEqual(options.headers,{Authorization:'Bearer '+config.MEDIA_TOKEN});
    assert.equal(options.method,'POST');
    return new Response('sample',{headers:{'Content-Type':fmt==='mp3'?'audio/mpeg':'video/mp4'}});
  });
  assert.equal((await call('session')).status,200);
  assert.equal((await (await call('info?url='+url)).json()).title,'Demo');
  for (const fmt of ['mp4','mp3']) {
    const file = await download(fmt,config);
    assert.ok(file.headers.get('Content-Disposition').includes(id+'.'+fmt));
    assert.equal(await file.text(),'sample');
  }
});
test('Backend busy and unavailable are visible to members',async t=>{
  for (const status of [429,422,504]) {
    t.mock.method(globalThis,'fetch',async target=>target.includes('api.bilibili.com') ? Response.json({code:0,data:{rights:{download:1}}}) : new Response(null,{status}));
    assert.equal((await download('mp4',config)).status,status);
  }
});
test('MP3 encoding',async()=>{
  const audio = Float32Array.from({length:44100},(_,i)=>Math.sin(2*Math.PI*440*i/44100)*0.4);
  const blob = encode([audio,audio],44100,()=>{});
  assert.equal(blob.type,'audio/mpeg');
  assert.ok(blob.size>23000 && blob.size<26000);
});


test('Bilibili disabled downloads stop before contacting Render',async t=>{
  t.mock.method(globalThis,'fetch',async target=>{
    assert.equal(new URL(target).hostname,'api.bilibili.com');
    return Response.json({code:0,data:{rights:{download:0}}});
  });
  assert.equal((await call('info?url='+url)).status,403);
  for(const fmt of ['mp4','mp3']) assert.equal((await download(fmt,config)).status,403);
});

test('Render metadata fallback when direct lookup fails',async t=>{
  t.mock.method(globalThis,'fetch',async (target,options)=>{
    if(target.includes('api.bilibili.com')) return new Response(null,{status:412});
    assert.equal(target,config.MEDIA_ORIGIN+'/info/'+id);
    assert.equal(options.headers.Authorization,'Bearer '+config.MEDIA_TOKEN);
    return Response.json({code:0,data:{title:'Clip',rights:{download:1}}});
  });
  assert.equal((await (await call('info?url='+url,config)).json()).title,'Clip');
});
