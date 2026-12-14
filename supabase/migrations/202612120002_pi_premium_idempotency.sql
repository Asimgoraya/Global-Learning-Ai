-- Update the existing Pi Premium grant function with strict duplicate-payment validation.
-- Safe to run after 202612120001_pi_premium_subscriptions.sql.
-- Does not recreate tables.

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

    if not found
       or v_existing.pi_uid is distinct from p_pi_uid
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

  insert into public.pi_premium_subscriptions
    (pi_uid, starts_at, expires_at, updated_at)
  values
    (p_pi_uid, v_now, v_now + interval '30 days', v_now)
  on conflict (pi_uid) do update
    set starts_at = case
          when public.pi_premium_subscriptions.expires_at > v_now
            then public.pi_premium_subscriptions.starts_at
          else v_now
        end,
        expires_at = greatest(
          public.pi_premium_subscriptions.expires_at,
          v_now
        ) + interval '30 days',
        updated_at = v_now
  returning starts_at, expires_at into v_start, v_expiry;

  return query select true, v_start, v_expiry;
end;
$$;

revoke all on function public.grant_pi_premium_subscription(
  text, text, text, numeric, text, text
) from public, anon, authenticated;

grant execute on function public.grant_pi_premium_subscription(
  text, text, text, numeric, text, text
) to service_role;