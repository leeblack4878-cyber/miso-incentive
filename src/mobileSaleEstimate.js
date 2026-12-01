import {mobileBaseAdjustmentForPolicy} from './decemberPolicy.js';
import {DECEMBER_POLICY_VERSION,isDecemberPolicy} from './decemberPolicy.js';
import {NOVEMBER_POLICY_VERSION,novemberBaseAdjustment,novemberStockBundlePay} from './novemberPolicy.js';
import {getMobilePlan} from './mobilePlans.js';
import {isOctober16Bundle,isAppleBundle} from './october16Policy.js';
import { isSecondOnlyBundle, secondParentCi } from './secondParentPolicy.js';
import { OCTOBER_POLICY_VERSION } from './octoberPolicy.js';
import {chuseokSalePay} from './chuseokPolicy.js';
import { summarizeStrategicProducts } from './strategicPoints.js';
import { calculateSeptemberBundleSale } from './septemberPolicy.js';
import { dayAfterSaleDeletion } from './saleMutations.js';

export function changeStrategicMetric(metric, meta, direction, month = metric?.month) {
  if (!metric) return null;
  const part = summarizeStrategicProducts([{source_meta:meta,sale_date:meta.saleDate||month}]);
  const plan115Counts=Object.fromEntries(['general','high','known','missing'].map(key=>[key,Math.max(0,Number(metric.plan115Counts?.[key]||0)+direction*Number(part.plan115Counts?.[key]||0))]));
  const w=metric.novemberWeekendMobile,partW=part.novemberWeekendMobile;
  const weekend=w?{...w,...Object.fromEntries(['points','hsCount','bundleCount','pendingCount'].map(k=>[k,Math.max(0,Number(w[k]||0)+direction*Number(partW?.[k]||0))])),counts:Object.fromEntries(['general','strategy','bundle'].map(k=>[k,Math.max(0,Number(w.counts?.[k]||0)+direction*Number(partW?.counts?.[k]||0))]))}:undefined;
  const nonHsVasCounts={...metric.nonHsVasCounts};
  for(const key of Object.keys(part.nonHsVasCounts||{}))nonHsVasCounts[key]=Math.max(0,Number(nonHsVasCounts[key]||0)+direction*Number(part.nonHsVasCounts[key]));
  return {...metric,nonHsVasCounts,nonHsVasAlreadyOffset:Math.max(0,Number(metric.nonHsVasAlreadyOffset||0)+direction*Number(part.nonHsVasAlreadyOffset||0)),novemberWeekendMobile:weekend,...Object.fromEntries(['strategicPointsWithoutDaemyung','daemyungCount','october23SimCount'].map(key =>
    [key, Math.max(0, Number((Number(metric[key]||0)+direction*Number(part[key]||0)).toFixed(10)))])),plan115Counts};
}

export function mobileSaleOffsets(meta, config, september) {
  let bundleOffset=0, vasOffset=0;
  for(const key of meta.bundle2ndKeys||[]) {
    const rate=Number(config.bundle2nd?.find(x=>x.key===key)?.rate||0);
    const type=meta.bundleSaleTypeMap?.[key]||'normal';
    if(september) bundleOffset+=calculateSeptemberBundleSale({rate,saleType:type,
      bundleKey:key,insuranceJoined:(isOctober16Bundle(key)||key==='b_R825FA')?(meta.bundleVasMap?.[key]||[]).some(k=>['vasPhonePass','vasSafePass'].includes(k)):!(meta.bundleVasMap?.[key]||[]).includes('vasNone'),
      parent115:Number(secondParentCi(meta))===0,isAppleWatch:isAppleBundle(key)}).offset;
    else if(type==='free') bundleOffset+=rate;
    else continue;
    if(!meta.bundleVasCommissionExcluded) for(const vas of meta.bundleVasMap?.[key]||[])
      vasOffset+=Number(config.vas?.find(x=>x.key===vas)?.rate||0);
  }
  return {bundleOffset,vasOffset};
}

