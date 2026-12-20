create table if not exists public.gla_photo_studio_daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null default ((now() at time zone 'UTC')::date),
  used_count integer not null default 0 check (used_count >= 0 and used_count <= 20),
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_date)
);

alter table public.gla_photo_studio_daily_usage enable row level security;
revoke all on table public.gla_photo_studio_daily_usage from anon, authenticated;
grant select, insert, update, delete on table public.gla_photo_studio_daily_usage to service_role;

create or replace function public.consume_photo_studio_credit(p_user_id uuid)
returns table(allowed boolean, remaining integer, plan_code text)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_used integer;
  v_limit integer := 2;
  v_plan text := 'free';
  v_today date := (now() at time zone 'UTC')::date;
begin
  if p_user_id is null then
    raise exception 'User ID is required';
  end if;

  if exists (
    select 1
    from public.gla_subscriptions s
    where s.user_id = p_user_id
      and s.product_code = 'global_learning_ai'
      and s.plan_code = 'global_plus'
      and s.status in ('active','trialing')
      and (s.current_period_end is null or s.current_period_end > now())
  ) then
    v_limit := 20;
    v_plan := 'global_plus';
  end if;

  insert into public.gla_photo_studio_daily_usage (user_id, usage_date, used_count)
  values (p_user_id, v_today, 1)
  on conflict (user_id, usage_date) do update
    set used_count = public.gla_photo_studio_daily_usage.used_count + 1,
        updated_at = now()
    where public.gla_photo_studio_daily_usage.used_count < v_limit
  returning used_count into v_used;

  if not found then
    select u.used_count into v_used
    from public.gla_photo_studio_daily_usage u
    where u.user_id = p_user_id and u.usage_date = v_today;

    return query select false, greatest(0, v_limit - coalesce(v_used, v_limit)), v_plan;
    return;
  end if;

  return query select true, greatest(0, v_limit - v_used), v_plan;
end;
$function$;

revoke all on function public.consume_photo_studio_credit(uuid) from public, anon, authenticated;
grant execute on function public.consume_photo_studio_credit(uuid) to service_role;
