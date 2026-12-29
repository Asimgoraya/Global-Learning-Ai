-- Authenticated students may only manage their own completion markers.
create table if not exists public.student_lesson_progress (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_id text not null check (lesson_id = any (array[
    'computer-lesson1','computer-lesson2','computer-lesson3',
    'ai-lesson1','ai-lesson2','ai-lesson3',
    'english-lesson1','english-lesson2','english-lesson3',
    'digital-lesson1','digital-lesson2','digital-lesson3',
    'modern-ai-lesson1','modern-ai-lesson2','modern-ai-lesson3',
    'modern-ai-lesson4','modern-ai-lesson5','modern-ai-lesson6'
  ])),
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
alter table public.student_lesson_progress enable row level security;
revoke all on table public.student_lesson_progress from public, anon;
grant select, insert, delete on table public.student_lesson_progress to authenticated;
grant all on table public.student_lesson_progress to service_role;

drop policy if exists "Students can read their own lesson progress" on public.student_lesson_progress;
create policy "Students can read their own lesson progress"
  on public.student_lesson_progress for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Students can mark their own lessons complete" on public.student_lesson_progress;
create policy "Students can mark their own lessons complete"
  on public.student_lesson_progress for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "Students can remove their own lesson completion" on public.student_lesson_progress;
create policy "Students can remove their own lesson completion"
  on public.student_lesson_progress for delete to authenticated
  using ((select auth.uid()) = user_id);
