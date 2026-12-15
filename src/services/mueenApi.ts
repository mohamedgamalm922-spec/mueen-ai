import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const geminiApiKey = import.meta.env.VITE_GEMINI_API_KEY || '';

// 1. تهيئة الاتصال بقاعدة بيانات Supabase
export const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

// 2. توليد أسئلة حقيقية من محتوى الدرس أو فيديو يوتيوب باستخدام Gemini 3 Flash
export async function generateRealExamWithGemini(params: {
  lessonText?: string;
  youtubeUrl?: string;
  gradeLevel: string;
  subject: string;
  mcqCount: number;
  tfCount: number;
  essayCount: number;
  difficulty: string;
}) {
  if (!geminiApiKey) {
    throw new Error('مفتاح VITE_GEMINI_API_KEY غير موجود في إعدادات السيرفر.');
  }

  const sourceInstruction = params.youtubeUrl
    ? `اعتمد في جميع الأسئلة على محتوى فيديو اليوتيوب المرفق فقط (الشرح الصوتي والسبورة والشرائح)، واذكر الدقيقة التقريبية لكل سؤال.`
    : `اعتمد في جميع الأسئلة على نص الدرس المرفق فقط دون أي معلومات من خارج النص:\n${(
        params.lessonText || ''
      ).slice(0, 25000)}`;

  const prompt = `أنت خبير تربوي ومصمم امتحانات للمناهج المصرية.
قم بإنشاء امتحان احترافي باللغة العربية.
${sourceInstruction}
- المادة: ${params.subject}
- الصف الدراسي: ${params.gradeLevel}
- مستوى الصعوبة: ${params.difficulty}
- المطلوب بدقة:
  - ${params.mcqCount} أسئلة اختيار من متعدد (4 اختيارات لكل سؤال).
  - ${params.tfCount} أسئلة صح أم خطأ.
  - ${params.essayCount} أسئلة مقالية قصيرة مع الإجابة النموذجية.

أرجع النتيجة بصيغة JSON فقط بدون أي نص إضافي أو علامات markdown، بهذا الهيكل الدقيق:
{
  "title": "عنوان مقترح للامتحان",
  "mcq": [
    { "id": 1, "question": "نص السؤال", "options": ["أ", "ب", "ج", "د"], "correctIndex": 0, "topic": "اسم الجزئية في الدرس", "points": 1 }
  ],
  "tf": [
    { "id": 1, "question": "نص العبارة", "correctAnswer": true, "topic": "اسم الجزئية في الدرس", "points": 1 }
  ],
  "essay": [
    { "id": 1, "question": "نص السؤال المقالي", "modelAnswer": "الإجابة النموذجية", "topic": "اسم الجزئية في الدرس", "points": 2 }
  ]
}`;

  const parts: any[] = [];
  if (params.youtubeUrl) {
    parts.push({
      fileData: {
        mimeType: 'video/mp4',
        fileUri: params.youtubeUrl.trim(),
      },
    });
  }
  parts.push({ text: prompt });

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${encodeURIComponent(
      geminiApiKey
    )}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json',
        },
      }),
    }
  );

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData?.error?.message || 'فشل الاتصال بمحرك الذكاء الاصطناعي');
  }

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  return JSON.parse(rawText);
}

// 3. حفظ الامتحان في قاعدة بيانات Supabase
export async function saveExamToDatabase(examPayload: {
  id: string;
  teacher_id: string;
  title: string;
  grade_level: string;
  preset_used?: string;
  variants: any;
}) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('exams')
    .upsert(examPayload)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// 4. حفظ درجة الطالب في قاعدة بيانات Supabase
export async function saveSubmissionToDatabase(submissionPayload: {
  exam_id: string;
  student_name: string;
  student_code?: string;
  model_letter: string;
  objective_score: number;
  max_objective_score: number;
  essay_score?: number;
  max_essay_score?: number;
  weak_topics?: string[];
  grading_mode?: string;
}) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('submissions')
    .insert(submissionPayload)
    .select()
    .single();
  if (error) throw error;
  return data;
}