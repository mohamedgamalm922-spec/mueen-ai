import { ExamVariant, ObjectiveQuestion, EssayQuestion } from '../types';

export interface PlanLimitConfig {
  maxExams: number;
  maxQuestions: number;
  maxPdfPages: number;
  maxStudents: number;
  maxTeachers: number;
  priceEgp: number;
  label: string;
  shortBadge: string;
}

export const PLAN_LIMITS: Record<string, PlanLimitConfig> = {
  free: {
    maxExams: 3,
    maxQuestions: 15,
    maxPdfPages: 15,
    maxStudents: 15,
    maxTeachers: 1,
    priceEgp: 0,
    label: 'التجربة المجانية',
    shortBadge: 'مجاني'
  },
  teacher: {
    maxExams: 30,
    maxQuestions: 60,
    maxPdfPages: 30,
    maxStudents: 150,
    maxTeachers: 1,
    priceEgp: 250,
    label: 'باقة الأستاذ (فردي)',
    shortBadge: 'أستاذ'
  },
  small_center: {
    maxExams: 120,
    maxQuestions: 60,
    maxPdfPages: 30,
    maxStudents: 600,
    maxTeachers: 5,
    priceEgp: 800,
    label: 'باقة السنتر الصغير',
    shortBadge: 'سنتر صغير'
  },
  large_center: {
    maxExams: 350,
    maxQuestions: 60,
    maxPdfPages: 30,
    maxStudents: 2000,
    maxTeachers: 15,
    priceEgp: 2000,
    label: 'باقة السنتر الكبير',
    shortBadge: 'سنتر كبير'
  },
  // توافق مع أي حسابات قديمة مسجلة بمفاتيح الباقات السابقة
  monthly: {
    maxExams: 30,
    maxQuestions: 60,
    maxPdfPages: 30,
    maxStudents: 150,
    maxTeachers: 1,
    priceEgp: 250,
    label: 'باقة الأستاذ (فردي)',
    shortBadge: 'أستاذ'
  },
  term: {
    maxExams: 120,
    maxQuestions: 60,
    maxPdfPages: 30,
    maxStudents: 600,
    maxTeachers: 5,
    priceEgp: 800,
    label: 'باقة السنتر الصغير',
    shortBadge: 'سنتر صغير'
  }
};

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildVariantsFromBaseQuestions(
  baseData: { objectiveQuestions?: any[]; essayQuestions?: any[] },
  variantsCount: number
): Record<string, ExamVariant> {
  const letters = ['أ', 'ب', 'ج'].slice(0, Math.max(1, Math.min(3, variantsCount)));
  const rawObjective = Array.isArray(baseData.objectiveQuestions) ? baseData.objectiveQuestions : [];
  const rawEssay = Array.isArray(baseData.essayQuestions) ? baseData.essayQuestions : [];

  const variants: Record<string, ExamVariant> = {};

  letters.forEach((letter, vIdx) => {
    const orderedObj = vIdx === 0 ? rawObjective : shuffleArray(rawObjective);

    const objectiveQuestions: ObjectiveQuestion[] = orderedObj.map((q: any, idx: number) => {
      const opts: string[] = Array.isArray(q.options) ? [...q.options] : ['صواب', 'خطأ'];
      let correctIdx = typeof q.correctIndex === 'number' ? q.correctIndex : 0;

      // حماية الأسئلة التي تحتوي على "جميع ما سبق" أو "لا شيء مما سبق" من الخلط
      const hasLockedOption = opts.some((opt) =>
        /جميع ما سبق|كل ما سبق|لا شيء مما سبق|أ و ب|معاً/.test(String(opt))
      );

      if (q.type !== 'tf' && opts.length > 2 && !hasLockedOption) {
        const correctText = opts[correctIdx] ?? opts[0];
        const shuffledOpts = shuffleArray(opts);
        correctIdx = Math.max(0, shuffledOpts.indexOf(correctText));

        return {
          id: `${letter}_obj_${idx + 1}`,
          displayNumber: idx + 1,
          text: String(q.text || ''),
          type: q.type === 'tf' ? 'tf' : 'mcq',
          options: shuffledOpts,
          correctIndex: correctIdx,
          points: Number(q.points) || 1,
          reference: String(q.reference || 'المصدر المرفق'),
          topic: String(q.topic || 'الدرس المحدد')
        };
      }

      return {
        id: `${letter}_obj_${idx + 1}`,
        displayNumber: idx + 1,
        text: String(q.text || ''),
        type: q.type === 'tf' ? 'tf' : 'mcq',
        options: opts,
        correctIndex: correctIdx,
        points: Number(q.points) || 1,
        reference: String(q.reference || 'المصدر المرفق'),
        topic: String(q.topic || 'الدرس المحدد')
      };
    });

    const orderedEssay = vIdx === 0 ? rawEssay : shuffleArray(rawEssay);
    const essayQuestions: EssayQuestion[] = orderedEssay.map((eq: any, idx: number) => ({
      id: `${letter}_ess_${idx + 1}`,
      displayNumber: objectiveQuestions.length + idx + 1,
      text: String(eq.text || ''),
      points: Number(eq.points) || 2,
      modelAnswer: String(eq.modelAnswer || '')
    }));

    const totalObjectivePoints = objectiveQuestions.reduce((sum, q) => sum + q.points, 0);
    const totalEssayPoints = essayQuestions.reduce((sum, q) => sum + q.points, 0);

    variants[letter] = {
      modelLetter: letter,
      objectiveQuestions,
      essayQuestions,
      totalObjectivePoints,
      totalEssayPoints
    };
  });

  return variants;
}