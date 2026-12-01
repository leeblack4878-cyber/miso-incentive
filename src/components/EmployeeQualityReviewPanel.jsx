import React,{useEffect,useState,useRef} from 'react';
import {supabase} from '../supabase';
import {employeeQualityDeduction} from '../decemberPolicy';
import {QUALITY_RATE_FIELDS,QUALITY_COUNT_FIELDS,withStoreQualityRates,legacyQualityRates} from '../employeeQualityRates';
import {won} from '../uiDefinitions';
import {friendlyError} from '../errorMessages';
export default function EmployeeQualityReviewPanel({month,employees=[]}){
 const scope=useRef(month);scope.current=month;const sequence=useRef(0);
 const [store,setStore]=useState(''),[userId,setUserId]=useState(''),[records,setRecords]=useState([]),[rates,setRates]=useState([]);
 const [rateForm,setRateForm]=useState({}),[form,setForm]=useState({}),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[failed,setFailed]=useState(false),[message,setMessage]=useState('');
 const load=async()=>{
  const seq=++sequence.current;setLoading(true);
  try{
   const [r,s]=await Promise.all([supabase.from('employee_quality_reviews').select('*').eq('month',month),supabase.from('store_employee_quality_rates').select('*').eq('month',month)]);
   if(scope.current!==month||seq!==sequence.current)return;
   if(r.error||s.error)throw r.error||s.error;
   setRecords(r.data||[]);setRates(s.data||[]);setFailed(false);
  }catch(error){if(scope.current===month&&seq===sequence.current){setMessage(friendlyError(error));setFailed(true);}}
  finally{if(scope.current===month&&seq===sequence.current)setLoading(false);}
 };
 useEffect(()=>{setStore('');setUserId('');setRecords([]);setRates([]);setForm({});setRateForm({});setMessage('');load();},[month]);
 const recordStore=e=>records.find(r=>r.user_id===e.id)?.store_name||e.branch;
 const stores=[...new Set([...employees.filter(e=>e.active!==false).map(recordStore),...records.map(r=>r.store_name)].filter(Boolean))];
 const storedRate=rates.find(r=>r.month===month&&r.store_name===store);
 const chooseStore=value=>{setStore(value);setUserId('');setForm({});setRateForm(rates.find(r=>r.store_name===value)||legacyQualityRates(records,value));setMessage('');};
 const saveRates=async()=>{
  if(!store||busy||loading||failed)return;
  const input=Object.fromEntries(QUALITY_RATE_FIELDS.map(([key])=>[key,rateForm[key]===''||rateForm[key]==null?null:Number(rateForm[key])]));
  if(Object.values(input).some(v=>v!==null&&(!Number.isFinite(v)||v<0||v>100)))return setMessage('비율은 0~100으로 입력해주세요.');
  setBusy(true);setMessage('');
  try{
   const {data,error}=await supabase.rpc('save_store_employee_quality_rates',{p_month:month,p_store_name:store,p_aixio_rate:input.aixio_rate,p_uplus_login_rate:input.uplus_login_rate,p_expected_updated_at:storedRate?.updated_at||null});
   if(error||!data)throw error||new Error('매장 비율 저장 결과를 확인하지 못했습니다.');
   if(scope.current!==month)return;
   setRateForm(data);await load();window.dispatchEvent(new Event('quality-review-changed'));setMessage('매장 비율을 저장하고 같은 매장 직원에게 적용했습니다.');
  }catch(error){if(scope.current===month)setMessage(friendlyError(error));}finally{setBusy(false);}
 };
 const saveCounts=async()=>{
  if(!userId||!storedRate||busy||loading||failed)return;
  const input=Object.fromEntries(QUALITY_COUNT_FIELDS.map(([key])=>[key,form[key]===''||form[key]==null?null:Number(form[key])]));
  if(Object.values(input).some(v=>v!==null&&(!Number.isSafeInteger(v)||v<0)))return setMessage('건수는 0 이상의 정수로 입력해주세요.');
  setBusy(true);setMessage('');const previous=records.find(r=>r.user_id===userId);
  const payload={...input,month,user_id:userId,store_name:store,aixio_rate:storedRate.aixio_rate,uplus_login_rate:storedRate.uplus_login_rate};
  try{
   const q=previous?supabase.from('employee_quality_reviews').update(payload).eq('month',month).eq('user_id',userId).eq('updated_at',previous.updated_at):supabase.from('employee_quality_reviews').insert(payload);
   const {data,error}=await q.select().single();if(error||!data)throw error||new Error('다른 곳에서 변경됐습니다. 다시 열어 확인해주세요.');
   if(scope.current!==month)return;
   await load();window.dispatchEvent(new Event('quality-review-changed'));setMessage('직원별 정책 차감을 저장했습니다.');
  }catch(error){if(scope.current===month)setMessage(friendlyError(error));}finally{setBusy(false);}
 };
 const result=employeeQualityDeduction(withStoreQualityRates({...form,month,store_name:store},rates));
 const inputField=(key,label,source,setter,rate)=><label key={key} className="text-xs">{label}<input aria-label={label} type="number" min="0" max={rate?100:undefined} step={rate?'any':1} disabled={busy||loading||failed} value={source[key]??''} onChange={e=>setter(v=>({...v,[key]:e.target.value}))} className="mt-1 block w-full border rounded-lg p-2"/></label>;
 return <section className="bg-white rounded-xl border p-4 space-y-3" aria-label="직원 활성화·로그인 정책 차감"><h3 className="text-sm font-bold">직원 활성화·로그인 정책 차감</h3>
  <p className="text-xs text-gray-500">{month} · 매장 비율은 매장당 한 번 저장하고, 직원별 미이행 건수만 입력합니다. 각 비율이 90% 미만이면 해당 직원 건당 30,000원씩 차감합니다. 같은 건에 모두 해당하면 각각 차감합니다. 빈칸은 확인 대기입니다.</p>
  <select aria-label="정책 차감 매장" value={store} disabled={busy||loading||failed} onChange={e=>chooseStore(e.target.value)} className="w-full border rounded-lg p-2 text-sm"><option value="">매장 선택</option>{stores.map(s=><option key={s}>{s}</option>)}</select>
  {store&&<><div className="rounded-xl bg-gray-50 p-3 space-y-3"><h4 className="text-xs font-bold">매장 공통 비율</h4><div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{QUALITY_RATE_FIELDS.map(([key,label])=>inputField(key,label,rateForm,setRateForm,true))}</div>
   {!storedRate&&<p className="text-xs text-amber-700">기존 직원 기록의 일치하는 비율만 불러옵니다. 비율을 확인한 뒤 매장 공통 기준으로 저장해주세요.</p>}
   <button type="button" disabled={busy||loading||failed} onClick={saveRates} className="w-full rounded-xl bg-brand-600 text-white p-3 text-sm font-bold">매장 비율 저장·직원별 적용</button></div>
   <select aria-label="정책 차감 직원" value={userId} disabled={busy||loading||failed} onChange={e=>{setUserId(e.target.value);setForm(records.find(r=>r.user_id===e.target.value)||{});setMessage('');}} className="w-full border rounded-lg p-2 text-sm"><option value="">직원 선택</option>{employees.filter(e=>e.active!==false&&recordStore(e)===store).map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select>
   {userId&&<><div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{QUALITY_COUNT_FIELDS.map(([key,label])=>inputField(key,label,form,setForm,false))}</div><p className="text-sm font-bold">확인된 정책 차감 {won(result.amount)} {result.pending?'· 일부 확인 대기':''}</p>
    {!storedRate&&<p className="text-xs text-amber-700">먼저 매장 공통 비율을 저장해주세요.</p>}
    <button type="button" onClick={saveCounts} disabled={!storedRate||busy||loading||failed} className="w-full bg-brand-600 text-white rounded-xl p-3 text-sm font-bold">{busy?'저장 중':'정책 차감 저장'}</button></>}
  </>}
  {loading&&<p className="text-xs text-gray-500">확인값을 불러오는 중…</p>}{message&&<p role="status" className="text-xs text-brand-700">{message}</p>}
 </section>;
}
