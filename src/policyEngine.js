import {calculateDecemberGoodStart} from './decemberGoodStartPolicy.js';
import {mobileBaseAdjustmentForPolicy} from './decemberPolicy.js';
import {DECEMBER_POLICY_VERSION,isDecemberPolicy} from './decemberPolicy.js';
import {NOVEMBER_SECOND_HOME_PROMOTION,NOVEMBER_THIRD_HOME_PROMOTION,calculateNovemberHomeBonusFromOrders} from './novemberHomePolicy.js';
import {calculateNovemberMnpHomeBonusFromOrders} from './novemberMnpHomePolicy.js';
import {NOVEMBER_POLICY_VERSION,novemberBaseAdjustment} from './novemberPolicy.js';
import {october23HomeBonus} from './october23Policy.js';
import {OCTOBER9_START,OCTOBER9_END} from './october9Policy.js';
import {isOctober16Bundle,isAppleBundle,OCTOBER16_START,OCTOBER16_END} from './october16Policy.js';
import {calculateOctoberWeekendHomeBonus} from './octoberWeekendPolicy.js';
import { isSecondOnlyBundle, secondParentCi } from './secondParentPolicy.js';
import { summarizeStrategicProducts } from './strategicPoints.js';
import { calculateSeptember18WeekendHomeBonus, calculateSeptemberBundleSale } from './septemberPolicy.js';

export const SECOND_PERFORMANCE_POINT = 0.2;
export const INSURANCE_QUALITY_POINT = 0.8;
export const SECOND_ALLOWED_VAS_KEYS = Object.freeze(['vasPhonePass', 'vasSafePass']);
export const CURRENT_POLICY_VERSION = '2026-08-v1';

const countValues = (values = {}) => (Array.isArray(values) ? values : Object.values(values || {}))
  .reduce((sum, value) => sum + Number(value || 0), 0);

export function calculateSecondPolicy({ secondOnlyCount = 0, bundleCounts = {}, pointRate = SECOND_PERFORMANCE_POINT } = {}) {
  const standalone = Number(secondOnlyCount || 0);
  const bundled = countValues(bundleCounts);
  const totalCount = standalone + bundled;
  return {
    standalone,
    bundled,
    totalCount,
    activityCount: totalCount,
    performancePoints: Number((totalCount * Number(pointRate || 0)).toFixed(10)),
  };
}

export function calculateActivitySupport({
  monthsEmployed = 0,
  activityCount = 0,
  rate = 0,
  cap = 2300000,
} = {}) {
  const safeCap = Math.max(0, Number(cap || 0));
  if (Number(monthsEmployed || 0) < 6) return safeCap;
  return Math.min(Math.max(0, Number(rate || 0)) * Math.max(0, Number(activityCount || 0)), safeCap);
}

export function calculateFlatIncentive(counts = {}, table = []) {
  return (table || []).reduce((sum, item) => (
    sum + Number(counts?.[item?.key] || 0) * Number(item?.rate || 0)
  ), 0);
}

export function calculateMatrixIncentive(countMatrix = [], rateMatrix = []) {
  return (countMatrix || []).reduce((sum, row, rowIndex) => (
    sum + (row || []).reduce((rowSum, count, columnIndex) => (
      rowSum + Number(count || 0) * Number(rateMatrix?.[rowIndex]?.[columnIndex] || 0)
    ), 0)
  ), 0);
}

export function calculateSeptemberWeekendSimMnpBonus(eligibleCount = 0) {
  const count = Math.max(0, Number(eligibleCount || 0));
  const rate = count >= 5 ? 70000 : count >= 3 ? 50000 : count >= 2 ? 30000 : count >= 1 ? 20000 : 0;
  return { count, rate, amount: count * rate };
}

export function countSeptemberWeekendSimMnp(dailyDays = {}) {
  return ['11', '12', '13', '14'].reduce((sum, dayKey) => {
    const matrix = dailyDays?.[dayKey]?.matrix || [];
    return sum + (matrix[5] || [])
      .reduce((daySum, value) => daySum + Number(value || 0), 0);
  }, 0);
}

export function calculateMobileCommissionParts({
  matrix = [], matrixRates = [], specialMatrixOffset = 0,
  vasCounts = {}, vasRates = [], specialVasOffset = 0, bundleFreeVasOffset = 0,
  bundleCounts = {}, bundleRates = [], bundleFreeOffset = 0,
  penaltyFactor = 1,baseAdjustment=0,
} = {}) {
  const matrixTotal = calculateMatrixIncentive(matrix, matrixRates);
  const adjustedMatrixTotal = Math.max(0, matrixTotal + Number(baseAdjustment||0) - Number(specialMatrixOffset || 0));
  const rawVasPay = calculateFlatIncentive(vasCounts, vasRates);
  const vasPay = Math.max(0, rawVasPay - Number(specialVasOffset || 0) - Number(bundleFreeVasOffset || 0));
  const rawBundle2ndTotal = calculateFlatIncentive(bundleCounts, bundleRates);
  const bundle2ndTotal = Math.max(0, rawBundle2ndTotal - Number(bundleFreeOffset || 0));
  const factor = Math.max(0, Number(penaltyFactor ?? 1));
  const mobilePlanPay = adjustedMatrixTotal * factor;
  const bundle2ndPay = bundle2ndTotal * factor;
  return {
    matrixTotal, adjustedMatrixTotal, rawVasPay, vasPay,
    rawBundle2ndTotal, bundle2ndTotal, mobilePlanPay, bundle2ndPay,
    mobileMatrixPay: mobilePlanPay + bundle2ndPay,
  };
}

