import {test,expect} from '@playwright/test';
for(const width of [320,390])test(`${width}px December manager shows current goals and new policy fields`,async({page})=>{
 await page.setViewportSize({width,height:844});
 await page.route('https://placeholder.supabase.co/**',route=>route.fulfill({json:route.request().url().includes('store_goals')?[]:null}));
 await page.goto('/tests/ui/evaluation.html?manager&payroll&suspended=1&month=2026-12');
 await page.getByRole('button',{name:'본인 급여 가계산기',exact:true}).click();
 await expect(page.getByText('목표 HS 105 · 홈 11 · 생산성 135 · 프리 8 · 스마트홈 5',{exact:true})).toBeVisible();
 await expect(page.getByLabel('가계산 U+ONE 로그인 비중 (%)',{exact:true})).toBeVisible();
 await expect(page.getByLabel('가계산 가정망 홈 비중 (%)',{exact:true})).toBeVisible();
 await expect(page.getByLabel('가계산 회사 꼬리표 건수',{exact:true})).toHaveCount(0);
 await expect(page.getByLabel('가계산 HS MNP (SIM 제외)',{exact:true})).toHaveCount(0);
 const v={'HS 개통건':105,'SIM MNP':0,'전체 2ND':0,'홈 (소호 포함)':11,'프리(부)':8,'스마트홈':5,'전략P 비중 (%)':200,'맞춤제안 업셀':80,'종합 평가 점수':95,'개인판매 제외 2ND 번들':0,'개인판매 제외 S26·폴더블8':0,'가정용 부셋탑+TV프리 건수':6,'가정망 홈 비중 (%)':12,'U+ONE 로그인 비중 (%)':90,'매장 익시오 활성화율 (%)':90,'인정 꼬리표 환산건수':0,'강비추 건수':0,'대외민원·가개통 건수':0,'불친절 건수':0,'매장 NPS 점수':97,'오딧 점수':105};
 for(const [label,value] of Object.entries(v))await page.getByLabel(`가계산 ${label}`,{exact:true}).fill(String(value));
 await page.getByLabel('가계산 매장 레벨',{exact:true}).selectOption('4');
 await page.getByLabel('가계산 보안 적발 여부',{exact:true}).selectOption('no');
 await expect(page.getByText('관리자 수수료 예상 3,925,000원',{exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
});
