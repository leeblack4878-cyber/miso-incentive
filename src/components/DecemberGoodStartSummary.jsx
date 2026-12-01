import React from 'react';
const won=value=>`${Number(value||0).toLocaleString()}원`;
export default function DecemberGoodStartSummary({result}){
 return <section aria-label="12월 홈 굿스타트" className="rounded-xl border border-brand-100 bg-brand-50 p-3 my-2 text-xs space-y-1">
  <h3 className="font-bold text-brand-800">12월 홈 굿스타트</h3>
  <p className="leading-relaxed text-gray-600">12/1~10 청약 · 12월 설치 완료 · 안심 보상 500MB↑+TV(가정망 방송패스·소호 프리미엄). 개인 1/2/3/4건 이상 달성 시 전체 건당 5/10/15/20만원.</p>
  <p className="font-semibold text-brand-800">인정 {result?.count||0}건 · 건당 {won(result?.rate)} · 추가 {won(result?.total)}</p>
  {result?.pendingCount>0&&<p className="text-amber-800">확인 대기 {result.pendingCount}건 · {[...new Set(result.pending.map(r=>r.reason))].join(' / ')}</p>}
  <p className="text-gray-500">홈 수수료 합계에 포함 · TV 첫달 유지 등 실제 이행은 최종 정산 시 확인</p>
 </section>;
}
