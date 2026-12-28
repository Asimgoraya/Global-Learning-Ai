-- Secure, opt-in quiz leaderboard. Applied only to the Sandbox Supabase project.
CREATE TABLE IF NOT EXISTS public.gla_leaderboard_profiles (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 nickname text NOT NULL, enabled boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT gla_leaderboard_nickname_length CHECK(char_length(btrim(nickname)) BETWEEN 2 AND 24),
 CONSTRAINT gla_leaderboard_nickname_chars CHECK(nickname !~ '[[:cntrl:]<>]')
);
CREATE TABLE IF NOT EXISTS public.gla_quiz_attempts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 quiz_id text NOT NULL, score smallint NOT NULL CHECK(score BETWEEN 0 AND 3),
 total smallint NOT NULL DEFAULT 3 CHECK(total=3), created_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT gla_quiz_attempts_quiz_id CHECK(quiz_id IN ('computer-lesson2','computer-lesson3','digital-lesson1','digital-lesson2','digital-lesson3','english-lesson1','english-lesson2','english-lesson3','lesson1','lesson2','lesson3'))
);
CREATE INDEX IF NOT EXISTS gla_quiz_attempts_user_created_idx ON public.gla_quiz_attempts(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS gla_quiz_attempts_user_quiz_score_idx ON public.gla_quiz_attempts(user_id,quiz_id,score DESC);
ALTER TABLE public.gla_leaderboard_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gla_quiz_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.gla_leaderboard_profiles FROM PUBLIC,anon,authenticated;
REVOKE ALL ON TABLE public.gla_quiz_attempts FROM PUBLIC,anon,authenticated;
GRANT ALL ON TABLE public.gla_leaderboard_profiles TO service_role;
GRANT ALL ON TABLE public.gla_quiz_attempts TO service_role;
CREATE OR REPLACE FUNCTION public.gla_submit_quiz_attempt(p_user_id uuid,p_quiz_id text,p_answers jsonb)
RETURNS TABLE(attempt_id uuid,score integer,total integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE answer_key integer[]; submitted integer[]; answer_count integer; correct_count integer:=0; answer_value jsonb; i integer:=1; new_attempt uuid;
BEGIN
 IF p_user_id IS NULL OR p_quiz_id IS NULL OR p_answers IS NULL OR jsonb_typeof(p_answers)<>'array' THEN RAISE EXCEPTION 'invalid quiz submission' USING ERRCODE='22023'; END IF;
 answer_key:=CASE p_quiz_id
 WHEN 'computer-lesson2' THEN ARRAY[0,1,0] WHEN 'computer-lesson3' THEN ARRAY[0,1,2]
 WHEN 'digital-lesson1' THEN ARRAY[0,0,0] WHEN 'digital-lesson2' THEN ARRAY[0,0,1] WHEN 'digital-lesson3' THEN ARRAY[0,0,0]
 WHEN 'english-lesson1' THEN ARRAY[1,0,2] WHEN 'english-lesson2' THEN ARRAY[1,0,0] WHEN 'english-lesson3' THEN ARRAY[0,1,1]
 WHEN 'lesson1' THEN ARRAY[0,1,1] WHEN 'lesson2' THEN ARRAY[0,0,1] WHEN 'lesson3' THEN ARRAY[0,0,0] ELSE NULL END;
 IF answer_key IS NULL THEN RAISE EXCEPTION 'unknown quiz' USING ERRCODE='22023'; END IF;
 answer_count:=jsonb_array_length(p_answers); IF answer_count<>3 THEN RAISE EXCEPTION 'invalid answer count' USING ERRCODE='22023'; END IF;
 FOREACH answer_value IN ARRAY ARRAY(SELECT jsonb_array_elements(p_answers)) LOOP
  IF jsonb_typeof(answer_value)<>'number' OR (answer_value #>> '{}') !~ '^[0-2]$' THEN RAISE EXCEPTION 'invalid answer value' USING ERRCODE='22023'; END IF;
  submitted:=array_append(submitted,(answer_value #>> '{}')::integer);
 END LOOP;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text,0));
 IF (SELECT count(*) FROM public.gla_quiz_attempts a WHERE a.user_id=p_user_id AND a.created_at>now()-interval '1 hour')>=20 THEN RAISE EXCEPTION 'quiz submission rate limit exceeded' USING ERRCODE='P0001'; END IF;
 FOR i IN 1..3 LOOP IF submitted[i]=answer_key[i] THEN correct_count:=correct_count+1; END IF; END LOOP;
 INSERT INTO public.gla_quiz_attempts(user_id,quiz_id,score,total) VALUES(p_user_id,p_quiz_id,correct_count,3) RETURNING id INTO new_attempt;
 RETURN QUERY SELECT new_attempt,correct_count,3;
END;
$function$;
CREATE OR REPLACE FUNCTION public.gla_update_leaderboard_profile(p_user_id uuid,p_nickname text,p_enabled boolean)
RETURNS TABLE(nickname text,enabled boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE clean_nickname text:=btrim(coalesce(p_nickname,''));
BEGIN
 IF p_user_id IS NULL OR p_enabled IS NULL OR char_length(clean_nickname) NOT BETWEEN 2 AND 24 OR clean_nickname~'[[:cntrl:]<>]' THEN RAISE EXCEPTION 'invalid leaderboard profile' USING ERRCODE='22023'; END IF;
 INSERT INTO public.gla_leaderboard_profiles(user_id,nickname,enabled,updated_at) VALUES(p_user_id,clean_nickname,p_enabled,now())
 ON CONFLICT(user_id) DO UPDATE SET nickname=EXCLUDED.nickname,enabled=EXCLUDED.enabled,updated_at=now();
 RETURN QUERY SELECT p.nickname,p.enabled FROM public.gla_leaderboard_profiles p WHERE p.user_id=p_user_id;
END;
$function$;
CREATE OR REPLACE FUNCTION public.gla_get_leaderboard()
RETURNS TABLE(rank bigint,nickname text,total_score bigint,total_possible bigint,completed_quizzes bigint)
LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $function$
WITH best_per_quiz AS (
 SELECT a.user_id,a.quiz_id,max(a.score)::bigint best_score,max(a.total)::bigint best_total FROM public.gla_quiz_attempts a GROUP BY a.user_id,a.quiz_id
), totals AS (
 SELECT b.user_id,sum(b.best_score)::bigint earned,sum(b.best_total)::bigint possible,count(*)::bigint completed FROM best_per_quiz b GROUP BY b.user_id
), eligible AS (
 SELECT p.nickname,t.earned,t.possible,t.completed FROM totals t JOIN public.gla_leaderboard_profiles p ON p.user_id=t.user_id WHERE p.enabled=true
), ranked AS (
 SELECT dense_rank() OVER(ORDER BY e.earned DESC,e.possible DESC) place,e.nickname,e.earned,e.possible,e.completed FROM eligible e
)
SELECT r.place,r.nickname,r.earned,r.possible,r.completed FROM ranked r ORDER BY r.place,r.nickname LIMIT 100;
$function$;
REVOKE ALL ON FUNCTION public.gla_submit_quiz_attempt(uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.gla_update_leaderboard_profile(uuid,text,boolean) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.gla_get_leaderboard() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.gla_submit_quiz_attempt(uuid,text,jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.gla_update_leaderboard_profile(uuid,text,boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.gla_get_leaderboard() TO service_role;
