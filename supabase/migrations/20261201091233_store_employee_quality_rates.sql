-- Store percentages are confirmed once; individual case counts stay in their existing ledger.
create schema quality_private;
revoke all on schema quality_private from public,anon;
grant usage on schema quality_private to authenticated;
create table public.store_employee_quality_rates (
 month text not null check(month ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$' and month>='2026-12'),
 store_name text not null check(length(btrim(store_name))>0),
 aixio_rate numeric check(aixio_rate between 0 and 100),
 uplus_login_rate numeric check(uplus_login_rate between 0 and 100),
 updated_by uuid not null references public.profiles(id),
 updated_at timestamptz not null default clock_timestamp(),
 history jsonb not null default '[]'::jsonb,
 primary key(month,store_name)
);
alter table public.store_employee_quality_rates enable row level security;
revoke all on public.store_employee_quality_rates from public,anon,authenticated;
grant select on public.store_employee_quality_rates to authenticated;
grant all on public.store_employee_quality_rates to service_role;
create policy store_quality_read on public.store_employee_quality_rates for select to authenticated using (
 exists(select 1 from public.profiles v where v.id=auth.uid() and v.active and v.status='approved')
 and (exists(select 1 from public.profiles p where p.id=auth.uid() and p.store_name=store_employee_quality_rates.store_name)
 or exists(select 1 from public.profiles p where p.store_name=store_employee_quality_rates.store_name and public.can_write_target(p.id))
 or exists(select 1 from public.employee_quality_reviews r where r.month=store_employee_quality_rates.month and r.store_name=store_employee_quality_rates.store_name and (r.user_id=auth.uid() or public.can_write_target(r.user_id))))
);
create function quality_private.save_store_employee_quality_rates(p_month text,p_store_name text,p_aixio_rate numeric,p_uplus_login_rate numeric,p_expected_updated_at timestamptz default null)
 returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare old_row public.store_employee_quality_rates;new_row public.store_employee_quality_rates;
begin
 if auth.uid() is null or not exists(select 1 from public.profiles v where v.id=auth.uid() and v.active and v.status='approved' and v.role in ('admin','super_admin')) then
  raise exception '승인된 관리자만 매장 비율을 저장할 수 있습니다.' using errcode='42501';
 end if;
 if not exists(select 1 from public.profiles p where p.store_name=p_store_name and public.can_write_target(p.id))
 or exists(select 1 from public.profiles p where p.store_name=p_store_name and not coalesce(public.can_write_target(p.id),false))
 or exists(select 1 from public.employee_quality_reviews r where r.month=p_month and r.store_name=p_store_name and not coalesce(public.can_write_target(r.user_id),false)) then
  raise exception '조회·수정 범위에 포함된 매장만 저장할 수 있습니다.' using errcode='42501';
 end if;
 -- Serialize creation as well as updates of the same store key.
 perform pg_advisory_xact_lock(hashtextextended(p_month||':'||p_store_name,0));
 select * into old_row from public.store_employee_quality_rates where month=p_month and store_name=p_store_name for update;
 if found then
  if p_expected_updated_at is null or old_row.updated_at<>p_expected_updated_at then raise exception '다른 곳에서 매장 비율을 변경했습니다. 새로고침 후 확인해주세요.' using errcode='40001';end if;
  update public.store_employee_quality_rates set aixio_rate=p_aixio_rate,uplus_login_rate=p_uplus_login_rate,updated_by=auth.uid(),updated_at=clock_timestamp(),
   history=old_row.history||jsonb_build_array(jsonb_build_object('changed_at',clock_timestamp(),'changed_by',auth.uid(),'previous',to_jsonb(old_row)-'history'))
   where month=p_month and store_name=p_store_name returning * into new_row;
 else
  if p_expected_updated_at is not null then raise exception '매장 비율이 변경되었습니다. 새로고침 후 확인해주세요.' using errcode='40001';end if;
  insert into public.store_employee_quality_rates(month,store_name,aixio_rate,uplus_login_rate,updated_by)
   values(p_month,p_store_name,p_aixio_rate,p_uplus_login_rate,auth.uid()) returning * into new_row;
 end if;
 -- Deliberate store confirmation updates percentages only, preserving all case counts and audit history.
 update public.employee_quality_reviews set aixio_rate=p_aixio_rate,uplus_login_rate=p_uplus_login_rate
  where month=p_month and store_name=p_store_name and (aixio_rate is distinct from p_aixio_rate or uplus_login_rate is distinct from p_uplus_login_rate);
 return to_jsonb(new_row);
end $$;
revoke all on function quality_private.save_store_employee_quality_rates(text,text,numeric,numeric,timestamptz) from public,anon;
grant execute on function quality_private.save_store_employee_quality_rates(text,text,numeric,numeric,timestamptz) to authenticated;
create function public.save_store_employee_quality_rates(p_month text,p_store_name text,p_aixio_rate numeric,p_uplus_login_rate numeric,p_expected_updated_at timestamptz default null)
 returns jsonb language sql security invoker set search_path=public,pg_temp as $$
 select quality_private.save_store_employee_quality_rates(p_month,p_store_name,p_aixio_rate,p_uplus_login_rate,p_expected_updated_at);
$$;
revoke all on function public.save_store_employee_quality_rates(text,text,numeric,numeric,timestamptz) from public,anon;
grant execute on function public.save_store_employee_quality_rates(text,text,numeric,numeric,timestamptz) to authenticated;
-- New individual reviews inherit a confirmed store rate. Counts remain employee-specific.
create or replace function public.stamp_employee_quality_review() returns trigger
 language plpgsql security invoker set search_path=public as $$
declare store_rate public.store_employee_quality_rates;
begin
 if auth.uid() is null then raise exception '인증된 관리자가 필요합니다.' using errcode='42501';end if;
 if TG_OP='UPDATE' then
  if new.month<>old.month or new.user_id<>old.user_id or new.store_name<>old.store_name then raise exception '귀속 월·직원·매장은 변경할 수 없습니다.' using errcode='42501';end if;
  new.history:=old.history||jsonb_build_array(jsonb_build_object('changed_at',clock_timestamp(),'changed_by',auth.uid(),'previous',to_jsonb(old)-'history'));
 else
  if not exists(select 1 from public.profiles p where p.id=new.user_id and p.store_name=new.store_name) then raise exception '확인한 직원 매장과 일치하지 않습니다.';end if;
  new.history:='[]'::jsonb;
 end if;
 select * into store_rate from public.store_employee_quality_rates where month=new.month and store_name=new.store_name;
 if found then new.aixio_rate:=store_rate.aixio_rate;new.uplus_login_rate:=store_rate.uplus_login_rate;end if;
 new.updated_by:=auth.uid();new.updated_at:=clock_timestamp();return new;
end $$;
-- One database snapshot joins authoritative store rates to the original scoped employee rows.
create view public.employee_quality_reviews_effective with (security_invoker=true) as
 select r.month,r.user_id,r.store_name,
  case when s.month is not null then s.aixio_rate else r.aixio_rate end as aixio_rate,
  r.aixio_inactive_count,
  case when s.month is not null then s.uplus_login_rate else r.uplus_login_rate end as uplus_login_rate,
  r.uplus_unlogged_count
 from public.employee_quality_reviews r left join public.store_employee_quality_rates s on s.month=r.month and s.store_name=r.store_name;
revoke all on public.employee_quality_reviews_effective from public,anon,authenticated;
grant select on public.employee_quality_reviews_effective to authenticated,service_role;
