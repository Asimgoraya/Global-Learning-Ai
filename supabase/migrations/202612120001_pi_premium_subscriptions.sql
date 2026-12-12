-- Global Learning AI: isolated Pi Mainnet Premium entitlement storage.
-- Apply this migration in the Supabase SQL Editor before enabling any Mainnet payment.
-- The service-role key must remain server-side (Netlify environment only).

create table if not exists public.pi_premium_payments (
  id bigint generated always as identity primary key,
  payment_id text not null unique,
  pi_uid text not null,
  txid text not null unique,
  amount numeric(20, 8) not null check (amount = 1),
  network text not null check (network = 'Pi Network'),
  product text not null check (product = 'global-learning-ai'),
  status text not null default 'completed' check (status = 'completed'),
  completed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.pi_premium_subscriptions (
  pi_uid text primary key,
  starts_at timestamptz not null,
  expires_at timestamptz not null,
  updated_at timestamptz not null default now(),
  constraint pi_premium_valid_period check (expires_at > starts_at)
);

create index if not exists pi_premium_subscriptions_expires_at_idx
  on public.pi_premium_subscriptions (expires_at);

alter table public.pi_premium_payments enable row level security;
alter table public.pi_premium_subscriptions enable row level security;

-- No client-side reads or writes are granted by this migration.
revoke all on public.pi_premium_payments from anon, authenticated;
revoke all on public.pi_premium_subscriptions from anon, authenticated;

create or replace function public.grant_pi_premium_subscription(
  p_payment_id text,
  p_pi_uid text,
  p_txid text,
  p_amount numeric,
  p_network text,
  p_product text
)
returns table (
  granted boolean,
  subscription_starts_at timestamptz,
  subscription_expires_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_inserted integer;
  v_start timestamptz;
  v_expiry timestamptz;
  v_existing public.pi_premium_payments%rowtype;
begin
  if p_payment_id is null or length(trim(p_payment_id)) = 0
     or p_pi_uid is null or length(trim(p_pi_uid)) = 0
     or p_txid is null or length(trim(p_txid)) = 0
     or p_amount is distinct from 1
     or p_network is distinct from 'Pi Network'
     or p_product is distinct from 'global-learning-ai' then
    raise exception 'Invalid verified payment details';
  end if;

  insert into public.pi_premium_payments
    (payment_id, pi_uid, txid, amount, network, product, status)
  values
    (p_payment_id, p_pi_uid, p_txid, p_amount, p_network, p_product, 'completed')
  on conflict (payment_id) do nothing;

  get diagnostics v_inserted = row_count;

  if v_inserted = 0 then
    select * into v_existing
      from public.pi_premium_payments
     where payment_id = p_payment_id;

    if not found or v_existing.pi_uid is distinct from p_pi_uid
       or v_existing.txid is distinct from p_txid
       or v_existing.amount is distinct from p_amount
       or v_existing.network is distinct from p_network
       or v_existing.product is distinct from p_product then
      raise exception 'Payment ID conflicts with an existing payment';
    end if;

    select s.starts_at, s.expires_at
      into v_start, v_expiry
      from public.pi_premium_subscriptions s
     where s.pi_uid = p_pi_uid;

    return query select false, v_start, v_expiry;
    return;
  end if;

  insert into public.pi_premium_subscriptions (pi_uid, starts_at, expires_at, updated_at)
  values (p_pi_uid, v_now, v_now + interval '30 days', v_now)
  on conflict (pi_uid) do update
    set starts_at = case
          when public.pi_premium_subscriptions.expires_at > v_now
            then public.pi_premium_subscriptions.starts_at
          else v_now
        end,
        expires_at = greatest(public.pi_premium_subscriptions.expires_at, v_now)
          + interval '30 days',
        updated_at = v_now
  returning starts_at, expires_at into v_start, v_expiry;

  return query select true, v_start, v_expiry;
end;
$$;

revoke all on function public.grant_pi_premium_subscription(text, text, text, numeric, text, text)
  from public, anon, authenticated;
grant execute on function public.grant_pi_premium_subscription(text, text, text, numeric, text, text)
  to service_role;
