import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const geminiApiKey = import.meta.env.VITE_GEMINI_API_KEY || '';

export const supabase =
  supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      resolve(res.split(',')[1] || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const MuEenBackendService = {
  async generateExamFromSource({
    sourceText,
    uploadedFile,
    subject,
    preset,
    customConfig,
    questionCount,
    variantsCount,
    examTitle,
    gradeLevel,
  }: any) {
    if (!geminiApiKey) {
      throw new Error('مفتاح VITE_GEMINI_API_KEY غير موجود.');
    }

    const totalQ = Math.max(
      5,
      Math.min(60, Number(questionCount) || Number(customConfig?.totalQuestions) || 10)
    );
    let mcqCount = 5;
    let tfCount = 2;
    let essayCount = 3;

    if (preset === 'quick_quiz') {
      mcqCount = totalQ;
      tfCount = 0;
      essayCount = 0;
    } else if (preset === 'monthly_exam') {
      mcqCount = Math.round(totalQ * 0.5);
      tfCount = Math.round(totalQ * 0.2);
      essayCount = Math.max(0, totalQ - mcqCount - tfCount);
    } else if (preset === 'auto_grade') {
      mcqCount = Math.round(totalQ * 0.7);
      tfCount = Math.max(0, totalQ - mcqCount);
      essayCount = 0;
    } else if (preset === 'top_students') {
      mcqCount = Math.round(totalQ * 0.6);
      tfCount = 0;
      essayCount = Math.max(0, totalQ - mcqCount);
    } else if (preset === 'custom') {
      const mPct = Number(customConfig?.mcqPct ?? 60);
      const tPct = Number(customConfig?.tfPct ?? 20);
      const ePct = Number(customConfig?.essayPct ?? 20);
      const sumPct = Math.max(1, mPct + tPct + ePct);
      mcqCount = Math.round((mPct / sumPct) * totalQ);
      tfCount = Math.round((tPct / sumPct) * totalQ);
      essayCount = Math.max(0, totalQ - mcqCount - tfCount);
    }

    const promptText = `أنت خبير تربوي ومصمم امتحانات للمناهج المصرية والعربية.
قم بإنشاء امتحان احترافي باللغة العربية بناءً على المحتوى المرفق فقط (ملف PDF أو صورة أو نص) دون أي معلومات من خارج المصدر.
- المادة: ${subject || 'عام'}
- الصف الدراسي: ${gradeLevel || 'المرحلة الثانوية'}
- عنوان الامتحان: ${examTitle}
- المطلوب بدقة:
  * عدد ${mcqCount} سؤال اختيار من متعدد (4 اختيارات لكل سؤال).
  * عدد ${tfCount} سؤال صح أم خطأ (الاختيارات دائماً ["صح", "خطأ"]).
  * عدد ${essayCount} سؤال مقالي قصير مع الإجابة النموذجية.

أرجع النتيجة بصيغة JSON فقط بهذا الهيكل:
{
  "mcq": [
    { "text": "نص السؤال", "options": ["أ", "ب", "ج", "د"], "correctIndex": 0, "points": 1, "reference": "من الدرس", "topic": "اسم الجزئية" }
  ],
  "tf": [
    { "text": "نص العبارة", "options": ["صح", "خطأ"], "correctIndex": 0, "points": 1, "reference": "من الدرس", "topic": "اسم الجزئية" }
  ],
  "essay": [
    { "text": "نص السؤال المقالي", "modelAnswer": "الإجابة النموذجية", "points": 2, "reference": "من الدرس", "topic": "اسم الجزئية" }
  ]
}
${!uploadedFile && sourceText ? `\nنص الدرس:\n${sourceText.slice(0, 28000)}` : ''}`;

    const parts: any[] = [{ text: promptText }];
    if (uploadedFile) {
      const base64Data = await fileToBase64(uploadedFile);
      parts.push({
        inlineData: {
          mimeType: uploadedFile.type || 'application/pdf',
          data: base64Data,
        },
      });
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            temperature: 0.25,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    if (!response.ok) {
      const errJson = await response.json().catch(() => ({}));
      throw new Error(errJson?.error?.message || 'فشل الاتصال بالذكاء الاصطناعي');
    }

    const apiResult = await response.json();
    const rawJsonText = apiResult?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const parsed = JSON.parse(rawJsonText);

    const formattedMcq = (parsed.mcq || []).map((q: any, idx: number) => ({
      id: `mcq-${idx + 1}`,
      type: 'mcq',
      text: q.text,
      options: Array.isArray(q.options) && q.options.length >= 2 ? q.options : ['أ', 'ب', 'ج', 'د'],
      correctIndex: Number(q.correctIndex) || 0,
      points: Number(q.points) || 1,
      reference: q.reference || 'من محتوى الدرس',
      topic: q.topic || 'مفاهيم أساسية',
    }));

    const formattedTf = (parsed.tf || []).map((q: any, idx: number) => ({
      id: `tf-${idx + 1}`,
      type: 'tf',
      text: q.text,
      options: ['صح', 'خطأ'],
      correctIndex: Number(q.correctIndex) === 1 ? 1 : 0,
      points: Number(q.points) || 1,
      reference: q.reference || 'من محتوى الدرس',
      topic: q.topic || 'مفاهيم أساسية',
    }));

    const formattedEssay = (parsed.essay || []).map((q: any, idx: number) => ({
      id: `essay-${idx + 1}`,
      type: 'essay',
      text: q.text,
      modelAnswer: q.modelAnswer || '',
      points: Number(q.points) || 2,
      reference: q.reference || 'من محتوى الدرس',
      topic: q.topic || 'تطبيقات الدرس',
    }));

    const selectedQuestions = [...formattedMcq, ...formattedTf, ...formattedEssay];
    if (selectedQuestions.length === 0) {
      throw new Error('لم يتمكن الذكاء الاصطناعي من استخراج أسئلة، جرّب محتوى أوضح.');
    }

    const modelLetters = ['أ', 'ب', 'ج'].slice(0, variantsCount);
    const variants: any = {};

    modelLetters.forEach((letter, vIdx) => {
      const objective = selectedQuestions.filter((q) => q.type !== 'essay');
      const essays = selectedQuestions.filter((q) => q.type === 'essay');

      const rotatedObj =
        objective.length > 0
          ? objective.map((_, idx) => objective[(idx + vIdx * 2) % objective.length])
          : [];
      const rotatedEssay =
        essays.length > 0
          ? essays.map((_, idx) => essays[(idx + vIdx) % essays.length])
          : [];

      const processedObj = rotatedObj.map((q: any, qIdx: number) => {
        if (q.type === 'tf') {
          return { ...q, displayNumber: qIdx + 1 };
        }
        const indexedOptions = q.options.map((opt: string, i: number) => ({
          opt,
          isCorrect: i === q.correctIndex,
        }));
        if (vIdx > 0) {
          const shift = (vIdx + qIdx) % indexedOptions.length;
          const shifted = [...indexedOptions.slice(shift), ...indexedOptions.slice(0, shift)];
          return {
            ...q,
            displayNumber: qIdx + 1,
            options: shifted.map((o: any) => o.opt),
            correctIndex: shifted.findIndex((o: any) => o.isCorrect),
          };
        }
        return { ...q, displayNumber: qIdx + 1 };
      });

      const processedEssay = rotatedEssay.map((q: any, eIdx: number) => ({
        ...q,
        displayNumber: processedObj.length + eIdx + 1,
      }));

      variants[letter] = {
        modelLetter: letter,
        objectiveQuestions: processedObj,
        essayQuestions: processedEssay,
        totalObjectivePoints: processedObj.reduce((acc: number, q: any) => acc + q.points, 0),
        totalEssayPoints: processedEssay.reduce((acc: number, q: any) => acc + q.points, 0),
      };
    });

    const examId = String(Math.floor(400 + Math.random() * 599));
    return {
      id: examId,
      title: examTitle || 'اختبار مخصص من الدرس',
      gradeLevel: gradeLevel || 'الصف الأول الثانوي',
      createdAt: new Date().toLocaleDateString('ar-EG'),
      isLocked: false,
      pinCode: '1234',
      presetUsed: preset,
      sourceExcerpt: uploadedFile ? uploadedFile.name : sourceText.slice(0, 140) + '...',
      variants,
    };
  },

  async gradeSubmissionServerSide({
    exam,
    modelLetter,
    answersMap,
    studentName,
    studentCode,
    mode,
  }: any) {
    const variant = exam.variants[modelLetter] || exam.variants['أ'];
    let objectiveEarned = 0;
    const missedTopics: string[] = [];

    variant.objectiveQuestions.forEach((q: any) => {
      const selectedIdx = answersMap[q.id];
      if (selectedIdx === q.correctIndex) {
        objectiveEarned += q.points;
      } else {
        missedTopics.push(q.topic || `سؤال ${q.displayNumber}`);
      }
    });

    const uniqueWeakTopics = Array.from(new Set(missedTopics));
    const record = {
      id: `sub-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      examId: exam.id,
      studentName: studentName.trim(),
      studentCode: studentCode.trim() || `STD-${Math.floor(100 + Math.random() * 899)}`,
      modelLetter,
      objectiveScore: objectiveEarned,
      maxObjectiveScore: variant.totalObjectivePoints,
      essayScore: 0,
      maxEssayScore: variant.totalEssayPoints,
      weakTopics: uniqueWeakTopics,
      mode,
      submittedAt: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
    };

    if (supabase) {
      supabase
        .from('submissions')
        .insert({
          exam_id: record.examId,
          student_name: record.studentName,
          student_code: record.studentCode,
          model_letter: record.modelLetter,
          objective_score: record.objectiveScore,
          max_objective_score: record.maxObjectiveScore,
          essay_score: record.essayScore,
          max_essay_score: record.maxEssayScore,
          weak_topics: record.weakTopics,
          grading_mode: record.mode,
        })
        .then(() => {})
        .catch(() => {});
    }

    return record;
  },
};