const rateMap = (items = []) => Object.fromEntries((items || []).map(item => [item?.key, Number(item?.rate || 0)]));
const positive = value => Math.max(0, Number(value || 0));

export function createPolicySnapshot({
  version = CURRENT_POLICY_VERSION,
  matrixRates = [], vasRates = [], bundleRates = [],
  secondPointRate = SECOND_PERFORMANCE_POINT,
  insurancePointRate = INSURANCE_QUALITY_POINT,
} = {}) {
  return {
    version,
    matrixRates: (matrixRates || []).map(row => (row || []).map(value => Number(value || 0))),
    vasRates: rateMap(vasRates),
    bundleRates: rateMap(bundleRates),
    secondPointRate: Number(secondPointRate || 0),
    insurancePointRate: Number(insurancePointRate || 0),
  };
}

export function resolveSalePolicySnapshot(sale = {}, currentPolicy = {}) {
  const frozen = sale?.source_meta?.policySnapshot || sale?.policySnapshot;
  return frozen ? structuredClone(frozen) : createPolicySnapshot(currentPolicy);
}

export function calculateMobileSale(sale = {}, currentPolicy = {}) {
  const meta = sale?.source_meta || sale?.meta || {};
  const policy = resolveSalePolicySnapshot(sale, currentPolicy);
  const rawMatrixRate = isSecondOnlyBundle(meta)?0:positive(policy.matrixRates?.[Number(meta.ri)]?.[Number(meta.ci)]);
  const matrixRate=rawMatrixRate+([NOVEMBER_POLICY_VERSION,DECEMBER_POLICY_VERSION].includes(policy.version)?mobileBaseAdjustmentForPolicy(meta,rawMatrixRate,{policyVersion:policy.version}):0);
  const directVasKeys = meta.vasKeys || [];
  const bundleKeys = meta.bundle2ndKeys || [];
  const bundleVasMap = meta.bundleVasMap || {};
  const bundleSaleTypeMap = meta.bundleSaleTypeMap || {};
  const directVasPay = (policy.version===DECEMBER_POLICY_VERSION&&!(Number.isInteger(meta.ri)&&meta.ri>=0&&meta.ri<=4)?[]:directVasKeys).reduce((sum, key) => sum + positive(policy.vasRates?.[key]), 0);
  const bundlePay = bundleKeys.reduce((sum, key) => {
    const rate=positive(policy.bundleRates?.[key]),saleType=bundleSaleTypeMap?.[key]||'normal';
    if(isSecondOnlyBundle(meta)||isOctober16Bundle(key)||key==='b_R825FA')return sum+calculateSeptemberBundleSale({rate,saleType,
      bundleKey:key,insuranceJoined:(isOctober16Bundle(key)||key==='b_R825FA')?(bundleVasMap[key]||[]).some(k=>['vasPhonePass','vasSafePass'].includes(k)):!(bundleVasMap[key]||[]).includes('vasNone'),parent115:secondParentCi(meta)===0,isAppleWatch:isAppleBundle(key)}).paid;
    return sum+(saleType==='free'?0:rate);
  }, 0);
  const bundleVasPay = bundleKeys.reduce((sum, bundleKey) => {
    if((isSecondOnlyBundle(meta)||isOctober16Bundle(bundleKey)||bundleKey==='b_R825FA')&&meta.bundleVasCommissionExcluded)return sum;
    if ((bundleSaleTypeMap?.[bundleKey] || 'normal') === 'free') return sum;
    return sum + (bundleVasMap?.[bundleKey] || [])
      .filter(key => SECOND_ALLOWED_VAS_KEYS.includes(key))
      .reduce((vasSum, key) => vasSum + positive(policy.vasRates?.[key]), 0);
  }, 0);
  const allVasKeys = [...directVasKeys, ...Object.values(bundleVasMap).flat()];
  const insuranceCount = allVasKeys.filter(key => key === 'vasPhonePass' || key === 'vasSafePass').length;
  const secondCount = bundleKeys.length + positive(meta.secondOnlyCount);
  const special = meta.specialPolicy || {};
  const freePhone = isIncentiveUnpaidPolicy(special);
  const additionalSpecialPay = special?.policyType === 'additive' || special?.policy_type === 'additive'
    ? positive(special?.replacementAmount ?? special?.replacement_amount)
    : 0;
  const requested = {
    plan: String(special.policyId||'').startsWith('stock_r825_')?Math.max(0,matrixRate-positive(special.normalMatrixFee)):matrixRate,
    vas: String(special.policyId||'').startsWith('stock_r825_')?Math.max(0,directVasPay+bundleVasPay-positive(special.normalVasFee)):directVasPay+bundleVasPay,
    insurance: 0,
    second: bundlePay,
    spot: positive(meta.approvedSpotIncentive) + additionalSpecialPay,
  };
  const specialOutcome = calculateFreePhoneSpecialOutcome({
    planIncentive: requested.plan,
    vasIncentive: requested.vas,
    insuranceIncentive: requested.insurance,
    secondIncentive: requested.second,
    approvedSpotIncentive: requested.spot,
    isFreePhoneSpecial: freePhone,
  });
  return {
    saleId: sale.id || null,
    policyVersion: policy.version || CURRENT_POLICY_VERSION,
    policySnapshot: policy,
    matrixRate,
    directVasPay,
    bundleVasPay,
    secondCount,
    performancePoints: Number((secondCount * positive(policy.secondPointRate)).toFixed(10)),
    insuranceCount,
    insurancePoints: Number((insuranceCount * positive(policy.insurancePointRate)).toFixed(10)),
    activityCount: (isSecondOnlyBundle(meta)?0:1) + secondCount,
    freePhone,
    paid: specialOutcome.paid,
    excluded: specialOutcome.excluded,
    total: specialOutcome.total,
  };
}

