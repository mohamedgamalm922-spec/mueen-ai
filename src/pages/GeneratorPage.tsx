import React, { useState, useEffect } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Cpu,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Lock,
  MessageSquarePlus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { parseEducationalFile, validateExtractedText } from '../lib/fileParser';
import { buildVariantsFromBaseQuestions, PLAN_LIMITS } from '../lib/variantBuilder';
import {
  downloadQuestionBankTemplateDocx,
  downloadQuestionBankTemplateExcel,
  type ParsedQuestionBank,
  parseTeacherQuestionBankFile,
  selectQuestionsFromBank
} from '../lib/questionBankParser';

interface GeneratorPageProps {
  onOpenBranding: () => void;
  onExamGenerated: (examId: string) => void;
  onUpgradeRequest: (reason?: string) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

const MAX_INLINE_FILE_BYTES = 12 * 1024 * 1024;

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('تعذر قراءة بيانات الملف من الجهاز.'));
    reader.readAsDataURL(file);
  });
}

export function GeneratorPage({
  onOpenBranding,
  onExamGenerated,
  onUpgradeRequest,
  showToast
}: GeneratorPageProps) {
  const { teacher, saveNewExam } = useAuth();
  const rawPlan = teacher?.plan || 'free';
  const isPlanExpired = Boolean(
    rawPlan !== 'free' &&
      teacher?.planExpiresAt &&
      new Date(teacher.planExpiresAt).getTime() <= Date.now()
  );
  const isPro = Boolean(teacher && rawPlan !== 'free' && !isPlanExpired);
  const effectivePlan = isPro ? rawPlan : 'free';
  const limits = PLAN_LIMITS[effectivePlan] || PLAN_LIMITS.free;

  const maxAllowedExams = isPro ? teacher?.examsLimit || limits.maxExams : limits.maxExams;
  const createdCount = teacher?.examsCreatedCount || 0;
  const remainingExams = isPlanExpired ? 0 : Math.max(0, maxAllowedExams - createdCount);
  const isQuotaExhausted = isPlanExpired || createdCount >= maxAllowedExams;
  const blockReasonMsg = isPlanExpired
    ? 'انتهت مدة اشتراكك الشهري. جدّد الباقة لإنشاء امتحانات جديدة وإعادة فتح جميع المميزات.'
    : `لقد استهلكت كامل رصيد الامتحانات المتاح لباقتك الحالية (${createdCount}/${maxAllowedExams}).`;

  const [step, setStep] = useState(1);
  const [examTitle, setExamTitle] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');

  const [sourceMode, setSourceMode] = useState<'doc' | 'paste' | 'bank'>('doc');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [verifiedSummary, setVerifiedSummary] = useState('');
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [fileError, setFileError] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [inlineFile, setInlineFile] = useState<{ base64: string; mimeType: string } | null>(null);
  const [parsedBank, setParsedBank] = useState<ParsedQuestionBank | null>(null);

  const [aiCustomPrompt, setAiCustomPrompt] = useState('');
  const [preset, setPreset] = useState('monthly_exam');
  const [questionCount, setQuestionCount] = useState(10);
  const [customConfig, setCustomConfig] = useState({
    mcqPct: 60,
    tfPct: 20,
    essayPct: 20,
    difficulty: 'متدرج'
  });

  const [variantsCount, setVariantsCount] = useState(!isPro ? 1 : 3);
  const [isGenerating, setIsGenerating] = useState(false);
  const [genErrorDetail, setGenErrorDetail] = useState('');

  useEffect(() => {
    if (!isPro) {
      if (variantsCount > 1) setVariantsCount(1);
      if (questionCount > 15) setQuestionCount(15);
    }
  }, [isPro, variantsCount, questionCount]);

  const handleSelectQuestionCount = (rawVal: string | number) => {
    const num = Math.max(5, Math.min(60, Number(rawVal) || 5));
    if (!isPro && num > 15) {
      setQuestionCount(15);
      showToast('متاح حتى 15 سؤال في التجربة المجانية. قم بالترقية لفتح حتى 60 سؤالاً.', 'error');
      return;
    }
    setQuestionCount(num);
  };

  const handleBankUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileError('');
    setVerifiedSummary('');
    setUploadedFileName('');
    setParsedBank(null);
    setIsReadingFile(true);

    try {
      const bank = await parseTeacherQuestionBankFile(file);
      setParsedBank(bank);
      setUploadedFileName(file.name);

      if (questionCount > bank.totalCount) {
        setQuestionCount(Math.max(1, bank.totalCount));
      }

      const msg = `تم تحليل بنك الأسئلة بنجاح: ${bank.totalCount} سؤال (${bank.mcqCount} اختياري، ${bank.tfCount} صح وخطأ، ${bank.essayCount} مقالي).`;
      setVerifiedSummary(msg);
      showToast(msg);
    } catch (err: any) {
      const msg = err?.message || 'تعذر قراءة ملف بنك الأسئلة.';
      setFileError(msg);
      setParsedBank(null);
      showToast(msg, 'error');
      e.target.value = '';
    } finally {
      setIsReadingFile(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileError('');
    setVerifiedSummary('');
    setUploadedFileName('');
    setSourceText('');
    setInlineFile(null);
    setIsReadingFile(true);

    const lowerName = file.name.toLowerCase();
    const isImage =
      file.type.startsWith('image/') ||
      /\.(png|jpe?g|webp)$/i.test(lowerName);
    const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');

    try {
      if (isImage) {
        if (file.size > MAX_INLINE_FILE_BYTES) {
          throw new Error('حجم الصورة كبير جداً. يرجى اختيار صورة أقل من 12 ميجابايت.');
        }
        const base64 = await fileToBase64(file);
        const mimeType = file.type || (lowerName.endsWith('.png') ? 'image/png' : 'image/jpeg');
        setInlineFile({ base64, mimeType });
        setUploadedFileName(file.name);
        const msg = `تم تجهيز الصورة (${file.name}) لقراءة النصوص والرسومات بالذكاء الاصطناعي.`;
        setVerifiedSummary(msg);
        showToast(msg);
        return;
      }

      if (isPdf) {
        let extractedText = '';
        let pageCount = 0;

        try {
          const parsed = await parseEducationalFile(file, limits.maxPdfPages);
          extractedText = parsed.text || '';
          pageCount = parsed.pageCount || 0;
        } catch (pdfParseErr: any) {
          if (pdfParseErr?.message?.includes('صفحة')) {
            throw pdfParseErr;
          }
        }

        if (file.size <= MAX_INLINE_FILE_BYTES) {
          const base64 = await fileToBase64(file);
          setInlineFile({ base64, mimeType: 'application/pdf' });
          setSourceText(extractedText);
          setUploadedFileName(file.name);
          const msg = pageCount
            ? `تم تجهيز ملف PDF (${pageCount} صفحة) لقراءة النصوص والصور والجداول بدقة.`
            : `تم تجهيز ملف PDF المصوّر (${file.name}) للقراءة البصرية بالذكاء الاصطناعي.`;
          setVerifiedSummary(msg);
          showToast(msg);
          return;
        }

        const check = validateExtractedText(extractedText);
        if (!check.valid) {
          throw new Error(
            'حجم ملف PDF المصوّر أكبر من 12 ميجابايت. يرجى تقسيمه أو ضغطه ثم إعادة المحاولة.'
          );
        }

        setSourceText(extractedText);
        setUploadedFileName(file.name);
        const msg = `تم قراءة ملف PDF بنجاح (${pageCount} صفحة) واستخراج النص العربي.`;
        setVerifiedSummary(msg);
        showToast(msg);
        return;
      }

      const { text } = await parseEducationalFile(file, limits.maxPdfPages);
      setSourceText(text);
      setUploadedFileName(file.name);
      const msg = `تم استخراج النص من ملف (${file.name}) بنجاح.`;
      setVerifiedSummary(msg);
      showToast(msg);
    } catch (err: any) {
      const msg = err?.message || 'تعذر قراءة الملف المرفوع.';
      setFileError(msg);
      setSourceText('');
      setInlineFile(null);
      showToast(msg, 'error');
      e.target.value = '';
    } finally {
      setIsReadingFile(false);
    }
  };

  const hasValidSource = () => {
    if (sourceMode === 'bank') {
      if (!parsedBank || parsedBank.totalCount === 0) {
        return {
          valid: false as const,
          reason: 'يرجى رفع ملف بنك الأسئلة (Word أو Excel أو PDF) أولاً.'
        };
      }
      return { valid: true as const };
    }
    if (inlineFile) return { valid: true as const };
    return validateExtractedText(sourceText);
  };

  const handleNextToStep2 = () => {
    if (isQuotaExhausted) {
      showToast(blockReasonMsg, 'error');
      onUpgradeRequest(blockReasonMsg);
      return;
    }
    if (!examTitle.trim()) {
      showToast('يرجى إدخال اسم الامتحان أولاً قبل المتابعة!', 'error');
      return;
    }

    const sourceCheck = hasValidSource();
    if (!sourceCheck.valid) {
      showToast(sourceCheck.reason || 'يرجى إدخال مصدر صالح للدرس أولاً!', 'error');
      return;
    }

    setStep(2);
  };

  const handleGenerate = async () => {
    setGenErrorDetail('');

    if (isQuotaExhausted) {
      onUpgradeRequest(blockReasonMsg);
      return;
    }

    const sourceCheck = hasValidSource();
    if (!sourceCheck.valid) {
      const msg = sourceCheck.reason || 'المصدر المرفق غير صالح لتوليد الأسئلة.';
      setGenErrorDetail(msg);
      showToast(msg, 'error');
      return;
    }

    const customTotalPct = customConfig.mcqPct + customConfig.tfPct + customConfig.essayPct;
    if (preset === 'custom' && customTotalPct !== 100) {
      showToast(`مجموع نسب الأسئلة المخصصة حالياً ${customTotalPct}%، يجب أن يساوي 100%.`, 'error');
      return;
    }

    setIsGenerating(true);
    try {
      const effectiveCount = !isPro ? Math.min(15, questionCount) : questionCount;
      const cleanGrade = gradeLevel.trim();
      const effectiveVariantsCount = !isPro ? 1 : variantsCount;

      if (sourceMode === 'bank' && parsedBank) {
        const selectedQuestions = selectQuestionsFromBank(
          parsedBank,
          effectiveCount,
          preset,
          customConfig
        );

        const variants = buildVariantsFromBaseQuestions(
          selectedQuestions,
          effectiveVariantsCount
        );

        const savedExam = await saveNewExam({
          title: examTitle.trim(),
          gradeLevel: cleanGrade,
          presetUsed: preset,
          variants
        });

        if (savedExam) {
          showToast(
            `تم سحب وتنسيق ${
              selectedQuestions.objectiveQuestions.length + selectedQuestions.essayQuestions.length
            } سؤال من بنك أسئلتك بنجاح!`
          );
          onExamGenerated(savedExam.id);
        }
        return;
      }

      const trimmedAiPrompt = isPro ? aiCustomPrompt.trim() : '';

      const distributionNote =
        preset === 'quick_quiz'
          ? 'جميع الأسئلة اختيار من متعدد (MCQ).'
          : preset === 'auto_grade'
          ? '70% اختيار من متعدد و 30% صح وخطأ (بدون أسئلة مقالية).'
          : preset === 'top_students'
          ? 'أسئلة مستويات تفكير عليا وتطبيقات للمتفوقين (60% اختيار من متعدد + 40% مقالي).'
          : preset === 'custom'
          ? `توزيع مخصص: ${customConfig.mcqPct}% اختيار من متعدد، ${customConfig.tfPct}% صح وخطأ، ${customConfig.essayPct}% مقالي (مستوى الصعوبة: ${customConfig.difficulty}).`
          : '50% اختيار من متعدد، 20% صح وخطأ، 30% أسئلة مقالية.';

      const sourceBlock = inlineFile
        ? `المصدر المرفق عبارة عن ملف/صور تعليمية مرفقة مع الرسالة؛ اقرأ جميع النصوص والصور ولقطات الشاشة والجداول بداخلها بدقة واستخرج الأسئلة منها فقط.${
            sourceText.trim()
              ? `\nنص مساعد مستخرج من الملف:\n"""\n${sourceText.trim().slice(0, 10000)}\n"""`
              : ''
          }`
        : `المحتوى التعليمي المصدر:\n"""\n${sourceText.trim().slice(0, 22000)}\n"""`;

      const structuredPrompt = `
أنت خبير تربوي متخصص في وضع الامتحانات للمناهج العربية والمصرية بالالتزام التام بالمصدر المرفق فقط.
يُمنع منعاً باتاً وضع أي سؤال عن هذه التعليمات أو عن بيانات الامتحان الوصفية أو صيغة JSON؛ جميع الأسئلة علمية ومن صلب المادة فقط.
المادة: ${teacher?.subject || 'عام'}
${cleanGrade ? `الصف الدراسي: ${cleanGrade}` : 'الصف الدراسي: وفق مستوى المحتوى المرفق'}
عنوان الامتحان: ${examTitle.trim()}
عدد الأسئلة المطلوب إجمالاً: ${effectiveCount} سؤال.
توزيع الأسئلة المطلوب: ${distributionNote}
${trimmedAiPrompt ? `توجيهات إضافية من المعلم: ${trimmedAiPrompt}` : ''}

${sourceBlock}

أرجع النتيجة بصيغة JSON فقط بدون أي نص خارجي أو علامات markdown، مطابقاً للهيكل التالي بدقة:
{
  "objectiveQuestions": [
    {
      "text": "نص السؤال الموضوعي",
      "type": "mcq",
      "options": ["الاختيار الأول", "الاختيار الثاني", "الاختيار الثالث", "الاختيار الرابع"],
      "correctIndex": 0,
      "points": 1,
      "reference": "رقم الصفحة من المصدر",
      "topic": "عنوان الدرس أو الجزئية"
    }
  ],
  "essayQuestions": [
    {
      "text": "نص السؤال المقالي",
      "points": 2,
      "modelAnswer": "الإجابة النموذجية المختصرة والدقيقة من المصدر"
    }
  ]
}
ملاحظة: لأسئلة الصح والخطأ اجعل "type": "tf" و "options": ["صواب", "خطأ"]. وتجنب خيارات "جميع ما سبق".
`.trim();

      const { data, error } = await supabase.functions.invoke('generate-exam', {
        body: {
          prompt: structuredPrompt,
          tier: preset === 'auto_grade' || preset === 'quick_quiz' ? 'lite' : 'standard',
          ...(inlineFile && sourceMode === 'doc'
            ? {
                fileBase64: inlineFile.base64,
                mimeType: inlineFile.mimeType
              }
            : {})
        }
      });

      if (error || data?.error) {
        throw new Error(data?.error || error?.message || 'فشل الاتصال بخادم توليد الامتحانات.');
      }

      const rawText =
        data?.candidates?.[0]?.content?.parts?.[0]?.text ||
        data?.text ||
        (typeof data === 'string' ? data : '');

      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('تعذر قراءة صيغة الأسئلة المولدة. أعد المحاولة مرة أخرى.');
      }

      const parsedQuestions = JSON.parse(jsonMatch[0]);
      const variants = buildVariantsFromBaseQuestions(parsedQuestions, effectiveVariantsCount);

      const savedExam = await saveNewExam({
        title: examTitle.trim(),
        gradeLevel: cleanGrade,
        presetUsed: preset,
        variants
      });

      if (savedExam) {
        showToast(`تم توليد وحفظ امتحان "${savedExam.title}" بنجاح!`);
        onExamGenerated(savedExam.id);
      }
    } catch (err: any) {
      const rawMsg = String(err?.message || '');
      const isArabicMsg = /[\u0600-\u06FF]/.test(rawMsg) && !/[A-Za-z]{8,}/.test(rawMsg);
      const cleanMsg = isArabicMsg
        ? rawMsg
        : 'خوادم الذكاء الاصطناعي تشهد ضغطاً مؤقتاً حالياً. يرجى المحاولة مرة أخرى بعد قليل.';
      setGenErrorDetail(cleanMsg);
      showToast(cleanMsg, 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="w-full px-4 sm:px-8 lg:px-14 py-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1E3A8A] flex items-center justify-center font-black">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500">المعلم والمادة المسجّلة:</div>
              <div className="font-extrabold text-sm text-slate-900">
                {teacher?.title || 'أستاذ'} / {teacher?.fullName} —{' '}
                <span className="text-[#1E3A8A]">{teacher?.subject || 'لم تُحدد المادة'}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`text-xs font-extrabold px-3 py-1.5 rounded-xl border ${
                isQuotaExhausted
                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                  : !isPro
                  ? 'bg-amber-50 text-amber-900 border-amber-200'
                  : 'bg-emerald-50 text-emerald-900 border-emerald-200'
              }`}
            >
              {isPlanExpired
                ? 'انتهى الاشتراك الشهري'
                : `المتبقي (${limits.shortBadge}): ${remainingExams} من ${maxAllowedExams}`}
            </span>
            <button
              type="button"
              onClick={onOpenBranding}
              className="text-xs font-bold text-[#1E3A8A] bg-blue-50 hover:bg-blue-100 px-3.5 py-2 rounded-xl transition-colors cursor-pointer"
            >
              تعديل بيانات المدرس
            </button>
          </div>
        </div>

        {isQuotaExhausted && (
          <div className="bg-rose-50 border-2 border-rose-400 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="font-black text-sm text-rose-900 flex items-center gap-2">
                <Lock className="w-4 h-4 text-rose-600" />
                <span>
                  {isPlanExpired
                    ? 'انتهت مدة اشتراكك الشهري'
                    : `انتهى رصيد الامتحانات في باقتك الحالية (${maxAllowedExams} امتحان)`}
                </span>
              </div>
              <p className="text-xs text-rose-800">
                {isPlanExpired
                  ? 'جدّد الاشتراك الآن لإعادة فتح توليد الامتحانات وجميع مميزات الـ Pro.'
                  : 'اشترك الآن أو أدخل كود تفعيل جديد لإنشاء امتحانات إضافية. باقي مميزات البرو (الحضور والطلاب) ستظل متاحة حتى نهاية الشهر.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpgradeRequest(blockReasonMsg)}
              className="px-5 py-3 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-black text-xs shrink-0 cursor-pointer"
            >
              ترقية / تجديد الباقة
            </button>
          </div>
        )}

        <div className="bg-white rounded-3xl border border-slate-200 shadow-md overflow-hidden">
          <div className="bg-[#1E3A8A] text-white p-6">
            <h1 className="font-black text-xl sm:text-2xl flex items-center gap-2.5">
              <Sparkles className="w-6 h-6 text-[#10B981]" />
              <span>مولّد الامتحانات الذكي</span>
            </h1>
            <p className="text-xs sm:text-sm text-blue-200 mt-1">
              ارفع ملف PDF أو Word أو صورة، أو اسحب من بنك أسئلتك الخاصة فوراً بدون إنترنت أو AI
            </p>

            <div className="grid grid-cols-3 gap-2.5 mt-5">
              {[
                { num: 1, title: '١. بيانات ومصدر الامتحان' },
                { num: 2, title: '٢. القالب وعدد الأسئلة' },
                { num: 3, title: '٣. النماذج والتوليد' }
              ].map((s) => (
                <button
                  type="button"
                  key={s.num}
                  onClick={() => {
                    if (s.num > 1 && step === 1) {
                      handleNextToStep2();
                    } else {
                      setStep(s.num);
                    }
                  }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    step === s.num
                      ? 'bg-[#10B981] text-slate-950 shadow-sm'
                      : 'bg-white/10 text-blue-100 hover:bg-white/20'
                  }`}
                >
                  {s.title}
                </button>
              ))}
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-5">
            {step === 1 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-extrabold text-slate-800 mb-1.5">
                      اسم الامتحان <span className="text-rose-600">* (إلزامي)</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={examTitle}
                      onChange={(e) => setExamTitle(e.target.value)}
                      placeholder="مثال: اختبار الشهر الأول على الفصل الثاني"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold text-slate-800 mb-1.5">
                      الصف الدراسي
                    </label>
                    <input
                      type="text"
                      value={gradeLevel}
                      onChange={(e) => setGradeLevel(e.target.value)}
                      placeholder="مثال: الصف الأول الثانوي / الثالث الإعدادي"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                </div>

                {/* تبويبات اختيار مصدر الامتحان */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-slate-100 p-1.5 rounded-xl">
                  {[
                    { id: 'doc' as const, label: 'ملف PDF أو صورة', icon: FileText, offlineBadge: false },
                    { id: 'paste' as const, label: 'لصق نص الدرس', icon: BookOpen, offlineBadge: false },
                    { id: 'bank' as const, label: 'من بنك أسئلتي', icon: FileSpreadsheet, offlineBadge: true }
                  ].map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        type="button"
                        key={m.id}
                        onClick={() => {
                          setSourceMode(m.id);
                          setFileError('');
                          setVerifiedSummary('');
                          setInlineFile(null);
                        }}
                        className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          sourceMode === m.id
                            ? 'bg-white text-[#1E3A8A] shadow-2xs'
                            : 'text-slate-600'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            m.id === 'bank' ? 'text-emerald-600' : ''
                          }`}
                        />
                        <span>{m.label}</span>
                        {m.offlineBadge && (
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900">
                            بدون AI
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {sourceMode === 'doc' && (
                  <div className="space-y-3">
                    <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-[#1E3A8A] rounded-2xl p-7 bg-slate-50 cursor-pointer text-center space-y-2 transition-colors">
                      <Upload className="w-9 h-9 text-[#1E3A8A]" />
                      <div className="text-sm font-extrabold text-slate-800">
                        {isReadingFile
                          ? 'جاري قراءة وتجهيز الملف (نصوص وصور)...'
                          : uploadedFileName
                          ? `تم اختيار الملف: ${uploadedFileName}`
                          : `اضغط لرفع ملف PDF (حتى ${limits.maxPdfPages} صفحة) أو Word أو صورة`}
                      </div>
                      <p className="text-xs text-slate-500">
                        يدعم ملفات PDF النصية والمصوّرة (Screenshots / Scan) وملفات Word (.docx) والصور (JPG / PNG)
                      </p>
                      <input
                        type="file"
                        accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/*"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>

                    {verifiedSummary && !fileError && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl px-3.5 py-2.5 text-xs font-extrabold">
                          <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                          <span>{verifiedSummary}</span>
                        </div>

                        {sourceText && (
                          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700 leading-relaxed">
                            <div className="font-black text-[#1E3A8A] mb-1">
                              معاينة النص المستخرج من الملف:
                            </div>
                            <p className="line-clamp-3" dir="auto">
                              {sourceText.slice(0, 280)}...
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {fileError && (
                      <div className="flex items-start gap-2 bg-rose-50 border-2 border-rose-500 text-rose-900 rounded-xl p-3 text-xs font-extrabold leading-relaxed">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <span>{fileError}</span>
                      </div>
                    )}
                  </div>
                )}

                {sourceMode === 'paste' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      الصق نص الدرس أو الملخص هنا:
                    </label>
                    <textarea
                      rows={6}
                      value={sourceText}
                      onChange={(e) => {
                        setSourceText(e.target.value);
                        setInlineFile(null);
                      }}
                      placeholder="انسخ فقرات الدرس أو المذكرة هنا لتوليد أسئلة منها..."
                      className="w-full p-3.5 rounded-xl border border-slate-300 text-sm leading-relaxed focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                )}

                {sourceMode === 'bank' && (
                  <div className="space-y-3 bg-emerald-50/40 border-2 border-emerald-200 rounded-2xl p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-black text-emerald-950">
                        <Cpu className="w-4 h-4 text-[#10B981]" />
                        <span>التوليد الخوارزمي الفوري من بنك أسئلة المعلم (Word / Excel / PDF)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={downloadQuestionBankTemplateExcel}
                          className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-900 hover:bg-emerald-50 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>نموذج Excel</span>
                        </button>
                        <button
                          type="button"
                          onClick={downloadQuestionBankTemplateDocx}
                          className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-1.5 rounded-lg bg-white border border-blue-300 text-[#1E3A8A] hover:bg-blue-50 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>نموذج Word</span>
                        </button>
                      </div>
                    </div>

                    <label className="flex flex-col items-center justify-center border-2 border-dashed border-emerald-400 hover:border-[#1E3A8A] rounded-2xl p-6 bg-white cursor-pointer text-center space-y-2 transition-colors">
                      <FileSpreadsheet className="w-9 h-9 text-[#10B981]" />
                      <div className="text-sm font-extrabold text-slate-800">
                        {isReadingFile
                          ? 'جاري تحليل وتصنيف الأسئلة من ملفك...'
                          : uploadedFileName && parsedBank
                          ? `تم تحميل بنك الأسئلة: ${uploadedFileName} (${parsedBank.totalCount} سؤال)`
                          : 'اضغط لرفع ملف بنك الأسئلة الخاص بك (.xlsx أو .docx أو .pdf)'}
                      </div>
                      <p className="text-xs text-slate-500 max-w-md leading-relaxed">
                        تقوم الخوارزمية بسحب العدد المطلوب وتوزيع الدرجات وتوليد حتى ٣ نماذج (أ، ب، ج) بصيغة Word جاهزة للطباعة فوراً بدون AI أو إنترنت.
                      </p>
                      <input
                        type="file"
                        accept=".xlsx,.xls,.csv,.docx,.pdf,.txt,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        onChange={handleBankUpload}
                        className="hidden"
                      />
                    </label>

                    {parsedBank && !fileError && (
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="bg-white border border-emerald-200 rounded-xl p-2.5">
                          <div className="text-xs text-slate-500 font-bold">اختيار من متعدد</div>
                          <div className="text-base font-black text-[#1E3A8A]">{parsedBank.mcqCount}</div>
                        </div>
                        <div className="bg-white border border-emerald-200 rounded-xl p-2.5">
                          <div className="text-xs text-slate-500 font-bold">صح وخطأ</div>
                          <div className="text-base font-black text-emerald-700">{parsedBank.tfCount}</div>
                        </div>
                        <div className="bg-white border border-emerald-200 rounded-xl p-2.5">
                          <div className="text-xs text-slate-500 font-bold">أسئلة مقالية</div>
                          <div className="text-base font-black text-amber-700">{parsedBank.essayCount}</div>
                        </div>
                      </div>
                    )}

                    {fileError && (
                      <div className="flex items-start gap-2 bg-rose-50 border-2 border-rose-500 text-rose-900 rounded-xl p-3 text-xs font-extrabold leading-relaxed">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <span>{fileError}</span>
                      </div>
                    )}
                  </div>
                )}

                {sourceMode !== 'bank' && (
                  <div
                    className={`rounded-2xl p-4 border-2 space-y-2.5 ${
                      !isPro
                        ? 'bg-slate-50 border-slate-200'
                        : 'bg-blue-50/40 border-[#1E3A8A]/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 text-xs font-black text-[#1E3A8A]">
                        <MessageSquarePlus className="w-4 h-4 text-[#10B981]" />
                        <span>توجيهات مخصصة للذكاء الاصطناعي (اختياري)</span>
                      </label>
                      {!isPro ? (
                        <button
                          type="button"
                          onClick={() =>
                            onUpgradeRequest(
                              'ميزة توجيه الذكاء الاصطناعي متاحة في الباقة الشهرية وباقة الترم.'
                            )
                          }
                          className="inline-flex items-center gap-1 text-[10px] font-black px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 hover:bg-amber-200 cursor-pointer"
                        >
                          <Lock className="w-3 h-3" />
                          <span>ميزة Pro — اضغط للترقية</span>
                        </button>
                      ) : (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900">
                          مفعّل لباقتك
                        </span>
                      )}
                    </div>

                    {!isPro ? (
                      <div
                        onClick={() =>
                          onUpgradeRequest(
                            'ميزة توجيه الذكاء الاصطناعي متاحة في الباقة الشهرية وباقة الترم.'
                          )
                        }
                        className="p-3 rounded-xl bg-white border border-dashed border-slate-300 text-xs text-slate-500 cursor-pointer hover:border-[#1E3A8A] transition-colors"
                      >
                        🔒 في الباقة الشهرية وباقة الترم يمكنك مخاطبة الـ AI هنا لطلب التركيز على درس
                        معين أو تحديد مستوى صعوبة الأسئلة.
                      </div>
                    ) : (
                      <textarea
                        rows={3}
                        value={aiCustomPrompt}
                        onChange={(e) => setAiCustomPrompt(e.target.value)}
                        placeholder="اكتب توجيهك للـ AI هنا... مثال: ركّز على أسئلة الفهم والتطبيق في الجزء الثاني..."
                        className="w-full p-3 rounded-xl border border-slate-300 text-xs sm:text-sm leading-relaxed focus:border-[#1E3A8A] focus:outline-none"
                      />
                    )}
                  </div>
                )}

                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-emerald-900">
                  <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                  <span>
                    {sourceMode === 'bank' ? (
                      <>
                        <strong>وضع البنك الخوارزمي:</strong> يتم اختيار الأسئلة وتوزيع درجاتها
                        وترتيب نماذج منع الغش محلياً داخل متصفحك بنسبة التزام 100% بأسئلتك دون تعديل حرف واحد.
                      </>
                    ) : (
                      <>
                        <strong>ضمان الالتزام بالمصدر:</strong> لن يتم توليد أي سؤال من خارج المحتوى
                        المرفوع، مع إرفاق رقم الصفحة بجانب كل سؤال.
                      </>
                    )}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleNextToStep2}
                  disabled={Boolean(fileError) || isReadingFile || isQuotaExhausted}
                  className="w-full py-3.5 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span>التالي: اختيار القالب وعدد الأسئلة</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-extrabold text-[#1E3A8A]">
                      عدد أسئلة الامتحان (من 5 إلى{' '}
                      {sourceMode === 'bank' && parsedBank
                        ? Math.min(limits.maxQuestions, parsedBank.totalCount)
                        : limits.maxQuestions}
                      ):
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={
                          sourceMode === 'bank' && parsedBank
                            ? Math.min(limits.maxQuestions, parsedBank.totalCount)
                            : limits.maxQuestions
                        }
                        value={questionCount}
                        onChange={(e) => handleSelectQuestionCount(e.target.value)}
                        className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 text-center font-mono font-black text-xs text-[#1E3A8A] focus:border-[#1E3A8A] focus:outline-none"
                      />
                      <span className="text-xs font-bold text-slate-600">سؤال</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {[10, 20, 30, 50].map((pillCount) => {
                      const isLocked = !isPro && pillCount > 15;
                      const isSelected = questionCount === pillCount;
                      return (
                        <button
                          type="button"
                          key={pillCount}
                          onClick={() => handleSelectQuestionCount(pillCount)}
                          className={`py-2.5 px-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1 transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[#1E3A8A] border-[#1E3A8A] text-white shadow-2xs'
                              : isLocked
                              ? 'bg-slate-100 border-slate-200 text-slate-400'
                              : 'bg-white border-slate-300 text-slate-800 hover:border-[#1E3A8A]'
                          }`}
                        >
                          {isLocked && <Lock className="w-3 h-3 text-amber-500 shrink-0" />}
                          <span>{pillCount} سؤال</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="text-xs font-extrabold text-slate-700">
                  اختر قالب توزيع الأسئلة:
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      id: 'quick_quiz',
                      title: 'تقييم الحصة السريع',
                      desc: '100% اختيار من متعدد للتصحيح الفوري'
                    },
                    {
                      id: 'monthly_exam',
                      title: 'امتحان الشهر الشامل',
                      desc: '50% اختياري + 20% صح وخطأ + 30% أسئلة مقالية'
                    },
                    {
                      id: 'auto_grade',
                      title: 'التصحيح الآلي الكامل',
                      desc: '70% اختياري + 30% صح وخطأ (بدون مقالي)'
                    },
                    {
                      id: 'top_students',
                      title: 'مراجعة المتفوقين',
                      desc: '60% مستويات عليا + 40% مسائل وتطبيقات'
                    },
                    {
                      id: 'custom',
                      title: 'تخصيص يدوي (Custom)',
                      desc: 'تحكم كامل في نسب الأسئلة ومستوى الصعوبة'
                    }
                  ].map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => setPreset(p.id)}
                      className={`p-3.5 rounded-xl border-2 text-right transition-all cursor-pointer ${
                        preset === p.id
                          ? 'border-[#1E3A8A] bg-blue-50/70'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-sm text-[#1E3A8A]">{p.title}</span>
                        {preset === p.id && <CheckCircle2 className="w-4 h-4 text-[#10B981]" />}
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{p.desc}</p>
                    </button>
                  ))}
                </div>

                {preset === 'custom' && (
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3 text-xs">
                    <div className="flex justify-between font-bold">
                      <span>نسبة الاختياري (MCQ): {customConfig.mcqPct}%</span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="10"
                        value={customConfig.mcqPct}
                        onChange={(e) =>
                          setCustomConfig({ ...customConfig, mcqPct: Number(e.target.value) })
                        }
                      />
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>نسبة الصح والخطأ: {customConfig.tfPct}%</span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="10"
                        value={customConfig.tfPct}
                        onChange={(e) =>
                          setCustomConfig({ ...customConfig, tfPct: Number(e.target.value) })
                        }
                      />
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>نسبة المقالي: {customConfig.essayPct}%</span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="10"
                        value={customConfig.essayPct}
                        onChange={(e) =>
                          setCustomConfig({ ...customConfig, essayPct: Number(e.target.value) })
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-200">
                      <span className="font-bold">مستوى الصعوبة:</span>
                      <select
                        value={customConfig.difficulty}
                        onChange={(e) =>
                          setCustomConfig({ ...customConfig, difficulty: e.target.value })
                        }
                        className="px-2.5 py-1 rounded-lg border border-slate-300 font-bold"
                      >
                        <option value="متدرج">متدرج (سهل - متوسط - صعب)</option>
                        <option value="متوسط">متوسط</option>
                        <option value="متفوقين">متقدم للمتفوقين</option>
                      </select>
                    </div>
                    <div
                      className={`font-extrabold ${
                        customConfig.mcqPct + customConfig.tfPct + customConfig.essayPct === 100
                          ? 'text-emerald-700'
                          : 'text-rose-600'
                      }`}
                    >
                      المجموع الحالي: {customConfig.mcqPct + customConfig.tfPct + customConfig.essayPct}% (يجب أن يساوي 100%)
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-5 py-3 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs cursor-pointer"
                  >
                    السابق
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="flex-1 py-3 rounded-xl bg-[#1E3A8A] text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>التالي: نماذج منع الغش</span>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="text-xs font-extrabold text-slate-700">
                  عدد نماذج منع الغش المطلوب توليدها:
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {[
                    { count: 1, label: 'نموذج واحد (أ)', freeOk: true },
                    { count: 2, label: 'نموذجان (أ، ب)', freeOk: false },
                    { count: 3, label: '٣ نماذج (أ، ب، ج)', freeOk: false }
                  ].map((opt) => {
                    const locked = !isPro && !opt.freeOk;
                    return (
                      <button
                        type="button"
                        key={opt.count}
                        onClick={() => {
                          if (locked) {
                            onUpgradeRequest(
                              'توليد نماذج متعددة لمنع الغش (ب، ج) متاح في الباقة الشهرية وباقة الترم.'
                            );
                            return;
                          }
                          setVariantsCount(opt.count);
                        }}
                        className={`p-3.5 rounded-xl border-2 text-center transition-all cursor-pointer ${
                          variantsCount === opt.count
                            ? 'border-[#1E3A8A] bg-blue-50 text-[#1E3A8A]'
                            : 'border-slate-200 text-slate-700'
                        }`}
                      >
                        <div className="font-black text-xs sm:text-sm">{opt.label}</div>
                        {locked && (
                          <span className="inline-block mt-1 text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                            Pro فقط
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-700 space-y-1.5">
                  <div className="font-extrabold text-[#1E3A8A]">ملخص الامتحان الجاهز للتوليد:</div>
                  <p>
                    - <strong>اسم الامتحان:</strong> {examTitle}
                  </p>
                  <p>
                    - <strong>المادة{gradeLevel.trim() ? ' والصف' : ''}:</strong>{' '}
                    {teacher?.subject || 'عام'}
                    {gradeLevel.trim() ? ` — ${gradeLevel.trim()}` : ''}
                  </p>
                  <p>
                    - <strong>المصدر:</strong>{' '}
                    {sourceMode === 'bank'
                      ? `بنك أسئلة المعلم (${uploadedFileName}) — خوارزمي بدون AI`
                      : uploadedFileName || 'نص درس مكتوب'}
                  </p>
                  <p>
                    - <strong>عدد الأسئلة:</strong> {questionCount} سؤال (
                    {variantsCount === 1 ? 'نموذج أ فقط' : `${variantsCount} نماذج`})
                  </p>
                </div>

                {genErrorDetail && (
                  <div className="bg-rose-50 border border-rose-300 rounded-xl p-3.5 text-xs text-rose-900 space-y-1">
                    <div className="font-black flex items-center gap-1.5 text-rose-700">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>تنبيه:</span>
                    </div>
                    <p className="font-semibold leading-relaxed" dir="auto">
                      {genErrorDetail}
                    </p>
                  </div>
                )}

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="px-5 py-3.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs cursor-pointer"
                  >
                    السابق
                  </button>
                  <button
                    type="button"
                    onClick={handleGenerate}
                    disabled={isGenerating || Boolean(fileError) || isQuotaExhausted}
                    className="flex-1 py-4 px-5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm sm:text-base shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isGenerating ? (
                      <>
                        <RefreshCw className="w-5 h-5 animate-spin" />
                        <span>جاري تجهيز وتنسيق النماذج...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5" />
                        <span>
                          {sourceMode === 'bank'
                            ? 'سحب الأسئلة وتجهيز النماذج للطباعة'
                            : 'توليد الامتحان والانتقال للطباعة'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}import React, { useState, useEffect } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Cpu,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Lock,
  MessageSquarePlus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { parseEducationalFile, validateExtractedText } from '../lib/fileParser';
import { buildVariantsFromBaseQuestions, PLAN_LIMITS } from '../lib/variantBuilder';
import {
  downloadQuestionBankTemplateDocx,
  downloadQuestionBankTemplateExcel,
  type ParsedQuestionBank,
  parseTeacherQuestionBankFile,
  selectQuestionsFromBank
} from '../lib/questionBankParser';

interface GeneratorPageProps {
  onOpenBranding: () => void;
  onExamGenerated: (examId: string) => void;
  onUpgradeRequest: (reason?: string) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

const MAX_INLINE_FILE_BYTES = 12 * 1024 * 1024;

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('تعذر قراءة بيانات الملف من الجهاز.'));
    reader.readAsDataURL(file);
  });
}

export function GeneratorPage({
  onOpenBranding,
  onExamGenerated,
  onUpgradeRequest,
  showToast
}: GeneratorPageProps) {
  const { teacher, saveNewExam } = useAuth();
  const rawPlan = teacher?.plan || 'free';
  const isPlanExpired = Boolean(
    rawPlan !== 'free' &&
      teacher?.planExpiresAt &&
      new Date(teacher.planExpiresAt).getTime() <= Date.now()
  );
  const isPro = Boolean(teacher && rawPlan !== 'free' && !isPlanExpired);
  const effectivePlan = isPro ? rawPlan : 'free';
  const limits = PLAN_LIMITS[effectivePlan] || PLAN_LIMITS.free;

  const maxAllowedExams = isPro ? teacher?.examsLimit || limits.maxExams : limits.maxExams;
  const createdCount = teacher?.examsCreatedCount || 0;
  const remainingExams = isPlanExpired ? 0 : Math.max(0, maxAllowedExams - createdCount);
  const isQuotaExhausted = isPlanExpired || createdCount >= maxAllowedExams;
  const blockReasonMsg = isPlanExpired
    ? 'انتهت مدة اشتراكك الشهري. جدّد الباقة لإنشاء امتحانات جديدة وإعادة فتح جميع المميزات.'
    : `لقد استهلكت كامل رصيد الامتحانات المتاح لباقتك الحالية (${createdCount}/${maxAllowedExams}).`;

  const [step, setStep] = useState(1);
  const [examTitle, setExamTitle] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');

  const [sourceMode, setSourceMode] = useState<'doc' | 'paste' | 'bank'>('doc');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [verifiedSummary, setVerifiedSummary] = useState('');
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [fileError, setFileError] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [inlineFile, setInlineFile] = useState<{ base64: string; mimeType: string } | null>(null);
  const [parsedBank, setParsedBank] = useState<ParsedQuestionBank | null>(null);

  const [aiCustomPrompt, setAiCustomPrompt] = useState('');
  const [preset, setPreset] = useState('monthly_exam');
  const [questionCount, setQuestionCount] = useState(10);
  const [customConfig, setCustomConfig] = useState({
    mcqPct: 60,
    tfPct: 20,
    essayPct: 20,
    difficulty: 'متدرج'
  });

  const [variantsCount, setVariantsCount] = useState(!isPro ? 1 : 3);
  const [isGenerating, setIsGenerating] = useState(false);
  const [genErrorDetail, setGenErrorDetail] = useState('');

  useEffect(() => {
    if (!isPro) {
      if (variantsCount > 1) setVariantsCount(1);
      if (questionCount > 15) setQuestionCount(15);
    }
  }, [isPro, variantsCount, questionCount]);

  const handleSelectQuestionCount = (rawVal: string | number) => {
    const num = Math.max(5, Math.min(60, Number(rawVal) || 5));
    if (!isPro && num > 15) {
      setQuestionCount(15);
      showToast('متاح حتى 15 سؤال في التجربة المجانية. قم بالترقية لفتح حتى 60 سؤالاً.', 'error');
      return;
    }
    setQuestionCount(num);
  };

  const handleBankUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileError('');
    setVerifiedSummary('');
    setUploadedFileName('');
    setParsedBank(null);
    setIsReadingFile(true);

    try {
      const bank = await parseTeacherQuestionBankFile(file);
      setParsedBank(bank);
      setUploadedFileName(file.name);

      if (questionCount > bank.totalCount) {
        setQuestionCount(Math.max(1, bank.totalCount));
      }

      const msg = `تم تحليل بنك الأسئلة بنجاح: ${bank.totalCount} سؤال (${bank.mcqCount} اختياري، ${bank.tfCount} صح وخطأ، ${bank.essayCount} مقالي).`;
      setVerifiedSummary(msg);
      showToast(msg);
    } catch (err: any) {
      const msg = err?.message || 'تعذر قراءة ملف بنك الأسئلة.';
      setFileError(msg);
      setParsedBank(null);
      showToast(msg, 'error');
      e.target.value = '';
    } finally {
      setIsReadingFile(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileError('');
    setVerifiedSummary('');
    setUploadedFileName('');
    setSourceText('');
    setInlineFile(null);
    setIsReadingFile(true);

    const lowerName = file.name.toLowerCase();
    const isImage =
      file.type.startsWith('image/') ||
      /\.(png|jpe?g|webp)$/i.test(lowerName);
    const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');

    try {
      if (isImage) {
        if (file.size > MAX_INLINE_FILE_BYTES) {
          throw new Error('حجم الصورة كبير جداً. يرجى اختيار صورة أقل من 12 ميجابايت.');
        }
        const base64 = await fileToBase64(file);
        const mimeType = file.type || (lowerName.endsWith('.png') ? 'image/png' : 'image/jpeg');
        setInlineFile({ base64, mimeType });
        setUploadedFileName(file.name);
        const msg = `تم تجهيز الصورة (${file.name}) لقراءة النصوص والرسومات بالذكاء الاصطناعي.`;
        setVerifiedSummary(msg);
        showToast(msg);
        return;
      }

      if (isPdf) {
        let extractedText = '';
        let pageCount = 0;

        try {
          const parsed = await parseEducationalFile(file, limits.maxPdfPages);
          extractedText = parsed.text || '';
          pageCount = parsed.pageCount || 0;
        } catch (pdfParseErr: any) {
          if (pdfParseErr?.message?.includes('صفحة')) {
            throw pdfParseErr;
          }
        }

        if (file.size <= MAX_INLINE_FILE_BYTES) {
          const base64 = await fileToBase64(file);
          setInlineFile({ base64, mimeType: 'application/pdf' });
          setSourceText(extractedText);
          setUploadedFileName(file.name);
          const msg = pageCount
            ? `تم تجهيز ملف PDF (${pageCount} صفحة) لقراءة النصوص والصور والجداول بدقة.`
            : `تم تجهيز ملف PDF المصوّر (${file.name}) للقراءة البصرية بالذكاء الاصطناعي.`;
          setVerifiedSummary(msg);
          showToast(msg);
          return;
        }

        const check = validateExtractedText(extractedText);
        if (!check.valid) {
          throw new Error(
            'حجم ملف PDF المصوّر أكبر من 12 ميجابايت. يرجى تقسيمه أو ضغطه ثم إعادة المحاولة.'
          );
        }

        setSourceText(extractedText);
        setUploadedFileName(file.name);
        const msg = `تم قراءة ملف PDF بنجاح (${pageCount} صفحة) واستخراج النص العربي.`;
        setVerifiedSummary(msg);
        showToast(msg);
        return;
      }

      const { text } = await parseEducationalFile(file, limits.maxPdfPages);
      setSourceText(text);
      setUploadedFileName(file.name);
      const msg = `تم استخراج النص من ملف (${file.name}) بنجاح.`;
      setVerifiedSummary(msg);
      showToast(msg);
    } catch (err: any) {
      const msg = err?.message || 'تعذر قراءة الملف المرفوع.';
      setFileError(msg);
      setSourceText('');
      setInlineFile(null);
      showToast(msg, 'error');
      e.target.value = '';
    } finally {
      setIsReadingFile(false);
    }
  };

  const hasValidSource = () => {
    if (sourceMode === 'bank') {
      if (!parsedBank || parsedBank.totalCount === 0) {
        return {
          valid: false as const,
          reason: 'يرجى رفع ملف بنك الأسئلة (Word أو Excel أو PDF) أولاً.'
        };
      }
      return { valid: true as const };
    }
    if (inlineFile) return { valid: true as const };
    return validateExtractedText(sourceText);
  };

  const handleNextToStep2 = () => {
    if (isQuotaExhausted) {
      showToast(blockReasonMsg, 'error');
      onUpgradeRequest(blockReasonMsg);
      return;
    }
    if (!examTitle.trim()) {
      showToast('يرجى إدخال اسم الامتحان أولاً قبل المتابعة!', 'error');
      return;
    }

    const sourceCheck = hasValidSource();
    if (!sourceCheck.valid) {
      showToast(sourceCheck.reason || 'يرجى إدخال مصدر صالح للدرس أولاً!', 'error');
      return;
    }

    setStep(2);
  };

  const handleGenerate = async () => {
    setGenErrorDetail('');

    if (isQuotaExhausted) {
      onUpgradeRequest(blockReasonMsg);
      return;
    }

    const sourceCheck = hasValidSource();
    if (!sourceCheck.valid) {
      const msg = sourceCheck.reason || 'المصدر المرفق غير صالح لتوليد الأسئلة.';
      setGenErrorDetail(msg);
      showToast(msg, 'error');
      return;
    }

    const customTotalPct = customConfig.mcqPct + customConfig.tfPct + customConfig.essayPct;
    if (preset === 'custom' && customTotalPct !== 100) {
      showToast(`مجموع نسب الأسئلة المخصصة حالياً ${customTotalPct}%، يجب أن يساوي 100%.`, 'error');
      return;
    }

    setIsGenerating(true);
    try {
      const effectiveCount = !isPro ? Math.min(15, questionCount) : questionCount;
      const cleanGrade = gradeLevel.trim();
      const effectiveVariantsCount = !isPro ? 1 : variantsCount;

      if (sourceMode === 'bank' && parsedBank) {
        const selectedQuestions = selectQuestionsFromBank(
          parsedBank,
          effectiveCount,
          preset,
          customConfig
        );

        const variants = buildVariantsFromBaseQuestions(
          selectedQuestions,
          effectiveVariantsCount
        );

        const savedExam = await saveNewExam({
          title: examTitle.trim(),
          gradeLevel: cleanGrade,
          presetUsed: preset,
          variants
        });

        if (savedExam) {
          showToast(
            `تم سحب وتنسيق ${
              selectedQuestions.objectiveQuestions.length + selectedQuestions.essayQuestions.length
            } سؤال من بنك أسئلتك بنجاح!`
          );
          onExamGenerated(savedExam.id);
        }
        return;
      }

      const trimmedAiPrompt = isPro ? aiCustomPrompt.trim() : '';

      const distributionNote =
        preset === 'quick_quiz'
          ? 'جميع الأسئلة اختيار من متعدد (MCQ).'
          : preset === 'auto_grade'
          ? '70% اختيار من متعدد و 30% صح وخطأ (بدون أسئلة مقالية).'
          : preset === 'top_students'
          ? 'أسئلة مستويات تفكير عليا وتطبيقات للمتفوقين (60% اختيار من متعدد + 40% مقالي).'
          : preset === 'custom'
          ? `توزيع مخصص: ${customConfig.mcqPct}% اختيار من متعدد، ${customConfig.tfPct}% صح وخطأ، ${customConfig.essayPct}% مقالي (مستوى الصعوبة: ${customConfig.difficulty}).`
          : '50% اختيار من متعدد، 20% صح وخطأ، 30% أسئلة مقالية.';

      const sourceBlock = inlineFile
        ? `المصدر المرفق عبارة عن ملف/صور تعليمية مرفقة مع الرسالة؛ اقرأ جميع النصوص والصور ولقطات الشاشة والجداول بداخلها بدقة واستخرج الأسئلة منها فقط.${
            sourceText.trim()
              ? `\nنص مساعد مستخرج من الملف:\n"""\n${sourceText.trim().slice(0, 10000)}\n"""`
              : ''
          }`
        : `المحتوى التعليمي المصدر:\n"""\n${sourceText.trim().slice(0, 22000)}\n"""`;

      const structuredPrompt = `
أنت خبير تربوي متخصص في وضع الامتحانات للمناهج العربية والمصرية بالالتزام التام بالمصدر المرفق فقط.
يُمنع منعاً باتاً وضع أي سؤال عن هذه التعليمات أو عن بيانات الامتحان الوصفية أو صيغة JSON؛ جميع الأسئلة علمية ومن صلب المادة فقط.
المادة: ${teacher?.subject || 'عام'}
${cleanGrade ? `الصف الدراسي: ${cleanGrade}` : 'الصف الدراسي: وفق مستوى المحتوى المرفق'}
عنوان الامتحان: ${examTitle.trim()}
عدد الأسئلة المطلوب إجمالاً: ${effectiveCount} سؤال.
توزيع الأسئلة المطلوب: ${distributionNote}
${trimmedAiPrompt ? `توجيهات إضافية من المعلم: ${trimmedAiPrompt}` : ''}

${sourceBlock}

أرجع النتيجة بصيغة JSON فقط بدون أي نص خارجي أو علامات markdown، مطابقاً للهيكل التالي بدقة:
{
  "objectiveQuestions": [
    {
      "text": "نص السؤال الموضوعي",
      "type": "mcq",
      "options": ["الاختيار الأول", "الاختيار الثاني", "الاختيار الثالث", "الاختيار الرابع"],
      "correctIndex": 0,
      "points": 1,
      "reference": "رقم الصفحة من المصدر",
      "topic": "عنوان الدرس أو الجزئية"
    }
  ],
  "essayQuestions": [
    {
      "text": "نص السؤال المقالي",
      "points": 2,
      "modelAnswer": "الإجابة النموذجية المختصرة والدقيقة من المصدر"
    }
  ]
}
ملاحظة: لأسئلة الصح والخطأ اجعل "type": "tf" و "options": ["صواب", "خطأ"]. وتجنب خيارات "جميع ما سبق".
`.trim();

      const { data, error } = await supabase.functions.invoke('generate-exam', {
        body: {
          prompt: structuredPrompt,
          tier: preset === 'auto_grade' || preset === 'quick_quiz' ? 'lite' : 'standard',
          ...(inlineFile && sourceMode === 'doc'
            ? {
                fileBase64: inlineFile.base64,
                mimeType: inlineFile.mimeType
              }
            : {})
        }
      });

      if (error || data?.error) {
        throw new Error(data?.error || error?.message || 'فشل الاتصال بخادم توليد الامتحانات.');
      }

      const rawText =
        data?.candidates?.[0]?.content?.parts?.[0]?.text ||
        data?.text ||
        (typeof data === 'string' ? data : '');

      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('تعذر قراءة صيغة الأسئلة المولدة. أعد المحاولة مرة أخرى.');
      }

      const parsedQuestions = JSON.parse(jsonMatch[0]);
      const variants = buildVariantsFromBaseQuestions(parsedQuestions, effectiveVariantsCount);

      const savedExam = await saveNewExam({
        title: examTitle.trim(),
        gradeLevel: cleanGrade,
        presetUsed: preset,
        variants
      });

      if (savedExam) {
        showToast(`تم توليد وحفظ امتحان "${savedExam.title}" بنجاح!`);
        onExamGenerated(savedExam.id);
      }
    } catch (err: any) {
      const rawMsg = String(err?.message || '');
      const isArabicMsg = /[\u0600-\u06FF]/.test(rawMsg) && !/[A-Za-z]{8,}/.test(rawMsg);
      const cleanMsg = isArabicMsg
        ? rawMsg
        : 'خوادم الذكاء الاصطناعي تشهد ضغطاً مؤقتاً حالياً. يرجى المحاولة مرة أخرى بعد قليل.';
      setGenErrorDetail(cleanMsg);
      showToast(cleanMsg, 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="w-full px-4 sm:px-8 lg:px-14 py-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1E3A8A] flex items-center justify-center font-black">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500">المعلم والمادة المسجّلة:</div>
              <div className="font-extrabold text-sm text-slate-900">
                {teacher?.title || 'أستاذ'} / {teacher?.fullName} —{' '}
                <span className="text-[#1E3A8A]">{teacher?.subject || 'لم تُحدد المادة'}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`text-xs font-extrabold px-3 py-1.5 rounded-xl border ${
                isQuotaExhausted
                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                  : !isPro
                  ? 'bg-amber-50 text-amber-900 border-amber-200'
                  : 'bg-emerald-50 text-emerald-900 border-emerald-200'
              }`}
            >
              {isPlanExpired
                ? 'انتهى الاشتراك الشهري'
                : `المتبقي (${limits.shortBadge}): ${remainingExams} من ${maxAllowedExams}`}
            </span>
            <button
              type="button"
              onClick={onOpenBranding}
              className="text-xs font-bold text-[#1E3A8A] bg-blue-50 hover:bg-blue-100 px-3.5 py-2 rounded-xl transition-colors cursor-pointer"
            >
              تعديل بيانات المدرس
            </button>
          </div>
        </div>

        {isQuotaExhausted && (
          <div className="bg-rose-50 border-2 border-rose-400 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="font-black text-sm text-rose-900 flex items-center gap-2">
                <Lock className="w-4 h-4 text-rose-600" />
                <span>
                  {isPlanExpired
                    ? 'انتهت مدة اشتراكك الشهري'
                    : `انتهى رصيد الامتحانات في باقتك الحالية (${maxAllowedExams} امتحان)`}
                </span>
              </div>
              <p className="text-xs text-rose-800">
                {isPlanExpired
                  ? 'جدّد الاشتراك الآن لإعادة فتح توليد الامتحانات وجميع مميزات الـ Pro.'
                  : 'اشترك الآن أو أدخل كود تفعيل جديد لإنشاء امتحانات إضافية. باقي مميزات البرو (الحضور والطلاب) ستظل متاحة حتى نهاية الشهر.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpgradeRequest(blockReasonMsg)}
              className="px-5 py-3 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-black text-xs shrink-0 cursor-pointer"
            >
              ترقية / تجديد الباقة
            </button>
          </div>
        )}

        <div className="bg-white rounded-3xl border border-slate-200 shadow-md overflow-hidden">
          <div className="bg-[#1E3A8A] text-white p-6">
            <h1 className="font-black text-xl sm:text-2xl flex items-center gap-2.5">
              <Sparkles className="w-6 h-6 text-[#10B981]" />
              <span>مولّد الامتحانات الذكي</span>
            </h1>
            <p className="text-xs sm:text-sm text-blue-200 mt-1">
              ارفع ملف PDF أو Word أو صورة، أو اسحب من بنك أسئلتك الخاصة فوراً بدون إنترنت أو AI
            </p>

            <div className="grid grid-cols-3 gap-2.5 mt-5">
              {[
                { num: 1, title: '١. بيانات ومصدر الامتحان' },
                { num: 2, title: '٢. القالب وعدد الأسئلة' },
                { num: 3, title: '٣. النماذج والتوليد' }
              ].map((s) => (
                <button
                  type="button"
                  key={s.num}
                  onClick={() => {
                    if (s.num > 1 && step === 1) {
                      handleNextToStep2();
                    } else {
                      setStep(s.num);
                    }
                  }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    step === s.num
                      ? 'bg-[#10B981] text-slate-950 shadow-sm'
                      : 'bg-white/10 text-blue-100 hover:bg-white/20'
                  }`}
                >
                  {s.title}
                </button>
              ))}
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-5">
            {step === 1 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-extrabold text-slate-800 mb-1.5">
                      اسم الامتحان <span className="text-rose-600">* (إلزامي)</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={examTitle}
                      onChange={(e) => setExamTitle(e.target.value)}
                      placeholder="مثال: اختبار الشهر الأول على الفصل الثاني"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold text-slate-800 mb-1.5">
                      الصف الدراسي
                    </label>
                    <input
                      type="text"
                      value={gradeLevel}
                      onChange={(e) => setGradeLevel(e.target.value)}
                      placeholder="مثال: الصف الأول الثانوي / الثالث الإعدادي"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                </div>

                {/* تبويبات اختيار مصدر الامتحان */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-slate-100 p-1.5 rounded-xl">
                  {[
                    { id: 'doc' as const, label: 'ملف PDF أو صورة', icon: FileText, offlineBadge: false },
                    { id: 'paste' as const, label: 'لصق نص الدرس', icon: BookOpen, offlineBadge: false },
                    { id: 'bank' as const, label: 'من بنك أسئلتي', icon: FileSpreadsheet, offlineBadge: true }
                  ].map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        type="button"
                        key={m.id}
                        onClick={() => {
                          setSourceMode(m.id);
                          setFileError('');
                          setVerifiedSummary('');
                          setInlineFile(null);
                        }}
                        className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          sourceMode === m.id
                            ? 'bg-white text-[#1E3A8A] shadow-2xs'
                            : 'text-slate-600'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            m.id === 'bank' ? 'text-emerald-600' : ''
                          }`}
                        />
                        <span>{m.label}</span>
                        {m.offlineBadge && (
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900">
                            بدون AI
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {sourceMode === 'doc' && (
                  <div className="space-y-3">
                    <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-[#1E3A8A] rounded-2xl p-7 bg-slate-50 cursor-pointer text-center space-y-2 transition-colors">
                      <Upload className="w-9 h-9 text-[#1E3A8A]" />
                      <div className="text-sm font-extrabold text-slate-800">
                        {isReadingFile
                          ? 'جاري قراءة وتجهيز الملف (نصوص وصور)...'
                          : uploadedFileName
                          ? `تم اختيار الملف: ${uploadedFileName}`
                          : `اضغط لرفع ملف PDF (حتى ${limits.maxPdfPages} صفحة) أو Word أو صورة`}
                      </div>
                      <p className="text-xs text-slate-500">
                        يدعم ملفات PDF النصية والمصوّرة (Screenshots / Scan) وملفات Word (.docx) والصور (JPG / PNG)
                      </p>
                      <input
                        type="file"
                        accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/*"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>

                    {verifiedSummary && !fileError && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl px-3.5 py-2.5 text-xs font-extrabold">
                          <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                          <span>{verifiedSummary}</span>
                        </div>

                        {sourceText && (
                          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700 leading-relaxed">
                            <div className="font-black text-[#1E3A8A] mb-1">
                              معاينة النص المستخرج من الملف:
                            </div>
                            <p className="line-clamp-3" dir="auto">
                              {sourceText.slice(0, 280)}...
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {fileError && (
                      <div className="flex items-start gap-2 bg-rose-50 border-2 border-rose-500 text-rose-900 rounded-xl p-3 text-xs font-extrabold leading-relaxed">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <span>{fileError}</span>
                      </div>
                    )}
                  </div>
                )}

                {sourceMode === 'paste' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      الصق نص الدرس أو الملخص هنا:
                    </label>
                    <textarea
                      rows={6}
                      value={sourceText}
                      onChange={(e) => {
                        setSourceText(e.target.value);
                        setInlineFile(null);
                      }}
                      placeholder="انسخ فقرات الدرس أو المذكرة هنا لتوليد أسئلة منها..."
                      className="w-full p-3.5 rounded-xl border border-slate-300 text-sm leading-relaxed focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                )}

                {sourceMode === 'bank' && (
                  <div className="space-y-3 bg-emerald-50/40 border-2 border-emerald-200 rounded-2xl p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-black text-emerald-950">
                        <Cpu className="w-4 h-4 text-[#10B981]" />
                        <span>التوليد الخوارزمي الفوري من بنك أسئلة المعلم (Word / Excel / PDF)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={downloadQuestionBankTemplateExcel}
                          className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-900 hover:bg-emerald-50 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>نموذج Excel</span>
                        </button>
                        <button
                          type="button"
                          onClick={downloadQuestionBankTemplateDocx}
                          className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-1.5 rounded-lg bg-white border border-blue-300 text-[#1E3A8A] hover:bg-blue-50 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>نموذج Word</span>
                        </button>
                      </div>
                    </div>

                    <label className="flex flex-col items-center justify-center border-2 border-dashed border-emerald-400 hover:border-[#1E3A8A] rounded-2xl p-6 bg-white cursor-pointer text-center space-y-2 transition-colors">
                      <FileSpreadsheet className="w-9 h-9 text-[#10B981]" />
                      <div className="text-sm font-extrabold text-slate-800">
                        {isReadingFile
                          ? 'جاري تحليل وتصنيف الأسئلة من ملفك...'
                          : uploadedFileName && parsedBank
                          ? `تم تحميل بنك الأسئلة: ${uploadedFileName} (${parsedBank.totalCount} سؤال)`
                          : 'اضغط لرفع ملف بنك الأسئلة الخاص بك (.xlsx أو .docx أو .pdf)'}
                      </div>
                      <p className="text-xs text-slate-500 max-w-md leading-relaxed">
                        تقوم الخوارزمية بسحب العدد المطلوب وتوزيع الدرجات وتوليد حتى ٣ نماذج (أ، ب، ج) بصيغة Word جاهزة للطباعة فوراً بدون AI أو إنترنت.
                      </p>
                      <input
                        type="file"
                        accept=".xlsx,.xls,.csv,.docx,.pdf,.txt,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        onChange={handleBankUpload}
                        className="hidden"
                      />
                    </label>

                    {parsedBank && !fileError && (
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="bg-white border border-emerald-200 rounded-xl p-2.5">
                          <div className="text-xs text-slate-500 font-bold">اختيار من متعدد</div>
                          <div className="text-base font-black text-[#1E3A8A]">{parsedBank.mcqCount}</div>
                        </div>
                        <div className="bg-white border border-emerald-200 rounded-xl p-2.5">
                          <div className="text-xs text-slate-500 font-bold">صح وخطأ</div>
                          <div className="text-base font-black text-emerald-700">{parsedBank.tfCount}</div>
                        </div>
                        <div className="bg-white border border-emerald-200 rounded-xl p-2.5">
                          <div className="text-xs text-slate-500 font-bold">أسئلة مقالية</div>
                          <div className="text-base font-black text-amber-700">{parsedBank.essayCount}</div>
                        </div>
                      </div>
                    )}

                    {fileError && (
                      <div className="flex items-start gap-2 bg-rose-50 border-2 border-rose-500 text-rose-900 rounded-xl p-3 text-xs font-extrabold leading-relaxed">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <span>{fileError}</span>
                      </div>
                    )}
                  </div>
                )}

                {sourceMode !== 'bank' && (
                  <div
                    className={`rounded-2xl p-4 border-2 space-y-2.5 ${
                      !isPro
                        ? 'bg-slate-50 border-slate-200'
                        : 'bg-blue-50/40 border-[#1E3A8A]/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 text-xs font-black text-[#1E3A8A]">
                        <MessageSquarePlus className="w-4 h-4 text-[#10B981]" />
                        <span>توجيهات مخصصة للذكاء الاصطناعي (اختياري)</span>
                      </label>
                      {!isPro ? (
                        <button
                          type="button"
                          onClick={() =>
                            onUpgradeRequest(
                              'ميزة توجيه الذكاء الاصطناعي متاحة في الباقة الشهرية وباقة الترم.'
                            )
                          }
                          className="inline-flex items-center gap-1 text-[10px] font-black px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 hover:bg-amber-200 cursor-pointer"
                        >
                          <Lock className="w-3 h-3" />
                          <span>ميزة Pro — اضغط للترقية</span>
                        </button>
                      ) : (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900">
                          مفعّل لباقتك
                        </span>
                      )}
                    </div>

                    {!isPro ? (
                      <div
                        onClick={() =>
                          onUpgradeRequest(
                            'ميزة توجيه الذكاء الاصطناعي متاحة في الباقة الشهرية وباقة الترم.'
                          )
                        }
                        className="p-3 rounded-xl bg-white border border-dashed border-slate-300 text-xs text-slate-500 cursor-pointer hover:border-[#1E3A8A] transition-colors"
                      >
                        🔒 في الباقة الشهرية وباقة الترم يمكنك مخاطبة الـ AI هنا لطلب التركيز على درس
                        معين أو تحديد مستوى صعوبة الأسئلة.
                      </div>
                    ) : (
                      <textarea
                        rows={3}
                        value={aiCustomPrompt}
                        onChange={(e) => setAiCustomPrompt(e.target.value)}
                        placeholder="اكتب توجيهك للـ AI هنا... مثال: ركّز على أسئلة الفهم والتطبيق في الجزء الثاني..."
                        className="w-full p-3 rounded-xl border border-slate-300 text-xs sm:text-sm leading-relaxed focus:border-[#1E3A8A] focus:outline-none"
                      />
                    )}
                  </div>
                )}

                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-emerald-900">
                  <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                  <span>
                    {sourceMode === 'bank' ? (
                      <>
                        <strong>وضع البنك الخوارزمي:</strong> يتم اختيار الأسئلة وتوزيع درجاتها
                        وترتيب نماذج منع الغش محلياً داخل متصفحك بنسبة التزام 100% بأسئلتك دون تعديل حرف واحد.
                      </>
                    ) : (
                      <>
                        <strong>ضمان الالتزام بالمصدر:</strong> لن يتم توليد أي سؤال من خارج المحتوى
                        المرفوع، مع إرفاق رقم الصفحة بجانب كل سؤال.
                      </>
                    )}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleNextToStep2}
                  disabled={Boolean(fileError) || isReadingFile || isQuotaExhausted}
                  className="w-full py-3.5 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span>التالي: اختيار القالب وعدد الأسئلة</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-extrabold text-[#1E3A8A]">
                      عدد أسئلة الامتحان (من 5 إلى{' '}
                      {sourceMode === 'bank' && parsedBank
                        ? Math.min(limits.maxQuestions, parsedBank.totalCount)
                        : limits.maxQuestions}
                      ):
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={
                          sourceMode === 'bank' && parsedBank
                            ? Math.min(limits.maxQuestions, parsedBank.totalCount)
                            : limits.maxQuestions
                        }
                        value={questionCount}
                        onChange={(e) => handleSelectQuestionCount(e.target.value)}
                        className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 text-center font-mono font-black text-xs text-[#1E3A8A] focus:border-[#1E3A8A] focus:outline-none"
                      />
                      <span className="text-xs font-bold text-slate-600">سؤال</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {[10, 20, 30, 50].map((pillCount) => {
                      const isLocked = !isPro && pillCount > 15;
                      const isSelected = questionCount === pillCount;
                      return (
                        <button
                          type="button"
                          key={pillCount}
                          onClick={() => handleSelectQuestionCount(pillCount)}
                          className={`py-2.5 px-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1 transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[#1E3A8A] border-[#1E3A8A] text-white shadow-2xs'
                              : isLocked
                              ? 'bg-slate-100 border-slate-200 text-slate-400'
                              : 'bg-white border-slate-300 text-slate-800 hover:border-[#1E3A8A]'
                          }`}
                        >
                          {isLocked && <Lock className="w-3 h-3 text-amber-500 shrink-0" />}
                          <span>{pillCount} سؤال</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="text-xs font-extrabold text-slate-700">
                  اختر قالب توزيع الأسئلة:
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      id: 'quick_quiz',
                      title: 'تقييم الحصة السريع',
                      desc: '100% اختيار من متعدد للتصحيح الفوري'
                    },
                    {
                      id: 'monthly_exam',
                      title: 'امتحان الشهر الشامل',
                      desc: '50% اختياري + 20% صح وخطأ + 30% أسئلة مقالية'
                    },
                    {
                      id: 'auto_grade',
                      title: 'التصحيح الآلي الكامل',
                      desc: '70% اختياري + 30% صح وخطأ (بدون مقالي)'
                    },
                    {
                      id: 'top_students',
                      title: 'مراجعة المتفوقين',
                      desc: '60% مستويات عليا + 40% مسائل وتطبيقات'
                    },
                    {
                      id: 'custom',
                      title: 'تخصيص يدوي (Custom)',
                      desc: 'تحكم كامل في نسب الأسئلة ومستوى الصعوبة'
                    }
                  ].map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => setPreset(p.id)}
                      className={`p-3.5 rounded-xl border-2 text-right transition-all cursor-pointer ${
                        preset === p.id
                          ? 'border-[#1E3A8A] bg-blue-50/70'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-sm text-[#1E3A8A]">{p.title}</span>
                        {preset === p.id && <CheckCircle2 className="w-4 h-4 text-[#10B981]" />}
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{p.desc}</p>
                    </button>
                  ))}
                </div>

                {preset === 'custom' && (
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3 text-xs">
                    <div className="flex justify-between font-bold">
                      <span>نسبة الاختياري (MCQ): {customConfig.mcqPct}%</span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="10"
                        value={customConfig.mcqPct}
                        onChange={(e) =>
                          setCustomConfig({ ...customConfig, mcqPct: Number(e.target.value) })
                        }
                      />
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>نسبة الصح والخطأ: {customConfig.tfPct}%</span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="10"
                        value={customConfig.tfPct}
                        onChange={(e) =>
                          setCustomConfig({ ...customConfig, tfPct: Number(e.target.value) })
                        }
                      />
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>نسبة المقالي: {customConfig.essayPct}%</span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="10"
                        value={customConfig.essayPct}
                        onChange={(e) =>
                          setCustomConfig({ ...customConfig, essayPct: Number(e.target.value) })
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-200">
                      <span className="font-bold">مستوى الصعوبة:</span>
                      <select
                        value={customConfig.difficulty}
                        onChange={(e) =>
                          setCustomConfig({ ...customConfig, difficulty: e.target.value })
                        }
                        className="px-2.5 py-1 rounded-lg border border-slate-300 font-bold"
                      >
                        <option value="متدرج">متدرج (سهل - متوسط - صعب)</option>
                        <option value="متوسط">متوسط</option>
                        <option value="متفوقين">متقدم للمتفوقين</option>
                      </select>
                    </div>
                    <div
                      className={`font-extrabold ${
                        customConfig.mcqPct + customConfig.tfPct + customConfig.essayPct === 100
                          ? 'text-emerald-700'
                          : 'text-rose-600'
                      }`}
                    >
                      المجموع الحالي: {customConfig.mcqPct + customConfig.tfPct + customConfig.essayPct}% (يجب أن يساوي 100%)
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-5 py-3 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs cursor-pointer"
                  >
                    السابق
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="flex-1 py-3 rounded-xl bg-[#1E3A8A] text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>التالي: نماذج منع الغش</span>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="text-xs font-extrabold text-slate-700">
                  عدد نماذج منع الغش المطلوب توليدها:
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {[
                    { count: 1, label: 'نموذج واحد (أ)', freeOk: true },
                    { count: 2, label: 'نموذجان (أ، ب)', freeOk: false },
                    { count: 3, label: '٣ نماذج (أ، ب، ج)', freeOk: false }
                  ].map((opt) => {
                    const locked = !isPro && !opt.freeOk;
                    return (
                      <button
                        type="button"
                        key={opt.count}
                        onClick={() => {
                          if (locked) {
                            onUpgradeRequest(
                              'توليد نماذج متعددة لمنع الغش (ب، ج) متاح في الباقة الشهرية وباقة الترم.'
                            );
                            return;
                          }
                          setVariantsCount(opt.count);
                        }}
                        className={`p-3.5 rounded-xl border-2 text-center transition-all cursor-pointer ${
                          variantsCount === opt.count
                            ? 'border-[#1E3A8A] bg-blue-50 text-[#1E3A8A]'
                            : 'border-slate-200 text-slate-700'
                        }`}
                      >
                        <div className="font-black text-xs sm:text-sm">{opt.label}</div>
                        {locked && (
                          <span className="inline-block mt-1 text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                            Pro فقط
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-700 space-y-1.5">
                  <div className="font-extrabold text-[#1E3A8A]">ملخص الامتحان الجاهز للتوليد:</div>
                  <p>
                    - <strong>اسم الامتحان:</strong> {examTitle}
                  </p>
                  <p>
                    - <strong>المادة{gradeLevel.trim() ? ' والصف' : ''}:</strong>{' '}
                    {teacher?.subject || 'عام'}
                    {gradeLevel.trim() ? ` — ${gradeLevel.trim()}` : ''}
                  </p>
                  <p>
                    - <strong>المصدر:</strong>{' '}
                    {sourceMode === 'bank'
                      ? `بنك أسئلة المعلم (${uploadedFileName}) — خوارزمي بدون AI`
                      : uploadedFileName || 'نص درس مكتوب'}
                  </p>
                  <p>
                    - <strong>عدد الأسئلة:</strong> {questionCount} سؤال (
                    {variantsCount === 1 ? 'نموذج أ فقط' : `${variantsCount} نماذج`})
                  </p>
                </div>

                {genErrorDetail && (
                  <div className="bg-rose-50 border border-rose-300 rounded-xl p-3.5 text-xs text-rose-900 space-y-1">
                    <div className="font-black flex items-center gap-1.5 text-rose-700">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>تنبيه:</span>
                    </div>
                    <p className="font-semibold leading-relaxed" dir="auto">
                      {genErrorDetail}
                    </p>
                  </div>
                )}

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="px-5 py-3.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs cursor-pointer"
                  >
                    السابق
                  </button>
                  <button
                    type="button"
                    onClick={handleGenerate}
                    disabled={isGenerating || Boolean(fileError) || isQuotaExhausted}
                    className="flex-1 py-4 px-5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm sm:text-base shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isGenerating ? (
                      <>
                        <RefreshCw className="w-5 h-5 animate-spin" />
                        <span>جاري تجهيز وتنسيق النماذج...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5" />
                        <span>
                          {sourceMode === 'bank'
                            ? 'سحب الأسئلة وتجهيز النماذج للطباعة'
                            : 'توليد الامتحان والانتقال للطباعة'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}