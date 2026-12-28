-- Student-owned lesson completion tracking. Applied only to the Sandbox Supabase project.
CREATE TABLE IF NOT EXISTS public.student_lesson_progress (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id text NOT NULL,
  completed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_lesson_progress_lesson_id_check CHECK (lesson_id IN (
    'computer-lesson1','computer-lesson2','computer-lesson3',
    'ai-lesson1','ai-lesson2','ai-lesson3',
    'english-lesson1','english-lesson2','english-lesson3',
    'digital-lesson1','digital-lesson2','digital-lesson3'
  )),
  CONSTRAINT student_lesson_progress_pkey PRIMARY KEY (user_id, lesson_id)
);

ALTER TABLE public.student_lesson_progress ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.student_lesson_progress FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.student_lesson_progress TO authenticated;

CREATE POLICY "Students can read their own lesson progress"
  ON public.student_lesson_progress FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Students can mark their own lessons complete"
  ON public.student_lesson_progress FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Students can remove their own lesson completion"
  ON public.student_lesson_progress FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);
