import {NOVEMBER_SPECIAL_SALES,NOVEMBER_STOCK_SALES,calculateNovemberSale,novemberConfig,novemberBaseAdjustment} from './novemberPolicy.js';
import {getMobilePlan} from './mobilePlans.js';
export const DECEMBER_POLICY_VERSION='2026-12-v1';
export const DECEMBER_START='2026-12-01';
export const isDecemberPolicy=config=>config?.policyVersion===DECEMBER_POLICY_VERSION;
export const DECEMBER_BUNDLES=[['L335',200000],['X236',100000],['X236NP',150000],['L505',200000],['L345',130000],['L355',130000],['L715',200000],['AppleWatch',100000],['AppleWatch11_12',100000],['AppleWatchUltra3_4',100000],['iPadUIDA16',100000]].map(([model,rate])=>({key:`b_${model}_1201`,rate,label:`2ND · ${{AppleWatch:'애플워치 SE3 40/44mm',AppleWatch11_12:'애플워치 11~12',AppleWatchUltra3_4:'애플워치 울트라 3~4',iPadUIDA16:'아이패드 UIDA16',X236NP:'X236-NP',L505:'L505 클래식44mm · 자점재고1대 한정'}[model]||model}`}));
const convert=p=>({...p,key:p.key.replace(/^nov_/,'dec_'),startDate:DECEMBER_START,endDate:'2099-12-31',policyVersion:DECEMBER_POLICY_VERSION,december:true,conditionLabel:p.stock?p.conditionLabel:p.model==='A176'?'요금제 무관 · 전략2P · 홈 무성과 또는 월전략200%미만50%':'115군/청소년85군 · 전략2P · 홈 무성과 또는 월전략200%미만50%'});
const s937Policies = [
  { key: 'dec_s937_mnp', saleType: 'MNP', additionalAmount: 300000 },
  { key: 'dec_s937_change', saleType: '기기변경', additionalAmount: 200000 },
].map(policy => convert({ ...policy, model: 'S937', requiredStrategicPoints: 2 }));

const DECEMBER_REVISION_START = '2026-12-04';
const DECEMBER_SUPPORT_END = '2026-12-07';
const DECEMBER_PREVIOUS_END = '2026-12-03';
const s947Model = 'S947-256/512';
const s947Policies = [
  { key: 'dec1204_s947_mnp', saleType: 'MNP', additionalAmount: 140000 },
  { key: 'dec1204_s947_change', saleType: '기기변경', additionalAmount: 50000 },
].map(policy => ({
  ...convert({ ...policy, model: s947Model, requiredStrategicPoints: 2 }),
  startDate: DECEMBER_REVISION_START,
}));

export const DECEMBER_DISTRIBUTION_SUPPORT = ['S942', 'S948', 'S937', 'S947', 'F971'].flatMap(deviceModel =>
  ['MNP', '기기변경'].map((saleType, index) => ({
    key: `dec1204_support_${deviceModel.toLowerCase()}_${index}`,
    model: `유통망 지원금 · ${deviceModel}`,
    deviceModel,
    saleType,
    additionalAmount: 0,
    customerDiscount: deviceModel === 'S937' ? 400000 : 300000,
    distributionSupport: true,
    requiredStrategicPoints: 2,
    startDate: DECEMBER_REVISION_START,
    endDate: DECEMBER_SUPPORT_END,
    policyVersion: DECEMBER_POLICY_VERSION,
    december: true,
    conditionLabel: '115군 이상(청소년85 인정) · 전략P 2점 이상 유지',
  }))
);

