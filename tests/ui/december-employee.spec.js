import {test,expect} from '@playwright/test';
for(const width of [320,390])test(`${width}px quality review independent gates save and confirmed result`,async({page})=>{
 await page.setViewportSize({width,height:844});let saved;
 await page.route('https://placeholder.supabase.co/**',route=>{const req=route.request();if(req.method()==='POST'){saved=req.postDataJSON();return route.fulfill({json:{...saved,updated_at:'2026-12-01T03:00:00Z'}});}return route.fulfill({json:saved?[saved]:[]});});
 await page.goto('/tests/ui/panels.html?quality');await page.getByLabel('정책 차감 직원').selectOption('employee-test');
 for(const label of ['매장 익시오 활성화율 (%)','매장 U+ONE 로그인 비중 (%)'])await page.getByLabel(label,{exact:true}).fill('89.99');
 for(const label of ['직원 익시오 미활성화 건수','직원 U+ONE 미로그인 건수'])await page.getByLabel(label,{exact:true}).fill('1');
 await expect(page.getByText('확인된 정책 차감 60,000원',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'정책 차감 저장',exact:true}).click();await expect(page.getByText('직원별 정책 차감을 저장했습니다.',{exact:true})).toBeVisible();
 expect(saved.aixio_inactive_count).toBe(1);expect(saved.uplus_unlogged_count).toBe(1);expect(saved.month).toBe('2026-12');expect(saved.user_id).toBe('employee-test');
 await page.getByLabel('매장 익시오 활성화율 (%)',{exact:true}).fill('90');await expect(page.getByText('확인된 정책 차감 30,000원',{exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
});
for(const width of [320,390])test(`${width}px December sale stores December policy snapshot and new VAS fee`,async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-01T03:00:00Z'));await page.setViewportSize({width,height:844});let payload;let sales=[];let day=null;
 await page.route('https://placeholder.supabase.co/**',route=>{const req=route.request(),u=new URL(req.url()),table=u.pathname.split('/').pop();
 if(table==='profiles')return route.fulfill({json:[{id:'00000000-0000-4000-8000-000000000001',name:'테스트',store_name:'대야동_롯데마트점',position:'사원',role:'employee',active:true,hire_date:'2026-01-01'}]});
 if(table==='app_config'&&u.searchParams.get('config_key')?.startsWith('in.'))return route.fulfill({json:[{config_key:'policy_ready_months',value:['2026-12']},{config_key:'policy_blocked_months',value:[]}]});
 if(table==='save_sale_atomic'){payload=req.postDataJSON();day=payload.p_next_day;sales=[{id:payload.p_sale_id,user_id:payload.p_user_id,sale_date:payload.p_sale_date,source_type:'mobile',source_meta:payload.p_meta,customers:{customer_name:payload.p_customer_name}}];return route.fulfill({json:{sale_count:1,daily_data:day}});}
 if(table==='customer_sales')return route.fulfill({json:sales});if(table==='daily_records')return route.fulfill({json:u.searchParams.get('work_date')?.startsWith('eq.')?(day?{data:day}:null):(day?[{user_id:'00000000-0000-4000-8000-000000000001',work_date:'2026-12-01',data:day}]:[])});
 return route.fulfill({json:[]});});
 await page.goto('/tests/ui/calendar.html?open=daily');await page.getByRole('button',{name:/모바일 실적 입력/}).click();const dialog=page.getByRole('dialog',{name:'모바일 실적 입력',exact:true});await dialog.getByRole('button',{name:'일반 판매',exact:true}).click();await dialog.getByPlaceholder('고객명을 입력해주세요').fill('12월고객');await dialog.getByLabel('가입구분',{exact:true}).selectOption('1');await dialog.getByRole('group',{name:'요금제 유형',exact:true}).getByRole('button',{name:'일반',exact:true}).click();await dialog.getByLabel('세부 요금제').selectOption('general_115');await page.getByRole('dialog',{name:'요금제 변경 안내',exact:true}).getByRole('button',{name:'유지',exact:true}).click();await dialog.getByRole('button',{name:'실적 등록',exact:true}).click();await expect(dialog).toHaveCount(0);expect(payload.p_meta.policySnapshot.version).toBe('2026-12-v1');expect(payload.p_meta.policySnapshot.vasRates.vasKyobo).toBe(15000);expect(payload.p_meta.policySnapshot.matrixRates[1][0]).toBe(90000);
});
