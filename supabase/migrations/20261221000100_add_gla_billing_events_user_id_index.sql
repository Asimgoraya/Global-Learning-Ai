-- Support user-scoped billing event lookups and efficient auth.users deletion handling.
-- This is additive and safe for the currently small audit table.
create index if not exists gla_billing_events_user_id_idx
  on public.gla_billing_events (user_id);
