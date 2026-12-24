import { createClient } from '@supabase/supabase-js';
import type {
  Center,
  Student,
  Session,
  AttendanceLog,
  QuestionBankItem,
  ParentReportResponse,
  AttendanceStatus,
  EngagementLevel,
  BankQuestionType,
  DifficultyLevel,
} from '../types';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// 1. تهيئة الاتصال بقاعدة بيانات Supabase
export const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

// ============================================================
// أدوات تقليل التكلفة (تنظيف النص + فك مفاتيح JSON المختصرة)
// ============================================================
export function cleanLessonText(rawText: string, maxChars = 18000): string {
  if (!rawText) return '';

  const rawLines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 0)
    .filter((l) => {
      if (/^[-–—]?\s*\d+\s*[-–—]?$/.test(l)) return false;
      if (/^(صفحة|ص|page)\s*\d+(\s*(من|of)\s*\d+)?$/i.test(l)) return false;
      return true;
    });

  // حذف الهيدر والفوتر المتكرر (أسطر قصيرة تتكرر 3 مرات أو أكثر)
  const freq = new Map<string, number>();
  for (const line of rawLines) {
    if (line.length <= 80) freq.set(line, (freq.get(line) || 0) + 1);
  }

  return rawLines
    .filter((line) => !(line.length <= 80 && (freq.get(line) || 0) >= 3))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxChars);
}

export function expandCompactExam(raw: any) {
  return {
    title: raw?.ti || raw?.title || 'امتحان جديد',
    mcq: (raw?.m || raw?.mcq || []).map((item: any, idx: number) => ({
      id: idx + 1,
      question: item.q ?? item.question ?? '',
      options: item.o ?? item.options ?? [],
      correctIndex: item.a ?? item.correctIndex ?? 0,
      topic: item.p ?? item.topic ?? '',
      points: 1,
    })),
    tf: (raw?.f || raw?.tf || []).map((item: any, idx: number) => ({
      id: idx + 1,
      question: item.q ?? item.question ?? '',
      correctAnswer: item.a ?? item.correctAnswer ?? true,
      topic: item.p ?? item.topic ?? '',
      points: 1,
    })),
    essay: (raw?.e || raw?.essay || []).map((item: any, idx: number) => ({
      id: idx + 1,
      question: item.q ?? item.question ?? '',
      modelAnswer: item.a ?? item.modelAnswer ?? '',
      topic: item.p ?? item.topic ?? '',
      points: 2,
    })),
  };
}

