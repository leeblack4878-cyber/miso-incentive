export const QUALITY_RATE_FIELDS=[['aixio_rate','매장 익시오 활성화율 (%)'],['uplus_login_rate','매장 U+ONE 로그인 비중 (%)']];
export const QUALITY_COUNT_FIELDS=[['aixio_inactive_count','직원 익시오 미활성화 건수'],['uplus_unlogged_count','직원 U+ONE 미로그인 건수']];
export function withStoreQualityRates(review,rates=[]){
 if(!review)return review;
 const rate=rates.find(r=>r.month===review.month&&r.store_name===review.store_name);
 return rate?{...review,aixio_rate:rate.aixio_rate,uplus_login_rate:rate.uplus_login_rate}:review;
}
// Legacy values are offered for review only when they agree, never silently written as a store rule.
export function legacyQualityRates(records,store){
 const rows=records.filter(r=>r.store_name===store),result={};
 for(const [key] of QUALITY_RATE_FIELDS){const values=[...new Set(rows.map(r=>r[key]).filter(v=>v!==null&&v!==undefined).map(Number))];result[key]=values.length===1?values[0]:'';}
 return result;
}
