import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
test('store quality rates are atomic, scoped, versioned, canonical and cannot be forged by employees',async()=>{
 const db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema public,auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;
 create table profiles(id uuid primary key,store_name text,role text,active boolean,status text);grant select on profiles to authenticated;
 insert into profiles values
 ('00000000-0000-0000-0000-000000000001','A','admin',true,'approved'),
 ('00000000-0000-0000-0000-000000000002','A','employee',true,'approved'),
 ('00000000-0000-0000-0000-000000000003','B','employee',true,'approved'),
 ('00000000-0000-0000-0000-000000000004','A','manager',true,'approved'),
 ('00000000-0000-0000-0000-000000000005','A','employee',true,'approved'),
 ('00000000-0000-0000-0000-000000000006','A','admin',false,'approved');
 create function can_write_target(uuid) returns boolean language sql stable as $$select auth.uid() in ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000004') and exists(select 1 from profiles p where p.id=$1 and p.store_name='A')$$;`);
 for(const name of ['20261201040356_december_employee_quality_reviews.sql','20261201091233_store_employee_quality_rates.sql'])await db.exec(await readFile(new URL('../supabase/migrations/'+name,import.meta.url),'utf8'));
 const as=async n=>db.exec(`reset role;select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-${String(n).padStart(12,'0')}',false);set role authenticated;`);
 const save=async (a=89,b=88,version=null,store='A',month='2026-12')=>(await db.query('select public.save_store_employee_quality_rates($1,$2,$3,$4,$5) as r',[month,store,a,b,version])).rows[0].r;
 await as(1);
 await db.exec(`insert into employee_quality_reviews(month,user_id,store_name,aixio_rate,aixio_inactive_count,uplus_login_rate,uplus_unlogged_count) values('2026-12','00000000-0000-0000-0000-000000000002','A',99,2,99,3)`);
 assert.equal((await db.query('select count(*) n from store_employee_quality_rates')).rows[0].n,0); // No automatic backfill.
 let stored=await save();
 let employee=(await db.query('select * from employee_quality_reviews')).rows[0];assert.equal(employee.aixio_rate,'89');assert.equal(employee.uplus_login_rate,'88');assert.equal(employee.aixio_inactive_count,2);assert.equal(employee.uplus_unlogged_count,3);assert.equal(employee.history.length,1);
 await db.exec(`insert into employee_quality_reviews(month,user_id,store_name,aixio_rate,aixio_inactive_count,uplus_login_rate,uplus_unlogged_count) values('2026-12','00000000-0000-0000-0000-000000000005','A',100,1,100,1)`);
 assert.equal((await db.query(`select aixio_rate from employee_quality_reviews where user_id='00000000-0000-0000-0000-000000000005'`)).rows[0].aixio_rate,'89');
 const firstVersion=stored.updated_at;stored=await save(90,90,firstVersion);
 assert.equal(stored.history.length,1);assert.equal((await db.query(`select count(*) n from employee_quality_reviews where aixio_rate=90 and uplus_login_rate=90`)).rows[0].n,2);
 await assert.rejects(save(0,0,firstVersion));
 await assert.rejects(save(101,90,stored.updated_at));assert.equal((await db.query('select aixio_rate from store_employee_quality_rates')).rows[0].aixio_rate,'90');
 await assert.rejects(save(89,89,null,'B'));await assert.rejects(db.exec('delete from store_employee_quality_rates'));
 // API clients cannot bypass the common rate's RPC/history/version checks.
 await assert.rejects(db.exec(`update store_employee_quality_rates set aixio_rate=0`));
 await as(2);assert.equal((await db.query('select * from employee_quality_reviews_effective')).rows.length,1);assert.equal((await db.query('select * from store_employee_quality_rates')).rows.length,1);
 await assert.rejects(save(0,0,stored.updated_at));await assert.rejects(db.exec(`insert into store_employee_quality_rates(month,store_name,updated_by) values('2027-01','A',auth.uid())`));
 await as(3);assert.equal((await db.query('select * from store_employee_quality_rates')).rows.length,0);assert.equal((await db.query('select * from employee_quality_reviews_effective')).rows.length,0);
 await as(4);await assert.rejects(save(0,0,stored.updated_at));
 await as(6);await assert.rejects(save(0,0,stored.updated_at));assert.equal((await db.query('select * from store_employee_quality_rates')).rows.length,0);
 await as(1);await save(null,90,stored.updated_at);assert.equal((await db.query('select aixio_rate from employee_quality_reviews_effective')).rows[0].aixio_rate,null);
 await db.exec('reset role;set role anon');await assert.rejects(db.exec('select * from employee_quality_reviews_effective'));await assert.rejects(db.exec("select save_store_employee_quality_rates('2026-12','A',0,0,null)"));
 await db.close();
});
