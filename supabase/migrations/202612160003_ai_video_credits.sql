-- Atomic AI Video Studio credit reservations.
-- 1 credit = 5 seconds, silent. 10 seconds or native audio costs 2 credits.
-- Per Pi UID: maximum 2 credits/day. Global pilot cap: 4 credits/day.
create table if not exists public.ai_video_credit_daily_usage (
 usage_date date not null,
 pi_uid text not null,
 credits_used integer not null default 0 check(credits_used >= 0),
 primary key(usage_date,pi_uid)
);
create table if not exists public.ai_video_credit_global_usage (
 usage_date date primary key,
 credits_used integer not null default 0 check(credits_used >= 0)
);
create table if not exists public.ai_video_credit_reservations (
 job_id uuid primary key references public.ai_video_jobs(id) on delete cascade,
 pi_uid text not null,
 usage_date date not null,
 credits integer not null check(credits between 1 and 2),
 state text not null default 'reserved' check(state in ('reserved','committed','released')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.ai_video_credit_daily_usage enable row level security;
alter table public.ai_video_credit_global_usage enable row level security;
alter table public.ai_video_credit_reservations enable row level security;
revoke all on public.ai_video_credit_daily_usage,public.ai_video_credit_global_usage,public.ai_video_credit_reservations from public,anon,authenticated;
grant select,insert,update on public.ai_video_credit_daily_usage,public.ai_video_credit_global_usage,public.ai_video_credit_reservations to service_role;

create or replace function public.reserve_ai_video_credits(p_pi_uid text,p_job_id uuid,p_credits integer)
returns table(allowed boolean,remaining_user_credits integer,remaining_global_credits integer)
language plpgsql security definer set search_path=public,pg_temp as $$
declare
 v_day date := (now() at time zone 'UTC')::date;
 v_existing ai_video_credit_reservations%rowtype;
 v_user_used integer;
 v_global_used integer;
begin
 if p_pi_uid is null or length(p_pi_uid)<1 or p_job_id is null or p_credits not between 1 and 2 then
   raise exception 'Invalid video credit reservation';
 end if;
 select * into v_existing from ai_video_credit_reservations where job_id=p_job_id for update;
 if found then
   -- Idempotency is valid only for the exact same owner and credit amount.
   if v_existing.pi_uid <> p_pi_uid or v_existing.credits <> p_credits then
     return query select false,0,0;
     return;
   end if;
   select credits_used into v_user_used from ai_video_credit_daily_usage where usage_date=v_existing.usage_date and pi_uid=p_pi_uid;
   select credits_used into v_global_used from ai_video_credit_global_usage where usage_date=v_existing.usage_date;
   return query select (v_existing.state in ('reserved','committed')),
     greatest(0,2-coalesce(v_user_used,0)),greatest(0,4-coalesce(v_global_used,0));
   return;
 end if;
 insert into ai_video_credit_global_usage(usage_date,credits_used) values(v_day,0) on conflict do nothing;
 select credits_used into v_global_used from ai_video_credit_global_usage where usage_date=v_day for update;
 insert into ai_video_credit_daily_usage(usage_date,pi_uid,credits_used) values(v_day,p_pi_uid,0) on conflict do nothing;
 select credits_used into v_user_used from ai_video_credit_daily_usage where usage_date=v_day and pi_uid=p_pi_uid for update;
 if v_user_used+p_credits>2 or v_global_used+p_credits>4 then
   return query select false,greatest(0,2-v_user_used),greatest(0,4-v_global_used);
   return;
 end if;
 update ai_video_credit_daily_usage set credits_used=credits_used+p_credits where usage_date=v_day and pi_uid=p_pi_uid;
 update ai_video_credit_global_usage set credits_used=credits_used+p_credits where usage_date=v_day;
 insert into ai_video_credit_reservations(job_id,pi_uid,usage_date,credits,state) values(p_job_id,p_pi_uid,v_day,p_credits,'reserved');
 return query select true,2-(v_user_used+p_credits),4-(v_global_used+p_credits);
end; $$;

create or replace function public.finalize_ai_video_credits(p_job_id uuid,p_success boolean)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare r ai_video_credit_reservations%rowtype;
begin
 select * into r from ai_video_credit_reservations where job_id=p_job_id for update;
 if not found then return false; end if;
 if r.state='committed' then return p_success; end if;
 if r.state='released' then return not p_success; end if;
 if p_success then
   update ai_video_credit_reservations set state='committed',updated_at=now() where job_id=p_job_id;
 else
   update ai_video_credit_daily_usage set credits_used=greatest(0,credits_used-r.credits) where usage_date=r.usage_date and pi_uid=r.pi_uid;
   update ai_video_credit_global_usage set credits_used=greatest(0,credits_used-r.credits) where usage_date=r.usage_date;
   update ai_video_credit_reservations set state='released',updated_at=now() where job_id=p_job_id;
 end if;
 return true;
end; $$;
revoke all on function public.reserve_ai_video_credits(text,uuid,integer) from public,anon,authenticated;
revoke all on function public.finalize_ai_video_credits(uuid,boolean) from public,anon,authenticated;
grant execute on function public.reserve_ai_video_credits(text,uuid,integer) to service_role;
grant execute on function public.finalize_ai_video_credits(uuid,boolean) to service_role;
