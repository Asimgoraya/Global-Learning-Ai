-- Keep legacy Pi UID Photo Studio usage isolated from the account-based
-- Global Learning AI usage table. The latter uses user_id UUID; this legacy
-- function must never assume that table has a pi_uid column.

create table if not exists public.pi_photo_studio_daily_usage (
  pi_uid text not null,
  usage_date date not null default ((now() at time zone 'UTC')::date),
  used_count integer not null default 0 check (used_count between 0 and 2),
  updated_at timestamptz not null default now(),
  primary key (pi_uid, usage_date)
);

alter table public.pi_photo_studio_daily_usage enable row level security;
revoke all on table public.pi_photo_studio_daily_usage from public, anon, authenticated;
grant select, insert, update, delete on table public.pi_photo_studio_daily_usage to service_role;

create or replace function public.consume_photo_studio_free_credit(p_pi_uid text)
returns table (allowed boolean, remaining integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_used integer;
  v_usage_date date := (now() at time zone 'UTC')::date;
begin
  if p_pi_uid is null or length(trim(p_pi_uid)) = 0 then
    raise exception 'Pi UID is required';
  end if;

  insert into public.pi_photo_studio_daily_usage (pi_uid, usage_date, used_count)
  values (p_pi_uid, v_usage_date, 1)
  on conflict (pi_uid, usage_date) do update
    set used_count = public.pi_photo_studio_daily_usage.used_count + 1,
        updated_at = now()
    where public.pi_photo_studio_daily_usage.used_count < 2
  returning used_count into v_used;

  if not found then
    select used_count into v_used
    from public.pi_photo_studio_daily_usage
    where pi_uid = p_pi_uid and usage_date = v_usage_date;
    return query select false, greatest(0, 2 - coalesce(v_used, 2));
    return;
  end if;

  return query select true, greatest(0, 2 - v_used);
end;
$$;

revoke all on function public.consume_photo_studio_free_credit(text)
  from public, anon, authenticated;
grant execute on function public.consume_photo_studio_free_credit(text)
  to service_role;
