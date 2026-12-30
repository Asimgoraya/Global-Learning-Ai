-- Extend the existing private video-job ledger for Global Learning AI account auth.
-- The uid is namespaced as gla:<auth.users.id> by the server; no browser writes are granted.
alter table public.ai_video_jobs
  drop constraint if exists ai_video_jobs_status_check;

alter table public.ai_video_jobs
  add constraint ai_video_jobs_status_check
  check (status = any (array[
    'submitting',
    'SUBMISSION_UNKNOWN',
    'SUBMITTED_SYNC_PENDING',
    'IN_QUEUE',
    'IN_PROGRESS',
    'COMPLETED',
    'FAILED'
  ]::text[]));
