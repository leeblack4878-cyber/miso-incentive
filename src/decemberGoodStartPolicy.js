export const DECEMBER_GOOD_START={id:'2026-12-good-start',start:'2026-12-01',end:'2026-12-10',installEnd:'2026-12-31'};
export const inDecemberGoodStart=date=>String(date)>=DECEMBER_GOOD_START.start&&String(date)<=DECEMBER_GOOD_START.end;
const dateOnly=value=>String(value||'').slice(0,10);
const validDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(`${value}T00:00:00Z`))&&new Date(`${value}T00:00:00Z`).toISOString().slice(0,10)===value;
export const decemberGoodStartRate=count=>Math.min(4,Math.max(0,Number(count)||0))*50000;
export function calculateDecemberGoodStart(orders=[]){
 const unique=new Map(),conflicts=new Set(),groups=new Map(),pending=[],eligible=[];
 for(const row of orders){
  if(!row?.id)continue;
  const id=String(row.id),old=unique.get(id);
  if(old&&JSON.stringify(old)!==JSON.stringify(row))conflicts.add(id);
  unique.set(id,row);
 }
 for(const row of unique.values()){
  if(row.team_only||row.deleted||['cancelled','deleted'].includes(row.status)||!['internet500','internet1g','homeTv'].includes(row.product_type))continue;
  const date=dateOnly(row.source_work_date);
  if(!validDate(date)){if(dateOnly(row.actual_install_date).startsWith('2026-12'))pending.push({id:row.id,reason:'청약일 확인 필요'});continue;}
  if(!inDecemberGoodStart(date))continue;
  if(!row.user_id||!row.customer_id){pending.push({id:row.id,reason:'직원·고객 원본 연결 확인 필요'});continue;}
  const key=JSON.stringify([row.user_id,row.customer_id,date]);
  const group=groups.get(key)||[];group.push(row);groups.set(key,group);
 }
 for(const [key,rows] of groups){
  const internet=rows.filter(r=>['internet500','internet1g'].includes(r.product_type)),tv=rows.filter(r=>r.product_type==='homeTv');
  if(internet.length!==1||tv.length!==1||rows.some(r=>conflicts.has(String(r.id)))){pending.push({key,reason:'인터넷·메인 TV 묶음 또는 중복 원본 확인 필요'});continue;}
  const i=internet[0],t=tv[0],date=dateOnly(i.source_work_date);
  if(rows.some(r=>r.status!=='completed')){pending.push({key,reason:'설치 완료 대기'});continue;}
  const installs=rows.map(r=>dateOnly(r.actual_install_date));
  if(installs.some(d=>!validDate(d))){pending.push({key,reason:'설치일 확인 필요'});continue;}
  if(installs.some(d=>d<date||d>DECEMBER_GOOD_START.installEnd))continue;
  if(!['household','soho'].includes(i.network_type)||t.network_type!==i.network_type){pending.push({key,reason:'인터넷·TV 망 구분 확인 필요'});continue;}
  if(i.internet_plan!=='premiumSafe'){
   if(!i.internet_plan)pending.push({key,reason:'프리미엄 안심 보상 인터넷 요금제 확인 필요'});
   continue;
  }
  if(!t.main_tv_plan){pending.push({key,reason:'TV 요금제 확인 필요'});continue;}
  if(t.main_tv_plan!==(i.network_type==='soho'?'premium':'broadcastPass'))continue;
  eligible.push({key,userId:i.user_id,date,customer:i.customer_name||'이름 없음'});
 }
 const counts=new Map();for(const row of eligible)counts.set(row.userId,(counts.get(row.userId)||0)+1);
 const payouts=eligible.map(row=>({...row,rate:decemberGoodStartRate(counts.get(row.userId)),amount:decemberGoodStartRate(counts.get(row.userId))}));
 return {policyId:DECEMBER_GOOD_START.id,count:eligible.length,rate:counts.size<=1?decemberGoodStartRate(eligible.length):null,total:payouts.reduce((s,r)=>s+r.amount,0),payouts,pending,pendingCount:pending.length};
}
