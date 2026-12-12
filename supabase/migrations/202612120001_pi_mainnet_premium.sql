-- Pi Mainnet Premium: one verified 1 Pi payment grants 30 days.
create table if not exists public.pi_premium_payments (
  payment_id text primary key,
  pi_uid text not null,
  txid text not null unique,
  amount numeric(20,8) not null check (amount = 1),
  network text not null check (network = 'Pi Network'),
  product text not null check (product = 'global-learning-ai'),
  created_at timestamptz not null default now()
);

create table if not exists public.pi_premium_subscriptions (
  pi_uid text primary key,
  starts_at timestamptz not null,
  expires_at timestamptz not null,
  last_payment_id text not null references public.pi_premium_payments(payment_id),
  updated_at timestamptz not null default now()
);

alter table public.pi_premium_payments enable row level security;
alter table public.pi_premium_subscriptions enable row level security;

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
returns table(subscription_starts_at timestamptz, subscription_expires_at timestamptz, payment_was_new boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_inserted integer;
  v_starts timestamptz;
  v_expires timestamptz;
  v_existing public.pi_premium_payments%rowtype;
begin
  if p_payment_id is null or p_payment_id = '' or p_pi_uid is null or p_pi_uid = ''
     or p_txid is null or p_txid = '' or p_amount <> 1
     or p_network <> 'Pi Network' or p_product <> 'global-learning-ai' then
    raise exception 'Invalid verified Pi payment details';
  end if;

  insert into public.pi_premium_payments(payment_id, pi_uid, txid, amount, network, product)
  values (p_payment_id, p_pi_uid, p_txid, p_amount, p_network, p_product)
  on conflict (payment_id) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted = 0 then
    select * into v_existing from public.pi_premium_payments where payment_id = p_payment_id;
    if not found or v_existing.pi_uid <> p_pi_uid or v_existing.txid <> p_txid
       or v_existing.amount <> p_amount or v_existing.network <> p_network
       or v_existing.product <> p_product then
      raise exception 'Payment ID conflicts with an existing payment';
    end if;
    select s.starts_at, s.expires_at into v_starts, v_expires
      from public.pi_premium_subscriptions s where s.pi_uid = p_pi_uid;
    return query select v_starts, v_expires, false;
    return;
  end if;

  insert into public.pi_premium_subscriptions(pi_uid, starts_at, expires_at, last_payment_id)
  values (p_pi_uid, v_now, v_now + interval '30 days', p_payment_id)
  on conflict (pi_uid) do update
    set starts_at = case when public.pi_premium_subscriptions.expires_at > v_now
                         then public.pi_premium_subscriptions.starts_at else v_now end,
        expires_at = greatest(public.pi_premium_subscriptions.expires_at, v_now) + interval '30 days',
        last_payment_id = excluded.last_payment_id,
        updated_at = v_now
  returning starts_at, expires_at into v_starts, v_expires;

  return query select v_starts, v_expires, true;
end;
$$;

revoke all on function public.grant_pi_premium_subscription(text,text,text,numeric,text,text) from public, anon, authenticated;
grant execute on function public.grant_pi_premium_subscription(text,text,text,numeric,text,text) to service_role;