// 2. توليد أسئلة حقيقية عبر Supabase Edge Function (المفتاح مخفي على السيرفر)
export async function generateRealExamWithGemini(params: {
  lessonText?: string;
  youtubeUrl?: string;
  fileBase64?: string;
  mimeType?: string;
  gradeLevel: string;
  subject: string;
  mcqCount: number;
  tfCount: number;
  essayCount: number;
  difficulty: string;
}) {
  if (!supabase) {
    throw new Error('الاتصال بقاعدة البيانات غير متاح حالياً.');
  }

  const cleanedText = cleanLessonText(params.lessonText || '');
  const compactPrompt = `صمم امتحان عربي من المحتوى فقط.
المادة:${params.subject} | الصف:${params.gradeLevel} | الصعوبة:${params.difficulty}
المطلوب:${params.mcqCount} اختياري، ${params.tfCount} صح/خطأ، ${params.essayCount} مقالي.
أرجع JSON فقط بمفاتيح مختصرة:
{"ti":"عنوان","m":[{"q":"سؤال","o":["أ","ب","ج","د"],"a":0,"p":"جزئية"}],"f":[{"q":"عبارة","a":true,"p":"جزئية"}],"e":[{"q":"سؤال","a":"إجابة نموذجية","p":"جزئية"}]}
${cleanedText ? `النص:\n${cleanedText}` : ''}`.trim();

  const { data, error } = await supabase.functions.invoke('generate-exam', {
    body: {
      prompt: compactPrompt,
      youtubeUrl: params.youtubeUrl,
      fileBase64: params.fileBase64,
      mimeType: params.mimeType,
      // لـ Tiered Routing في السيرفر (توجيه للموديل الأخف لو مفيش مقالي)
      tier: params.essayCount > 0 ? 'standard' : 'lite',
    },
  });

  if (error) {
    throw new Error(error.message || 'فشل الاتصال بمحرك الذكاء الاصطناعي');
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  const parsed = typeof data?.text === 'string' ? JSON.parse(data.text) : data;
  return expandCompactExam(parsed);
}

// حفظ تلقائي للأسئلة المولّدة في بنك السنتر المشترك لمنع تكرار التوكنز
export async function cacheGeneratedExamInBank(params: {
  exam: ReturnType<typeof expandCompactExam>;
  teacherId: string;
  centerId?: string | null;
  subject: string;
  gradeLevel: string;
  difficulty: DifficultyLevel;
}) {
  const { exam, teacherId, centerId, subject, gradeLevel, difficulty } = params;

  const items = [
    ...exam.mcq.map((q: any) => ({
      center_id: centerId || null,
      teacher_id: teacherId,
      subject,
      grade_level: gradeLevel,
      topic: q.topic || '',
      q_type: 'mcq' as const,
      difficulty,
      question_text: q.question,
      options: q.options,
      correct_answer: q.options?.[q.correctIndex] ?? '',
      is_shared_in_center: Boolean(centerId),
    })),
    ...exam.tf.map((q: any) => ({
      center_id: centerId || null,
      teacher_id: teacherId,
      subject,
      grade_level: gradeLevel,
      topic: q.topic || '',
      q_type: 'tf' as const,
      difficulty,
      question_text: q.question,
      options: ['صح', 'خطأ'],
      correct_answer: q.correctAnswer ? 'صح' : 'خطأ',
      is_shared_in_center: Boolean(centerId),
    })),
    ...exam.essay.map((q: any) => ({
      center_id: centerId || null,
      teacher_id: teacherId,
      subject,
      grade_level: gradeLevel,
      topic: q.topic || '',
      q_type: 'essay' as const,
      difficulty,
      question_text: q.question,
      options: [],
      correct_answer: q.modelAnswer || '',
      is_shared_in_center: Boolean(centerId),
    })),
  ];

  return saveQuestionsToBank(items);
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
  student_id?: string | null;
  center_id?: string | null;
  student_name: string;
  student_code?: string;
  parent_phone?: string;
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

// ============================================================
// 5. إدارة السنتر (Multi-Tenant)
// ============================================================
export async function getMyCenter(userId: string): Promise<Center | null> {
  if (!supabase) return null;

  const { data: owned } = await supabase
    .from('centers')
    .select('*')
    .eq('owner_id', userId)
    .limit(1)
    .maybeSingle();

  if (owned) return owned as Center;

  const { data: member } = await supabase
    .from('center_members')
    .select('center_id, centers(*)')
    .eq('user_id', userId)
    .limit(1)
    .maybeSingle();

  return (member as any)?.centers || null;
}

export async function upsertCenter(payload: {
  id?: string;
  name: string;
  slug?: string | null;
  code_prefix: string;
  logo_url?: string;
  owner_id: string;
}) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('centers')
    .upsert(payload)
    .select()
    .single();
  if (error) throw error;
  return data as Center;
}

// ============================================================
// 6. إدارة الطلاب وتوليد الأكواد الفريدة
// ============================================================
export async function fetchStudents(teacherId: string, centerId?: string | null) {
  if (!supabase) return [] as Student[];
  let query = supabase
    .from('students')
    .select('*')
    .order('created_at', { ascending: false });

  query = centerId ? query.eq('center_id', centerId) : query.eq('teacher_id', teacherId);

  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as Student[];
}

export async function generateNextStudentCode(
  teacherId: string,
  prefix = 'ST',
  centerId?: string | null
) {
  const cleanPrefix = (prefix || 'ST').trim().toUpperCase();
  if (!supabase) return `${cleanPrefix}-1001`;

  let query = supabase
    .from('students')
    .select('student_code')
    .ilike('student_code', `${cleanPrefix}-%`);

  query = centerId ? query.eq('center_id', centerId) : query.eq('teacher_id', teacherId);

  const { data } = await query;
  let maxNum = 1000;
  for (const row of data || []) {
    const num = parseInt(row.student_code.split('-')[1] || '0', 10);
    if (!Number.isNaN(num) && num > maxNum) maxNum = num;
  }
  return `${cleanPrefix}-${maxNum + 1}`;
}

export async function createStudent(payload: {
  teacher_id: string;
  center_id?: string | null;
  student_code: string;
  full_name: string;
  parent_phone: string;
  grade_level?: string;
  group_name?: string;
}) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('students')
    .insert({
      ...payload,
      student_code: payload.student_code.trim().toUpperCase(),
      parent_phone: payload.parent_phone.trim(),
    })
    .select()
    .single();
  if (error) throw error;
  return data as Student;
}

export async function deleteStudent(studentId: string) {
  if (!supabase) return;
  const { error } = await supabase.from('students').delete().eq('id', studentId);
  if (error) throw error;
}

