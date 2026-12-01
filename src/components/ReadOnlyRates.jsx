import React from 'react';
import Section from './Section';
import {MATRIX_ROW_DEFS,MATRIX_COLS,won} from '../uiDefinitions';
import {SEPTEMBER_MATRIX_COLUMNS} from '../septemberPolicy';
import {isConfirmedMonthlyPolicy} from '../policyCalendar';
export default function ReadOnlyRates({config,month}){
 const labels=Object.fromEntries([...(config.mobilePointItems||[]),...(config.kpiItems||[])].map(x=>[x.key,x.label]));
 const rows=(title,items,format,defaultOpen=false)=><Section key={title} title={title} defaultOpen={defaultOpen}><dl className="divide-y divide-gray-100">{items.map((item,i)=><div key={item.key||i} className="flex justify-between gap-4 px-4 py-3 text-xs"><dt className="min-w-0 break-words">{item.label||item.grade||`${item.min}건 이상`}</dt><dd className="shrink-0 font-semibold text-right">{format(item)}</dd></div>)}</dl></Section>;
 const moneyTables=[['성과등급 보너스','grades','bonus'],['홈 그레이드 (누적건수별)','homeTiers','rate'],['홈 단독 / TV프리 / 스마트홈','homeFlat','rate'],['동시판매 수수료','homeAddon','rate'],['인터넷 재약정','renew','rate'],['VAS','vas','rate'],['2ND 번들','bundle2nd','rate'],['소노','sono','rate'],['중고MNP 결합','mnpBundle','rate'],['고객등록 구간 보너스','custRegTiers','bonus'],['맞춤제안 구간 보너스','tailoredTiers','bonus']];
 const columns=isConfirmedMonthlyPolicy(month)?SEPTEMBER_MATRIX_COLUMNS:MATRIX_COLS;
 return <section aria-label="확정 지급기준 조회" className="max-w-3xl space-y-4">
  <div className="rounded-xl border border-brand-100 bg-brand-50 p-4 text-sm"><b>{month} 확정 지급기준 · 조회 전용</b><p className="text-xs mt-2 text-gray-600">현재 월의 확정 기준을 표시합니다. 구간별 예외와 한시 정책은 정책 히스토리에서 함께 확인하세요.</p></div>
  {rows('모바일 실적 항목',config.mobilePointItems||[],v=>`${v.point}P${v.countsTenure!==false?' · 근속 포함':''}`,true)}
  {rows('생산성 항목',config.kpiItems||[],v=>`${v.point}P`)}
  {rows('직급별 최저 보장금액',Object.entries(config.basePay||{}).map(([label,rate])=>({label,rate})),v=>won(v.rate),true)}
  {rows('직급별 직책수당',Object.entries(config.positionAllowance||{}).map(([label,rate])=>({label,rate})),v=>won(v.rate))}
  {rows('영업 활동 지원 정책',config.tenure||[],v=>v.key==='under6'?won(config.tenureCap):`${won(v.rate)}/건`,true)}
  <p className="text-xs px-4">활동지원 MAX {won(config.tenureCap)} · 활동시간 미충족 차감 {won(config.basePenalty)}</p>
  {moneyTables.map(([title,key,field])=>rows(title,config[key]||[],v=>`${key==='grades'?`${v.min}P↑ · `:''}${won(v[field])}`))}
  <Section title="요금제 유치 수수료"><div className="overflow-x-auto p-3"><table className="text-xs"><thead><tr><th className="p-2 text-left">가입구분</th>{columns.map(c=><th key={c} className="p-2 whitespace-nowrap">{c}</th>)}</tr></thead><tbody>{MATRIX_ROW_DEFS.map((r,ri)=><tr key={r.label} className="border-t"><th className="p-2 text-left whitespace-nowrap font-normal">{r.label}</th>{(config.matrix?.[ri]||[]).map((v,ci)=><td key={ci} className="p-2 text-right whitespace-nowrap">{won(v)}</td>)}</tr>)}</tbody></table></div></Section>
  <Section title="집계 연결 기준"><div className="p-4 space-y-2 text-xs">{(config.categoryMap||[]).map((r,i)=><p key={i}>{MATRIX_ROW_DEFS[i]?.label} · 성과 {labels[r.mobilePointKey]||'열별 기준'} · 생산성 {labels[r.kpiKey]||'해당 없음'}</p>)}<p>기변 열별 성과: {(config.gibyeonColumnMap||[]).map(k=>labels[k]||k).join(' / ')}</p></div></Section>
 </section>;
}
