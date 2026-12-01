import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateDecemberManagerIncentive as calc,DECEMBER_MANAGER_GOALS,decemberManagerGoals} from '../src/decemberManagerPolicy.js';
import {managerCalculatorForMonth,managerGoalsForMonth} from '../src/managerPolicyVersion.js';
import {applyApprovedNovemberGoals} from '../src/companyGoals.js';
import {simulateManagerPay,managerSimulationSnapshot} from '../src/managerSimulation.js';
const base={actual:{hs:100,home:12,tvFree:10,smartHome:10},targets:{hs:100,home:12,tvFree:10,smartHome:10},strategicRatio:200,householdHomeRatio:12,uplusOneLoginRate:90,aixioRate:90,subTvSmartRatio:20};
const deduction=(r,key)=>r.deductions.find(d=>d.key===key)?.amount||0;
test('December image has all 13 exact goals, November Sammi remains prorated',()=>{
 const expected=[[105,11,135,8,5],[65,7,83,5,3],[95,10,122,8,4],[55,6,70,5,2],[65,7,83,6,3],[55,6,70,5,2],[105,11,135,8,5],[65,7,83,5,3],[45,5,58,3,2],[140,14,179,10,6],[25,3,32,2,1],[40,4,51,3,2],[40,4,51,3,2]];
 const stores=['삼미','삼미2','상록','대야','주민','장곡','거모','월곶','성포','산본','법조','은계','본오'];
 assert.equal(DECEMBER_MANAGER_GOALS.length,13);
 stores.forEach((store,i)=>{const g=decemberManagerGoals(store);assert.deepEqual([g.hs,g.home,g.productivity,g.tvFree,g.smartHome],expected[i]);});
 assert.equal(managerGoalsForMonth('삼미','2026-11').hs,88);assert.equal(managerGoalsForMonth('삼미','2026-12').hs,105);
 assert.equal(applyApprovedNovemberGoals('삼미','2026-12',{hs:999}).hs,105);
 assert.equal(applyApprovedNovemberGoals('삼미','2026-10',{hs:999}).hs,999);
});
test('200% threshold halves HS, excellence and all quality; home/free/smart unchanged; MNP award removed',()=>{
 const args={...base,managerScore:95,bundledSecondCount:2,strategyModelCount:3,hsMnpCount:80};
 const full=calc(args),half=calc({...args,strategicRatio:199.99});
 assert.equal(full.metrics[0].amount,2500000);assert.equal(half.metrics[0].amount,1250000);
 assert.equal(full.bonusTotal,790000);assert.equal(half.bonusTotal,395000);
 for(let i=1;i<4;i++)assert.equal(half.metrics[i].amount,full.metrics[i].amount);
 assert.equal(full.bonuses.some(b=>b.key==='mnp'),false);
 assert.equal(calc({...base,householdHomeRatio:11.99}).bonuses.find(b=>b.key==='homeRatio').amount,0);
 assert.equal(managerCalculatorForMonth('2026-11')({...base,hsMnpCount:80}).bonuses.find(b=>b.key==='mnp').amount,2400000);
});
test('all 90/100/120/150 unit rates and owned/consignment upsell gates',()=>{
 for(const [count,expected] of [[89,[0,0,0,0]],[90,[10000,30000,10000,10000]],[100,[25000,40000,20000,20000]],[120,[35000,50000,30000,30000]],[150,[60000,70000,40000,40000]]]){
 const r=calc({...base,actual:{hs:count,home:count,tvFree:count,smartHome:count},targets:{hs:100,home:100,tvFree:100,smartHome:100},tailoredCount:80});assert.deepEqual(r.metrics.map(x=>x.rate),expected);
 }
 for(const [storeType,need] of [['owned',40],['consignment',80]]){const args={...base,simMnpCount:40,secondCount:20,storeType};assert.equal(calc({...args,tailoredCount:need-1}).metrics[0].rate,35000);const r=calc({...args,tailoredCount:need});assert.equal(r.recognizedHs,150);assert.equal(r.metrics[0].amount,6000000);}
});
test('tail-tag denominator uses all HS+SIM+2ND; 2/4/5% boundaries; no prior company exemptions',()=>{
 for(const [tags,rate] of [[1,100000],[2,200000],[3,200000],[4,300000],[5,400000]]){const r=calc({...base,actual:{...base.actual,hs:70},simMnpCount:10,secondCount:20,tailTagCount:tags,companyTailTagCount:0});assert.equal(r.mobileVolume,100);assert.equal(r.tailTagRatio,tags);assert.equal(r.tailTagRate,rate);assert.equal(deduction(r,'tailTag'),tags*rate);}
 const unknown=calc({...base,actual:{},tailTagCount:1});assert.deepEqual(unknown.pending,['꼬리표 모수 확인 필요']);
});
test('home is one band; login/AX/aixio/NPS/audit penalties exact, company exemptions removed',()=>{
 for(const [ratio,amount] of [[5.99,600000],[6,400000],[7.99,400000],[8,0]])assert.equal(deduction(calc({...base,homeRatio:ratio}),'homeRatio'),amount);
 const r=calc({...base,uplusOneLoginRate:89.99,aixioRate:89.99,levelBelow4:true,subTvSmartRatio:9.99,npsScore:80,auditScore:104,strongNegativeCount:1,complaintCount:1,unkindCount:1,companyAixioRate:100,companyNpsScore:100});
 assert.equal(r.deductionTotal,2930000);assert.equal(deduction(r,'nps'),500000);
 assert.equal(calc({...base,noExperienceRate:100}).deductionTotal,0);
});
test('AA cap, company100 exception, deputy50 and privacy zero',()=>{
 const args={...base,managerScore:95,bundledSecondCount:2,strategyModelCount:3,tailTagCount:1};const r=calc(args);
 assert.equal(calc({...args,closing:true,impactRate:.96,deputy:true}).finalAmount,Math.round(r.beforeImpact*.96*.5));
 assert.equal(calc({...args,closing:true,impactRate:1.2}).finalAmount,r.beforeImpact);
 assert.equal(calc({...args,closing:true,impactRate:.96,companyAaScore:100}).finalAmount,r.beforeImpact);
 assert.equal(calc({...args,privacyViolation:true}).finalAmount,0);
});
test('December simulator resolves correct targets, requires new inputs, snapshot month isolates old policy',()=>{
 const v={hs:105,simMnpCount:0,secondCount:0,home:11,tvFree:8,smartHome:5,strategicRatio:200,tailoredCount:80,managerScore:95,bundledSecondCount:0,hsMnpCount:0,strategyModelCount:0,subTvHousehold:6,householdHomeRatio:12,uplusOneLoginRate:90,aixioRate:90,tailTagCount:0,strongNegativeCount:0,complaintCount:0,unkindCount:0,npsScore:97,auditScore:105,leveling:'4',privacy:'no',basePay:4000000};
 const r=simulateManagerPay(v,'삼미',{month:'2026-12'});assert.ok(r.result);assert.equal(r.result.metrics[0].target,105);assert.equal(r.result.finalAmount,3925000);assert.equal(r.total,7925000);
 assert.equal(simulateManagerPay({...v,uplusOneLoginRate:''},'삼미',{month:'2026-12'}).result,null);
 assert.equal(managerSimulationSnapshot(v,r,'삼미','2026-12').version,'2026-12-v1');
});
