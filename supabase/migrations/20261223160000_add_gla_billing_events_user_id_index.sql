-- Add a supporting index for the billing-events user foreign key.
-- This improves lookups and avoids full scans when an auth user is deleted.
CREATE INDEX IF NOT EXISTS gla_billing_events_user_id_idx
  ON public.gla_billing_events (user_id);
