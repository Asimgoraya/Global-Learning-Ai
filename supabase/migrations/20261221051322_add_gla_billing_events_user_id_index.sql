-- Support user-scoped billing event lookups and efficient auth.users deletion handling.
-- This additive index is applied in production migration 20261221051322.
create index if not exists gla_billing_events_user_id_idx
  on public.gla_billing_events (user_id);
