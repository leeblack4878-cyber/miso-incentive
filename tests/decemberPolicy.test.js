import test from 'node:test';import assert from 'node:assert/strict';import {build} from 'esbuild';import {createRequire} from 'node:module';
import {DECEMBER_BUNDLES,DECEMBER_DISTRIBUTION_SUPPORT,DECEMBER_SPECIAL_SALES,DECEMBER_STOCK_SALES,DECEMBER_POLICY_VERSION,decemberQuality,employeeQualityDeduction} from '../src/decemberPolicy.js';
import {resolvePolicyConfigForMonth,policyPeriodFor} from '../src/policyCalendar.js';
import {specialSalesForDate,calculateMonthlySpecialSale} from '../src/octoberPolicy.js';
import {bundleAvailableForDate} from '../src/october16Policy.js';
import {mobileSaleOffsets,estimateMobileSale} from '../src/mobileSaleEstimate.js';
import {summarizeStrategicProducts} from '../src/strategicPoints.js';
import {changeStrategicMetric} from '../src/mobileSaleEstimate.js';
import {calculateMobileSale,createPolicySnapshot} from '../src/policyEngine.js';
import {dayAfterSaleDeletion} from '../src/saleMutations.js';
import {companyBundleRevenue} from '../src/companyBundleRevenue.js';
const built=await build({stdin:{contents:"export {normalizeDay,applyDailyToDraft,computePay,calculateHouseholdRenew} from './src/appShared.jsx';export {defaultConfig} from './src/policyDefaults.js';export {emptyDraft} from './src/viewShared.js';export {calculateHomePolicyFromOrders} from './src/policyEngine.js';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',plugins:[{name:'stub',setup(b){b.onResolve({filter:/\/supabase$/},()=>({path:'db',namespace:'stub'}));b.onLoad({filter:/.*/,namespace:'stub'},()=>({contents:'export const supabase={};'}));}}]});const mod={exports:{}};new Function('require','module','exports',built.outputFiles[0].text)(createRequire(import.meta.url),mod,mod.exports);const api=mod.exports;
const month='2026-12',config=resolvePolicyConfigForMonth(month,api.defaultConfig()),nov=resolvePolicyConfigForMonth('2026-11',api.defaultConfig());
const metric=(hs=1,points=2)=>({month,strategicPointsWithoutDaemyung:points,plan115Counts:{general:hs,high:hs,known:hs,missing:0}});
function paid(meta,{home=false,points=2,quality}={}){const day=api.normalizeDay();if(!meta.secondOnlyBundle)day.matrix[meta.ri][meta.ci]=1;for(const key of meta.vasKeys||[])day.groups.vas[key]=1;for(const key of meta.bundle2ndKeys||[])day.groups.bundle2nd[key]=1;const o=mobileSaleOffsets(meta,config,true);Object.assign(day,{specialReplacementPay:meta.specialPolicy?.replacementAmount||0,novemberStockPay:meta.specialPolicy?.homePenaltyExempt?meta.specialPolicy.replacementAmount:0,bundleFreeOffset:o.bundleOffset,bundleFreeVasOffset:o.vasOffset});const d=api.applyDailyToDraft(api.emptyDraft(),{'01':day},month,config.categoryMap,config.gibyeonColumnMap);if(home)d.homeFlat.smartHome=1;d.employeeQualityReview=quality;return {day,d,pay:api.computePay(d,'기타',null,month,config,0,metric(meta.ri<=4?1:0,points))};}
test('December version isolated, exact VAS and bundle rates, only new keys offered',()=>{assert.equal(policyPeriodFor(month).version,DECEMBER_POLICY_VERSION);assert.equal(policyPeriodFor('2026-11').version,'2026-11-v1');assert.equal(config.vas.find(v=>v.key==='vasKyobo').rate,15000);assert.equal(nov.vas.find(v=>v.key==='vasKyobo').rate,20000);assert.deepEqual(DECEMBER_BUNDLES.map(v=>v.rate),[200000,100000,150000,200000,130000,130000,200000,100000,100000,100000,100000]);assert.equal(bundleAvailableForDate('b_L335_1101','2026-12-01'),false);assert.equal(bundleAvailableForDate('b_L335_1201','2026-11-30'),false);assert.equal(bundleAvailableForDate('b_L335_1201','2026-12-01'),true);assert.ok(specialSalesForDate('2026-12-01').every(p=>p.december));});
test('all model prices exact, 115/junior85 required except A176, no lower-plan half amount',()=>{for(const p of DECEMBER_SPECIAL_SALES){const a={policyKey:p.key,saleDate:p.startDate,saleType:p.saleType,ri:4,strategicPoints:2,planDetail:{key:'general_115',type:'general'}};assert.equal(calculateMonthlySpecialSale(a).additionalAmount,p.additionalAmount);assert.equal(calculateMonthlySpecialSale({...a,planDetail:{key:'general_85',type:'general'}}).additionalAmount,p.model==='A176'?p.additionalAmount:0);assert.equal(calculateMonthlySpecialSale({...a,planDetail:{key:'junior_85',type:'junior'}}).additionalAmount,Math.max(0,p.additionalAmount-(p.juniorPlanDeduction||0)));assert.equal(calculateMonthlySpecialSale({...a,strategicPoints:1.9}).eligible,false);}assert.equal(DECEMBER_SPECIAL_SALES.find(x=>x.model==='A176').additionalAmount,50000);assert.ok(!DECEMBER_SPECIAL_SALES.some(x=>x.model==='A176'&&x.saleType==='기기변경'));});
test('strategy200 exact boundary, 2만원 HS+SIM penalty, bonus and 115 bonus half only without home',()=>{const matrix=Array.from({length:8},()=>[0,0,0,0,0,0]);matrix[1][0]=10;matrix[5][0]=2;const counts={general:10,high:10,known:10,missing:0};for(const [strategicPoints,want] of [[19.99,-240000],[20,100000]]){const q=decemberQuality({matrix,strategicPoints,plan115Counts:counts});assert.equal(q.amount,want);assert.equal(q.plan115Bonus,100000);}assert.equal(decemberQuality({matrix,strategicPoints:20,homeNoPerformance:true,plan115Counts:counts}).amount,50000);matrix[1][0]=0;assert.equal(decemberQuality({matrix,strategicPoints:0}).amount,-40000);});
test('model extra half under either home or strategy, once; stock unaffected and C preserved',()=>{for(const home of [true,false])for(const points of [2,1.99]){const r=paid({ri:1,ci:0,specialPolicy:{replacementAmount:160000}},{home,points});assert.equal(r.pay.specialReplacementPay,home&&points>=2?160000:80000);}const r=paid({ri:4,ci:0,specialPolicy:{replacementAmount:600000,homePenaltyExempt:true}},{points:0});assert.equal(r.pay.specialReplacementPay,600000);for(const p of DECEMBER_STOCK_SALES){const args={policyKey:p.key,saleDate:'2026-12-01',saleType:p.saleType,planDetail:{key:p.stockRule==='kids'?'junior_28':'general_85',type:p.stockRule==='kids'?'junior':'general'},vasKeys:['vasPhonePass','vasKyobo']};assert.equal(calculateMonthlySpecialSale(args).additionalAmount,p.additionalAmount);}});
test('bundle insurance and home factors combine25%, Apple base and company fee not overwritten',()=>{for(const b of DECEMBER_BUNDLES)for(const insured of [true,false])for(const home of [true,false]){const meta={ri:7,ci:0,secondOnlyBundle:true,secondParent:{ci:0},bundle2ndKeys:[b.key],bundleVasMap:{[b.key]:insured?['vasPhonePass']:['vasNone']},bundleVasCommissionExcluded:true};assert.equal(paid(meta,{home}).pay.bundle2ndPay,b.rate*(insured?1:.5)*(home?1:.5));}const sale={id:'s',sale_date:'2026-12-01',source_meta:{ri:1,planDetail:{key:'general_115',type:'general'},bundle2ndKeys:['b_L335_1201'],specialPolicy:{policyId:DECEMBER_SPECIAL_SALES.find(p=>p.model==='S942-256/512').key}}};assert.equal(companyBundleRevenue(sale).amount,286000);});
function orders(network='household',speed='1g',tv=true,simul='none',mainTvPlan='broadcastPass'){return [{id:'i',user_id:'u',customer_id:'c',customer_name:'C',status:'completed',actual_install_date:'2026-12-01',source_work_date:'2026-12-01',network_type:network,internet_speed:speed,product_type:speed==='1g'?'internet1g':'internet500',sale_type:'normal',mobile_simul:simul},...(tv?[{id:'t',user_id:'u',customer_id:'c',customer_name:'C',status:'completed',actual_install_date:'2026-12-01',source_work_date:'2026-12-01',network_type:network,product_type:'homeTv',main_tv_plan:mainTvPlan,mobile_simul:simul}]:[]),...(simul!=='none'?[{id:'m',user_id:'u',customer_id:'c',status:'completed',source_work_date:'2026-12-01',network_type:network,product_type:simul==='mnp'?'simulMnp':'simulNewChange'}]:[])];}
test('home voucher deductions unchanged, MNP200k, 1Gsolo150k, no standalone simultaneous pay, TV miss200k',()=>{for(const [network,speed,expected] of [['household','1g',250000],['household','500',270000],['soho','1g',440000],['soho','500',340000]]){const r=api.calculateHomePolicyFromOrders(orders(network,speed,true,'mnp',network==='soho'?'premium':'broadcastPass'),config);assert.equal(r.gradePay,expected);assert.equal(r.simulPay,200000);}const solo=api.calculateHomePolicyFromOrders(orders('household','1g',false,'mnp'),config);assert.equal(solo.soloPay,150000);assert.equal(solo.simulPay,0);const lower=api.calculateHomePolicyFromOrders(orders('household','1g',true,'none','premium'),config);assert.equal(lower.gradePay,50000);assert.equal(api.calculateHouseholdRenew({speed:'500',plan:'premium',speedUp:true,hsSimul:true,tvUpsell:true},config).amount,160000);});
test('quality deductions independent at89.99%, exact90 exempt; same case two items60000; after guarantee',()=>{assert.equal(employeeQualityDeduction().pending,true);const review={aixio_rate:89.99,aixio_inactive_count:1,uplus_login_rate:89.99,uplus_unlogged_count:1};assert.equal(employeeQualityDeduction(review).amount,60000);assert.equal(employeeQualityDeduction({...review,aixio_rate:90}).amount,30000);assert.equal(employeeQualityDeduction({...review,aixio_rate:90,uplus_login_rate:90}).amount,0);const d=api.emptyDraft();d.employeeQualityReview=review;const pay=api.computePay(d,'사원','2026-01',month,config);assert.equal(pay.total,pay.guaranteedComponent+pay.postGuaranteeExtras-60000);});
test('preview mirrors December penalty/model half, remove reverses source offsets',()=>{const meta={saleDate:'2026-12-01',ri:1,ci:0,planDetail:{key:'general_115'},vasKeys:['vasKyobo'],specialPolicy:{replacementAmount:160000}};const m={month,strategicPointsWithoutDaemyung:0,daemyungCount:0,plan115Counts:{general:0,high:0,known:0,missing:0}};const p=estimateMobileSale({meta,dayKey:'01',dailyDays:{},draft:api.emptyDraft(),strategicMetric:m,month,config,september:true,employee:{position:'기타'}},api);assert.equal(p.rows.find(x=>x[0]==='전략포인트 비중 · 해당 판매')[1],-20000);assert.equal(p.rows.find(x=>x[0]==='특가·지인 추가')[1],80000);const r=paid(meta);const gone=dayAfterSaleDeletion(r.day,{source_type:'mobile',sale_date:'2026-12-01',source_meta:meta});assert.equal(gone.specialReplacementPay,0);});

test('December unmet activity time subtracts200k from support as well as guarantee, November unchanged',()=>{
 const d=api.emptyDraft();d.activityTimeMet=false;
 const december=api.computePay(d,'사원','2026-10','2026-12',config);
 assert.equal(december.tenurePay,2100000);assert.equal(december.minimumGuarantee,2100000);assert.equal(december.total,2100000);
 const november=api.computePay(d,'사원','2026-10','2026-11',nov);assert.equal(november.tenurePay,2300000);
});


test('second review: non-HS VAS never pays in December; HS/November preserved and edit/delete reversible',()=>{
 const meta={ri:5,ci:0,saleDate:'2026-12-01',vasKeys:['vasKyobo','vasVcolorBundle','vasPhonePass'],planDetail:{key:'general_115'}};
 const row={sale_date:meta.saleDate,source_meta:meta};
 const raw=summarizeStrategicProducts([row]);const metric={...raw,month};
 const day=api.normalizeDay();day.matrix[5][0]=1;for(const key of meta.vasKeys)day.groups.vas[key]=1;
 const draft=api.applyDailyToDraft(api.emptyDraft(),{'01':day},month,config.categoryMap,config.gibyeonColumnMap);draft.homeFlat.smartHome=1;
 const pay=api.computePay(draft,'기타',null,month,config,0,metric);
 assert.equal(pay.rawVasPay,40000);assert.equal(pay.nonHsVasDeduction,40000);assert.equal(pay.vasPay,0);
 const snapshot=createPolicySnapshot({version:config.policyVersion,matrixRates:config.matrix,vasRates:config.vas,bundleRates:config.bundle2nd});
 assert.equal(calculateMobileSale({...row,source_meta:{...meta,policySnapshot:snapshot}}).paid.vas,0);
 const hsMetric={...summarizeStrategicProducts([{...row,source_meta:{...meta,ri:1}}]),month};
 assert.equal(api.computePay(draft,'기타',null,month,config,0,hsMetric).vasPay,40000);
 assert.equal(api.computePay(draft,'기타',null,'2026-11',nov,0,{...metric,month:'2026-11'}).vasPay,50000);
 const removed=changeStrategicMetric(metric,meta,-1,month);assert.equal(removed.nonHsVasCounts.vasKyobo,0);
 const deleted=dayAfterSaleDeletion(day,{source_type:'mobile',source_meta:meta});
 const gone=api.applyDailyToDraft(api.emptyDraft(),{'01':deleted},month,config.categoryMap,config.gibyeonColumnMap);
 const gonePay=api.computePay(gone,'기타',null,month,config,0,removed);assert.equal(gonePay.nonHsVasDeduction,0);assert.equal(gonePay.vasPay,0);
 const before={...summarizeStrategicProducts([]),month};
 const preview=estimateMobileSale({meta,dayKey:'01',dailyDays:{},draft:api.emptyDraft(),strategicMetric:before,month,config,september:true,employee:{position:'기타'}},api);
 assert.equal(preview.rows.find(r=>r[0]==='VAS·보험')[1],40000);assert.equal(preview.rows.find(r=>r[0]==='HS 개통 외 VAS 수수료 제외')[1],-40000);
 assert.deepEqual(summarizeStrategicProducts([{...row,source_meta:{...meta,teamOnly:true}},{...row,source_meta:{...meta,cancelled:true}}]).nonHsVasCounts,{});
 const already={...metric,nonHsVasAlreadyOffset:15000};draft.specialVasOffset=15000;
 assert.equal(api.computePay(draft,'기타',null,month,config,0,already).vasPay,0);
});

test('second review: every mobile plan rate and model additional amount matches the supplied December tables',()=>{
 assert.deepEqual(config.matrix.slice(0,6),[[50000,40000,20000,0,20000,0],[90000,70000,50000,40000,40000,0],[50000,40000,20000,0,20000,0],[50000,40000,20000,0,20000,0],[25000,20000,10000,0,10000,0],[90000,70000,50000,40000,40000,0]]);
 const expected=[['S942-256/512',160000,70000],['S947-256/512',100000,0],['S948-256/512',140000,50000],['F776-256',140000,50000],['F776-512',180000,90000],['F971-256',160000,70000],['F971-512',100000,0],['F976-256',140000,50000],['F976-512',180000,90000],['아이폰17',100000,0],['아이폰18류',100000,0],['S741',120000,70000],['A176',50000,0]];
 for(const [model,mnp,change] of expected)for(const [saleType,want] of [['MNP',mnp],['기기변경',change]])assert.equal(specialSalesForDate('2026-12-01').find(p=>p.model===model&&p.saleType===saleType)?.additionalAmount||0,want);
});

test('second review: all home grade thresholds retain exact voucher deductions across networks and speeds',()=>{
 for(const [count,gross1g] of [[1,500000],[2,600000],[3,700000],[5,800000],[7,900000],[10,1000000]])for(const [network,speed,gross,voucher] of [['household','1g',gross1g,250000],['household','500',gross1g-100000,130000],['soho','1g',gross1g,60000],['soho','500',gross1g-100000,60000]]){
  const rows=Array.from({length:count},(_,i)=>orders(network,speed,true,'none',network==='soho'?'premium':'broadcastPass').map(o=>({...o,id:o.id+i,customer_id:'c'+i,customer_name:'C'+i}))).flat();
  assert.equal(api.calculateHomePolicyFromOrders(rows,config).gradePay,(gross-voucher)*count);
 }
});

test('S937 is December-only and pays 300,000 for MNP or 200,000 for device changes',()=>{
 const rows=specialSalesForDate('2026-12-01').filter(p=>p.model==='S937');
 assert.deepEqual(rows.map(p=>[p.saleType,p.additionalAmount]),[['MNP',300000],['기기변경',200000]]);
 for(const p of rows){
  const args={policyKey:p.key,saleDate:'2026-12-01',saleType:p.saleType,strategicPoints:2,planDetail:{key:'general_115',type:'general'}};
  assert.equal(calculateMonthlySpecialSale(args).additionalAmount,p.additionalAmount);
  assert.equal(calculateMonthlySpecialSale({...args,saleType:'010 신규'}).additionalAmount,0);
  assert.ok(!calculateMonthlySpecialSale({...args,saleDate:'2026-11-30'})?.additionalAmount);
  for(const home of [true,false])for(const points of [2,1.99]){
   const meta={ri:p.saleType==='MNP'?1:4,ci:0,specialPolicy:{replacementAmount:p.additionalAmount}};
   assert.equal(paid(meta,{home,points}).pay.specialReplacementPay,p.additionalAmount*(home&&points>=2?1:.5));
  }
 }
});

test('December 4 revision preserves earlier S947 and A165 and keeps S947 rates after weekend',()=>{
 for(const [date,mnp,change,a165] of [['2026-12-03',100000,0,true],['2026-12-04',140000,50000,false],['2026-12-08',140000,50000,false]]){
  const rows=specialSalesForDate(date);
  for(const [type,amount] of [['MNP',mnp],['기기변경',change]]){
   assert.equal(rows.find(p=>p.model==='S947-256/512'&&p.saleType===type)?.additionalAmount||0,amount);
  }
  assert.equal(rows.some(p=>p.model.includes('A165N-UM')),a165);
 }
});
test('distribution policy is an exclusive customer support choice, payable only December 4 through 7',()=>{
 assert.equal(DECEMBER_DISTRIBUTION_SUPPORT.length,10);
 for(const p of DECEMBER_DISTRIBUTION_SUPPORT){
  const args={policyKey:p.key,saleType:p.saleType,planDetail:{key:'general_115',type:'general'},strategicPoints:2};
  for(const date of ['2026-12-04','2026-12-07']){
   const result=calculateMonthlySpecialSale({...args,saleDate:date});
   assert.equal(result.eligible,true);
   assert.equal(result.customerDiscount,p.deviceModel==='S937'?400000:300000);
   assert.equal(result.additionalAmount,0);
   const meta={ri:p.saleType==='MNP'?1:4,ci:0,vasKeys:['vasKyobo']};
   const base=paid(meta,{home:true}).pay;
   const withSupport=paid({...meta,specialPolicy:{policyId:p.key,policyType:'additive',customerDiscount:result.customerDiscount,replacementAmount:0}},{home:true}).pay;
   assert.deepEqual(withSupport,base);
  }
  for(const args2 of [{saleDate:'2026-12-03'},{saleDate:'2026-12-08'},{saleType:'010 신규'},{strategicPoints:1.99},{planDetail:{key:'general_85',type:'general'}}]){
   const result=calculateMonthlySpecialSale({...args,saleDate:'2026-12-04',...args2});
   assert.equal(result.eligible,false);
   assert.equal(result.customerDiscount??0,0);
  }
 }
});

test('December 9 strategy rates use the activation date and preserve December 8 choices',()=>{
 const expected=[
  ['S942-256/512',160000,70000,140000,0],['S947-256/512',140000,50000,140000,0],
  ['S948-256/512',140000,50000,200000,100000],['F776-256',140000,50000,200000,50000],
  ['F776-512',180000,90000,200000,100000],['F971-256',160000,70000,200000,100000],
  ['F971-512',100000,0,100000,0],['F976-256',140000,50000,200000,50000],
  ['F976-512',180000,90000,200000,150000],['아이폰17',100000,0,100000,0],
  ['아이폰18류',100000,0,100000,0],['S741',120000,70000,120000,70000],
  ['S937',300000,200000,300000,300000],['A176',50000,0,50000,0],
 ];
 for(const [saleDate,rateIndex] of [['2026-12-08',1],['2026-12-09',3]]){
  const choices=specialSalesForDate(saleDate).filter(p=>!p.stock);
  const expectedCount=expected.reduce((n,row)=>n+Number(row[rateIndex]>0)+Number(row[rateIndex+1]>0),0);
  assert.equal(choices.length,expectedCount);
  assert.ok(choices.every(p=>['MNP','기기변경'].includes(p.saleType)));
  for(const row of expected)for(const [index,saleType] of ['MNP','기기변경'].entries()){
   const matched=choices.filter(p=>p.model===row[0]&&p.saleType===saleType);
   const rate=row[rateIndex+index];
   assert.equal(matched.length,Number(rate>0));
   if(!rate)continue;
   const [policy]=matched;
   const args={policyKey:policy.key,saleType,saleDate,planDetail:{key:'junior_85',type:'junior'},strategicPoints:2};
   assert.equal(calculateMonthlySpecialSale(args).additionalAmount,rate);
   if(rateIndex===3)assert.match(policy.retentionLabel,/회선 183일.*개통 요금제 및 전략P 2점 93일.*최초 개통 요금제 6개월/);
   else assert.equal(policy.retentionLabel,undefined);
  }
 }
 const before=specialSalesForDate('2026-12-08').find(p=>p.model==='S937'&&p.saleType==='기기변경');
 const after=specialSalesForDate('2026-12-09').find(p=>p.model==='S937'&&p.saleType==='기기변경');
 assert.equal(before.key,after.key);
 for(const [home,points,amount] of [[true,2,300000],[false,2,150000],[true,1.99,150000],[false,1.99,150000]]){
  const meta={ri:4,ci:0,specialPolicy:{replacementAmount:after.additionalAmount}};
  assert.equal(paid(meta,{home,points}).pay.specialReplacementPay,amount);
 }
});


test('December 10 restores S942 change and matches S948 terms for both sale types',()=>{
 const find=(date,model,type)=>specialSalesForDate(date).find(p=>p.model===model&&p.saleType===type);
 const s942='S942-256/512';
 assert.equal(find('2026-12-09',s942,'MNP').additionalAmount,140000);
 assert.equal(find('2026-12-09',s942,'기기변경'),undefined);
 for(const saleDate of ['2026-12-10','2026-12-21'])for(const [saleType,rate,ri] of [['MNP',200000,1],['기기변경',100000,4]]){
  const policy=find(saleDate,s942,saleType);
  const reference=find(saleDate,'S948-256/512',saleType);
  assert.equal(policy.key,find('2026-12-08',s942,saleType).key);
  const terms=({key,model,startDate,...rest})=>rest;
  assert.deepEqual(terms(policy),terms(reference));
  for(const [planDetail,strategicPoints,expected] of [
   [{key:'general_115',type:'general'},2,rate],
   [{key:'junior_85',type:'junior'},2,rate],
   [{key:'general_85',type:'general'},2,0],
   [{key:'general_115',type:'general'},1.99,0],
  ]){
   assert.equal(calculateMonthlySpecialSale({policyKey:policy.key,saleDate,saleType,planDetail,strategicPoints}).additionalAmount,expected);
  }
  const meta={ri,ci:0,specialPolicy:{replacementAmount:rate}};
  assert.equal(paid(meta,{home:true,points:2}).pay.specialReplacementPay,rate);
  assert.equal(paid(meta,{home:false,points:1.99}).pay.specialReplacementPay,rate/2);
 }
 assert.equal(find('2026-12-10',s942,'010 신규'),undefined);
});

test('December 17 adds the high-plan bonus only to payable strategic-model sale types',()=>{
 const expected=[
  ['S942-256/512',200000,100000,true,true],['S947-256/512',140000,0,true,true],
  ['S948-256/512',200000,100000,true,true],['F776-256',200000,50000,true],
  ['F776-512',200000,100000,true],['F971-256',200000,100000,true],
  ['F971-512',100000,0,true],['F976-256',200000,50000,true],
  ['F976-512',200000,150000,true],['아이폰17',100000,0,true],
  ['아이폰18류',100000,50000,true],['S741',120000,70000,false],
  ['S937',300000,300000,false],['A176',50000,0,false],
 ];
 const before=specialSalesForDate('2026-12-16').filter(policy=>!policy.stock);
 const after=specialSalesForDate('2026-12-17').filter(policy=>!policy.stock);
 assert.equal(after.length,before.length+1);
 assert.ok(after.every(policy=>['MNP','기기변경'].includes(policy.saleType)));
 const find=(rows,model,saleType)=>rows.filter(policy=>policy.model===model&&policy.saleType===saleType);
 const args={planDetail:{key:'general_130',type:'general'},strategicPoints:2};

 for(const [model,mnp,change,bonus,np=false] of expected){
  for(const [saleType,base] of [['MNP',mnp],['기기변경',change]]){
   const oldBase=model==='아이폰18류'&&saleType==='기기변경'?0:base;
   const [policy]=find(after,model,saleType);
   const [oldPolicy]=find(before,model,saleType);
   assert.equal(find(after,model,saleType).length,Number(base>0));
   assert.equal(oldPolicy?.additionalAmount??0,oldBase);
   if(oldPolicy){
    assert.equal(policy.key,oldPolicy.key);
    assert.equal(calculateMonthlySpecialSale({...args,saleDate:'2026-12-16',saleType,policyKey:oldPolicy.key}).additionalAmount,oldBase);
   }
   if(!policy)continue;
   assert.equal(Boolean(policy.includesNp),np);
   const newArgs={...args,saleType,saleDate:'2026-12-17',policyKey:policy.key};
   assert.equal(calculateMonthlySpecialSale(newArgs).additionalAmount,base+(bonus?50000:0));
   for(const planDetail of [{key:'general_115',type:'general'},{key:'junior_85',type:'junior'}]){
    assert.equal(calculateMonthlySpecialSale({...newArgs,planDetail}).additionalAmount,base);
   }
   assert.equal(calculateMonthlySpecialSale({...newArgs,saleType:'010 신규'}).additionalAmount,0);
   assert.equal(calculateMonthlySpecialSale({...newArgs,strategicPoints:1.99}).additionalAmount,0);
  }
 }
 const [iphone]=find(after,'아이폰18류','기기변경');
 const gross=calculateMonthlySpecialSale({...args,saleType:iphone.saleType,saleDate:'2026-12-17',policyKey:iphone.key}).additionalAmount;
 const meta={ri:4,ci:0,specialPolicy:{policyId:iphone.key,replacementAmount:gross}};
 assert.equal(gross,100000);
 assert.equal(paid(meta,{home:true,points:2}).pay.specialReplacementPay,100000);
 for(const [home,points] of [[false,2],[true,1.99],[false,1.99]]){
  assert.equal(paid(meta,{home,points}).pay.specialReplacementPay,50000);
 }
 assert.equal(dayAfterSaleDeletion(paid(meta).day,{source_type:'mobile',sale_date:'2026-12-17',source_meta:meta}).specialReplacementPay,0);
});

test('December 22–26 exact model rates, youth deduction, no high-plan bonus, and date boundaries',()=>{
 const expected=[['S942-256/512',200000,200000],['S948-256/512',200000,150000],['F776-256',200000,150000],['F776-512',200000,200000],['F971-256',200000,150000],['F971-512',100000,0],['F976-256',200000,100000],['F976-512',200000,200000],['아이폰17',100000,0],['아이폰18류',150000,50000],['S741',120000,70000],['S937',300000,300000],['A176',50000,0]];
 for(const date of ['2026-12-22','2026-12-25','2026-12-26']){
  const policies=specialSalesForDate(date).filter(p=>!p.stock&&!p.distributionSupport);
  assert.equal(policies.length,23);
  assert.equal(new Set(policies.map(p=>p.key)).size,policies.length);
  assert.ok(!policies.some(p=>p.model==='S947-256/512'));
  for(const [model,mnp,change] of expected)for(const [saleType,amount] of [['MNP',mnp],['기기변경',change]]){
   const policy=policies.find(p=>p.model===model&&p.saleType===saleType);
   if(!amount){assert.equal(policy,undefined);continue;}
   assert.equal(policy.additionalAmount,amount);
   assert.equal(policy.includesNp,['S942-256/512','S948-256/512'].includes(model));
   assert.ok(!policy.conditionLabel.includes('5만 원 추가'));
   const args={policyKey:policy.key,saleDate:date,saleType,strategicPoints:2};
   for(const key of ['general_115','general_130','junior_85','general_85','junior_75','senior_47']){
    const eligible=model==='A176'||['general_115','general_130','junior_85'].includes(key);
    const want=eligible?Math.max(0,amount-(key==='junior_85'&&model!=='A176'?50000:0)):0;
    const result=calculateMonthlySpecialSale({...args,planDetail:{key,type:key.split('_')[0]}});
    assert.equal(result.eligible,eligible,`${date} ${model} ${saleType} ${key}`);
    assert.equal(result.additionalAmount,want);
    if(!eligible)continue;
    for(const [home,points,factor] of [[true,2,1],[false,2,.5],[true,1.99,.5],[false,1.99,.5]]){
     const meta={ri:saleType==='MNP'?1:4,ci:0,specialPolicy:{policyId:policy.key,replacementAmount:want}};
     const saved=paid(meta,{home,points});
     assert.equal(saved.pay.specialReplacementPay,want*factor);
     assert.equal(dayAfterSaleDeletion(saved.day,{source_type:'mobile',sale_date:date,source_meta:meta}).specialReplacementPay,0);
    }
   }
   for(const overrides of [{strategicPoints:1.99},{saleType:'010 신규'},{planDetail:null}]){
    assert.equal(calculateMonthlySpecialSale({...args,planDetail:{key:'general_115',type:'general'},...overrides}).eligible,false);
   }
  }
 }
 const before=specialSalesForDate('2026-12-21').find(p=>p.model==='S942-256/512'&&p.saleType==='기기변경');
 assert.equal(calculateMonthlySpecialSale({policyKey:before.key,saleDate:'2026-12-21',saleType:'기기변경',strategicPoints:2,planDetail:{key:'general_130',type:'general'}}).additionalAmount,150000);
 assert.equal(calculateMonthlySpecialSale({policyKey:before.key,saleDate:'2026-12-21',saleType:'기기변경',strategicPoints:2,planDetail:{key:'junior_85',type:'junior'}}).additionalAmount,100000);
 for(const date of ['2027-01-01','2027-01-02','2027-01-03']){
  assert.equal(specialSalesForDate(date).filter(p=>!p.stock&&!p.distributionSupport).length,0);
  assert.equal(calculateMonthlySpecialSale({policyKey:before.key,saleDate:date,saleType:'기기변경',strategicPoints:2,planDetail:{key:'general_130',type:'general'}})?.additionalAmount||0,0);
 }
 assert.ok(specialSalesForDate('2026-12-27').some(p=>p.stock));
});


test('December 27–31 new activation rates, youth deduction, no high-plan bonus, dates and pay',()=>{
 const expected=[['S942-256/512',200000,100000],['S948-256/512',200000,100000],['F776-256',200000,70000],['F776-512',200000,120000],['F971-256',200000,100000],['F971-512',100000,0],['F976-256',200000,70000],['F976-512',200000,150000],['아이폰17',100000,0],['아이폰18류',150000,30000],['S741',120000,70000],['S937',300000,300000],['A176',50000,0]];
 for(const date of ['2026-12-27','2026-12-31']){
  const policies=specialSalesForDate(date).filter(p=>!p.stock&&!p.distributionSupport);
  assert.equal(policies.length,23);
  assert.ok(!policies.some(p=>p.model==='S947-256/512'));
  for(const [model,mnp,change] of expected)for(const [saleType,amount] of [['MNP',mnp],['기기변경',change]]){
   const p=policies.find(x=>x.model===model&&x.saleType===saleType);
   if(!amount){assert.equal(p,undefined);continue;}
   assert.equal(p.additionalAmount,amount);
   assert.equal(p.endDate,'2026-12-31');
   const args={policyKey:p.key,saleDate:date,saleType,strategicPoints:2,ri:saleType==='MNP'?1:4};
   for(const key of ['general_115','general_130','junior_85','general_85','junior_75','senior_47']){
    const eligible=model==='A176'||['general_115','general_130','junior_85'].includes(key);
    const gross=eligible?Math.max(0,amount-(key==='junior_85'&&model!=='A176'?50000:0)):0;
    const result=calculateMonthlySpecialSale({...args,planDetail:{key,type:key.split('_')[0]}});
    assert.equal(result.eligible,eligible);assert.equal(result.additionalAmount,gross);
    if(eligible)for(const [home,points,factor] of [[true,2,1],[false,2,.5],[true,1.99,.5],[false,1.99,.5]]){
     const meta={ri:args.ri,ci:0,specialPolicy:{policyId:p.key,replacementAmount:gross}};
     const record=paid(meta,{home,points});
     assert.equal(record.pay.specialReplacementPay,gross*factor);
     assert.equal(dayAfterSaleDeletion(record.day,{source_type:'mobile',sale_date:date,source_meta:meta}).specialReplacementPay,0);
    }
   }
   assert.equal(calculateMonthlySpecialSale({...args,planDetail:{key:'general_115',type:'general'},strategicPoints:1.99}).eligible,false);
  }
 }
});
test('December 27 to January 2 distribution is exclusive support, general 115+, no C, normal fee',()=>{
 const models=['S942','S948','F971-256','F776-512','F976-512','S937'];
 for(const date of ['2026-12-27','2026-12-31','2027-01-01','2027-01-02']){
  const policies=specialSalesForDate(date).filter(p=>p.distributionSupport);
  assert.equal(policies.length,12);
  assert.deepEqual([...new Set(policies.map(p=>p.deviceModel))].sort(),[...models].sort());
  for(const p of policies){
   const args={policyKey:p.key,saleDate:date,saleType:p.saleType,ri:p.saleType==='MNP'?1:2,strategicPoints:2,planDetail:{key:'general_115',type:'general'}};
   const want=p.deviceModel==='S937'?400000:p.saleType==='MNP'?300000:250000;
   for(const key of ['general_115','general_130']){
    const result=calculateMonthlySpecialSale({...args,planDetail:{key,type:'general'}});
    assert.equal(result.eligible,true);assert.equal(result.customerDiscount,want);assert.equal(result.additionalAmount,0);
   }
   for(const overrides of [{planDetail:{key:'junior_85',type:'junior'}},{planDetail:{key:'general_105',type:'general'}},{strategicPoints:1.99},{saleType:'010 신규'},...(p.saleType==='기기변경'?[{ri:4},{ri:undefined}]:[])]){
    const result=calculateMonthlySpecialSale({...args,...overrides});
    assert.equal(result.eligible,false);assert.equal(result.customerDiscount,0);assert.equal(result.additionalAmount,0);
   }
   const meta={ri:args.ri,ci:0,vasKeys:['vasKyobo']};
   assert.deepEqual(paid({...meta,specialPolicy:{policyId:p.key,policyType:'additive',replacementAmount:0,customerDiscount:want}},{home:true}).pay,paid(meta,{home:true}).pay);
  }
 }
 for(const date of ['2026-12-26','2027-01-03'])assert.equal(specialSalesForDate(date).filter(p=>p.distributionSupport).length,0);
});