// ============================================================
// 7. الحصص وسجل الحضور والتفاعل والسلوك
// ============================================================
export async function fetchSessions(teacherId: string, centerId?: string | null) {
  if (!supabase) return [] as Session[];
  let query = supabase
    .from('sessions')
    .select('*')
    .order('session_date', { ascending: false })
    .limit(50);

  query = centerId ? query.eq('center_id', centerId) : query.eq('teacher_id', teacherId);

  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as Session[];
}

export async function createSession(payload: {
  teacher_id: string;
  center_id?: string | null;
  group_name: string;
  title?: string;
  session_date?: string;
}) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('sessions')
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data as Session;
}

export async function fetchAttendanceBySession(sessionId: string) {
  if (!supabase) return [] as AttendanceLog[];
  const { data, error } = await supabase
    .from('attendance_logs')
    .select('*')
    .eq('session_id', sessionId);
  if (error) throw error;
  return (data || []) as AttendanceLog[];
}

export async function upsertAttendanceLog(payload: {
  session_id: string;
  student_id: string;
  center_id?: string | null;
  status: AttendanceStatus;
  engagement: EngagementLevel;
  behavior_note?: string;
}) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('attendance_logs')
    .upsert(payload, { onConflict: 'session_id,student_id' })
    .select()
    .single();
  if (error) throw error;
  return data as AttendanceLog;
}

export async function bulkMarkAttendance(
  logs: Array<{
    session_id: string;
    student_id: string;
    center_id?: string | null;
    status: AttendanceStatus;
    engagement: EngagementLevel;
    behavior_note?: string;
  }>
) {
  if (!supabase || logs.length === 0) return [];
  const { data, error } = await supabase
    .from('attendance_logs')
    .upsert(logs, { onConflict: 'session_id,student_id' })
    .select();
  if (error) throw error;
  return (data || []) as AttendanceLog[];
}

// ============================================================
// 8. بنك الأسئلة (توفير التوكنز والتوليد بالخوارزمية)
// ============================================================
export async function saveQuestionsToBank(items: Array<{
  center_id?: string | null;
  teacher_id: string;
  subject: string;
  grade_level?: string;
  topic?: string;
  q_type: BankQuestionType;
  difficulty: DifficultyLevel;
  question_text: string;
  options?: string[];
  correct_answer?: string;
  is_shared_in_center?: boolean;
}>) {
  if (!supabase || items.length === 0) return [];
  const { data, error } = await supabase
    .from('question_bank')
    .insert(items)
    .select();
  if (error) throw error;
  return (data || []) as QuestionBankItem[];
}

export async function fetchQuestionBank(filters: {
  teacherId: string;
  centerId?: string | null;
  subject?: string;
  gradeLevel?: string;
  qType?: BankQuestionType;
  difficulty?: DifficultyLevel;
}) {
  if (!supabase) return [] as QuestionBankItem[];
  let query = supabase
    .from('question_bank')
    .select('*')
    .order('created_at', { ascending: false });

  // عزل البيانات بين السناتر والمدرسين
  if (filters.centerId) {
    query = query.eq('center_id', filters.centerId);
  } else {
    query = query.eq('teacher_id', filters.teacherId);
  }

  if (filters.subject) query = query.eq('subject', filters.subject);
  if (filters.gradeLevel) query = query.eq('grade_level', filters.gradeLevel);
  if (filters.qType) query = query.eq('q_type', filters.qType);
  if (filters.difficulty) query = query.eq('difficulty', filters.difficulty);

  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as QuestionBankItem[];
}

export async function deleteQuestionFromBank(questionId: string) {
  if (!supabase) return;
  const { error } = await supabase
    .from('question_bank')
    .delete()
    .eq('id', questionId);
  if (error) throw error;
}

// ============================================================
// 9. بوابة ولي الأمر (بدون حساب أو باسوورد عبر RPC آمن)
// ============================================================
export async function fetchParentReport(
  studentCode: string,
  parentPhone: string
): Promise<ParentReportResponse> {
  if (!supabase) {
    return { ok: false, error: 'الاتصال بقاعدة البيانات غير متاح حالياً.' };
  }

  const { data, error } = await supabase.rpc('get_parent_report', {
    p_student_code: studentCode.trim(),
    p_parent_phone: parentPhone.trim(),
  });

  if (error) {
    return { ok: false, error: 'تعذر جلب التقرير، تأكد من الاتصال وحاول مجدداً.' };
  }

  return data as ParentReportResponse;
}