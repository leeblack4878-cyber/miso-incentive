-- Confirmed employee clawbacks, separate from employee-editable sale records.
create table public.employee_quality_reviews (
 month text not null check(month ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$' and month>='2026-12'),
 user_id uuid not null references public.profiles(id),
 store_name text not null,
 aixio_rate numeric check(aixio_rate between 0 and 100),
 aixio_inactive_count integer check(aixio_inactive_count>=0),
 uplus_login_rate numeric check(uplus_login_rate between 0 and 100),
 uplus_unlogged_count integer check(uplus_unlogged_count>=0),
 updated_by uuid not null default auth.uid(),
 updated_at timestamptz not null default clock_timestamp(),
 history jsonb not null default '[]'::jsonb,
 primary key(month,user_id)
);
alter table public.employee_quality_reviews enable row level security;
revoke all on public.employee_quality_reviews from public,anon,authenticated;
grant select,insert,update on public.employee_quality_reviews to authenticated;
grant all on public.employee_quality_reviews to service_role;
create policy employee_quality_read on public.employee_quality_reviews for select to authenticated
 using (exists(select 1 from public.profiles v where v.id=auth.uid() and v.active and v.status='approved') and (user_id=auth.uid() or public.can_write_target(user_id)));
create policy employee_quality_insert on public.employee_quality_reviews for insert to authenticated
 with check(public.can_write_target(user_id) and exists(select 1 from public.profiles v where v.id=auth.uid() and v.active and v.status='approved' and v.role in ('admin','super_admin')));
create policy employee_quality_update on public.employee_quality_reviews for update to authenticated
 using(public.can_write_target(user_id) and exists(select 1 from public.profiles v where v.id=auth.uid() and v.active and v.status='approved' and v.role in ('admin','super_admin')))
 with check(public.can_write_target(user_id) and exists(select 1 from public.profiles v where v.id=auth.uid() and v.active and v.status='approved' and v.role in ('admin','super_admin')));
create function public.stamp_employee_quality_review() returns trigger
 language plpgsql security invoker set search_path=public as $$
begin
 if auth.uid() is null then raise exception '인증된 관리자가 필요합니다.' using errcode='42501'; end if;
 if TG_OP='UPDATE' then
  if new.month<>old.month or new.user_id<>old.user_id or new.store_name<>old.store_name then raise exception '귀속 월·직원·매장은 변경할 수 없습니다.' using errcode='42501'; end if;
  new.history:=old.history||jsonb_build_array(jsonb_build_object('changed_at',clock_timestamp(),'changed_by',auth.uid(),'previous',to_jsonb(old)-'history'));
 else
  if not exists(select 1 from public.profiles p where p.id=new.user_id and p.store_name=new.store_name) then raise exception '확인한 직원 매장과 일치하지 않습니다.'; end if;
  new.history:='[]'::jsonb;
 end if;
 new.updated_by:=auth.uid();new.updated_at:=clock_timestamp();return new;
end $$;
revoke all on function public.stamp_employee_quality_review() from public,anon;
grant execute on function public.stamp_employee_quality_review() to authenticated;
create trigger stamp_employee_quality_review before insert or update on public.employee_quality_reviews for each row execute function public.stamp_employee_quality_review();
