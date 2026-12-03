import test from 'node:test';import assert from 'node:assert/strict';
import {policiesForSaleType,secondParentWithPlan,secondSaleTypeChoices} from '../src/inputChoices.js';
import {expenseCategoryOptions,SALES_EXPENSE_CATEGORIES} from '../src/salesExpenseCategories.js';
import {specialSalesForDate} from '../src/octoberPolicy.js';
import {legacyQualityRates,withStoreQualityRates} from '../src/employeeQualityRates.js';
import {simulateManagerPay,simulationFieldsForMonth} from '../src/managerSimulation.js';
test('only policies for the chosen sale type, including custom unconstrained legacy policies',()=>{
 const ps=specialSalesForDate('2026-12-01');assert.equal(policiesForSaleType(ps,null).length,0);
 for(const [ri,count] of [[0,1],[1,17],[2,12],[3,12],[4,12],[5,0],[6,0],[7,2]])assert.equal(policiesForSaleType(ps,ri).length,count);
 assert.equal(policiesForSaleType([{key:'custom'}],5).length,1);
});
test('real parent plan derives commission column; missing plan cannot retain a stale115 classification',()=>{
 const parent={model:'galaxy_s',date:'2026-11-15',customerName:'C',ci:0};
 for(const [type,key,ci] of [['general','general_115',0],['general','general_85',2],['junior','junior_85',1],['senior','senior_47',4]]){const p=secondParentWithPlan(parent,{type,key});assert.equal(p.ci,ci);assert.equal(p.model,parent.model);assert.equal(p.planDetail.key,key);}
 assert.equal(secondParentWithPlan(parent,null).ci,null);assert.equal(parent.ci,0);
});
test('one-option normal bundle is fixed while R825FA and historic discount/free alternatives remain',()=>{
 assert.deepEqual(secondSaleTypeChoices('b_L335_1201','2026-12-01',true),[['normal','일반판매']]);
 assert.deepEqual(secondSaleTypeChoices('b_R825FA','2026-12-01',true),[['normal','일반판매'],['discount','무료판매']]);
 assert.deepEqual(secondSaleTypeChoices('b_AppleWatch','2026-10-01',true),[['normal','일반판매'],['discount','할인판매']]);
 assert.deepEqual(secondSaleTypeChoices('b_L335','2026-08-01',false),[['normal','일반판매'],['free','무료판매']]);
});
test('cost choices match across forms and retain nonstandard stored categories',()=>{
 assert.deepEqual(SALES_EXPENSE_CATEGORIES,['오퍼','케이스','고객 사은품','판촉','기타']);assert.deepEqual(expenseCategoryOptions('케이스'),SALES_EXPENSE_CATEGORIES);
 assert.deepEqual(expenseCategoryOptions('이전 분류'),[...SALES_EXPENSE_CATEGORIES,'이전 분류']);
});
test('store rate overrides stale employee percentages, null stays unknown and legacy conflicts are not guessed',()=>{
 const r={month:'2026-12',user_id:'u',store_name:'A',aixio_rate:80,uplus_login_rate:85,aixio_inactive_count:2};
 const v=withStoreQualityRates(r,[{month:'2026-12',store_name:'A',aixio_rate:90,uplus_login_rate:null}]);assert.equal(v.aixio_rate,90);assert.equal(v.uplus_login_rate,null);assert.equal(v.aixio_inactive_count,2);assert.equal(r.aixio_rate,80);
 assert.deepEqual(legacyQualityRates([r,{...r,aixio_rate:81}],'A'),{aixio_rate:'',uplus_login_rate:85});
 assert.equal(withStoreQualityRates(r,[{month:'2027-01',store_name:'A',aixio_rate:90}]),r);
});
test('December no longer requires unused HS MNP field; November still uses it and amount remains3925000',()=>{
 const v={hs:105,simMnpCount:0,secondCount:0,home:11,tvFree:8,smartHome:5,strategicRatio:200,tailoredCount:80,managerScore:95,bundledSecondCount:0,strategyModelCount:0,subTvHousehold:6,householdHomeRatio:12,uplusOneLoginRate:90,aixioRate:90,tailTagCount:0,strongNegativeCount:0,complaintCount:0,unkindCount:0,npsScore:97,auditScore:105,leveling:'4',privacy:'no',basePay:4000000};
 assert.equal(simulateManagerPay(v,'삼미',{month:'2026-12'}).result.finalAmount,3925000);
 assert.equal(simulationFieldsForMonth('2026-12').some(([key])=>key==='hsMnpCount'),false);assert.equal(simulationFieldsForMonth('2026-11').some(([key])=>key==='hsMnpCount'),true);
});
