import {test,expect} from '@playwright/test';
const employeeId='00000000-0000-4000-8000-000000000001';
async function open(page,width=390,date='2026-12-01'){
 const state={sales:[],tasks:[],day:null,writes:[]};await page.setViewportSize({width,height:844});await page.clock.setFixedTime(new Date(`${date}T03:00:00Z`));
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
  if(table==='daily_records')return route.fulfill({json:u.searchParams.get('work_date')?.startsWith('eq.')?(state.day?{data:state.day}:null):(state.day?[{user_id:employeeId,work_date:date,data:state.day}]:[])});
  return route.fulfill({json:[]});
 });
 await page.goto('/tests/ui/calendar.html?open=daily');await page.getByRole('button',{name:/모바일 실적 입력/}).click();return state;
}
async function plan(dialog,key='general_115',prefix=''){
 await dialog.getByRole('group',{name:`${prefix}요금제 유형`,exact:true}).getByRole('button',{name:'일반',exact:true}).click();await dialog.getByLabel(`${prefix}세부 요금제`,{exact:true}).selectOption(key);
}
test('December 17 mobile input saves the iPhone 18 change with the 130-group bonus',async({page})=>{
 const state=await open(page,320,'2026-12-17');
 const dialog=page.getByRole('dialog',{name:'모바일 실적 입력',exact:true});
 await dialog.getByPlaceholder('고객명을 입력해주세요').fill('판활검증');
 await dialog.getByLabel('가입구분',{exact:true}).selectOption('4');
 await dialog.getByRole('button',{name:'특가&지인정책',exact:true}).click();
 await expect(dialog.getByRole('button',{name:/S942-256\/512\(NP\) · 기기변경/})).toBeVisible();
 await dialog.getByRole('button',{name:/아이폰18류 · 기기변경/}).click();
 await plan(dialog,'general_130');
 await expect(dialog.getByLabel('세부 요금제',{exact:true}).locator('option:checked')).toHaveText('130군 (125요금제 포함)');
 await expect(dialog.getByLabel('선택한 정책 조건')).toContainText('130군(125요금제 포함) 유치 시 5만 원 추가');
 await dialog.getByRole('button',{name:/교보문고 sam/}).click();
 await dialog.getByRole('button',{name:/V컬러링.*벨링/}).click();
 await dialog.getByLabel('10/16 지급 조건 확인').check();
 expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 await dialog.getByRole('button',{name:'실적 등록',exact:true}).click();
 await expect(dialog).toHaveCount(0);
 expect(state.writes[0].p_meta.specialPolicy.replacementAmount).toBe(100000);
 expect(state.day.specialReplacementPay).toBe(100000);
 await page.getByRole('button',{name:'판매건 수정',exact:true}).click();
 await plan(dialog,'general_115');
 await dialog.getByRole('button',{name:'수정 저장',exact:true}).click();
 await expect(dialog).toHaveCount(0);
 expect(state.writes[1].p_meta.specialPolicy.replacementAmount).toBe(50000);
 expect(state.day.specialReplacementPay).toBe(50000);
});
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
 await d.getByRole('button',{name:'특가&지인정책',exact:true}).click();await expect(d.getByText('가입구분을 선택하면 적용할 수 있는 정책이 표시돼요.',{exact:true})).toBeVisible();await expect(d.getByText(/적용 가능한 정책이 없어요/)).toHaveCount(0);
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
 await expect(d.getByText('선택한 모단말 요금제로 2ND 지급 기준 구간을 자동 적용해요.',{exact:true})).toBeVisible();await expect(d.getByLabel('모단말 요금제군',{exact:true})).toHaveCount(0);await expect(d.getByLabel('모단말 지급 기준',{exact:true})).toContainText('115군');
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