function isIncentiveUnpaidPolicy(policy = {}) {
  return policy?.policyType === 'incentive_unpaid' || policy?.policy_type === 'incentive_unpaid'
    || policy?.policyType === 'free_phone' || policy?.policy_type === 'free_phone'
    || policy?.policyTitle === '무료폰 특가' || policy?.title === '무료폰 특가';
}

// Settlement detail must match the additive/unpaid calculation used for payroll.
export function specialPolicyLedgerRows(special={},matrixRate=0){
  if(!special.policyId&&!special.policyType&&!special.policy_type)return [];
  const additive=(special.policyType||special.policy_type)==='additive',unpaid=isIncentiveUnpaidPolicy(special),rows=[];
  const note=special.policyTitle||'특가·지인판매';
  const stockWatch=String(special.policyId||'').startsWith('stock_r825_');
  if(!additive||stockWatch){
    if(matrixRate)rows.push({item:'특가 요금제 수수료 제외',amount:-Number(matrixRate),note});
    if(Number(special.normalVasFee||0))rows.push({item:'특가 VAS·보험 수수료 제외',amount:-Number(special.normalVasFee),note});
  }
  const amount=unpaid?0:Number(special.exceptionStatus==='approved'?special.exceptionApprovedAmount:special.replacementAmount||0);
  if(amount)rows.push({item:additive&&!stockWatch?'모델별 추가 인센티브':'특가 대체 인센티브',amount,note});
  return rows;
}

export function latestActiveSales(rows = []) {
  const latest = new Map();
  (rows || []).forEach((row, index) => {
    const key = String(row?.logical_sale_id || row?.id || `row-${index}`);
    const previous = latest.get(key);
    const revision = Number(row?.revision || 0);
    if (!previous || revision >= Number(previous?.revision || 0)) latest.set(key, row);
  });
  return [...latest.values()].filter(row => !row?.deleted && row?.status !== 'cancelled');
}

export function calculateMonthlySaleLedger({
  sales = [], currentPolicy = {}, monthsEmployed = 0, activityRate = 0,
  activityCap = 2300000, minimumGuarantee = 0, positionAllowance = 0,
  approvedMobileSpotPay = 0, extras = {},
} = {}) {
  const activeSales = latestActiveSales(sales);
  const saleResults = activeSales.map(sale => calculateMobileSale(sale, currentPolicy));
  const sums = saleResults.reduce((acc, result) => ({
    activityCount: acc.activityCount + result.activityCount,
    mobilePlanPay: acc.mobilePlanPay + result.paid.plan,
    vasPay: acc.vasPay + result.paid.vas + result.paid.insurance,
    bundle2ndPay: acc.bundle2ndPay + result.paid.second,
    spotPay: acc.spotPay + result.paid.spot,
    performancePoints: acc.performancePoints + result.performancePoints,
    insurancePoints: acc.insurancePoints + result.insurancePoints,
  }), { activityCount: 0, mobilePlanPay: 0, vasPay: 0, bundle2ndPay: 0, spotPay: 0, performancePoints: 0, insurancePoints: 0 });
  const tenurePay = calculateActivitySupport({ monthsEmployed, activityCount: sums.activityCount, rate: activityRate, cap: activityCap });
  const settlement = calculatePayrollSettlement({
    minimumGuarantee, tenurePay, mobilePlanPay: sums.mobilePlanPay,
    bundle2ndPay: sums.bundle2ndPay, vasPay: sums.vasPay,
    approvedMobileSpotPay: positive(approvedMobileSpotPay) + sums.spotPay,
    positionAllowance, extras,
  });
  return { activeSales, saleResults, ...sums, tenurePay, settlement, total: settlement.total };
}

