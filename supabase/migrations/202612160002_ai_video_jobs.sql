-- Private ledger for AI video jobs. Apply before enabling PI_VIDEO_STUDIO_ENABLED.
create table if not exists public.ai_video_jobs (
 id uuid primary key default gen_random_uuid(),
 pi_uid text not null,
 client_job_id uuid not null,
 fal_request_id text,
 status_url text,
 response_url text,
 model_id text not null check(model_id in ('fal-ai/kling-video/v3/standard/text-to-video','fal-ai/kling-video/v3/standard/image-to-video')),
 status text not null default 'submitting' check(status in ('submitting','IN_QUEUE','IN_PROGRESS','COMPLETED','FAILED')),
 video_url text,
 error_code text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(pi_uid,client_job_id),
 unique(fal_request_id)
);
create index if not exists ai_video_jobs_uid_created_idx on public.ai_video_jobs(pi_uid,created_at desc);
alter table public.ai_video_jobs enable row level security;
revoke all on public.ai_video_jobs from public,anon,authenticated;
grant select,insert,update on public.ai_video_jobs to service_role;
