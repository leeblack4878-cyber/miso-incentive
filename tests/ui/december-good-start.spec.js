import {test,expect} from '@playwright/test';
for(const width of [320,390])test(`${width}px good start whole-set80만원 to45만원 and mobile layout`,async({page})=>{
 await page.setViewportSize({width,height:844});await page.goto('/tests/ui/panels.html?good-start');
 const panel=page.getByRole('region',{name:'12월 홈 굿스타트'});
 // Section has its own accessible label; match the section directly across browsers.
 const summary=page.locator('section[aria-label="12월 홈 굿스타트"]');
 await expect(summary).toContainText('인정 4건 · 건당 200,000원 · 추가 800,000원');
 await page.getByRole('button',{name:'1건 취소',exact:true}).click();await expect(summary).toContainText('인정 3건 · 건당 150,000원 · 추가 450,000원');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
});
for(const width of [320,390])test(`${width}px good start plan explicitly selected and preserved in source metadata`,async({page})=>{
 await page.setViewportSize({width,height:844});await page.clock.setFixedTime(new Date('2026-12-01T03:00:00Z'));
 let saved;
 await page.route('https://placeholder.supabase.co/**',async route=>{
  const req=route.request(),u=new URL(req.url()),table=u.pathname.split('/').pop();
  if(table==='profiles')return route.fulfill({json:[{id:'00000000-0000-4000-8000-000000000001',name:'테스트',store_name:'대야동_롯데마트점',position:'사원',role:'employee',active:true,hire_date:'2026-01-01'}]});
  if(table==='app_config'&&u.searchParams.get('config_key')?.startsWith('in.'))return route.fulfill({json:[{config_key:'policy_ready_months',value:['2026-12']},{config_key:'policy_blocked_months',value:[]}]});
  if(table==='customers')return route.fulfill({json:{id:'11111111-1111-4111-8111-111111111111'}});
  if(table==='save_home_bundle_atomic'){saved=req.postDataJSON();return route.fulfill({json:{order_count:saved.p_orders.length,sale_count:saved.p_sales.length}});}
  return route.fulfill({json:[]});
 });
 await page.goto('/tests/ui/calendar.html?open=daily');await page.getByRole('button',{name:/홈 실적 입력/}).click();
 const dialog=page.getByRole('dialog',{name:'홈 실적 입력',exact:true});
 await dialog.getByPlaceholder('고객명을 입력해주세요').fill('굿스타트고객');await dialog.getByRole('button',{name:'가정망',exact:true}).click();
 await dialog.getByRole('button',{name:'인터넷',exact:true}).click();await dialog.getByRole('button',{name:'500MB',exact:true}).click();
 const plan=width===320?'premiumSafe':'other';
 await expect(dialog.getByLabel('홈 굿스타트 인터넷 요금제',{exact:true})).toHaveValue('premiumSafe');
 await expect(dialog.getByLabel('홈 굿스타트 인터넷 요금제',{exact:true}).locator('option')).toHaveCount(2);
 await expect(dialog.getByLabel('홈 굿스타트 인터넷 요금제',{exact:true}).locator('option').filter({hasText:'미확인'})).toHaveCount(0);
 if(plan==='other')await dialog.getByLabel('홈 굿스타트 인터넷 요금제',{exact:true}).selectOption('other');
 await dialog.getByRole('button',{name:'TV(주)',exact:true}).click();await dialog.getByRole('button',{name:'방송패스',exact:true}).click();
 await dialog.getByRole('button',{name:'등록',exact:true}).click();await expect(dialog).toHaveCount(0);
 expect(saved.p_orders.map(r=>r.product_type).sort()).toEqual(['homeTv','internet500']);
 expect(saved.p_orders.every(r=>r.status==='pending')).toBe(true);expect(saved.p_sales.every(r=>r.source_meta.internetPlan===plan)).toBe(true);
 expect(saved.p_orders.every(r=>r.source_work_date==='2026-12-01')).toBe(true);
});