export const DECEMBER_27_ACTIVATION_START = '2026-12-27';
export const DECEMBER_27_ACTIVATION_END = '2026-12-31';
export const DECEMBER_27_SUPPORT_END = '2027-01-02';
export const DECEMBER_27_DISTRIBUTION_SUPPORT = ['S942','S948','F971-256','F776-512','F976-512','S937'].flatMap(deviceModel =>
  ['MNP','기기변경'].map((saleType,index)=>({
    key:`dec1227_support_${deviceModel.toLowerCase().replaceAll('-','_')}_${index}`,
    model:`유통망 지원금 · ${deviceModel}`,
    deviceModel,saleType,additionalAmount:0,
    customerDiscount:deviceModel==='S937'?400000:saleType==='MNP'?300000:250000,
    distributionSupport:true,excludeChangeC:true,generalHighPlanOnly:true,
    requiredStrategicPoints:2,startDate:DECEMBER_27_ACTIVATION_START,endDate:DECEMBER_27_SUPPORT_END,
    policyVersion:DECEMBER_POLICY_VERSION,december:true,
    conditionLabel:'일반 115군 이상 · 전략P 2점 이상 유지 · 기변 C타겟 제외',
    retentionLabel:'유통망 입력 시 최초 개통 요금제 6개월 유지.',
  }))
);
const decemberStrategyBeforeDecember9 = [
  ...NOVEMBER_SPECIAL_SALES.filter(p=>p.endDate>=DECEMBER_START).map(convert).map(policy =>
    policy.model === s947Model ? { ...policy, endDate: DECEMBER_PREVIOUS_END } : policy
  ),
  ...s937Policies,
  ...s947Policies,
];
const DECEMBER_STRATEGY_START = '2026-12-09';
const DECEMBER_STRATEGY_PREVIOUS_END = '2026-12-08';
const decemberStrategyRateChanges = {
  'S942-256/512': { MNP: 140000, 기기변경: 0 },
  'S947-256/512': { 기기변경: 0 },
  'S948-256/512': { MNP: 200000, 기기변경: 100000 },
  'F776-256': { MNP: 200000 },
  'F776-512': { MNP: 200000, 기기변경: 100000 },
  'F971-256': { MNP: 200000, 기기변경: 100000 },
  'F976-256': { MNP: 200000 },
  'F976-512': { MNP: 200000, 기기변경: 150000 },
  S937: { 기기변경: 300000 },
};
const decemberStrategyRetentionLabel = '회선 183일 · 개통 요금제 및 전략P 2점 93일 유지. 유통망 입력 시 최초 개통 요금제 6개월 유지. 유지 조건 미충족 시 반환.';
const decemberStrategyFromDecember9 = decemberStrategyBeforeDecember9
  .filter(policy => policy.endDate >= DECEMBER_STRATEGY_START)
  .map(policy => ({
    ...policy,
    startDate: DECEMBER_STRATEGY_START,
    additionalAmount: decemberStrategyRateChanges[policy.model]?.[policy.saleType] ?? policy.additionalAmount,
    retentionLabel: decemberStrategyRetentionLabel,
  }))
  .filter(policy => policy.additionalAmount > 0);

const S942_MODEL = 'S942-256/512';
const S942_RESTART = '2026-12-10';
const s942FromDecember10 = decemberStrategyFromDecember9
  .filter(policy => policy.model === 'S948-256/512')
  .map(policy => ({
    ...policy,
    key: decemberStrategyBeforeDecember9.find(previous =>
      previous.model === S942_MODEL && previous.saleType === policy.saleType
    ).key,
    model: S942_MODEL,
    startDate: S942_RESTART,
  }));

const decemberStrategyThroughDecember16 = [
  ...decemberStrategyBeforeDecember9.map(policy => policy.endDate < DECEMBER_STRATEGY_START
    ? policy
    : { ...policy, endDate: DECEMBER_STRATEGY_PREVIOUS_END }),
  ...decemberStrategyFromDecember9.map(policy => policy.model === S942_MODEL
    ? { ...policy, endDate: '2026-12-09' }
    : policy),
  ...s942FromDecember10,
];

export const DECEMBER_HIGH_PLAN_START = '2026-12-17';
const highPlanBonusModels = new Set([
  S942_MODEL, s947Model, 'S948-256/512',
  'F776-256', 'F776-512', 'F971-256', 'F971-512', 'F976-256', 'F976-512',
  '아이폰17', '아이폰18류',
]);
const npModels = new Set([S942_MODEL, s947Model, 'S948-256/512']);
const withDecember17Terms = policy => ({
  ...policy,
  startDate: DECEMBER_HIGH_PLAN_START,
  includesNp: npModels.has(policy.model),
  highPlanBonus: 50000,
  conditionLabel: `${policy.conditionLabel} · 130군(125요금제 포함) 유치 시 5만 원 추가`,
});
const revisedModels = decemberStrategyThroughDecember16.filter(policy =>
  policy.endDate >= DECEMBER_HIGH_PLAN_START && highPlanBonusModels.has(policy.model)
);
const iphone18Mnp = revisedModels.find(policy => policy.model === '아이폰18류' && policy.saleType === 'MNP');

