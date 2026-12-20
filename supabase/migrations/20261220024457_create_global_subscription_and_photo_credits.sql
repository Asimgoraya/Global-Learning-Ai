create table if not exists public.gla_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_code text not null default 'global_learning_ai'
    check (product_code = 'global_learning_ai'),
  plan_code text not null
    check (plan_code in ('global_plus')),
  status text not null default 'pending'
    check (status in ('pending','active','trialing','past_due','canceled','expired')),
  provider text not null
    check (provider in ('manual','stripe','paypal','paddle','lemonsqueezy')),
  provider_subscription_id text unique,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists gla_subscriptions_user_product_status_idx
  on public.gla_subscriptions (user_id, product_code, status, current_period_end desc);

-- The original Pi-specific daily usage table is intentionally left untouched.
-- A separate Global Learning AI account-based usage table is created in the follow-up migration.
alter table public.gla_subscriptions enable row level security;
revoke all on table public.gla_subscriptions from anon, authenticated;
grant select, insert, update, delete on table public.gla_subscriptions to service_role;