export function calculatePayrollSettlement({
  minimumGuarantee = 0,
  tenurePay = 0,
  mobilePlanPay = 0,
  bundle2ndPay = 0,
  vasPay = 0,
  approvedMobileSpotPay = 0,
  specialReplacementPay = 0,
  strategicAdjustment = 0,
  positionAllowance = 0,
  extras = {},
} = {}) {
  const money = value => Math.max(0, Number(value || 0));
  const signedStrategicAdjustment = Number(strategicAdjustment || 0);
  const mobileGuaranteeBasis = Math.max(0, money(tenurePay) + money(mobilePlanPay) + money(bundle2ndPay)
    + money(vasPay) + money(approvedMobileSpotPay) + money(specialReplacementPay)
    + money(positionAllowance) + signedStrategicAdjustment);
  const safeMinimumGuarantee = money(minimumGuarantee);
  const guaranteedComponent = Math.max(safeMinimumGuarantee, mobileGuaranteeBasis);
  const normalizedExtras = Object.fromEntries(
    Object.entries(extras || {}).map(([key, value]) => [key, money(value)])
  );
  const postGuaranteeExtras = Object.values(normalizedExtras).reduce((sum, value) => sum + value, 0);
  const currentPerformanceAmount = mobileGuaranteeBasis + postGuaranteeExtras;
  const closingAmount = guaranteedComponent + postGuaranteeExtras;
  return {
    minimumGuarantee: safeMinimumGuarantee,
    strategicAdjustment: signedStrategicAdjustment,
    mobileGuaranteeBasis,
    guaranteedComponent,
    guaranteeTopUp: Math.max(0, safeMinimumGuarantee - mobileGuaranteeBasis),
    extras: normalizedExtras,
    postGuaranteeExtras,
    currentPerformanceAmount,
    closingAmount,
    total: closingAmount,
  };
}

const HOME_GRADE_THRESHOLDS = [1, 2, 3, 5, 7, 10];
const HOME_HOUSEHOLD_1G = [250000, 350000, 450000, 550000, 650000, 750000];
const HOME_SOHO_1G = [440000, 540000, 640000, 740000, 840000, 940000];
const HOME_SOHO_500 = [340000, 440000, 540000, 640000, 740000, 840000];
const DEFAULT_HOME_FLAT = [
  { key: 'home1GBOnly', rate: 200000 }, { key: 'home500Only', rate: 100000 },
  { key: 'home100Only', rate: 50000 }, { key: 'tvFree', rate: 100000 },
  { key: 'smartHome', rate: 100000 },
];
const DEFAULT_HOME_ADDON = [
  { key: 'addNewChange', rate: 100000 }, { key: 'addMnp', rate: 300000 },
  { key: 'addUsedMnp', rate: 200000 }, { key: 'addSetTop', rate: 50000 },
  { key: 'smartHomeSimul', rate: 50000 },
];

function homeGradeIndex(totalInternetCount) {
  let index = -1;
  HOME_GRADE_THRESHOLDS.forEach((minimum, i) => {
    if (Number(totalInternetCount || 0) >= minimum) index = i;
  });
  return index;
}

function homeTvGradeRate(totalInternetCount, networkType, speed) {
  const index = homeGradeIndex(totalInternetCount);
  if (index < 0) return 0;
  if (networkType === 'soho') {
    if (speed === '1g') return HOME_SOHO_1G[index];
    if (speed === '500') return HOME_SOHO_500[index];
    return 0;
  }
  if (speed === '1g') return HOME_HOUSEHOLD_1G[index];
  if (speed === '500') return HOME_HOUSEHOLD_1G[index] + 20000;
  return 0;
}

export function homeMainTvPlanAdjustment(networkType, mainTvPlan) {
  if (networkType === 'soho') return mainTvPlan === 'belowPremium' ? 200000 : 0;
  if (mainTvPlan === 'premium') return 100000;
  if (mainTvPlan === 'belowPremium') return 200000;
  return 0;
}

function homeSoloRate(speed) {
  if (speed === '1g') return 200000;
  if (speed === '500') return 100000;
  if (speed === '100') return 50000;
  return 0;
}

function homeSimulType(types) {
  if (types.has('simulUsedMnp')) return 'usedMnp';
  if (types.has('simulMnp')) return 'mnp';
  if (types.has('simulNewChange')) return 'newChange';
  return 'none';
}

