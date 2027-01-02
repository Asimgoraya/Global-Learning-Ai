-- Extend lesson progress allowlist without dropping previously supported courses.
ALTER TABLE public.student_lesson_progress DROP CONSTRAINT IF EXISTS student_lesson_progress_lesson_id_check;
ALTER TABLE public.student_lesson_progress ADD CONSTRAINT student_lesson_progress_lesson_id_check CHECK (lesson_id IN (
'computer-lesson1','computer-lesson2','computer-lesson3','ai-lesson1','ai-lesson2','ai-lesson3',
'english-lesson1','english-lesson2','english-lesson3','digital-lesson1','digital-lesson2','digital-lesson3',
'modern-ai-lesson1','modern-ai-lesson2','modern-ai-lesson3','modern-ai-lesson4','modern-ai-lesson5','modern-ai-lesson6',
'python-lesson1','python-lesson2','python-lesson3','python-lesson4','python-lesson5','python-lesson6',
'cybersecurity-lesson1','cybersecurity-lesson2','cybersecurity-lesson3','data-literacy-lesson1','data-literacy-lesson2','data-literacy-lesson3',
'web-development-lesson1','web-development-lesson2','web-development-lesson3',
'freelancing-lesson1','freelancing-lesson2','freelancing-lesson3',
'digital-marketing-lesson1','digital-marketing-lesson2','digital-marketing-lesson3'));
