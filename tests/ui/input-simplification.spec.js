import {test,expect} from '@playwright/test';
const employeeId='00000000-0000-4000-8000-000000000001';
async function open(page,width=390){
 const state={sales:[],tasks:[],day:null,writes:[]};await page.setViewportSize({width,height:844});await page.clock.setFixedTime(new Date('2026-12-01T03:00:00Z'));
 await page.route('https://placeholder.supabase.co/**',route=>{
  const req=route.request(),u=new URL(req.url()),table=u.pathname.split('/').pop();
  if(table==='profiles')return route.fulfill({json:[{id:employeeId,name:'입력검증',store_name:'대야동_롯데마트점',position:'사원',role:'employee',active:true,hire_date:'2026-01-01'}]});
  if(table==='app_config'&&u.searchParams.get('config_key')?.startsWith('in.'))return route.fulfill({json:[{config_key:'policy_ready_months',value:['2026-12']},{config_key:'policy_blocked_months',value:[]}]});
  if(table==='save_sale_atomic'){
   const p=req.postDataJSON();state.writes.push(p);state.day=p.p_next_day;
   state.tasks=p.p_tasks.map((t,i)=>({...t,id:`task-${i}`,source_sale_id:p.p_sale_id,user_id:employeeId,updated_at:'2026-12-01T03:00:00Z'}));
   state.sales=[{id:p.p_sale_id,user_id:p.p_user_id,customer_id:'customer',sale_date:p.p_sale_date,source_type:'mobile',source_meta:p.p_meta,metric_label:p.p_metric_label,schema_version:3,customers:{customer_name:p.p_customer_name}}];return route.fulfill({json:{sale_count:1,daily_data:state.day}});
  }
  if(table==='customer_sales')return route.fulfill({json:u.searchParams.has('id')?state.sales[0]||null:state.sales});
  if(table==='customer_tasks')return route.fulfill({json:state.tasks});
  if(table==='daily_records')return route.fulfill({json:u.searchParams.get('work_date')?.startsWith('eq.')?(state.day?{data:state.day}:null):(state.day?[{user_id:employeeId,work_date:'2026-12-01',data:state.day}]:[])});
  return route.fulfill({json:[]});
 });
 await page.goto('/tests/ui/calendar.html?open=daily');await page.getByRole('button',{name:/모바일 실적 입력/}).click();return state;
}
async function plan(dialog,key='general_115',prefix=''){
 await dialog.getByRole('group',{name:`${prefix}요금제 유형`,exact:true}).getByRole('button',{name:'일반',exact:true}).click();await dialog.getByLabel(`${prefix}세부 요금제`,{exact:true}).selectOption(key);
}
for(const width of [320,390])test(`${width}px default normal, no automatic popups, manual reminders survive edit`,async({page})=>{
 const state=await open(page,width),d=page.getByRole('dialog',{name:'모바일 실적 입력',exact:true});
 await expect(d.getByRole('button',{name:'일반 판매',exact:true})).toHaveAttribute('aria-pressed','true');
 await d.getByPlaceholder('고객명을 입력해주세요').fill('일정보존');await d.getByLabel('가입구분',{exact:true}).selectOption('1');await plan(d);
 await expect(page.getByRole('dialog',{name:'요금제 변경 안내',exact:true})).toHaveCount(0);
 await d.getByRole('button',{name:/교보문고 sam/}).click();await expect(page.getByRole('dialog',{name:'부가서비스 삭제 안내',exact:true})).toHaveCount(0);
 await d.getByRole('button',{name:/요금제 변경 안내/}).click();await page.getByRole('dialog',{name:'요금제 변경 안내',exact:true}).getByRole('button',{name:'둘 다 (93일·183일)',exact:true}).click();
 await d.getByRole('button',{name:/교보문고.*유지 · 변경/}).click();await page.getByRole('dialog',{name:'부가서비스 삭제 안내',exact:true}).getByRole('button',{name:'93일 뒤 삭제 안내',exact:true}).click();
 await d.getByRole('button',{name:'실적 등록',exact:true}).click();await expect(d).toHaveCount(0);
 expect(state.writes[0].p_tasks.map(t=>t.task_type).sort()).toEqual(['addon93_vasKyobo','plan183','plan93']);
 await page.getByRole('button',{name:'판매건 수정',exact:true}).click();await expect(d.getByRole('button',{name:/요금제 변경 안내 · 둘 다/})).toBeVisible();await expect(d.getByRole('button',{name:/93일 뒤 삭제 안내 · 변경/})).toBeVisible();
 await d.getByRole('button',{name:'수정 저장',exact:true}).click();await expect(d).toHaveCount(0);expect(state.writes[1].p_tasks.map(t=>t.task_type).sort()).toEqual(['addon93_vasKyobo','plan183','plan93']);
});
for(const width of [320,390])test(`${width}px policies filter by subscription and clear incompatible selected policy`,async({page})=>{
 await open(page,width);const d=page.getByRole('dialog',{name:'모바일 실적 입력',exact:true});
 await d.getByRole('button',{name:'특가&지인정책',exact:true}).click();await expect(d.getByText('가입구분을 선택하면 적용할 수 있는 정책이 표시돼요.',{exact:true})).toBeVisible();
 await d.getByLabel('가입구분',{exact:true}).selectOption('1');await expect(d.getByRole('button',{name:/S942-256\/512 · MNP/})).toBeVisible();await expect(d.getByRole('button',{name:/· 기기변경/})).toHaveCount(0);
 await d.getByRole('button',{name:/S942-256\/512 · MNP/}).click();await d.getByLabel('가입구분',{exact:true}).selectOption('4');
 await expect(d.getByRole('button',{name:/· MNP/})).toHaveCount(0);await expect(d.getByRole('button',{name:/S942-256\/512 · 기기변경/})).toBeVisible();await expect(d.getByLabel('선택한 정책 조건')).toHaveCount(0);
 expect(await d.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});
for(const width of [320,390])test(`${width}px parent actual plan derives tier and single normal choice is automatic`,async({page})=>{
 const state=await open(page,width),d=page.getByRole('dialog',{name:'모바일 실적 입력',exact:true});
 await d.getByLabel('가입구분',{exact:true}).selectOption('7');await d.getByRole('button',{name:'번들',exact:true}).click();
 await d.getByPlaceholder('고객명을 입력해주세요').fill('부모고객');await d.getByLabel('모단말 고객명',{exact:true}).fill('부모고객');
 await d.getByLabel('모단말 모델',{exact:true}).selectOption('galaxy_s');await d.getByLabel('모단말 판매일',{exact:true}).fill('2026-11-15');await plan(d,'general_115','모단말 ');
 await expect(d.getByLabel('모단말 요금제군',{exact:true})).toHaveCount(0);await expect(d.getByLabel('모단말 지급 기준',{exact:true})).toContainText('115군');
 await d.getByRole('button',{name:/^L335/}).click();await expect(d.getByText('일반판매 자동 적용',{exact:true})).toBeVisible();await expect(d.getByRole('button',{name:'일반판매',exact:true})).toHaveCount(0);
 await d.getByRole('button',{name:/폰교체패스/}).click();await d.getByLabel('10/16 지급 조건 확인').check();await d.getByRole('button',{name:'실적 등록',exact:true}).click();await expect(d).toHaveCount(0);
 expect(state.writes[0].p_meta.secondParent.ci).toBe(0);expect(state.writes[0].p_meta.secondParent.planDetail.key).toBe('general_115');expect(state.day.matrix.flat().reduce((a,b)=>a+b,0)).toBe(0);
 expect(state.writes[0].p_meta.bundleSaleTypeMap.b_L335_1201).toBe('normal');
});
for(const width of [320,390])test(`${width}px confirmed rate view has no editing controls and sections can still expand`,async({page})=>{
 await page.setViewportSize({width,height:844});await page.goto('/tests/ui/settings.html?readonly');
 const panel=page.getByRole('region',{name:'확정 지급기준 조회',exact:true});await expect(panel).toBeVisible();await expect(panel.getByRole('button',{name:'지급 기준 저장',exact:true})).toHaveCount(0);await expect(panel.locator('input,select,textarea')).toHaveCount(0);
 await panel.getByRole('button',{name:'요금제 유치 수수료',exact:true}).click();await expect(panel.getByRole('table')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
});