export function enrichHomeOrdersForPolicy(orders=[],sales=[]){
  const metadata=new Map(sales.filter(s=>s.source_ref).map(s=>[String(s.source_ref),s.source_meta||{}]));
  return orders.map(o=>({...o,team_only:metadata.get(String(o.id))?.teamOnly??o.team_only??false,smart_home_kind:metadata.get(String(o.id))?.smartHomeKind??o.smart_home_kind??null,internet_plan:metadata.get(String(o.id))?.internetPlan??o.internet_plan??null,november_home_checks:metadata.get(String(o.id))?.novemberHomeChecks??o.november_home_checks??null}));
}

export function buildHomeBundlesFromOrders(orders = []) {
  const bundles = new Map();
  (orders || []).filter(order => order?.status === 'completed').forEach(order => {
    const date = String(order.source_work_date || order.actual_install_date || '').slice(0, 10);
    const customerId = String(order.customer_id || '');
    const customer = String(order.customer_name || '이름 없음');
    const key = `${date}|${customerId || customer}`;
    const bundle = bundles.get(key) || {
      key, date, customer, networkType: order.network_type || '',
      saleType: order.sale_type || 'normal', types: new Set(), orders: [],
    };
    bundle.networkType = bundle.networkType || order.network_type || '';
    bundle.saleType = bundle.saleType || order.sale_type || 'normal';
    bundle.types.add(order.product_type);
    bundle.orders.push(order);
    bundles.set(key, bundle);
  });
  return [...bundles.values()].map(bundle => {
    const speed = bundle.types.has('internet1g') ? '1g'
      : bundle.types.has('internet500') ? '500'
        : bundle.types.has('internet100') ? '100' : '';
    return {
      ...bundle, speed, hasInternet: Boolean(speed), hasTv: bundle.types.has('homeTv'),
      internetPlan: bundle.orders.find(order=>['internet500','internet1g','internet100'].includes(order.product_type))?.internet_plan||null,
      mainTvPlan: bundle.orders.find(order => order.product_type === 'homeTv')?.main_tv_plan || null,
      actualInstallDate: bundle.orders.find(order => order.actual_install_date)?.actual_install_date?.slice?.(0, 10) || '',
      simul: homeSimulType(bundle.types),
    };
  });
}

export function calculateSeptemberWeekendHomeBonus(bundles = []) {
  const september18=calculateSeptember18WeekendHomeBonus(bundles);
  const inHomeApplicationPeriod = bundle => bundle.date >= '2026-09-11' && bundle.date <= '2026-09-14';
  const inTvFreeApplicationPeriod = bundle => bundle.date >= '2026-09-04' && bundle.date <= '2026-09-07';
  const installedBy = (bundle, deadline) => Boolean(bundle.actualInstallDate) && bundle.actualInstallDate <= deadline;
  const homeGradeEligible = (bundles || []).filter(bundle =>
    inHomeApplicationPeriod(bundle)
    && bundle.hasInternet
    && ['500', '1g'].includes(bundle.speed)
    && bundle.hasTv
    && ((bundle.networkType === 'soho' && bundle.mainTvPlan === 'premium')
      || (bundle.networkType !== 'soho' && bundle.mainTvPlan === 'broadcastPass'))
    && installedBy(bundle, '2026-09-30')
    && bundle.saleType !== 'allinone'
  );
  const homePaidEligible = homeGradeEligible.filter(bundle => bundle.networkType !== 'soho');
  const homeRate = homeGradeEligible.length >= 3 ? 150000 : homeGradeEligible.length >= 1 ? 100000 : 0;
  const homeOneGigCount = homePaidEligible.filter(bundle => bundle.speed === '1g').length;
  const homeBaseBonus = homePaidEligible.length * homeRate;
  const homeOneGigBonus = homeOneGigCount * 50000;

  const eligibleTvFree = (bundles || []).filter(bundle =>
    inTvFreeApplicationPeriod(bundle)
    && bundle.types.has('tvFree')
    && installedBy(bundle, '2026-09-07')
    && bundle.saleType !== 'allinone'
  );
  const tvFreeRate = eligibleTvFree.length >= 5 ? 30000 : eligibleTvFree.length >= 3 ? 20000 : eligibleTvFree.length >= 1 ? 10000 : 0;
  return {
    homeCount: homeGradeEligible.length,
    homeGradeCount: homeGradeEligible.length,
    homePaidCount: homePaidEligible.length,
    homeRate,
    homeBaseBonus,
    homeOneGigCount,
    homeOneGigBonus,
    homeBonus: homeBaseBonus + homeOneGigBonus,
    tvFreeCount: eligibleTvFree.length,
    tvFreeRate,
    tvFreeBonus: eligibleTvFree.length * tvFreeRate,
    september18,
    total: homeBaseBonus + homeOneGigBonus + eligibleTvFree.length * tvFreeRate + september18.total,
  };
}

