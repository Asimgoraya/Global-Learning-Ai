-- Server-scored quiz attempts and opt-in public leaderboard.
create table if not exists public.gla_leaderboard_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (char_length(btrim(nickname)) between 2 and 24),
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
create table if not exists public.gla_quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  quiz_id text not null check (quiz_id = any (array[
    'computer-lesson2','computer-lesson3','digital-lesson1','digital-lesson2','digital-lesson3',
    'english-lesson1','english-lesson2','english-lesson3','lesson1','lesson2','lesson3',
    'modern-ai-lesson1','modern-ai-lesson2','modern-ai-lesson3','modern-ai-lesson4','modern-ai-lesson5','modern-ai-lesson6'
  ])),
  score smallint not null check (score between 0 and 3),
  total smallint not null default 3 check (total = 3),
  created_at timestamptz not null default now()
);
create index if not exists gla_quiz_attempts_user_created_idx
  on public.gla_quiz_attempts(user_id, created_at desc);
alter table public.gla_leaderboard_profiles enable row level security;
alter table public.gla_quiz_attempts enable row level security;
revoke all on table public.gla_leaderboard_profiles, public.gla_quiz_attempts from public, anon, authenticated;
grant all on table public.gla_leaderboard_profiles, public.gla_quiz_attempts to service_role;

create or replace function public.gla_submit_quiz_attempt(p_user_id uuid, p_quiz_id text, p_answers jsonb)
returns table(attempt_id uuid, score integer, total integer)
language plpgsql
security definer
set search_path to ''
as $function$
declare
  answer_key integer[];
  answer_value jsonb;
  correct_count integer := 0;
  i integer;
  new_attempt uuid;
  submitted integer;
begin
  if p_user_id is null or p_quiz_id is null or jsonb_typeof(p_answers) <> 'array'
     or jsonb_array_length(p_answers) <> 3 then
    raise exception 'invalid quiz submission' using errcode = '22023';
  end if;
  answer_key := case p_quiz_id
    when 'computer-lesson2' then array[0,1,0] when 'computer-lesson3' then array[0,1,2]
    when 'digital-lesson1' then array[0,0,0] when 'digital-lesson2' then array[0,0,1]
    when 'digital-lesson3' then array[0,0,0]
    when 'english-lesson1' then array[1,0,2] when 'english-lesson2' then array[1,0,0]
    when 'english-lesson3' then array[0,1,1]
    when 'lesson1' then array[0,1,1] when 'lesson2' then array[0,0,1] when 'lesson3' then array[0,0,0]
    when 'modern-ai-lesson1' then array[0,1,1] when 'modern-ai-lesson2' then array[1,0,0]
    when 'modern-ai-lesson3' then array[1,1,0] when 'modern-ai-lesson4' then array[0,0,1]
    when 'modern-ai-lesson5' then array[0,0,0] when 'modern-ai-lesson6' then array[0,1,0]
    else null end;
  if answer_key is null then raise exception 'unknown quiz' using errcode = '22023'; end if;
  for i in 0..2 loop
    answer_value := p_answers -> i;
    if jsonb_typeof(answer_value) <> 'number' or (answer_value #>> '{}') !~ '^[0-2]$' then
      raise exception 'invalid answer value' using errcode = '22023';
    end if;
    submitted := (answer_value #>> '{}')::integer;
    if submitted = answer_key[i+1] then correct_count := correct_count + 1; end if;
  end loop;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text, 0));
  if (select count(*) from public.gla_quiz_attempts a
      where a.user_id = p_user_id and a.created_at > now() - interval '1 hour') >= 20 then
    raise exception 'quiz submission rate limit exceeded' using errcode = 'P0001';
  end if;
  insert into public.gla_quiz_attempts(user_id, quiz_id, score, total)
    values (p_user_id, p_quiz_id, correct_count, 3) returning id into new_attempt;
  return query select new_attempt, correct_count, 3;
end;
$function$;

create or replace function public.gla_update_leaderboard_profile(p_user_id uuid, p_nickname text, p_enabled boolean)
returns table(nickname text, enabled boolean)
language plpgsql
security definer
set search_path to ''
as $function$
declare clean_nickname text := btrim(coalesce(p_nickname, ''));
begin
  if p_user_id is null or p_enabled is null
     or char_length(clean_nickname) not between 2 and 24
     or clean_nickname ~ '[[:cntrl:]<>]' then
    raise exception 'invalid leaderboard profile' using errcode = '22023';
  end if;
  insert into public.gla_leaderboard_profiles(user_id, nickname, enabled, updated_at)
    values (p_user_id, clean_nickname, p_enabled, now())
  on conflict (user_id) do update
    set nickname = excluded.nickname, enabled = excluded.enabled, updated_at = now();
  return query select p.nickname, p.enabled
    from public.gla_leaderboard_profiles p where p.user_id = p_user_id;
end;
$function$;

create or replace function public.gla_get_leaderboard()
returns table(rank bigint, nickname text, total_score bigint, total_possible bigint, completed_quizzes bigint)
language sql
security definer
set search_path to ''
as $function$
with best_per_quiz as (
  select a.user_id, a.quiz_id, max(a.score)::bigint best_score, max(a.total)::bigint best_total
  from public.gla_quiz_attempts a group by a.user_id, a.quiz_id
), totals as (
  select b.user_id, sum(b.best_score)::bigint earned, sum(b.best_total)::bigint possible,
         count(*)::bigint completed
  from best_per_quiz b group by b.user_id
), eligible as (
  select p.nickname, t.earned, t.possible, t.completed
  from totals t join public.gla_leaderboard_profiles p on p.user_id = t.user_id
  where p.enabled = true
), ranked as (
  select dense_rank() over(order by e.earned desc, e.possible desc) place,
         e.nickname, e.earned, e.possible, e.completed
  from eligible e
)
select r.place, r.nickname, r.earned, r.possible, r.completed
from ranked r order by r.place, r.nickname limit 100;
$function$;

revoke all on function public.gla_submit_quiz_attempt(uuid,text,jsonb) from public, anon, authenticated;
revoke all on function public.gla_update_leaderboard_profile(uuid,text,boolean) from public, anon, authenticated;
revoke all on function public.gla_get_leaderboard() from public, anon, authenticated;
grant execute on function public.gla_submit_quiz_attempt(uuid,text,jsonb) to service_role;
grant execute on function public.gla_update_leaderboard_profile(uuid,text,boolean) to service_role;
grant execute on function public.gla_get_leaderboard() to service_role;
