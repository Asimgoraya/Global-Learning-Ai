-- Refund a Photo Studio credit only after a definitive provider rejection.
-- The function is service-role only; callers must pass the authenticated user ID
-- verified by Supabase Auth in the Netlify function.

create or replace function public.refund_photo_studio_credit(p_user_id uuid)
returns table(refunded boolean, remaining integer)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_limit integer := 2;
  v_used integer;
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
       and s.status in ('active', 'trialing')
       and (s.current_period_end is null or s.current_period_end > now())
  ) then
    v_limit := 20;
  end if;

  update public.photo_studio_daily_usage u
     set used_count = greatest(0, u.used_count - 1),
         updated_at = now()
   where u.user_id = p_user_id
     and u.usage_date = v_today
     and u.used_count > 0
  returning u.used_count into v_used;

  if not found then
    return query select false, 0;
    return;
  end if;

  return query select true, greatest(0, v_limit - v_used);
end;
$function$;

revoke all on function public.refund_photo_studio_credit(uuid)
  from public, anon, authenticated;
grant execute on function public.refund_photo_studio_credit(uuid)
  to service_role;