export function calculateHomePolicyFromOrders(orders = [], config = {}, {promotionOrders=orders,month}={}) {
  const policyMonth=month||String(orders.find(o=>o.status==='completed')?.actual_install_date||'').slice(0,7);
  const decemberGoodStart=calculateDecemberGoodStart(isDecemberPolicy(config)&&policyMonth==='2026-12'?promotionOrders:[]);
  const bundles = buildHomeBundlesFromOrders(orders);
  const novemberWeekend=calculateNovemberHomeBonusFromOrders(orders);
  const individualOrders=orders.filter(o=>!o.team_only);
  const novemberSecondWeekend=calculateNovemberHomeBonusFromOrders(individualOrders,NOVEMBER_SECOND_HOME_PROMOTION);
  const novemberThirdWeekend=calculateNovemberHomeBonusFromOrders(individualOrders,NOVEMBER_THIRD_HOME_PROMOTION);
  const novemberMnpHome=calculateNovemberMnpHomeBonusFromOrders(individualOrders,novemberThirdWeekend);
  const weekendPolicy = calculateSeptemberWeekendHomeBonus(bundles);
  const octoberWeekend=calculateOctoberWeekendHomeBonus(bundles);
  const october9Weekend=calculateOctoberWeekendHomeBonus(bundles,OCTOBER9_START,OCTOBER9_END);
  const october16Weekend=calculateOctoberWeekendHomeBonus(bundles,OCTOBER16_START,OCTOBER16_END);
  const october23Weekend=october23HomeBonus(bundles);
  const internetBundles = bundles.filter(bundle => bundle.hasInternet);
  const totalInternetCount = internetBundles.length;
  const gradeIndex = homeGradeIndex(totalInternetCount);
  const tierMin = gradeIndex >= 0 ? HOME_GRADE_THRESHOLDS[gradeIndex] : 0;
  let gradePay = 0, soloPay = 0, simulPay = 0, tvFreePay = 0;
  let smartHomePay = 0, smartHomeSimulPay = 0, subSetTopPay = 0;
  const details = [];
  const homeFlat = config.homeFlat || DEFAULT_HOME_FLAT;
  const homeAddon = config.homeAddon || DEFAULT_HOME_ADDON;
  const tvFreeRate = Number(homeFlat.find(item => item.key === 'tvFree')?.rate || 0);
  const smartHomeRate = Number(homeFlat.find(item => item.key === 'smartHome')?.rate || 0);
  const smartHomeSimulRate = Number(homeAddon.find(item => item.key === 'smartHomeSimul')?.rate || 0);
  const setTopRate = Number(homeAddon.find(item => item.key === 'addSetTop')?.rate || 0);

  const addAdditionalHomePay = bundle => {
    if (bundle.types.has('tvFree') && tvFreeRate) {
      tvFreePay += tvFreeRate;
      details.push({ date: bundle.date, customer: bundle.customer, type: '홈', item: 'TV프리(부)', amount: tvFreeRate, note: '부가 홈 수수료' });
    }
    if (bundle.types.has('smartHome') && smartHomeRate) {
      const lite=bundle.orders.some(o=>o.product_type==='smartHome'&&o.smart_home_kind==='lite');
      const amount=lite&&config.smartHomeLiteRate!=null?Number(config.smartHomeLiteRate):smartHomeRate;
      smartHomePay += amount;
      details.push({ date: bundle.date, customer: bundle.customer, type: '홈', item: lite?'홈캠 Lite':'스마트홈', amount, note: '부가 홈 수수료' });
    }
    if (bundle.types.has('smartHome') && bundle.simul !== 'none' && smartHomeSimulRate) {
      smartHomeSimulPay += smartHomeSimulRate;
      details.push({ date: bundle.date, customer: bundle.customer, type: '홈', item: '스마트홈 동시판매', amount: smartHomeSimulRate, note: '스마트홈 + HS 동시판매 추가 수수료' });
    }
    if (bundle.types.has('subSetTop') && setTopRate) {
      subSetTopPay += setTopRate;
      details.push({ date: bundle.date, customer: bundle.customer, type: '홈', item: '일반 부셋탑', amount: setTopRate, note: '부가 홈 수수료' });
    }
  };

  internetBundles.forEach(bundle => {
    const network = bundle.networkType === 'soho' ? 'soho' : 'household';
    const networkLabel = network === 'soho' ? '소호망' : '가정망';
    const speedLabel = bundle.speed === '1g' ? '1GB' : bundle.speed === '500' ? '500MB' : '100MB';
    if (bundle.saleType === 'allinone') {
      details.push({ date: bundle.date, customer: bundle.customer, type: '홈', item: '올인원 홈', amount: 0, note: `${networkLabel} · ${speedLabel} · 인센티브 0원 · 그레이드/성과 인정` });
      return;
    }
    if (bundle.hasTv) {
      const normalBase = homeTvGradeRate(totalInternetCount, network, bundle.speed);
      const adjustment = isDecemberPolicy(config)&&network==='household'&&bundle.mainTvPlan==='premium'?200000:homeMainTvPlanAdjustment(network,bundle.mainTvPlan);
      const base = Math.max(0, normalBase - adjustment);
      gradePay += base;
      details.push({ date: bundle.date, customer: bundle.customer, type: '홈', item: '인터넷+TV 그레이드 수수료', amount: base, note: `${networkLabel} · ${speedLabel} · 총 인터넷 ${totalInternetCount}건 (${tierMin}건 구간)${adjustment?` · 주 셋탑 요금제 -${adjustment.toLocaleString()}원`:''}` });
      let additional = 0, item = '';
      if (bundle.simul === 'newChange') { additional = 100000; item = '홈 + HS 신규/기변 동시판매'; }
      else if (bundle.simul === 'mnp') { additional = isDecemberPolicy(config)?200000:300000; item = '홈 + HS MNP 동시판매'; }
      else if (bundle.simul === 'usedMnp' && network === 'household') { additional = 200000; item = '홈 + 중고MNP 동시판매 (85군↑·선약)'; }
      if (additional) {
        simulPay += additional;
        details.push({ date: bundle.date, customer: bundle.customer, type: '홈', item, amount: additional, note: `인터넷+TV · ${networkLabel}` });
      }
    } else {
      const base = isDecemberPolicy(config)&&bundle.speed==='1g'?150000:homeSoloRate(bundle.speed);
      soloPay += base;
      details.push({ date: bundle.date, customer: bundle.customer, type: '홈', item: '인터넷 단독 수수료', amount: base, note: `${networkLabel} · ${speedLabel} · 그레이드 건수에는 포함` });
      if (!isDecemberPolicy(config)&&bundle.simul !== 'none') {
        simulPay += 50000;
        details.push({ date: bundle.date, customer: bundle.customer, type: '홈', item: '홈 단독 + HS 동시판매', amount: 50000, note: 'HS 가입유형 공통 +5만원' });
      }
    }
    addAdditionalHomePay(bundle);
  });

  bundles.filter(bundle => !bundle.hasInternet).forEach(bundle => {
    if (bundle.saleType === 'allinone') {
      details.push({ date: bundle.date, customer: bundle.customer, type: '홈', item: '올인원 홈', amount: 0, note: `${bundle.networkType === 'soho' ? '소호망' : '가정망'} · 인센티브 0원 · 성과 인정` });
      return;
    }
    addAdditionalHomePay(bundle);
  });

  const homeFlatPay = soloPay + tvFreePay + smartHomePay;
  if (weekendPolicy.homeBonus) details.push({ date: '2026-09-11~14', customer: '개인 누적', type: '한시정책', item: '9월 주말 홈 활성화', amount: weekendPolicy.homeBonus, note: `그레이드 ${weekendPolicy.homeGradeCount}건 · 가정망 지급 ${weekendPolicy.homePaidCount}건 × ${weekendPolicy.homeRate.toLocaleString()}원${weekendPolicy.homeOneGigCount ? ` · 1G ${weekendPolicy.homeOneGigCount}건 × 50,000원` : ''}` });
  if (weekendPolicy.tvFreeBonus) details.push({ date: '2026-09-04~07', customer: '개인 누적', type: '한시정책', item: '9월 주말 TV프리 활성화', amount: weekendPolicy.tvFreeBonus, note: `${weekendPolicy.tvFreeCount}건 × ${weekendPolicy.tvFreeRate.toLocaleString()}원` });
  weekendPolicy.september18.payouts.forEach(p=>details.push({...p,type:'한시정책',item:'9월 18~21일 주말 홈 활성화',note:`그레이드 ${weekendPolicy.september18.gradeCount}건 · 가정망 건당 ${weekendPolicy.september18.rate.toLocaleString()}원${p.amount>weekendPolicy.september18.rate?' · MNP 동시판매 +100,000원':''}`}));
  octoberWeekend.payouts.forEach(p=>details.push({...p,type:'한시정책',item:'10월 2~5일 주말 홈 추가 지급',note:`개인 ${octoberWeekend.count}건 · 건당 ${octoberWeekend.rate.toLocaleString()}원 (소호 포함)`}));
  october9Weekend.payouts.forEach(p=>details.push({...p,type:'한시정책',item:'10월 9~12일 주말 홈 추가 지급',note:`개인 ${october9Weekend.count}건 · 건당 ${october9Weekend.rate.toLocaleString()}원 (소호 포함)`}));
  october16Weekend.payouts.forEach(p=>details.push({...p,type:'한시정책',item:'10월 16~19일 주말 홈 추가 지급',note:`개인 ${october16Weekend.count}건 · 건당 ${october16Weekend.rate.toLocaleString()}원 (소호 포함)`}));
  october23Weekend.payouts.forEach(p=>details.push({...p,type:'한시정책',item:'10월 23~26일 홈·TV프리 추가 지급',note:'개인 누적 그레이드 · MNP 동시판매 +5만원'}));
  novemberWeekend.payouts.forEach(p=>details.push({...p,type:'한시정책',item:'11월 5~9일 개인 홈 활성화',note:'기간 내 인터넷+TV 청약·11월 설치·대상 요금제'}));
  novemberSecondWeekend.payouts.forEach(p=>details.push({...p,type:'한시정책',item:'11월 13~16일 개인 홈 활성화',note:'기간 내 인터넷+TV 청약·11월 설치·대상 요금제'}));
  novemberThirdWeekend.payouts.forEach(p=>details.push({...p,type:'한시정책',item:'11월 20~23일 개인 홈 활성화',note:'기간 내 인터넷+TV 청약·11월 설치·대상 요금제'}));
  novemberMnpHome.payouts.forEach(p=>details.push({...p,type:'한시정책',item:'11월 17~30일 HS MNP·홈 동시판매',note:'동시판매 입력 및 11월 설치 기준 가정산 · 실개통 최종 확인'}));
  decemberGoodStart.payouts.forEach(p=>details.push({...p,type:'한시정책',item:'12월 홈 굿스타트',note:'12/1~10 청약·12월 설치 완료 · 개인 달성구간 단가×전체 인정건 · TV 첫달 유지 최종 확인'}));
  const limitedPolicyPay = decemberGoodStart.total+novemberWeekend.total+novemberSecondWeekend.total+novemberThirdWeekend.total+novemberMnpHome.total+october23Weekend.total+weekendPolicy.total+octoberWeekend.total+october9Weekend.total+october16Weekend.total;
  const homeAddonPay = simulPay + smartHomeSimulPay + subSetTopPay + limitedPolicyPay;
  return {
    source: 'orders', totalInternetCount, tierMin, gradePay, soloPay, simulPay,
    tvFreePay, smartHomePay, smartHomeSimulPay, subSetTopPay,
    limitedPolicyPay, decemberGoodStart, novemberWeekend, novemberSecondWeekend, novemberThirdWeekend, novemberMnpHome, weekendPolicy, octoberWeekend, october9Weekend, october16Weekend, october23Weekend,
    homeFlatPay, homeAddonPay, total: gradePay + homeFlatPay + homeAddonPay, details,
  };
}