for(const width of [320,390])test(`${width}px home same network retains TV plan and soho hides invalid bundle`,async({page})=>{
 await open(page,width);await page.getByRole('dialog',{name:'모바일 실적 입력',exact:true}).getByRole('button',{name:'취소',exact:true}).click();
 await page.getByRole('button',{name:/홈 실적 입력/}).click();const d=page.getByRole('dialog',{name:'홈 실적 입력',exact:true});
 await d.getByRole('button',{name:/가정망$/}).click();await d.getByRole('button',{name:'인터넷',exact:true}).click();await d.getByRole('button',{name:'500MB',exact:true}).click();await d.getByRole('button',{name:'TV(주)',exact:true}).click();await d.getByRole('button',{name:'방송패스',exact:true}).click();
 await d.getByRole('button',{name:'중고 MNP 동시판매',exact:true}).click();await d.getByRole('button',{name:/가정망$/}).click();await expect(d.getByRole('button',{name:/TV\(주\).*방송패스/})).toBeVisible();
 await d.getByRole('button',{name:'소호망',exact:true}).click();await expect(d.getByRole('button',{name:'중고 MNP 동시판매',exact:true})).toHaveCount(0);await expect(d.getByRole('button',{name:/없음$/})).toContainText('✓');await expect(d.getByRole('button',{name:'프리미엄',exact:true})).toBeVisible();
 expect(await d.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});
for(const width of [320,390])test(`${width}px mobile draft survives reload without server writes, submit clears it`,async({page})=>{
 const state=await open(page,width);let d=page.getByRole('dialog',{name:'모바일 실적 입력',exact:true});
 await d.getByPlaceholder('고객명을 입력해주세요').fill('작성복원');await d.getByLabel('가입구분',{exact:true}).selectOption('1');await plan(d);
 await d.getByRole('button',{name:/요금제 변경 안내/}).click();await page.getByRole('dialog',{name:'요금제 변경 안내',exact:true}).getByRole('button',{name:'둘 다 (93일·183일)',exact:true}).click();
 await page.reload();await page.getByRole('button',{name:'실적입력',exact:true}).click();await page.getByRole('button',{name:'모바일 작성 이어하기',exact:true}).click();d=page.getByRole('dialog',{name:'모바일 실적 입력',exact:true});
 await expect(d.getByPlaceholder('고객명을 입력해주세요')).toHaveValue('작성복원');await expect(d.getByLabel('세부 요금제',{exact:true})).toHaveValue('general_115');await expect(d.getByRole('button',{name:/요금제 변경 안내 · 둘 다/})).toBeVisible();expect(state.writes).toHaveLength(0);
 await d.getByRole('button',{name:'실적 등록',exact:true}).click();await expect(d).toHaveCount(0);expect(state.writes).toHaveLength(1);await expect(page.getByRole('button',{name:'모바일 작성 이어하기',exact:true})).toHaveCount(0);
 await page.reload();await page.getByRole('button',{name:'실적입력',exact:true}).click();await expect(page.getByRole('button',{name:'모바일 작성 이어하기',exact:true})).toHaveCount(0);
});
for(const width of [320,390])test(`${width}px home draft preserves products and internet plan, explicit cancel discards`,async({page})=>{
 await open(page,width);await page.getByRole('dialog',{name:'모바일 실적 입력',exact:true}).getByRole('button',{name:'취소',exact:true}).click();await page.getByRole('button',{name:/홈 실적 입력/}).click();let d=page.getByRole('dialog',{name:'홈 실적 입력',exact:true});
 await d.getByPlaceholder('고객명을 입력해주세요').fill('홈복원');await d.getByRole('button',{name:/가정망$/}).click();await d.getByRole('button',{name:'인터넷',exact:true}).click();await d.getByRole('button',{name:'500MB',exact:true}).click();await d.getByLabel('홈 굿스타트 인터넷 요금제',{exact:true}).selectOption('other');
 await page.reload();await page.getByRole('button',{name:'실적입력',exact:true}).click();await page.getByRole('button',{name:'홈 작성 이어하기',exact:true}).click();d=page.getByRole('dialog',{name:'홈 실적 입력',exact:true});await expect(d.getByPlaceholder('고객명을 입력해주세요')).toHaveValue('홈복원');await expect(d.getByLabel('홈 굿스타트 인터넷 요금제',{exact:true})).toHaveValue('other');await expect(d.getByRole('button',{name:/인터넷.*500MB/})).toBeVisible();
 await d.getByRole('button',{name:'취소',exact:true}).click();await page.getByRole('button',{name:'작성 내용 버리기',exact:true}).click();await expect(d).toHaveCount(0);await page.reload();await page.getByRole('button',{name:'실적입력',exact:true}).click();await expect(page.getByRole('button',{name:'홈 작성 이어하기',exact:true})).toHaveCount(0);
});
for(const width of [320,390])test(`${width}px parent sale customer search keeps selected older sale`,async({page})=>{
 await open(page,width);await page.route('https://placeholder.supabase.co/rest/v1/customer_sales?**',route=>route.fulfill({json:[{id:'older',sale_date:'2026-11-15',source_type:'mobile',source_meta:{ri:1,ci:0,planDetail:{type:'general',key:'general_115'}},customers:{customer_name:'이전고객'}},{id:'newer',sale_date:'2026-12-01',source_type:'mobile',source_meta:{ri:1,ci:0},customers:{customer_name:'최근고객'}}]}));
 const d=page.getByRole('dialog',{name:'모바일 실적 입력',exact:true});await d.getByLabel('가입구분',{exact:true}).selectOption('7');await d.getByRole('button',{name:'번들',exact:true}).click();const select=d.getByLabel('기존 휴대폰 판매',{exact:true});await expect(select.locator('option').nth(1)).toContainText('최근고객');await select.selectOption('older');
 await d.getByLabel('모단말 판매 고객 검색',{exact:true}).fill('최근');await expect(select).toHaveValue('older');await expect(select.locator('option')).toHaveCount(3);await d.getByLabel('모단말 판매 고객 검색',{exact:true}).fill('없는고객');await expect(select.locator('option')).toHaveCount(2);await expect(d.getByPlaceholder('고객명을 입력해주세요')).toHaveValue('이전고객');
});

for(const [width,date] of [[320,'2026-12-22'],[390,'2026-12-26']])test(`${width}px December 22–26 saves table rates and edits youth deduction without high-plan bonus`,async({page})=>{
 const state=await open(page,width,date);
 const d=page.getByRole('dialog',{name:'모바일 실적 입력',exact:true});
 await d.getByPlaceholder('고객명을 입력해주세요').fill('새정책검증');
 await d.getByLabel('가입구분',{exact:true}).selectOption('4');
 await d.getByRole('button',{name:'특가&지인정책',exact:true}).click();
 await expect(d.getByRole('button',{name:/S947/})).toHaveCount(0);
 await d.getByRole('button',{name:/S942-256\/512\(NP\) · 기기변경/}).click();
 await plan(d,'general_130');
 await expect(d.getByLabel('선택한 정책 조건')).toContainText('청소년85군은 5만 원 감액');
 await expect(d.getByLabel('선택한 정책 조건')).not.toContainText('유치 시 5만 원 추가');
 await d.getByRole('button',{name:/교보문고 sam/}).click();
 await d.getByRole('button',{name:/V컬러링.*벨링/}).click();
 await d.getByLabel('10/16 지급 조건 확인').check();
 expect(await d.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 await d.getByRole('button',{name:'실적 등록',exact:true}).click();
 await expect(d).toHaveCount(0);
 expect(state.writes[0].p_meta.specialPolicy.replacementAmount).toBe(200000);
 expect(state.day.specialReplacementPay).toBe(200000);
 await page.getByRole('button',{name:'판매건 수정',exact:true}).click();
 await d.getByRole('group',{name:'요금제 유형',exact:true}).getByRole('button',{name:'주니어',exact:true}).click();
 await d.getByLabel('세부 요금제',{exact:true}).selectOption('junior_85');
 await d.getByRole('button',{name:'수정 저장',exact:true}).click();
 await expect(d).toHaveCount(0);
 expect(state.writes[1].p_meta.specialPolicy.replacementAmount).toBe(150000);
 expect(state.day.specialReplacementPay).toBe(150000);
 await page.getByRole('button',{name:'판매건 수정',exact:true}).click();
 await d.getByRole('button',{name:'특가&지인정책',exact:true}).click();
 await d.getByRole('button',{name:/아이폰18류 · 기기변경/}).click();
 await d.getByRole('button',{name:'수정 저장',exact:true}).click();
 await expect(d).toHaveCount(0);
 expect(state.writes[2].p_meta.specialPolicy.replacementAmount).toBe(0);
 expect(state.writes[2].p_meta.specialPolicy.eligible).toBe(true);
 expect(state.day.specialReplacementPay).toBe(0);
});
for(const width of [320,390])test(`${width}px December 27 activation and exclusive distribution support, C hidden, edit replaces amount`,async({page})=>{
 const state=await open(page,width,'2026-12-27');
 const d=page.getByRole('dialog',{name:'모바일 실적 입력',exact:true});
 await d.getByPlaceholder('고객명을 입력해주세요').fill('정책검증');
 await d.getByLabel('가입구분',{exact:true}).selectOption('4');
 await d.getByRole('button',{name:'특가&지인정책',exact:true}).click();
 await expect(d.getByRole('button',{name:/유통망 지원금/})).toHaveCount(0);
 await expect(d.getByRole('button',{name:/S947/})).toHaveCount(0);
 await d.getByLabel('가입구분',{exact:true}).selectOption('2');
 await expect(d.getByRole('button',{name:/유통망 지원금/})).toHaveCount(6);
 await d.getByRole('button',{name:/S942-256\/512\(NP\) · 기기변경/}).click();
 await plan(d,'general_130');
 await d.getByRole('button',{name:/교보문고 sam/}).click();
 await d.getByRole('button',{name:/V컬러링.*벨링/}).click();
 await d.getByLabel('10/16 지급 조건 확인').check();
 expect(await d.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 await d.getByRole('button',{name:'실적 등록',exact:true}).click();
 await expect(d).toHaveCount(0);
 expect(state.writes[0].p_meta.specialPolicy.replacementAmount).toBe(100000);
 expect(state.day.specialReplacementPay).toBe(100000);
 await page.getByRole('button',{name:'판매건 수정',exact:true}).click();
 await d.getByRole('button',{name:'특가&지인정책',exact:true}).click();
 await d.getByRole('button',{name:/유통망 지원금 · S942 · 기기변경/}).click();
 await expect(d.getByLabel('선택한 정책 조건')).toContainText('기변 C타겟 제외');
 await d.getByRole('button',{name:'수정 저장',exact:true}).click();
 await expect(d).toHaveCount(0);
 expect(state.writes[1].p_meta.specialPolicy.customerDiscount).toBe(250000);
 expect(state.writes[1].p_meta.specialPolicy.replacementAmount).toBe(0);
 expect(state.day.specialReplacementPay).toBe(0);
});
