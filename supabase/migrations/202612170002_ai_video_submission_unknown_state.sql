-- Preserve jobs whose credit reservation or provider submission response was interrupted.
-- Such jobs must not be blindly resubmitted: the upstream operation may have succeeded.
alter table public.ai_video_jobs
  drop constraint if exists ai_video_jobs_status_check;

alter table public.ai_video_jobs
  add constraint ai_video_jobs_status_check
  check (status in ('submitting','SUBMISSION_UNKNOWN','IN_QUEUE','IN_PROGRESS','COMPLETED','FAILED'));