// 신규 홈 원본(home_orders)으로 계산된 완료 인터넷 건수가 있으면 이를 우선합니다.
// 구버전 월/일 집계만 있는 기록은 기존 homeBase 값을 그대로 사용합니다.
export function completedHomeCount(draft = {}) {
  if (draft?.homePolicy?.source === 'orders') {
    return Math.max(0, Number(draft.homePolicy.totalInternetCount || 0));
  }
  return Math.max(0,
    Number(draft?.homeBase?.homeOnly || 0)
    + Number(draft?.homeBase?.homeTv || 0)
  );
}

export function allowedSecondVas(items = []) {
  return (items || []).filter(item => SECOND_ALLOWED_VAS_KEYS.includes(item?.key));
}

export function summarizeVasQuality(sales = []) {
  return summarizeStrategicProducts(sales);
}

export function calculateFreePhoneSpecialOutcome({
  planIncentive = 0,
  vasIncentive = 0,
  insuranceIncentive = 0,
  secondIncentive = 0,
  approvedSpotIncentive = 0,
  isFreePhoneSpecial = false,
} = {}) {
  const requested = {
    plan: Math.max(0, Number(planIncentive || 0)),
    vas: Math.max(0, Number(vasIncentive || 0)),
    insurance: Math.max(0, Number(insuranceIncentive || 0)),
    second: Math.max(0, Number(secondIncentive || 0)),
    spot: Math.max(0, Number(approvedSpotIncentive || 0)),
  };
  const paid = isFreePhoneSpecial
    ? { ...requested, plan: 0, vas: 0, insurance: 0 }
    : requested;
  return {
    requested,
    paid,
    excluded: {
      plan: requested.plan - paid.plan,
      vas: requested.vas - paid.vas,
      insurance: requested.insurance - paid.insurance,
    },
    total: Object.values(paid).reduce((sum, value) => sum + value, 0),
    countsAsPerformance: true,
    countsAsActivitySupport: true,
  };
}

export function summarizeHomeStatuses(orders = [], month) {
  const monthRows = (orders || []).filter(order => {
    const completed = order?.status === 'completed';
    const dateMonth = String((completed && order?.actual_install_date) || order?.source_work_date || order?.actual_install_date || '').slice(0, 7);
    return dateMonth === month && order?.status !== 'cancelled';
  });
  const bundleKey = row => {
    const completed = row?.status === 'completed';
    const date = String((completed && row?.actual_install_date) || row?.source_work_date || row?.actual_install_date || '').slice(0, 10);
    return `${date}|${row?.customer_id || row?.customer_name || row?.id}`;
  };
  const uniqueCount = rows => new Set(rows.map(bundleKey)).size;
  const completedRows = monthRows.filter(row => row?.status === 'completed');
  const pendingRows = monthRows.filter(row => row?.status === 'pending');
  return {
    rows: monthRows,
    completedRows,
    pendingRows,
    completedCount: uniqueCount(completedRows),
    pendingCount: uniqueCount(pendingRows),
    totalCount: uniqueCount(monthRows),
  };
}
