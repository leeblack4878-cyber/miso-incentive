import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assertCurrentRelease,releaseGuardMessage,RELEASE_UPDATED,RELEASE_UNAVAILABLE} from '../src/policyReleaseGuard.js';

const manifest=(buildId)=>({ok:true,json:async()=>({buildId})});
test('same deployed version permits save with a fresh request',async()=>{
  await assertCurrentRelease({buildId:'abc',fetcher:async(url,options)=>{
    assert.match(url,/^\/policy-release\.json\?fresh=/);
    assert.equal(options.cache,'no-store');
    return manifest('abc');
  }});
});
test('old builds reject save and preserve the input by not mutating it',async()=>{
  await assert.rejects(assertCurrentRelease({buildId:'abc',fetcher:async()=>manifest('def')}),{code:RELEASE_UPDATED});
  assert.match(releaseGuardMessage({code:RELEASE_UPDATED}),/저장하지 않았어요/);
});
test('unavailable and malformed manifest fail closed with actionable text',async()=>{
  for(const fetcher of [async()=>{throw Error('offline')},async()=>({ok:false}),async()=>manifest(null),async()=>({ok:true,json:async()=>{throw Error('invalid JSON')}})]){
    await assert.rejects(assertCurrentRelease({buildId:'abc',fetcher}),{code:RELEASE_UNAVAILABLE});
  }
  assert.match(releaseGuardMessage({code:RELEASE_UNAVAILABLE}),/입력 내용은 유지/);
});
test('network timeout rejects save; development does not fetch',async()=>{
  await assert.rejects(assertCurrentRelease({buildId:'abc',timeoutMs:20,fetcher:(_,o)=>new Promise((_,reject)=>o.signal.addEventListener('abort',()=>reject(Error('timeout'))))}),{code:RELEASE_UNAVAILABLE});
  await assertCurrentRelease({buildId:'local-dev',fetcher:async()=>{throw Error('unexpected')}}); 
});
test('mobile and home guard before first write, reload only after persisted draft and consent, no stale cached manifest',async()=>{
  const source=await readFile(new URL('../src/components/DailyInputTab.jsx',import.meta.url),'utf8');
  const sw=await readFile(new URL('../public/sw.js',import.meta.url),'utf8');
  assert.match(source,/await assertCurrentRelease\(\);\s*linkedCustomerId=await ensureCustomer/);
  assert.match(source,/await assertCurrentRelease\(\);\s*if\(pendingRef\.current/);
  assert.match(source,/if\(error.code===RELEASE_UPDATED&&formDrafts.persist\(kind\)\)/);
  assert.match(source,/if\(reload\)window.location.reload\(\)/);
  assert.match(sw,/url\.pathname === '\/policy-release\.json'/);
});