// Shared sale estimate: monthly context determines the applicable band.
// Grade bonuses and other monthly threshold payouts belong only in payroll.
// Existing sales are removed first, so list and unchanged edit have the same basis.
export function estimateMobileSale({meta,existingSale,dayKey,dailyDays,draft,strategicMetric,
  month,config,employee,september,legacyConversion}, {normalizeDay,applyDailyToDraft,computePay}) {
  if(meta.teamOnly)return {incentive:0,rows:[],points:0,productivity:0};
  if(september&&!strategicMetric)return null;
  if(!Number.isInteger(meta.ri)||!Number.isInteger(meta.ci))return null;
  let base=normalizeDay(dailyDays[dayKey]);
  let beforeMetric=strategicMetric;
  if(existingSale&&!existingSale.source_meta?.teamOnly){
    base=dayAfterSaleDeletion(base,existingSale,mobileSaleOffsets(existingSale.source_meta,config,september));
    beforeMetric=changeStrategicMetric(strategicMetric,{...existingSale.source_meta,saleDate:existingSale.sale_date||existingSale.source_meta?.saleDate||`${month}-${dayKey}`},-1,month);
  } else if(legacyConversion?.kind==='mobile') {
    base=structuredClone(base);
    base.matrix[legacyConversion.ri][legacyConversion.ci]=Math.max(0,Number(base.matrix[legacyConversion.ri][legacyConversion.ci]||0)-1);
  }
  const next=structuredClone(base);
  const add=(obj,key,value=1)=>{obj[key]=Number(obj[key]||0)+value;};
  if(!isSecondOnlyBundle(meta))add(next.matrix[meta.ri],meta.ci);
  for(const key of meta.vasKeys||[])if(key!=='vasNone')add(next.groups.vas,key);
  if(!meta.bundleVasCommissionExcluded)for(const key of Object.values(meta.bundleVasMap||{}).flat())if(key!=='vasNone')add(next.groups.vas,key);
  for(const key of meta.bundle2ndKeys||[])add(next.groups.bundle2nd,key);
  if(meta.usedMnpBundle)add(next.groups.mnpBundle,'usedMnpBundle');
  const offsets=mobileSaleOffsets(meta,config,september),sp=meta.specialPolicy||{};
  const replacement=Number(sp.exceptionStatus==='approved'?sp.exceptionApprovedAmount:sp.exceptionStatus==='pending'?0:sp.replacementAmount||0);
  add(next,'bundleFreeOffset',offsets.bundleOffset);add(next,'bundleFreeVasOffset',offsets.vasOffset);
  add(next,'specialMatrixOffset',Number(sp.normalMatrixFee||0));add(next,'specialVasOffset',Number(sp.normalVasFee||0));
  add(next,'specialReplacementPay',replacement);
  if([NOVEMBER_POLICY_VERSION,DECEMBER_POLICY_VERSION].includes(config.policyVersion)){add(next,'mobileBaseAdjustment',mobileBaseAdjustmentForPolicy(meta,config.matrix?.[meta.ri]?.[meta.ci]||0,config));add(next,'novemberStockPay',sp.homePenaltyExempt?replacement:0);add(next,'novemberStockBundlePay',novemberStockBundlePay(meta));}
  const calculate=(day,metric)=>computePay(applyDailyToDraft(draft,{...dailyDays,[dayKey]:day},month,config.categoryMap,config.gibyeonColumnMap),employee?.position||'사원',employee?.hireDate,month,config,0,metric);
  const before=calculate(base,beforeMetric),after=calculate(next,changeStrategicMetric(beforeMetric,meta,1,month));
  const delta=key=>Number(after[key]||0)-Number(before[key]||0);
  // Apply the current monthly band only to this sale; never attribute a
  // monthly threshold payout (or repricing of other sales) to this customer.
  const hs = meta.ri >= 0 && meta.ri <= 4 ? 1 : 0;
  const october=[OCTOBER_POLICY_VERSION,NOVEMBER_POLICY_VERSION,DECEMBER_POLICY_VERSION].includes(config.policyVersion);
  const factor=october&&after.homeNoPerformance?.5:1;
  const strategyPerSale = after.strategicAdjustmentBand === 'bonus' ? hs*10000*factor
    : after.strategicAdjustmentBand === 'demerit' ? -(hs+(october?(meta.ri===5?1:0):(meta.usedMnpBundle?1:0)))*(isDecemberPolicy(config)?20000:10000) : 0;
  const rows=[];const line=(label,value)=>{if(value)rows.push([label,value]);};
  line('영업활동 지원금',delta('tenurePay'));
  line('요금제',delta('matrixTotal')+([NOVEMBER_POLICY_VERSION,DECEMBER_POLICY_VERSION].includes(config.policyVersion)?mobileBaseAdjustmentForPolicy(meta,config.matrix?.[meta.ri]?.[meta.ci]||0,config):0));line('VAS·보험',delta('rawVasPay'));line('2ND 기본금액',delta('rawBundle2ndTotal'));
  line('홈 실적 기준 예상 조정',delta('mobilePlanPay')-delta('adjustedMatrixTotal')+delta('bundle2ndPay')-delta('bundle2ndTotal'));
  line('전략포인트 비중 · 해당 판매',strategyPerSale);
  line('HS 개통 외 VAS 수수료 제외',-delta('nonHsVasDeduction'));
  line('중고 MNP 결합',delta('mnpBundlePay'));
  line('2ND 할인·조건 미충족 제외',-offsets.bundleOffset-offsets.vasOffset);
  line('인센미지급 특가 제외',-Number(sp.normalMatrixFee||0)-Number(sp.normalVasFee||0));
  line('특가·지인 추가',replacement*(sp.homePenaltyExempt?1:isDecemberPolicy(config)&&(after.homeNoPerformance||after.strategicRatio<200)?.5:factor));
  line('115군 비중 · 해당 판매',october&&hs&&getMobilePlan(meta.planDetail)?.type==='general'&&['general_115','general_130'].includes(meta.planDetail?.key)&&after.plan115Ratio>=70?10000*factor:0);
  line('주말 SIM MNP · 해당 판매',meta.ri===5&&meta.simMnpPolicyEligible&&`${month}-${dayKey}`>='2026-10-23'&&`${month}-${dayKey}`<='2026-10-26'?after.october23SimPolicy?.rate||0:0);
  line('추석 판매 활성화',chuseokSalePay(draft.chuseokPolicy,{month,dayKey,meta,existingSale}));
  const incentive=rows.reduce((sum,[,value])=>sum+value,0);
  return {incentive,rows,points:delta('totalPoints'),productivity:delta('kpiScore'),beforeRatio:before.strategicRatio,afterRatio:after.strategicRatio};
}
