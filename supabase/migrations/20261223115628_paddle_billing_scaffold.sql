-- Paddle Billing scaffold for Global Plus.
--
-- Additive only: does not recreate public.gla_subscriptions, does not change
-- public.consume_photo_studio_credit, and does not touch any Pi tables.
-- Every object here is reachable only through the service_role key used by
-- Netlify Functions; anon and authenticated roles have no access.

-- 1. Extra provider metadata on the existing subscription mirror.
alter table public.gla_subscriptions
  add column if not exists provider_customer_id text,
  add column if not exists provider_price_id text,
  add column if not exists provider_product_id text,
  add column if not exists provider_status text,
  add column if not exists provider_environment text
    check (provider_environment is null or provider_environment in ('sandbox','production')),
  add column if not exists scheduled_change_action text,
  add column if not exists scheduled_change_effective_at timestamptz,
  add column if not exists canceled_at timestamptz,
  -- Version of the provider entity last applied (Paddle data.updated_at, or
  -- the event occurred_at). Older webhook deliveries never overwrite newer state.
  add column if not exists provider_state_updated_at timestamptz;

create index if not exists gla_subscriptions_provider_customer_idx
  on public.gla_subscriptions (provider, provider_customer_id);

-- 2. Server-created checkouts. A Paddle subscription is bound to a Supabase
-- user only when its originating transaction was created by our server for
-- that verified user. Client-side custom_data alone is never trusted.
create table if not exists public.gla_paddle_checkout_sessions (
  transaction_id text primary key check (transaction_id ~ '^txn_[a-z0-9]+$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_code text not null default 'global_learning_ai'
    check (product_code = 'global_learning_ai'),
  plan_code text not null default 'global_plus'
    check (plan_code = 'global_plus'),
  price_id text not null check (price_id ~ '^pri_[a-z0-9]+$'),
  paddle_environment text not null check (paddle_environment in ('sandbox','production')),
  created_at timestamptz not null default now()
);

create index if not exists gla_paddle_checkout_sessions_user_idx
  on public.gla_paddle_checkout_sessions (user_id, created_at desc);

-- 3. Webhook audit log with a unique event id for idempotency.
-- Stores identifiers and outcomes only: no card data, addresses, emails or raw payloads.
create table if not exists public.gla_billing_events (
  id bigint generated always as identity primary key,
  provider text not null check (provider in ('paddle')),
  event_id text not null,
  event_type text not null,
  occurred_at timestamptz not null,
  paddle_environment text not null check (paddle_environment in ('sandbox','production')),
  provider_subscription_id text,
  provider_customer_id text,
  provider_transaction_id text,
  user_id uuid references auth.users(id) on delete set null,
  outcome text not null check (outcome in ('recorded','applied','stale','ignored')),
  outcome_reason text,
  received_at timestamptz not null default now(),
  constraint gla_billing_events_provider_event_key unique (provider, event_id)
);

create index if not exists gla_billing_events_subscription_idx
  on public.gla_billing_events (provider_subscription_id, occurred_at desc);

alter table public.gla_paddle_checkout_sessions enable row level security;
alter table public.gla_billing_events enable row level security;

revoke all on table public.gla_paddle_checkout_sessions from public, anon, authenticated;
revoke all on table public.gla_billing_events from public, anon, authenticated;
grant select, insert on table public.gla_paddle_checkout_sessions to service_role;
grant select, insert, update on table public.gla_billing_events to service_role;

-- 4. Atomic, idempotent webhook application.
-- Runs in one transaction: if anything fails, the event id is not stored,
-- the function returns a non-2xx to Paddle, and Paddle retries later.
create or replace function public.gla_apply_paddle_event(
  p_event_id text,
  p_event_type text,
  p_occurred_at timestamptz,
  p_environment text,
  p_entity_kind text,
  p_ignore_reason text,
  p_subscription_id text,
  p_customer_id text,
  p_transaction_id text,
  p_claimed_user_id uuid,
  p_price_id text,
  p_product_id text,
  p_status text,
  p_provider_status text,
  p_period_start timestamptz,
  p_period_end timestamptz,
  p_scheduled_action text,
  p_scheduled_effective_at timestamptz,
  p_canceled_at timestamptz,
  p_entity_updated_at timestamptz
)
returns table(result_outcome text, result_reason text, result_user_id uuid)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_event_row bigint;
  v_existing public.gla_subscriptions%rowtype;
  v_session public.gla_paddle_checkout_sessions%rowtype;
  v_user uuid;
  v_version timestamptz := coalesce(p_entity_updated_at, p_occurred_at);
  v_row uuid;
  v_outcome text;
  v_reason text;
begin
  if p_event_id is null or p_event_id !~ '^evt_[a-z0-9]+$' then
    raise exception 'Invalid Paddle event id';
  end if;
  if p_occurred_at is null then
    raise exception 'Paddle event occurred_at is required';
  end if;
  if p_environment not in ('sandbox','production') then
    raise exception 'Invalid Paddle environment';
  end if;
  if p_entity_kind not in ('subscription','transaction','other') then
    raise exception 'Invalid entity kind';
  end if;
  if p_status is not null and p_status not in ('pending','active','trialing','past_due','canceled','expired') then
    raise exception 'Invalid subscription status';
  end if;

  -- Claim the event id. A duplicate delivery changes nothing.
  insert into public.gla_billing_events (
    provider, event_id, event_type, occurred_at, paddle_environment,
    provider_subscription_id, provider_customer_id, provider_transaction_id, outcome
  ) values (
    'paddle', p_event_id, left(p_event_type, 100), p_occurred_at, p_environment,
    p_subscription_id, p_customer_id, p_transaction_id, 'recorded'
  )
  on conflict (provider, event_id) do nothing
  returning id into v_event_row;

  if v_event_row is null then
    return query select 'duplicate'::text, null::text, null::uuid;
    return;
  end if;

  if p_ignore_reason is not null then
    v_outcome := 'ignored';
    v_reason := left(p_ignore_reason, 100);
  elsif p_entity_kind = 'other' or p_subscription_id is null then
    v_outcome := 'recorded';
    v_reason := 'no_subscription_change';
  else
    -- Resolve the owner: an existing bound row wins; otherwise the
    -- server-created checkout session for this transaction.
    select * into v_existing
    from public.gla_subscriptions s
    where s.provider_subscription_id = p_subscription_id
    for update;

    if found then
      if v_existing.provider <> 'paddle' then
        v_outcome := 'ignored'; v_reason := 'subscription_id_conflict';
      elsif v_existing.provider_environment is not null and v_existing.provider_environment <> p_environment then
        v_outcome := 'ignored'; v_reason := 'environment_mismatch';
      elsif p_claimed_user_id is not null and p_claimed_user_id <> v_existing.user_id then
        v_outcome := 'ignored'; v_reason := 'user_mismatch';
      else
        v_user := v_existing.user_id;
      end if;
    else
      if p_transaction_id is null then
        v_outcome := 'ignored'; v_reason := 'no_checkout_binding';
      else
        select * into v_session
        from public.gla_paddle_checkout_sessions c
        where c.transaction_id = p_transaction_id;

        if not found then
          v_outcome := 'ignored'; v_reason := 'unknown_checkout';
        elsif v_session.paddle_environment <> p_environment then
          v_outcome := 'ignored'; v_reason := 'environment_mismatch';
        elsif p_claimed_user_id is distinct from v_session.user_id then
          v_outcome := 'ignored'; v_reason := 'user_mismatch';
        elsif not exists (select 1 from auth.users u where u.id = v_session.user_id) then
          v_outcome := 'ignored'; v_reason := 'unknown_user';
        else
          v_user := v_session.user_id;
        end if;
      end if;
    end if;

    if v_user is not null and p_entity_kind = 'transaction' then
      -- Transactions only bind ids. Status and period come from subscription events.
      insert into public.gla_subscriptions as s (
        user_id, product_code, plan_code, status, provider,
        provider_subscription_id, provider_customer_id, provider_price_id,
        provider_product_id, provider_environment
      ) values (
        v_user, 'global_learning_ai', 'global_plus', 'pending', 'paddle',
        p_subscription_id, p_customer_id, p_price_id, p_product_id, p_environment
      )
      on conflict (provider_subscription_id) do update
        set provider_customer_id = coalesce(s.provider_customer_id, excluded.provider_customer_id),
            updated_at = now()
        where s.provider = 'paddle' and s.user_id = excluded.user_id
      returning s.id into v_row;

      v_outcome := case when v_row is null then 'ignored' else 'applied' end;
      v_reason := case when v_row is null then 'binding_conflict' else 'transaction_bound' end;
    elsif v_user is not null then
      insert into public.gla_subscriptions as s (
        user_id, product_code, plan_code, status, provider,
        provider_subscription_id, provider_customer_id, provider_price_id,
        provider_product_id, provider_status, provider_environment,
        current_period_start, current_period_end, cancel_at_period_end,
        scheduled_change_action, scheduled_change_effective_at, canceled_at,
        provider_state_updated_at, updated_at
      ) values (
        v_user, 'global_learning_ai', 'global_plus', p_status, 'paddle',
        p_subscription_id, p_customer_id, p_price_id,
        p_product_id, left(p_provider_status, 40), p_environment,
        p_period_start, p_period_end, coalesce(p_scheduled_action = 'cancel', false),
        left(p_scheduled_action, 40), p_scheduled_effective_at, p_canceled_at,
        v_version, now()
      )
      on conflict (provider_subscription_id) do update
        set status = excluded.status,
            provider_customer_id = coalesce(excluded.provider_customer_id, s.provider_customer_id),
            provider_price_id = coalesce(excluded.provider_price_id, s.provider_price_id),
            provider_product_id = coalesce(excluded.provider_product_id, s.provider_product_id),
            provider_status = excluded.provider_status,
            provider_environment = excluded.provider_environment,
            current_period_start = coalesce(excluded.current_period_start, s.current_period_start),
            current_period_end = coalesce(excluded.current_period_end, s.current_period_end),
            cancel_at_period_end = excluded.cancel_at_period_end,
            scheduled_change_action = excluded.scheduled_change_action,
            scheduled_change_effective_at = excluded.scheduled_change_effective_at,
            canceled_at = excluded.canceled_at,
            provider_state_updated_at = excluded.provider_state_updated_at,
            updated_at = now()
        where s.provider = 'paddle'
          and s.user_id = excluded.user_id
          and (s.provider_state_updated_at is null
               or s.provider_state_updated_at <= excluded.provider_state_updated_at)
      returning s.id into v_row;

      v_outcome := case when v_row is null then 'stale' else 'applied' end;
      v_reason := case when v_row is null then 'older_than_stored_state' else 'subscription_synced' end;
    end if;
  end if;

  update public.gla_billing_events e
    set outcome = v_outcome,
        outcome_reason = v_reason,
        user_id = v_user
  where e.id = v_event_row;

  return query select v_outcome, v_reason, v_user;
end;
$function$;

revoke all on function public.gla_apply_paddle_event(
  text, text, timestamptz, text, text, text, text, text, text, uuid, text, text,
  text, text, timestamptz, timestamptz, text, timestamptz, timestamptz, timestamptz
) from public, anon, authenticated;
grant execute on function public.gla_apply_paddle_event(
  text, text, timestamptz, text, text, text, text, text, text, uuid, text, text,
  text, text, timestamptz, timestamptz, text, timestamptz, timestamptz, timestamptz
) to service_role;
