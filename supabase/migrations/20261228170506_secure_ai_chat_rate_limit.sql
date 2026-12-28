-- Production migration source recovered from the applied Production schema.
-- Per-user AI chat throttle. Server/service role only; no client policy is granted.
create table if not exists public.gla_ai_chat_rate_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  window_started_at timestamptz not null,
  request_count integer not null default 0 check (request_count >= 0),
  primary key (user_id, window_started_at)
);
alter table public.gla_ai_chat_rate_limits enable row level security;
revoke all on table public.gla_ai_chat_rate_limits from public, anon, authenticated;
grant all on table public.gla_ai_chat_rate_limits to service_role;

create or replace function public.consume_ai_chat_request(p_user_id uuid)
returns table(allowed boolean, remaining integer)
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_window timestamptz := date_trunc('minute', now());
  v_count integer;
  v_limit constant integer := 20;
begin
  if p_user_id is null then raise exception 'User ID is required'; end if;
  insert into public.gla_ai_chat_rate_limits(user_id, window_started_at, request_count)
  values (p_user_id, v_window, 1)
  on conflict (user_id, window_started_at) do update
    set request_count = public.gla_ai_chat_rate_limits.request_count + 1
    where public.gla_ai_chat_rate_limits.request_count < v_limit
  returning request_count into v_count;
  if not found then return query select false, 0; return; end if;
  delete from public.gla_ai_chat_rate_limits
    where window_started_at < now() - interval '2 hours';
  return query select true, greatest(0, v_limit - v_count);
end;
$function$;
revoke all on function public.consume_ai_chat_request(uuid) from public, anon, authenticated;
grant execute on function public.consume_ai_chat_request(uuid) to service_role;
