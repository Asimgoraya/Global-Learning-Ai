-- Add Python Programming Lesson 6 to secure server-side quiz scoring.
ALTER TABLE public.gla_quiz_attempts DROP CONSTRAINT IF EXISTS gla_quiz_attempts_quiz_id;
ALTER TABLE public.gla_quiz_attempts ADD CONSTRAINT gla_quiz_attempts_quiz_id CHECK (quiz_id IN (
'computer-lesson2','computer-lesson3','digital-lesson1','digital-lesson2','digital-lesson3',
'english-lesson1','english-lesson2','english-lesson3','lesson1','lesson2','lesson3',
'modern-ai-lesson1','modern-ai-lesson2','modern-ai-lesson3','modern-ai-lesson4','modern-ai-lesson5','modern-ai-lesson6',
'python-lesson1','python-lesson2','python-lesson3','python-lesson4','python-lesson5','python-lesson6',
'cybersecurity-lesson1','cybersecurity-lesson2','cybersecurity-lesson3','data-literacy-lesson1','data-literacy-lesson2','data-literacy-lesson3',
'web-development-lesson1','web-development-lesson2','web-development-lesson3','freelancing-lesson1','freelancing-lesson2','freelancing-lesson3','digital-marketing-lesson1','digital-marketing-lesson2','digital-marketing-lesson3'));
CREATE OR REPLACE FUNCTION public.gla_submit_quiz_attempt(p_user_id uuid,p_quiz_id text,p_answers jsonb)
RETURNS TABLE(attempt_id uuid,score integer,total integer) LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE answer_key integer[]; submitted integer[]; answer_value jsonb; correct_count integer:=0; i integer:=1; new_attempt uuid;
BEGIN
 IF p_user_id IS NULL OR p_quiz_id IS NULL OR jsonb_typeof(p_answers)<>'array' THEN RAISE EXCEPTION 'invalid quiz submission' USING ERRCODE='22023'; END IF;
 answer_key:=CASE p_quiz_id
 WHEN 'computer-lesson2' THEN ARRAY[0,1,0] WHEN 'computer-lesson3' THEN ARRAY[0,1,2]
 WHEN 'digital-lesson1' THEN ARRAY[0,0,0] WHEN 'digital-lesson2' THEN ARRAY[0,0,1] WHEN 'digital-lesson3' THEN ARRAY[0,0,0]
 WHEN 'english-lesson1' THEN ARRAY[1,0,2] WHEN 'english-lesson2' THEN ARRAY[1,0,0] WHEN 'english-lesson3' THEN ARRAY[0,1,1]
 WHEN 'lesson1' THEN ARRAY[0,1,1] WHEN 'lesson2' THEN ARRAY[0,0,1] WHEN 'lesson3' THEN ARRAY[0,0,0]
 WHEN 'modern-ai-lesson1' THEN ARRAY[0,1,1] WHEN 'modern-ai-lesson2' THEN ARRAY[1,0,0] WHEN 'modern-ai-lesson3' THEN ARRAY[1,1,0]
 WHEN 'modern-ai-lesson4' THEN ARRAY[0,0,1] WHEN 'modern-ai-lesson5' THEN ARRAY[0,0,0] WHEN 'modern-ai-lesson6' THEN ARRAY[0,1,0]
 WHEN 'python-lesson1' THEN ARRAY[0,1,2] WHEN 'python-lesson2' THEN ARRAY[0,1,2] WHEN 'python-lesson3' THEN ARRAY[0,1,2]
 WHEN 'python-lesson4' THEN ARRAY[1,0,2] WHEN 'python-lesson5' THEN ARRAY[1,2,0] WHEN 'python-lesson6' THEN ARRAY[1,2,0]
 WHEN 'cybersecurity-lesson1' THEN ARRAY[1,0,2] WHEN 'cybersecurity-lesson2' THEN ARRAY[1,0,2] WHEN 'cybersecurity-lesson3' THEN ARRAY[1,0,2]
 WHEN 'data-literacy-lesson1' THEN ARRAY[0,1,2] WHEN 'data-literacy-lesson2' THEN ARRAY[1,0,2] WHEN 'data-literacy-lesson3' THEN ARRAY[0,1,2]
 WHEN 'web-development-lesson1' THEN ARRAY[0,1,2] WHEN 'web-development-lesson2' THEN ARRAY[1,1,2] WHEN 'web-development-lesson3' THEN ARRAY[0,1,2]
 WHEN 'freelancing-lesson1' THEN ARRAY[1,0,2] WHEN 'freelancing-lesson2' THEN ARRAY[0,1,2] WHEN 'freelancing-lesson3' THEN ARRAY[0,1,2]
 WHEN 'digital-marketing-lesson1' THEN ARRAY[0,1,2] WHEN 'digital-marketing-lesson2' THEN ARRAY[1,1,2] WHEN 'digital-marketing-lesson3' THEN ARRAY[0,1,2]
 ELSE NULL END;
 IF answer_key IS NULL THEN RAISE EXCEPTION 'unknown quiz' USING ERRCODE='22023'; END IF;
 IF jsonb_array_length(p_answers)<>3 THEN RAISE EXCEPTION 'invalid answer count' USING ERRCODE='22023'; END IF;
 FOREACH answer_value IN ARRAY ARRAY(SELECT jsonb_array_elements(p_answers)) LOOP
  IF jsonb_typeof(answer_value)<>'number' OR (answer_value #>> '{}') !~ '^[0-2]$' THEN RAISE EXCEPTION 'invalid answer value' USING ERRCODE='22023'; END IF;
  submitted:=array_append(submitted,(answer_value #>> '{}')::integer);
 END LOOP;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text,0));
 IF (SELECT count(*) FROM public.gla_quiz_attempts a WHERE a.user_id=p_user_id AND a.created_at>now()-interval '1 hour')>=20 THEN RAISE EXCEPTION 'quiz submission rate limit exceeded' USING ERRCODE='P0001'; END IF;
 FOR i IN 1..3 LOOP IF submitted[i]=answer_key[i] THEN correct_count:=correct_count+1; END IF; END LOOP;
 INSERT INTO public.gla_quiz_attempts(user_id,quiz_id,score,total) VALUES(p_user_id,p_quiz_id,correct_count,3) RETURNING id INTO new_attempt;
 RETURN QUERY SELECT new_attempt,correct_count,3;
END; $function$;
REVOKE ALL ON FUNCTION public.gla_submit_quiz_attempt(uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.gla_submit_quiz_attempt(uuid,text,jsonb) TO service_role;
