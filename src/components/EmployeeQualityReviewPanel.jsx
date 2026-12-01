import React,{useEffect,useState,useRef} from 'react';
import {supabase} from '../supabase';
import {employeeQualityDeduction} from '../decemberPolicy';
import {won} from '../uiDefinitions';
import {friendlyError} from '../errorMessages';
const fields=[['aixio_rate','매장 익시오 활성화율 (%)'],['aixio_inactive_count','직원 익시오 미활성화 건수'],['uplus_login_rate','매장 U+ONE 로그인 비중 (%)'],['uplus_unlogged_count','직원 U+ONE 미로그인 건수']];
export default function EmployeeQualityReviewPanel({month,employees=[]}){
 const scope=useRef(month);scope.current=month;const sequence=useRef(0);
 const [userId,setUserId]=useState(''),[records,setRecords]=useState([]),[form,setForm]=useState({}),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const load=async()=>{const seq=++sequence.current;const {data,error}=await supabase.from('employee_quality_reviews').select('*').eq('month',month);if(scope.current!==month||seq!==sequence.current)return;if(error){setMessage(friendlyError(error));return;}setRecords(data||[]);};
 useEffect(()=>{setRecords([]);setUserId('');setForm({});setMessage('');load();},[month]);
 useEffect(()=>{setForm(records.find(r=>r.user_id===userId)||{});},[userId,records]);
 const save=async()=>{
  if(!userId||busy)return;
  const input=Object.fromEntries(fields.map(([key])=>[key,form[key]===''||form[key]==null?null:Number(form[key])]));
  if(fields.some(([key])=>input[key]!==null&&(!Number.isFinite(input[key])||input[key]<0||(key.endsWith('_rate')?input[key]>100:!Number.isSafeInteger(input[key])))))return setMessage('비율은 0~100, 건수는 0 이상의 정수로 입력해주세요.');
  setBusy(true);setMessage('');
  const previous=records.find(r=>r.user_id===userId),payload={...input,month,user_id:userId,store_name:previous?.store_name||employees.find(e=>e.id===userId)?.branch};
  try{
   const q=previous?supabase.from('employee_quality_reviews').update(payload).eq('month',month).eq('user_id',userId).eq('updated_at',previous.updated_at):supabase.from('employee_quality_reviews').insert(payload);
   const {data,error}=await q.select().single();if(error||!data)throw error||new Error('다른 곳에서 변경됐습니다. 다시 열어 확인해주세요.');
   await load();window.dispatchEvent(new Event('quality-review-changed'));setMessage('직원별 정책 차감을 저장했습니다.');
  }catch(error){setMessage(friendlyError(error));}finally{setBusy(false);}
 };
 const result=employeeQualityDeduction(form);
 return <section className="bg-white rounded-xl border p-4 space-y-3" aria-label="직원 활성화·로그인 정책 차감"><h3 className="text-sm font-bold">직원 활성화·로그인 정책 차감</h3><p className="text-xs text-gray-500">{month} · 매장 비율이 각각 90% 미만이면 해당 직원의 미활성화·미로그인 건당 30,000원씩 차감합니다. 같은 판매건에 모두 해당하면 각각 차감합니다. 회사 확인값만 입력하며 빈칸은 확인 대기입니다.</p>
 <select aria-label="정책 차감 직원" value={userId} disabled={busy} onChange={e=>{setUserId(e.target.value);setForm(records.find(r=>r.user_id===e.target.value)||{});}} className="w-full border rounded-lg p-2 text-sm"><option value="">직원 선택</option>{employees.filter(e=>e.active!==false).map(e=><option key={e.id} value={e.id}>{e.name} · {e.branch}</option>)}</select>
 {userId&&<><div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{fields.map(([key,label])=><label key={key} className="text-xs">{label}<input aria-label={label} type="number" min="0" max={key.endsWith('_rate')?100:undefined} step={key.endsWith('_rate')?'any':1} value={form[key]??''} onChange={e=>setForm(v=>({...v,[key]:e.target.value}))} className="mt-1 block w-full border rounded-lg p-2"/></label>)}</div><p className="text-sm font-bold">확인된 정책 차감 {won(result.amount)} {result.pending?'· 일부 확인 대기':''}</p><button type="button" onClick={save} disabled={busy} className="w-full bg-brand-600 text-white rounded-xl p-3 text-sm font-bold">{busy?'저장 중':'정책 차감 저장'}</button></>}
 {message&&<p role="status" className="text-xs text-brand-700">{message}</p>}</section>;
}