const decemberStrategyThroughDecember21 = [
  ...decemberStrategyThroughDecember16.map(policy => revisedModels.includes(policy)
    ? { ...policy, endDate: '2026-12-16' }
    : policy),
  ...revisedModels.map(withDecember17Terms),
  withDecember17Terms({
    ...iphone18Mnp,
    key: 'dec1217_iphone18_change',
    saleType: '기기변경',
    additionalAmount: 50000,
  }),
];
// Confirmed 12/22 notice: the high-plan bonus ends on 12/21. Do not
// reactivate the superseded policy after the explicitly bounded promotion.
export const DECEMBER_ACTIVATION_START = '2026-12-22';
export const DECEMBER_ACTIVATION_END = '2026-12-26';
const december22Rates = [
  ['S942-256/512', 200000, 200000], ['S948-256/512', 200000, 150000],
  ['F776-256', 200000, 150000], ['F776-512', 200000, 200000],
  ['F971-256', 200000, 150000], ['F971-512', 100000, 0],
  ['F976-256', 200000, 100000], ['F976-512', 200000, 200000],
  ['아이폰17', 100000, 0], ['아이폰18류', 150000, 50000],
  ['S741', 120000, 70000], ['S937', 300000, 300000], ['A176', 50000, 0],
];
const december22Policies = december22Rates.flatMap(([model, mnp, change]) =>
  [['MNP', mnp], ['기기변경', change]].filter(([, amount]) => amount > 0).map(([saleType, additionalAmount]) => {
    const previous = decemberStrategyThroughDecember21.find(policy =>
      policy.endDate >= DECEMBER_ACTIVATION_START && policy.model === model && policy.saleType === saleType
    );
    return {
      ...previous,
      additionalAmount,
      startDate: DECEMBER_ACTIVATION_START,
      endDate: DECEMBER_ACTIVATION_END,
      highPlanBonus: 0,
      juniorPlanDeduction: model === 'A176' ? 0 : 50000,
      includesNp: model === S942_MODEL || model === 'S948-256/512',
      conditionLabel: `${model === 'A176' ? '요금제 무관' : '115군 이상 · 청소년85군은 5만 원 감액'} · 전략2P · 홈 무성과 또는 월전략200%미만50%`,
      retentionLabel: decemberStrategyRetentionLabel,
    };
  })
);
// 12/27–31 is a fresh, bounded promotion; no January activation carryover.
const december27Rates = [
  ['S942-256/512',200000,100000],['S948-256/512',200000,100000],
  ['F776-256',200000,70000],['F776-512',200000,120000],
  ['F971-256',200000,100000],['F971-512',100000,0],
  ['F976-256',200000,70000],['F976-512',200000,150000],
  ['아이폰17',100000,0],['아이폰18류',150000,30000],
  ['S741',120000,70000],['S937',300000,300000],['A176',50000,0],
];
const december27Policies = december27Rates.flatMap(([model,mnp,change]) =>
  [['MNP',mnp],['기기변경',change]].filter(([,amount])=>amount>0).map(([saleType,additionalAmount])=>{
    const previous=december22Policies.find(p=>p.model===model&&p.saleType===saleType);
    return {...previous,additionalAmount,startDate:DECEMBER_27_ACTIVATION_START,endDate:DECEMBER_27_ACTIVATION_END};
  })
);
export const DECEMBER_SPECIAL_SALES = [
  ...decemberStrategyThroughDecember21.map(policy => policy.endDate >= DECEMBER_ACTIVATION_START
    ? { ...policy, endDate: '2026-12-21' }
    : policy),
  ...december22Policies,
  ...december27Policies,
];
export const DECEMBER_STOCK_SALES = NOVEMBER_STOCK_SALES.map(convert).map(policy =>
  policy.stockRule === 'kids' ? { ...policy, endDate: DECEMBER_PREVIOUS_END } : policy
);
export function calculateDecemberSale(args={},policy){
 const result=calculateNovemberSale(args,policy),plan=getMobilePlan(args.planDetail),level=Number(plan?.key.split('_')[1]||0);
 const planEligible=policy.stock?result.planEligible:!!plan&&(policy.generalHighPlanOnly?plan.type==='general'&&level>=115:policy.model==='A176'||plan.type==='general'&&level>=115||plan.type==='junior'&&level>=85);
 const targetEligible=!policy.excludeChangeC||policy.saleType!=='기기변경'||[2,3].includes(args.ri);
 const eligible=result.dateEligible&&result.typeEligible&&planEligible&&targetEligible&&result.insuranceEligible&&result.vasEligible&&result.pointEligible;
 const highPlanBonus=plan?.key==='general_130'?policy.highPlanBonus??0:0;
 const juniorPlanDeduction=plan?.key==='junior_85'?policy.juniorPlanDeduction??0:0;
 return {...result,planEligible,targetEligible,eligible,additionalAmount:eligible?Math.max(0,policy.additionalAmount+highPlanBonus-juniorPlanDeduction):0,
  ...(policy.distributionSupport ? { customerDiscount: eligible ? policy.customerDiscount : 0 } : {})};
}
export function decemberConfig(october={}){
 const november=novemberConfig(october);
 return {...november,policyVersion:DECEMBER_POLICY_VERSION,bundle2nd:[...DECEMBER_BUNDLES,...november.bundle2nd],
 vas:november.vas.map(v=>['vasKyobo','vasVcolorBundle'].includes(v.key)?{...v,rate:15000}:v),
 homeFlat:november.homeFlat.map(v=>v.key==='home1GBOnly'?{...v,rate:150000}:v),
 homeAddon:november.homeAddon.map(v=>v.key==='addMnp'?{...v,rate:200000}:v)};
}
export function decemberQuality({matrix=[],strategicPoints=0,homeNoPerformance=false,plan115Counts={general:0,high:0,known:0,missing:0}}={}){
 const count=row=>(row||[]).reduce((s,v)=>s+Number(v||0),0),hs=matrix.slice(0,5).reduce((s,row)=>s+count(row),0),sim=count(matrix[5]);
 const ratio=hs>0?Number(strategicPoints||0)/hs*100:sim>0?0:null,factor=homeNoPerformance?.5:1;
 const missing=Math.max(Number(plan115Counts.missing||0),Math.abs(hs-Number(plan115Counts.known||0)));
 const plan115Ratio=missing===0&&plan115Counts.general>0?plan115Counts.high/plan115Counts.general*100:null;
 const band=ratio===null?'not_applicable':ratio>=200?'bonus':'demerit';
 return {ratio,band,amount:band==='bonus'?hs*10000*factor:band==='demerit'?-(hs+sim)*20000:sim>0?-sim*20000:0,plan115Missing:missing,plan115Ratio,plan115GeneralCount:Number(plan115Counts.general||0),plan115HighCount:Number(plan115Counts.high||0),plan115Bonus:plan115Ratio>=70?Number(plan115Counts.high||0)*10000*factor:0};
}
export function employeeQualityDeduction(review){
 if(!review)return {amount:0,pending:true,items:[]};
 const n=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
 const items=[];let pending=false;
 for(const [rate,count,label] of [['aixio_rate','aixio_inactive_count','익시오 미활성화'],['uplus_login_rate','uplus_unlogged_count','U+ONE 미로그인']]){
  if(!n(review[rate])||!n(review[count])){pending=true;continue;}
  if(Number(review[rate])<90&&Number(review[count])>0)items.push({label,count:Number(review[count]),amount:Number(review[count])*30000});
 }
 return {amount:items.reduce((s,v)=>s+v.amount,0),pending,items};
}

export function mobileBaseAdjustmentForPolicy(meta,rate,config){return novemberBaseAdjustment(isDecemberPolicy(config)?{...meta,foreigner:false}:meta,rate);}
