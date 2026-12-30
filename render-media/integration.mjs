import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import app from '../src/index.js';

// Exercise the actual form handlers and Worker with a simulated guest session.
// All network access is confined to the fixture server started by test_server.py.
const base = 'https://home.example';
const network = globalThis.fetch;
const env = {MEDIA_TOKEN:process.env.MEDIA_TOKEN, MEDIA_ORIGIN:process.env.MEDIA_ORIGIN,
  DB:{prepare:()=>({bind:()=>({first:async()=>({username:'guest',id:1,role:'member',expires_at:'2099-01-01'})})})}};
assert.match(env.MEDIA_ORIGIN,/^http:\/\/127\.0\.0\.1:\d+$/);
globalThis.fetch = async (url, opts) => {
  if (url.startsWith('https://api.bilibili.com/x/web-interface/view?')) return Response.json({code:0,data:{rights:{download:1},title:'測試短片',pic:'http://i1.hdslb.com/demo.jpg'}});
  assert.equal(new URL(url).origin,env.MEDIA_ORIGIN);
  return network(url,opts);
};
const html = readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const elements = {};
for (const [,key] of html.matchAll(/id="media(\w+)"/g)) {
  elements[key]={reset(){},removeAttribute(attr){delete this[attr]},click(){this.clicked=true}};
}
const window = {};
runInNewContext(readFileSync(new URL('../public/assets/media.js',import.meta.url),'utf8'),{
  window,document:{getElementById:id=>elements[id.slice(5)]},URL,AbortController,Blob,clearTimeout,setTimeout,AbortSignal,
  fetch:(path,opts)=>app.fetch(new Request(base+path,{...opts,headers:{
    ...opts.headers,origin:base,cookie:'ayang_session=guest-session-test-only'}}),env)
});
window.mediaAuth(null,()=>{});
assert.ok(elements.Tools.hidden);
window.mediaAuth({username:'guest'},()=>{});
assert.ok(!elements.Tools.hidden);
for(const fmt of ['mp4','mp3']){
  elements.URL.value='https://www.bilibili.com/video/BV1234567890?si=example';
  elements.Retry.clicked=false;
  await elements.Form.onsubmit({preventDefault(){},submitter:{value:fmt}});
  assert.ok(elements.Retry.clicked,elements.Status.textContent);
  assert.equal(elements.Title.textContent,'測試短片');
  assert.equal(elements.Cover.src,'https://i1.hdslb.com/demo.jpg');
  assert.ok(!elements.Cover.hidden);
  assert.equal(elements.Retry.download,'測試短片.'+fmt);
  const result=await network(elements.Retry.href);
  assert.equal(result.headers.get('content-type'),fmt==='mp4'?'video/mp4':'audio/mpeg');
  assert.ok((await result.arrayBuffer()).byteLength>500);
}
window.mediaAuth(null,()=>{});
assert.ok(elements.Tools.hidden && !elements.Retry.href);
