import {test,expect} from '@playwright/test';
for(const width of [320,390])test(`${width}px store percentages saved once; per-employee counts and independent90% gates`,async({page})=>{
 await page.setViewportSize({width,height:844});let records=[],rate=null,version=0,storeWrites=0;
 await page.route('https://placeholder.supabase.co/**',route=>{
  const req=route.request(),table=new URL(req.url()).pathname.split('/').pop();
  if(table==='save_store_employee_quality_rates'){
   const p=req.postDataJSON();storeWrites++;expect(p.p_store_name).toBe('테스트매장');
   rate={month:p.p_month,store_name:p.p_store_name,aixio_rate:p.p_aixio_rate,uplus_login_rate:p.p_uplus_login_rate,updated_at:`2026-12-01T03:00:0${++version}Z`};
   records=records.map(r=>({...r,aixio_rate:rate.aixio_rate,uplus_login_rate:rate.uplus_login_rate,updated_at:rate.updated_at}));return route.fulfill({json:rate});
  }
  if(table==='store_employee_quality_rates')return route.fulfill({json:rate?[rate]:[]});
  if(table==='employee_quality_reviews'&&req.method()==='POST'){const saved={...req.postDataJSON(),updated_at:'2026-12-01T03:10:00Z'};records.push(saved);return route.fulfill({json:saved});}
  if(table==='employee_quality_reviews')return route.fulfill({json:records});
  return route.fulfill({json:[]});
 });
 await page.goto('/tests/ui/panels.html?quality');await page.getByLabel('정책 차감 매장').selectOption('테스트매장');
 for(const label of ['매장 익시오 활성화율 (%)','매장 U+ONE 로그인 비중 (%)'])await page.getByLabel(label,{exact:true}).fill('89.99');
 await page.getByRole('button',{name:'매장 비율 저장·직원별 적용',exact:true}).click();await expect(page.getByText('매장 비율을 저장하고 같은 매장 직원에게 적용했습니다.',{exact:true})).toBeVisible();
 await page.getByLabel('정책 차감 직원').selectOption('employee-test');
 for(const label of ['직원 익시오 미활성화 건수','직원 U+ONE 미로그인 건수'])await page.getByLabel(label,{exact:true}).fill('1');
 await expect(page.getByText('확인된 정책 차감 60,000원',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'정책 차감 저장',exact:true}).click();await expect(page.getByText('직원별 정책 차감을 저장했습니다.',{exact:true})).toBeVisible();
 expect(records[0].aixio_inactive_count).toBe(1);expect(records[0].uplus_unlogged_count).toBe(1);expect(records[0].month).toBe('2026-12');
 await page.getByLabel('정책 차감 직원').selectOption('employee-test-2');
 await expect(page.getByLabel('매장 익시오 활성화율 (%)',{exact:true})).toHaveValue('89.99');
 for(const label of ['직원 익시오 미활성화 건수','직원 U+ONE 미로그인 건수'])await page.getByLabel(label,{exact:true}).fill('2');
 await page.getByRole('button',{name:'정책 차감 저장',exact:true}).click();await expect(page.getByText('직원별 정책 차감을 저장했습니다.',{exact:true})).toBeVisible();
 expect(storeWrites).toBe(1);expect(records[1].aixio_inactive_count).toBe(2);
 await page.getByLabel('정책 차감 직원').selectOption('employee-test');
 await page.getByLabel('매장 익시오 활성화율 (%)',{exact:true}).fill('90');
 await page.getByRole('button',{name:'매장 비율 저장·직원별 적용',exact:true}).click();await expect(page.getByText('확인된 정책 차감 30,000원',{exact:true})).toBeVisible();
 expect(records[0].aixio_inactive_count).toBe(1);expect(records[1].aixio_inactive_count).toBe(2);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
});
for(const width of [320,390])for(const ri of [1,5])test(`${width}px December ${ri===1?'HS':'SIM'} sale stores December policy snapshot and new VAS fee`,async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-01T03:00:00Z'));await page.setViewportSize({width,height:844});let payload;let sales=[];let day=null;
 await page.route('https://placeholder.supabase.co/**',route=>{const req=route.request(),u=new URL(req.url()),table=u.pathname.split('/').pop();
 if(table==='profiles')return route.fulfill({json:[{id:'00000000-0000-4000-8000-000000000001',name:'테스트',store_name:'대야동_롯데마트점',position:'사원',role:'employee',active:true,hire_date:'2026-01-01'}]});
 if(table==='app_config'&&u.searchParams.get('config_key')?.startsWith('in.'))return route.fulfill({json:[{config_key:'policy_ready_months',value:['2026-12']},{config_key:'policy_blocked_months',value:[]}]});
 if(table==='save_sale_atomic'){payload=req.postDataJSON();day=payload.p_next_day;sales=[{id:payload.p_sale_id,user_id:payload.p_user_id,sale_date:payload.p_sale_date,source_type:'mobile',source_meta:payload.p_meta,customers:{customer_name:payload.p_customer_name}}];return route.fulfill({json:{sale_count:1,daily_data:day}});}
 if(table==='customer_sales')return route.fulfill({json:sales});if(table==='daily_records')return route.fulfill({json:u.searchParams.get('work_date')?.startsWith('eq.')?(day?{data:day}:null):(day?[{user_id:'00000000-0000-4000-8000-000000000001',work_date:'2026-12-01',data:day}]:[])});
 return route.fulfill({json:[]});});
 await page.goto('/tests/ui/calendar.html?open=daily');await page.getByRole('button',{name:/모바일 실적 입력/}).click();const dialog=page.getByRole('dialog',{name:'모바일 실적 입력',exact:true});await dialog.getByRole('button',{name:'일반 판매',exact:true}).click();await dialog.getByPlaceholder('고객명을 입력해주세요').fill('12월고객');await dialog.getByLabel('가입구분',{exact:true}).selectOption(String(ri));await dialog.getByRole('group',{name:'요금제 유형',exact:true}).getByRole('button',{name:'일반',exact:true}).click();await expect(dialog.getByRole('checkbox',{name:'외국인 MNP 추가 인센티브 대상'})).toHaveCount(0);await dialog.getByLabel('세부 요금제').selectOption('general_115');await expect(page.getByRole('dialog',{name:'요금제 변경 안내',exact:true})).toHaveCount(0);await dialog.getByRole('button',{name:/교보문고/}).click();await expect(page.getByRole('dialog',{name:'부가서비스 삭제 안내',exact:true})).toHaveCount(0);if(ri===5)await expect(dialog.getByText('HS 개통 외 회선의 VAS는 기록·전략P에만 반영되며 수수료는 지급하지 않아요.',{exact:true})).toBeVisible();await dialog.getByRole('button',{name:'실적 등록',exact:true}).click();await expect(dialog).toHaveCount(0);expect(payload.p_meta.ri).toBe(ri);expect(payload.p_meta.vasKeys).toContain('vasKyobo');expect(payload.p_meta.policySnapshot.version).toBe('2026-12-v1');expect(payload.p_meta.policySnapshot.vasRates.vasKyobo).toBe(15000);expect(payload.p_meta.policySnapshot.matrixRates[1][0]).toBe(90000);
});
