import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {calculateDecemberGoodStart as calc} from '../src/decemberGoodStartPolicy.js';
import {calculateHomePolicyFromOrders,enrichHomeOrdersForPolicy} from '../src/policyEngine.js';
const built=await build({stdin:{contents:"export {computePay} from './src/appShared.jsx';export {emptyDraft} from './src/viewShared.js';export {defaultConfig} from './src/policyDefaults.js';export {resolvePolicyConfigForMonth} from './src/policyCalendar.js';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',plugins:[{name:'stub',setup(b){b.onResolve({filter:/\/supabase$/},()=>({path:'db',namespace:'stub'}));b.onLoad({filter:/.*/,namespace:'stub'},()=>({contents:'export const supabase={};'}));}}]});
const mod={exports:{}};new Function('require','module','exports',built.outputFiles[0].text)(createRequire(import.meta.url),mod,mod.exports);const api=mod.exports;
const config=api.resolvePolicyConfigForMonth('2026-12',api.defaultConfig());
const rows=(id,changes={})=>['internet500','homeTv'].map((product_type,index)=>({id:`${id}-${index}`,user_id:'a',customer_id:id,customer_name:'고객'+id,product_type,source_work_date:'2026-12-01',actual_install_date:'2026-12-31',internet_plan:'premiumSafe',network_type:'household',main_tv_plan:'broadcastPass',status:'completed',...changes}));
const many=count=>Array.from({length:count},(_,i)=>rows(String(i))).flat();
test('owner-confirmed full-set repricing at every tier and 4+ cap: 50/200/450/800/1000 thousand',()=>{
 for(const [count,total] of [[0,0],[1,50000],[2,200000],[3,450000],[4,800000],[5,1000000]]){const r=calc(many(count));assert.equal(r.total,total);assert.equal(r.count,count);assert.ok(r.payouts.every(p=>p.amount===Math.min(count,4)*50000));}
 const twoEmployees=calc([...many(4),...rows('b',{user_id:'b'})]);assert.equal(twoEmployees.total,850000);assert.equal(twoEmployees.rate,null);
});
test('application Dec1 and10 included, Dec11/November excluded; both installations must finish December',()=>{
 for(const source_work_date of ['2026-12-01','2026-12-10'])assert.equal(calc(rows('a',{source_work_date})).total,50000);
 for(const change of [{source_work_date:'2026-11-30'},{source_work_date:'2026-12-11'},{source_work_date:'2026-12-32'},{actual_install_date:'2027-01-01'},{actual_install_date:'2026-11-30'},{actual_install_date:'2026-12-32'}])assert.equal(calc(rows('a',change)).total,0);
 const split=rows('a');split[1].actual_install_date='2027-01-01';assert.equal(calc(split).total,0);
});
test('household broadcastPass and Soho premium, premiumSafe500+/1G only; separate addons not DPS',()=>{
 assert.equal(calc(rows('a',{network_type:'soho',main_tv_plan:'premium'})).total,50000);
 for(const change of [{network_type:'household',main_tv_plan:'premium'},{network_type:'soho',main_tv_plan:'broadcastPass'},{main_tv_plan:'belowPremium'},{internet_plan:'other'}])assert.equal(calc(rows('a',change)).total,0);
 const gig=rows('a');gig[0].product_type='internet1g';assert.equal(calc(gig).total,50000);
 const low=rows('a');low[0].product_type='internet100';assert.equal(calc(low).total,0);
 for(const product_type of ['subSetTop','tvFree','smartHome'])assert.equal(calc(rows('a').map((r,i)=>i?{...r,product_type}:r)).total,0);
 const mixed=rows('a');mixed[1].network_type='soho';assert.equal(calc(mixed).total,0);
});
test('pending and unknown inputs never pay; no customer-name pooling, duplicate/conflict/cancel/team safety',()=>{
 for(const change of [{status:'pending'},{actual_install_date:null},{internet_plan:null},{main_tv_plan:null},{customer_id:null},{user_id:null}]){const r=calc(rows('a',change));assert.equal(r.total,0);assert.ok(r.pendingCount>0);}
 for(const change of [{status:'cancelled'},{status:'deleted'},{deleted:true},{team_only:true}])assert.equal(calc(rows('a',change)).total,0);
 const a=rows('a');assert.equal(calc([...a,...a]).total,50000);
 assert.equal(calc([...a,{...a[0],internet_plan:'other'}]).total,0);
 assert.equal(calc([...a,{...a[0],id:'extra'}]).total,0);
 assert.equal(calc([a[0],{...a[1],user_id:'b'}]).total,0);
 assert.equal(calc([a[0],{...a[1],source_work_date:'2026-12-02'}]).total,0);
});
test('cancellation, deletion and edits reprice all remaining valid cases without mutating sources',()=>{
 const source=many(4),before=structuredClone(source);assert.equal(calc(source).total,800000);
 assert.equal(calc(source.map(r=>r.customer_id==='3'?{...r,status:'cancelled'}:r)).total,450000);
 assert.equal(calc(source.filter(r=>r.customer_id!=='3')).total,450000);
 assert.equal(calc(source.map(r=>r.customer_id==='3'?{...r,internet_plan:'other'}:r)).total,450000);
 assert.deepEqual(source,before);
});
test('normal home and simultaneous pay preserved; bonus included once after guarantee; November and January isolated',()=>{
 const source=many(4),r=calculateHomePolicyFromOrders(source,config);
 assert.equal(r.decemberGoodStart.total,800000);assert.equal(r.limitedPolicyPay,800000);assert.equal(r.homeAddonPay,800000);assert.equal(r.details.filter(d=>d.item==='12월 홈 굿스타트').reduce((s,r)=>s+r.amount,0),800000);
 const d=api.emptyDraft();d.homePolicy=r;const pay=api.computePay(d,'사원','2026-10','2026-12',config);
 assert.equal(pay.homeAddonPay,800000);assert.equal(pay.total,pay.guaranteedComponent+pay.homeGradePay+800000);
 assert.equal(calculateHomePolicyFromOrders(source,config,{month:'2027-01'}).decemberGoodStart.total,0);
 const nov=api.resolvePolicyConfigForMonth('2026-11',api.defaultConfig());assert.equal(calculateHomePolicyFromOrders(source,nov).decemberGoodStart.total,0);
 const withMnp=[...rows('m'),{...rows('m')[0],id:'mobile',product_type:'simulMnp'}];const m=calculateHomePolicyFromOrders(withMnp,config);assert.equal(m.simulPay,200000);assert.equal(m.homeAddonPay,250000);
});
test('existing source metadata restores plan; original rows remain unchanged; split pending raw context held',()=>{
 const source=rows('a',{internet_plan:null}),snapshot=structuredClone(source);
 const enriched=enrichHomeOrdersForPolicy(source,source.map(r=>({source_ref:r.id,source_meta:{internetPlan:'premiumSafe'}})));
 assert.equal(calc(source).total,0);assert.equal(calc(enriched).total,50000);assert.deepEqual(source,snapshot);
 const raw=rows('a');raw[1].status='pending';const r=calculateHomePolicyFromOrders([raw[0]],config,{promotionOrders:raw,month:'2026-12'});assert.equal(r.decemberGoodStart.total,0);assert.ok(r.decemberGoodStart.pendingCount>0);
});
