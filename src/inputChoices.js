import {septemberMobileSaleType} from './septemberPolicy.js';
import {getMobilePlan,mobilePlanCommissionColumn} from './mobilePlans.js';
import {isOctober16Date} from './october16Policy.js';
export function policiesForSaleType(policies=[],ri){
 if(!Number.isInteger(ri))return [];
 return policies.filter(p=>(!p.saleType||p.saleType===septemberMobileSaleType(ri))&&!(p.excludeChangeC&&ri===4));
}
export function secondParentWithPlan(parent,value){
 return {...parent,planDetail:value,ci:getMobilePlan(value)?mobilePlanCommissionColumn(value,1):null};
}
export function secondSaleTypeChoices(key,date,confirmed){
 if(isOctober16Date(date)&&!(key==='b_R825FA'&&date>='2026-10-21'))return [['normal','일반판매']];
 if(key==='b_R825FA')return [['normal','일반판매'],['discount','무료판매']];
 return confirmed?[['normal','일반판매'],['discount','할인판매']]:[['normal','일반판매'],['free','무료판매']];
}

export function searchParentSales(rows=[],query='',selectedId=''){
 const q=query.trim().toLocaleLowerCase();
 return rows.filter(r=>r.id===selectedId||!q||String(r.customers?.customer_name||'').toLocaleLowerCase().includes(q)).slice().sort((a,b)=>String(b.sale_date).localeCompare(String(a.sale_date))||String(a.id).localeCompare(String(b.id)));
}
