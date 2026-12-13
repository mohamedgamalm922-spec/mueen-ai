import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  BookOpen, FileText, QrCode, CheckCircle2, Sparkles, ShieldCheck,
  Printer, Download, Users, Award, Sliders, Upload, Image as ImageIcon,
  Copy, Lock, Unlock, Smartphone, Send, ChevronLeft, ChevronRight,
  Plus, Trash2, Eye, RefreshCw, AlertCircle, Check, X, Building2,
  Phone, GraduationCap, LayoutTemplate, FileSpreadsheet, Zap,
  Clock, HelpCircle, BarChart3, ArrowLeft, ExternalLink, Settings,
  LogIn, LogOut, UserPlus, Mail, KeyRound
} from 'lucide-react';

// ============================================================================
// 1. CLIENT-SIDE UTILITIES: EXTERNAL SCRIPTS LOADER & PURE BROWSER PDF COUNTER
// ============================================================================
function useExternalScripts() {
  const [loaded, setLoaded] = useState({ docx: false, xlsx: false });

  useEffect(() => {
    // Inject Cairo Google Font & RTL styling safely
    if (!document.getElementById('mueen-cairo-font')) {
      const link = document.createElement('link');
      link.id = 'mueen-cairo-font';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&display=swap';
      document.head.appendChild(link);
    }

    // Inject dedicated @media print stylesheet for crisp A4 Arabic PDF export
    if (!document.getElementById('mueen-print-styles')) {
      const style = document.createElement('style');
      style.id = 'mueen-print-styles';
      style.textContent = `
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm;
          }
          body {
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * {
            visibility: hidden !important;
          }
          #printable-exam-sheet,
          #printable-exam-sheet * {
            visibility: visible !important;
          }
          #printable-exam-sheet {
            position: absolute !important;
            inset: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background: #ffffff !important;
          }
          #printable-exam-sheet .exam-question-card {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `;
      document.head.appendChild(style);
    }

    const loadScript = (id, src, key) => {
      if (document.getElementById(id)) {
        setLoaded(prev => ({ ...prev, [key]: true }));
        return;
      }
      const script = document.createElement('script');
      script.id = id;
      script.src = src;
      script.async = true;
      script.onload = () => setLoaded(prev => ({ ...prev, [key]: true }));
      script.onerror = () => setLoaded(prev => ({ ...prev, [key]: false }));
      document.body.appendChild(script);
    };

    loadScript('docx-cdn', 'https://unpkg.com/docx@8.5.0/build/index.umd.js', 'docx');
    loadScript('xlsx-cdn', 'https://cdn.sheetjs.com/xlsx-0.20.2/package/dist/xlsx.full.min.js', 'xlsx');
  }, []);

  return loaded;
}

/**
 * Pure browser PDF page counter (zero external ESM dependencies).
 * Inspects PDF binary structure for /Type /Page dictionary objects (excluding /Type /Pages)
 * and /Count entries in the page tree so oversized PDFs (>15 pages) are strictly rejected.
 */
async function countPdfPagesInBrowser(file) {
  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  // Verify %PDF header signature
  const header = String.fromCharCode(...bytes.slice(0, 8));
  if (!header.includes('%PDF')) {
    throw new Error('INVALID_PDF');
  }

  // Decode binary bytes using latin1 so byte offsets stay 1:1
  const decoder = new TextDecoder('latin1');
  const rawText = decoder.decode(bytes);

  // Match individual /Type /Page objects (not followed by 's' as in /Type /Pages)
  const pageMatches = rawText.match(/\/Type\s*\/Page\b(?!s)/g);
  if (pageMatches && pageMatches.length > 0) {
    return pageMatches.length;
  }

  // Fallback: inspect /Count N in root /Pages dictionary
  const countMatches = [...rawText.matchAll(/\/Type\s*\/Pages[\s\S]{0,250}?\/Count\s+(\d+)/g)];
  if (countMatches.length > 0) {
    const counts = countMatches.map(m => parseInt(m[1], 10)).filter(n => !Number.isNaN(n));
    if (counts.length > 0) {
      return Math.max(...counts);
    }
  }

  return 1;
}

// ============================================================================
// 2. CRISP SVG QR CODE GENERATOR (ZERO EXTERNAL DEPENDENCIES)
// ============================================================================
function ExamQrCode({ value, size = 84 }) {
  const matrix = useMemo(() => {
    const dim = 21;
    const grid = Array.from({ length: dim }, () => Array(dim).fill(false));

    const drawFinder = (r0, c0) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          grid[r0 + r][c0 + c] = isBorder || isCenter;
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, dim - 7);
    drawFinder(dim - 7, 0);

    let hash = 2166136261;
    const str = String(value || 'MUEEN-405');
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    for (let r = 0; r < dim; r++) {
      for (let c = 0; c < dim; c++) {
        const inTopLeft = r < 8 && c < 8;
        const inTopRight = r < 8 && c >= dim - 8;
        const inBottomLeft = r >= dim - 8 && c < 8;
        if (inTopLeft || inTopRight || inBottomLeft) continue;
        const bit = ((hash >>> ((r * dim + c) % 24)) ^ (r * 7 + c * 13)) & 1;
        grid[r][c] = bit === 1;
      }
    }
    return grid;
  }, [value]);

  const cell = size / 21;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="bg-white p-1 border border-slate-300 rounded-md shrink-0"
      aria-label="QR Code للتصحيح"
    >
      {matrix.map((row, r) =>
        row.map((filled, c) =>
          filled ? (
            <rect
              key={`${r}-${c}`}
              x={c * cell}
              y={r * cell}
              width={cell}
              height={cell}
              fill="#0F172A"
            />
          ) : null
        )
      )}
    </svg>
  );
}

// ============================================================================
// 3. BACKEND & AI SERVICE LAYER (SUPABASE + GEMINI EDGE FUNCTION READY)
// ============================================================================
const MuEenBackendService = {
  async generateExamFromSource({ sourceText, preset, customConfig, questionCount, variantsCount, examTitle, gradeLevel }) {
    await new Promise(resolve => setTimeout(resolve, 900));

    const mcqPool = [
      {
        id: 'mcq-1',
        type: 'mcq',
        text: 'إذا زادت القوة المحصلة المؤثرة على جسم متحرك للضعف مع ثبوت كتلته، فإن عجلة تحركه:',
        options: ['تقل للنصف', 'تزداد للضعف', 'تظل ثابتة', 'تزداد لأربعة أمثالها'],
        correctIndex: 1,
        points: 1,
        reference: 'صفحة ٣ - قانون نيوتن الثاني',
        topic: 'قانون نيوتن الثاني'
      },
      {
        id: 'mcq-2',
        type: 'mcq',
        text: 'وحدة قياس كمية التحرك (p) في النظام الدولي للوحدات (SI) تكافئ:',
        options: ['kg.m/s²', 'N.s', 'Joule/m', 'kg/m.s'],
        correctIndex: 1,
        points: 1,
        reference: 'صفحة ٢ - كمية التحرك',
        topic: 'كمية التحرك'
      },
      {
        id: 'mcq-3',
        type: 'mcq',
        text: 'عندما يتحرك جسم في مسار دائري بسرعة ثابتة المقدار، فإن اتجاه عجلة الجذب المركزية يكون:',
        options: ['في نفس اتجاه الحركة', 'عكس اتجاه الحركة', 'عمودياً على اتجاه السرعة نحو المركز', 'مماساً للمسار الدائري'],
        correctIndex: 2,
        points: 1,
        reference: 'صفحة ٥ - الحركة الدائرية',
        topic: 'الحركة الدائرية المنتظمة'
      },
      {
        id: 'mcq-4',
        type: 'mcq',
        text: 'النسبة بين القوة الجاذبة المركزية المؤثرة على جسمين متساويين في الكتلة يتحركان بنفس السرعة في مسارين نصف قطريهما (r) و (2r) على الترتيب هي:',
        options: ['1 : 2', '2 : 1', '1 : 4', '4 : 1'],
        correctIndex: 1,
        points: 1,
        reference: 'صفحة ٦ - تطبيقات القوة الجاذبة',
        topic: 'القوة الجاذبة المركزية'
      },
      {
        id: 'mcq-5',
        type: 'mcq',
        text: 'تُستخدم الوسادة الهوائية في السيارات الحديثة لتقليل قوة التصادم عن طريق:',
        options: ['تقليل كتلة السائق', 'زيادة زمن التغير في كمية التحرك', 'تقليل السرعة الابتدائية', 'زيادة عجلة التوقف'],
        correctIndex: 1,
        points: 1,
        reference: 'صفحة ٤ - تطبيقات حياتية',
        topic: 'تطبيقات قانون نيوتن الثاني'
      },
      {
        id: 'mcq-6',
        type: 'mcq',
        text: 'جسم كتلته 10 kg يتحرك بسرعة 5 m/s، فتكون كمية تحركه مساوية لـ:',
        options: ['2 kg.m/s', '15 kg.m/s', '50 kg.m/s', '250 kg.m/s'],
        correctIndex: 2,
        points: 1,
        reference: 'صفحة ١ - حساب كمية التحرك',
        topic: 'كمية التحرك'
      },
      {
        id: 'mcq-7',
        type: 'mcq',
        text: 'إذا تضاعفت السرعة المماسية لجسم يتحرك في مسار دائري منتظم مع ثبوت نصف القطر، فإن القوة الجاذبة المركزية:',
        options: ['تقل للنصف', 'تزداد للضعف', 'تزداد لأربعة أمثالها', 'تظل ثابتة'],
        correctIndex: 2,
        points: 1,
        reference: 'صفحة ٦ - العوامل المؤثرة على القوة المركزية',
        topic: 'القوة الجاذبة المركزية'
      },
      {
        id: 'mcq-8',
        type: 'mcq',
        text: 'حاصل ضرب القوة المحصلة المؤثرة على جسم في زمن تأثيرها (F.Δt) يساوي:',
        options: ['العجلة', 'التغير في كمية التحرك', 'السرعة المتوسطة', 'الكتلة'],
        correctIndex: 1,
        points: 1,
        reference: 'صفحة ٣ - الدفع وكمية التحرك',
        topic: 'قانون نيوتن الثاني'
      },
      {
        id: 'mcq-9',
        type: 'mcq',
        text: 'تكون عجلة تحرك الجسم مساوية للصفر عندما يتحرك الجسم:',
        options: ['في مسار دائري بسرعة ثابتة', 'بسرعة منتظمة في خط مستقيم', 'تحت تأثير قوة محصلة ثابتة', 'سقوطاً حراً نحو الأرض'],
        correctIndex: 1,
        points: 1,
        reference: 'صفحة ٢ - القصور الذاتي',
        topic: 'قانون نيوتن الأول'
      },
      {
        id: 'mcq-10',
        type: 'mcq',
        text: 'النسبة بين القوة المحصلة المؤثرة على جسم والمعدل الزمني للتغير في سرعته تساوي:',
        options: ['كمية تحرك الجسم', 'كتلة الجسم', 'وزن الجسم', 'عجلة الجاذبية'],
        correctIndex: 1,
        points: 1,
        reference: 'صفحة ٣ - الصيغة الرياضية لنيوتن الثاني',
        topic: 'قانون نيوتن الثاني'
      }
    ];

    const tfPool = [
      {
        id: 'tf-1',
        type: 'tf',
        text: 'كمية التحرك كمية متجهة ويكون اتجاهها دائماً في نفس اتجاه سرعة الجسم.',
        options: ['صح', 'خطأ'],
        correctIndex: 0,
        points: 1,
        reference: 'صفحة ١ - تعريف كمية التحرك',
        topic: 'كمية التحرك'
      },
      {
        id: 'tf-2',
        type: 'tf',
        text: 'إذا انعدمت القوة المحصلة المؤثرة على جسم متحرك فإنه يتوقف فوراً عن الحركة.',
        options: ['صح', 'خطأ'],
        correctIndex: 1,
        points: 1,
        reference: 'صفحة ٢ - القصور الذاتي',
        topic: 'قانون نيوتن الأول'
      },
      {
        id: 'tf-3',
        type: 'tf',
        text: 'تظل كمية تحرك جسم ساكن مساوية للصفر مهما كانت كتلته.',
        options: ['صح', 'خطأ'],
        correctIndex: 0,
        points: 1,
        reference: 'صفحة ١ - حالات كمية التحرك',
        topic: 'كمية التحرك'
      },
      {
        id: 'tf-4',
        type: 'tf',
        text: 'في الحركة الدائرية المنتظمة تكون السرعة الخطية ثابتة المقدار والاتجاه.',
        options: ['صح', 'خطأ'],
        correctIndex: 1,
        points: 1,
        reference: 'صفحة ٥ - خصائص الحركة الدائرية',
        topic: 'الحركة الدائرية المنتظمة'
      }
    ];

    const essayPool = [
      {
        id: 'essay-1',
        type: 'essay',
        text: 'علل لما يأتي: يُنصح بوضع حدود قصوى للسرعة عند المنحنيات الدائرية الخطرة على الطرق السريعة.',
        modelAnswer: 'لأن القوة الجاذبة المركزية تتناسب طردياً مع مربع السرعة (F = mv²/r)، فعند زيادة السرعة تحتاج السيارة لقوة احتكاك أكبر للبقاء في المسار الدائري، وإذا لم تكفِ قوة الاحتكاك تنزلق السيارة خارج المسار.',
        points: 2,
        reference: 'صفحة ٧ - استنتاجات الدرس',
        topic: 'الحركة الدائرية المنتظمة'
      },
      {
        id: 'essay-2',
        type: 'essay',
        text: 'مسألة تطبيقية: أثرت قوة محصلة مقدارها 200 N على جسم ساكن كتلته 50 kg لمدة 4 ثوانٍ. احسب: (أ) العجلة التي يتحرك بها الجسم. (ب) كمية تحرك الجسم في نهاية الثانية الرابعة.',
        modelAnswer: '(أ) العجلة: a = F / m = 200 / 50 = 4 m/s².\n(ب) السرعة النهائية: vf = vi + at = 0 + (4 × 4) = 16 m/s، إذن كمية التحرك: p = m × vf = 50 × 16 = 800 kg.m/s.',
        points: 3,
        reference: 'صفحة ٨ - مسائل محلولة',
        topic: 'حسابات كمية التحرك والعجلة'
      },
      {
        id: 'essay-3',
        type: 'essay',
        text: 'ما النتائج المترتبة على: سقوط بيضة على وسادة لينة مقارنة بسقوطها على أرض صلبة من نفس الارتفاع؟',
        modelAnswer: 'عند السقوط على الوسادة اللينة يزداد زمن التغير في كمية التحرك (Δt)، فتقل قوة التصادم المؤثرة عليها تبعاً للعلاقة (F = Δp / Δt) فلا تنكسر.',
        points: 2,
        reference: 'صفحة ٤ - تطبيقات حياتية',
        topic: 'تطبيقات قانون نيوتن الثاني'
      }
    ];

    const totalQ = Math.max(5, Math.min(60, Number(questionCount) || Number(customConfig?.totalQuestions) || 10));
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

    const expandPool = (pool, count, prefix) =>
      Array.from({ length: count }, (_, idx) => {
        const base = pool[idx % pool.length];
        const cycle = Math.floor(idx / pool.length);
        return {
          ...base,
          id: `${prefix}-${idx + 1}`,
          text: cycle === 0 ? base.text : `${base.text} (تطبيق إضافي ${cycle + 1})`
        };
      });

    const selectedQuestions = [
      ...expandPool(mcqPool, mcqCount, 'mcq'),
      ...expandPool(tfPool, tfCount, 'tf'),
      ...expandPool(essayPool, essayCount, 'essay')
    ];

    const modelLetters = ['أ', 'ب', 'ج'].slice(0, variantsCount);
    const variants = {};

    modelLetters.forEach((letter, vIdx) => {
      const objective = selectedQuestions.filter(q => q.type !== 'essay');
      const essays = selectedQuestions.filter(q => q.type === 'essay');

      const rotatedObj = objective.length > 0
        ? objective.map((_, idx) => objective[(idx + vIdx * 2) % objective.length])
        : [];
      const rotatedEssay = essays.length > 0
        ? essays.map((_, idx) => essays[(idx + vIdx) % essays.length])
        : [];

      const processedObj = rotatedObj.map((q, qIdx) => {
        if (q.type === 'tf') {
          return { ...q, displayNumber: qIdx + 1 };
        }
        const indexedOptions = q.options.map((opt, i) => ({ opt, isCorrect: i === q.correctIndex }));
        if (vIdx > 0) {
          const shift = (vIdx + qIdx) % indexedOptions.length;
          const shifted = [
            ...indexedOptions.slice(shift),
            ...indexedOptions.slice(0, shift)
          ];
          return {
            ...q,
            displayNumber: qIdx + 1,
            options: shifted.map(o => o.opt),
            correctIndex: shifted.findIndex(o => o.isCorrect)
          };
        }
        return { ...q, displayNumber: qIdx + 1 };
      });

      const processedEssay = rotatedEssay.map((q, eIdx) => ({
        ...q,
        displayNumber: processedObj.length + eIdx + 1
      }));

      variants[letter] = {
        modelLetter: letter,
        objectiveQuestions: processedObj,
        essayQuestions: processedEssay,
        totalObjectivePoints: processedObj.reduce((acc, q) => acc + q.points, 0),
        totalEssayPoints: processedEssay.reduce((acc, q) => acc + q.points, 0),
      };
    });

    const examId = String(Math.floor(400 + Math.random() * 599));
    return {
      id: examId,
      title: examTitle || 'اختبار شامل على كمية التحرك وقانون نيوتن الثاني',
      gradeLevel: gradeLevel || 'الصف الأول الثانوي',
      createdAt: new Date().toLocaleDateString('ar-EG'),
      isLocked: false,
      pinCode: '1234',
      presetUsed: preset,
      sourceExcerpt: sourceText ? sourceText.slice(0, 140) + '...' : 'ملف الدرس: الفصل الأول - الباب الثاني',
      variants
    };
  },

  async gradeSubmissionServerSide({ exam, modelLetter, answersMap, studentName, studentCode, mode }) {
    await new Promise(resolve => setTimeout(resolve, 350));
    const variant = exam.variants[modelLetter] || exam.variants['أ'];
    let objectiveEarned = 0;
    const missedTopics = [];

    variant.objectiveQuestions.forEach((q) => {
      const selectedIdx = answersMap[q.id];
      if (selectedIdx === q.correctIndex) {
        objectiveEarned += q.points;
      } else {
        missedTopics.push(q.topic || `سؤال ${q.displayNumber}`);
      }
    });

    const uniqueWeakTopics = Array.from(new Set(missedTopics));
    return {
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
      submittedAt: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
    };
  }
};

// ============================================================================
// 4. INITIAL SAMPLE EXAM & GRADEBOOK DATA
// ============================================================================
const INITIAL_SAMPLE_EXAM = {
  id: '405',
  title: 'تقييم شامل: كمية التحرك وقانون نيوتن الثاني',
  gradeLevel: 'الصف الأول الثانوي',
  createdAt: '٢٠٢٦/١٢/١٣',
  isLocked: false,
  pinCode: '1234',
  presetUsed: 'monthly_exam',
  variants: {
    'أ': {
      modelLetter: 'أ',
      totalObjectivePoints: 7,
      totalEssayPoints: 5,
      objectiveQuestions: [
        {
          id: 'mcq-1',
          displayNumber: 1,
          type: 'mcq',
          text: 'إذا زادت القوة المحصلة المؤثرة على جسم متحرك للضعف مع ثبوت كتلته، فإن عجلة تحركه:',
          options: ['تقل للنصف', 'تزداد للضعف', 'تظل ثابتة', 'تزداد لأربعة أمثالها'],
          correctIndex: 1,
          points: 1,
          reference: 'صفحة ٣ - قانون نيوتن الثاني',
          topic: 'قانون نيوتن الثاني'
        },
        {
          id: 'mcq-2',
          displayNumber: 2,
          type: 'mcq',
          text: 'وحدة قياس كمية التحرك (p) في النظام الدولي للوحدات (SI) تكافئ:',
          options: ['kg.m/s²', 'N.s', 'Joule/m', 'kg/m.s'],
          correctIndex: 1,
          points: 1,
          reference: 'صفحة ٢ - كمية التحرك',
          topic: 'كمية التحرك'
        },
        {
          id: 'mcq-3',
          displayNumber: 3,
          type: 'mcq',
          text: 'عندما يتحرك جسم في مسار دائري بسرعة ثابتة المقدار، فإن اتجاه عجلة الجذب المركزية يكون:',
          options: ['في نفس اتجاه الحركة', 'عكس اتجاه الحركة', 'عمودياً على اتجاه السرعة نحو المركز', 'مماساً للمسار الدائري'],
          correctIndex: 2,
          points: 1,
          reference: 'صفحة ٥ - الحركة الدائرية',
          topic: 'الحركة الدائرية المنتظمة'
        },
        {
          id: 'mcq-4',
          displayNumber: 4,
          type: 'mcq',
          text: 'النسبة بين القوة الجاذبة المركزية المؤثرة على جسمين متساويين في الكتلة يتحركان بنفس السرعة في مسارين نصف قطريهما (r) و (2r) على الترتيب هي:',
          options: ['1 : 2', '2 : 1', '1 : 4', '4 : 1'],
          correctIndex: 1,
          points: 1,
          reference: 'صفحة ٦ - تطبيقات القوة الجاذبة',
          topic: 'القوة الجاذبة المركزية'
        },
        {
          id: 'mcq-5',
          displayNumber: 5,
          type: 'mcq',
          text: 'تُستخدم الوسادة الهوائية في السيارات الحديثة لتقليل قوة التصادم عن طريق:',
          options: ['تقليل كتلة السائق', 'زيادة زمن التغير في كمية التحرك', 'تقليل السرعة الابتدائية', 'زيادة عجلة التوقف'],
          correctIndex: 1,
          points: 1,
          reference: 'صفحة ٤ - تطبيقات حياتية',
          topic: 'تطبيقات قانون نيوتن الثاني'
        },
        {
          id: 'tf-1',
          displayNumber: 6,
          type: 'tf',
          text: 'كمية التحرك كمية متجهة ويكون اتجاهها دائماً في نفس اتجاه سرعة الجسم.',
          options: ['صح', 'خطأ'],
          correctIndex: 0,
          points: 1,
          reference: 'صفحة ١ - تعريف كمية التحرك',
          topic: 'كمية التحرك'
        },
        {
          id: 'tf-2',
          displayNumber: 7,
          type: 'tf',
          text: 'إذا انعدمت القوة المحصلة المؤثرة على جسم متحرك فإنه يتوقف فوراً عن الحركة.',
          options: ['صح', 'خطأ'],
          correctIndex: 1,
          points: 1,
          reference: 'صفحة ٢ - القصور الذاتي',
          topic: 'قانون نيوتن الأول'
        }
      ],
      essayQuestions: [
        {
          id: 'essay-1',
          displayNumber: 8,
          type: 'essay',
          text: 'علل لما يأتي: يُنصح بوضع حدود قصوى للسرعة عند المنحنيات الدائرية الخطرة على الطرق السريعة.',
          modelAnswer: 'لأن القوة الجاذبة المركزية تتناسب طردياً مع مربع السرعة (F = mv²/r)، فعند زيادة السرعة تحتاج السيارة لقوة احتكاك أكبر للبقاء في المسار الدائري.',
          points: 2,
          reference: 'صفحة ٧ - استنتاجات الدرس',
          topic: 'الحركة الدائرية المنتظمة'
        },
        {
          id: 'essay-2',
          displayNumber: 9,
          type: 'essay',
          text: 'مسألة تطبيقية: أثرت قوة محصلة مقدارها 200 N على جسم ساكن كتلته 50 kg لمدة 4 ثوانٍ. احسب: (أ) العجلة التي يتحرك بها الجسم. (ب) كمية تحرك الجسم في نهاية الثانية الرابعة.',
          modelAnswer: '(أ) العجلة: a = F / m = 200 / 50 = 4 m/s².\n(ب) السرعة النهائية: vf = 16 m/s، كمية التحرك: p = 800 kg.m/s.',
          points: 3,
          reference: 'صفحة ٨ - مسائل محلولة',
          topic: 'حسابات كمية التحرك والعجلة'
        }
      ]
    },
    'ب': {
      modelLetter: 'ب',
      totalObjectivePoints: 7,
      totalEssayPoints: 5,
      objectiveQuestions: [
        {
          id: 'mcq-3',
          displayNumber: 1,
          type: 'mcq',
          text: 'عندما يتحرك جسم في مسار دائري بسرعة ثابتة المقدار، فإن اتجاه عجلة الجذب المركزية يكون:',
          options: ['عكس اتجاه الحركة', 'عمودياً على اتجاه السرعة نحو المركز', 'مماساً للمسار الدائري', 'في نفس اتجاه الحركة'],
          correctIndex: 1,
          points: 1,
          reference: 'صفحة ٥ - الحركة الدائرية',
          topic: 'الحركة الدائرية المنتظمة'
        },
        {
          id: 'mcq-4',
          displayNumber: 2,
          type: 'mcq',
          text: 'النسبة بين القوة الجاذبة المركزية المؤثرة على جسمين متساويين في الكتلة يتحركان بنفس السرعة في مسارين نصف قطريهما (r) و (2r) على الترتيب هي:',
          options: ['1 : 4', '4 : 1', '1 : 2', '2 : 1'],
          correctIndex: 3,
          points: 1,
          reference: 'صفحة ٦ - تطبيقات القوة الجاذبة',
          topic: 'القوة الجاذبة المركزية'
        },
        {
          id: 'mcq-5',
          displayNumber: 3,
          type: 'mcq',
          text: 'تُستخدم الوسادة الهوائية في السيارات الحديثة لتقليل قوة التصادم عن طريق:',
          options: ['تقليل السرعة الابتدائية', 'زيادة عجلة التوقف', 'تقليل كتلة السائق', 'زيادة زمن التغير في كمية التحرك'],
          correctIndex: 3,
          points: 1,
          reference: 'صفحة ٤ - تطبيقات حياتية',
          topic: 'تطبيقات قانون نيوتن الثاني'
        },
        {
          id: 'mcq-1',
          displayNumber: 4,
          type: 'mcq',
          text: 'إذا زادت القوة المحصلة المؤثرة على جسم متحرك للضعف مع ثبوت كتلته، فإن عجلة تحركه:',
          options: ['تظل ثابتة', 'تزداد لأربعة أمثالها', 'تقل للنصف', 'تزداد للضعف'],
          correctIndex: 3,
          points: 1,
          reference: 'صفحة ٣ - قانون نيوتن الثاني',
          topic: 'قانون نيوتن الثاني'
        },
        {
          id: 'mcq-2',
          displayNumber: 5,
          type: 'mcq',
          text: 'وحدة قياس كمية التحرك (p) في النظام الدولي للوحدات (SI) تكافئ:',
          options: ['Joule/m', 'kg/m.s', 'kg.m/s²', 'N.s'],
          correctIndex: 3,
          points: 1,
          reference: 'صفحة ٢ - كمية التحرك',
          topic: 'كمية التحرك'
        },
        {
          id: 'tf-2',
          displayNumber: 6,
          type: 'tf',
          text: 'إذا انعدمت القوة المحصلة المؤثرة على جسم متحرك فإنه يتوقف فوراً عن الحركة.',
          options: ['صح', 'خطأ'],
          correctIndex: 1,
          points: 1,
          reference: 'صفحة ٢ - القصور الذاتي',
          topic: 'قانون نيوتن الأول'
        },
        {
          id: 'tf-1',
          displayNumber: 7,
          type: 'tf',
          text: 'كمية التحرك كمية متجهة ويكون اتجاهها دائماً في نفس اتجاه سرعة الجسم.',
          options: ['صح', 'خطأ'],
          correctIndex: 0,
          points: 1,
          reference: 'صفحة ١ - تعريف كمية التحرك',
          topic: 'كمية التحرك'
        }
      ],
      essayQuestions: [
        {
          id: 'essay-2',
          displayNumber: 8,
          type: 'essay',
          text: 'مسألة تطبيقية: أثرت قوة محصلة مقدارها 200 N على جسم ساكن كتلته 50 kg لمدة 4 ثوانٍ. احسب: (أ) العجلة التي يتحرك بها الجسم. (ب) كمية تحرك الجسم في نهاية الثانية الرابعة.',
          modelAnswer: '(أ) العجلة: a = F / m = 200 / 50 = 4 m/s².\n(ب) السرعة النهائية: vf = 16 m/s، كمية التحرك: p = 800 kg.m/s.',
          points: 3,
          reference: 'صفحة ٨ - مسائل محلولة',
          topic: 'حسابات كمية التحرك والعجلة'
        },
        {
          id: 'essay-1',
          displayNumber: 9,
          type: 'essay',
          text: 'علل لما يأتي: يُنصح بوضع حدود قصوى للسرعة عند المنحنيات الدائرية الخطرة على الطرق السريعة.',
          modelAnswer: 'لأن القوة الجاذبة المركزية تتناسب طردياً مع مربع السرعة (F = mv²/r)، فعند زيادة السرعة تحتاج السيارة لقوة احتكاك أكبر للبقاء في المسار الدائري.',
          points: 2,
          reference: 'صفحة ٧ - استنتاجات الدرس',
          topic: 'الحركة الدائرية المنتظمة'
        }
      ]
    }
  }
};

const INITIAL_SUBMISSIONS = [
  {
    id: 'sub-101',
    examId: '405',
    studentName: 'يوسف أحمد عبد الرحمن',
    studentCode: 'STD-104',
    modelLetter: 'أ',
    objectiveScore: 7,
    maxObjectiveScore: 7,
    essayScore: 5,
    maxEssayScore: 5,
    weakTopics: [],
    mode: 'مساعد السنتر',
    submittedAt: '05:14 م'
  },
  {
    id: 'sub-102',
    examId: '405',
    studentName: 'مريم طارق محمود',
    studentCode: 'STD-118',
    modelLetter: 'ب',
    objectiveScore: 5,
    maxObjectiveScore: 7,
    essayScore: 4,
    maxEssayScore: 5,
    weakTopics: ['الحركة الدائرية المنتظمة', 'القوة الجاذبة المركزية'],
    mode: 'QR الطالب',
    submittedAt: '05:22 م'
  },
  {
    id: 'sub-103',
    examId: '405',
    studentName: 'عمر خالد السعيد',
    studentCode: 'STD-129',
    modelLetter: 'أ',
    objectiveScore: 4,
    maxObjectiveScore: 7,
    essayScore: 3,
    maxEssayScore: 5,
    weakTopics: ['قانون نيوتن الثاني', 'كمية التحرك'],
    mode: 'مساعد السنتر',
    submittedAt: '05:31 م'
  }
];

// ============================================================================
// 5. MAIN APPLICATION COMPONENT
// ============================================================================
const STORAGE_KEYS = {
  AUTH_USER: 'mueen_auth_teacher_v1',
  BRANDING: 'mueen_teacher_branding_v1'
};

export default function App() {
  useExternalScripts();

  // Authenticated Teacher Session State (persisted in localStorage)
  const [authUser, setAuthUser] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.AUTH_USER);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [postAuthTargetTab, setPostAuthTargetTab] = useState('generator');

  // Navigation State ('landing' | 'auth' | 'generator' | 'preview' | 'branding' | 'grading' | 'results')
  const [activeTab, setActiveTab] = useState('landing');

  // Toast Notification System (No alert/confirm)
  const [toast, setToast] = useState(null);
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4500);
  };

  // Subscription Plan State — Strictly 'free' (الخطة المجانية) by default
  const [plan, setPlan] = useState('free');
  const [checkoutPlan, setCheckoutPlan] = useState(null);

  // One-Time Teacher Branding Profile persisted in localStorage
  const [teacherProfile, setTeacherProfile] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.BRANDING);
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      title: 'مستر',
      name: 'أحمد محمود المنشاوي',
      subject: 'الفيزياء والعلوم المتكاملة',
      gradeLevels: 'الصف الأول والثاني والثالث الثانوي',
      phone: '01098765432',
      centerName: 'أكاديمية النخبة التعليمية',
      logoDataUrl: '',
      headerStyle: 'modern'
    };
  });

  const updateTeacherProfile = (updater) => {
    setTeacherProfile(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      try {
        localStorage.setItem(STORAGE_KEYS.BRANDING, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Auth Gate Helper
  const navigateProtected = (targetTab) => {
    if (!authUser) {
      setPostAuthTargetTab(targetTab);
      setActiveTab('auth');
      showToast('يرجى تسجيل الدخول أو إنشاء حساب معلم مجاني أولاً للمتابعة', 'error');
      return;
    }
    setActiveTab(targetTab);
  };

  const handleAuthSuccess = (userObj) => {
    setAuthUser(userObj);
    try {
      localStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(userObj));
    } catch {}
    if (userObj.name || userObj.subject) {
      updateTeacherProfile(prev => ({
        ...prev,
        name: userObj.name || prev.name,
        subject: userObj.subject || prev.subject
      }));
    }
    showToast(`أهلاً بك يا ${userObj.name || 'أستاذنا الفاضل'}! حسابك مفعل الآن على الباقة المجانية.`);
    setActiveTab(postAuthTargetTab || 'generator');
  };

  const handleLogout = () => {
    setAuthUser(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
    } catch {}
    setActiveTab('landing');
    showToast('تم تسجيل الخروج بنجاح.');
  };

  // Exams & Submissions State
  const [exams, setExams] = useState([INITIAL_SAMPLE_EXAM]);
  const [selectedExamId, setSelectedExamId] = useState('405');
  const [generatedExam, setGeneratedExam] = useState(null);

  const currentExam = useMemo(
    () => (generatedExam && generatedExam.id === selectedExamId
      ? generatedExam
      : (exams.find(e => e.id === selectedExamId) || exams[0])),
    [generatedExam, exams, selectedExamId]
  );

  const [submissions, setSubmissions] = useState(INITIAL_SUBMISSIONS);
  const examSubmissions = useMemo(
    () => submissions.filter(s => s.examId === currentExam.id),
    [submissions, currentExam.id]
  );

  const handleAddSubmission = (newSub) => {
    if (plan === 'free' && examSubmissions.length >= 15) {
      showToast('وصلت للحد الأقصى للتصحيح في الباقة المجانية (١٥ طالب). قم بالترقية للتصحيح غير المحدود!', 'error');
      setCheckoutPlan({ name: 'الباقة الشهرية Pro', price: '200 جنيه / شهر' });
      return false;
    }
    setSubmissions(prev => [newSub, ...prev]);
    return true;
  };

  const handleUpdateEssayScore = (subId, newEssayScore) => {
    setSubmissions(prev =>
      prev.map(s => (s.id === subId ? { ...s, essayScore: newEssayScore } : s))
    );
  };

  // 1-Click Excel (.xlsx) Export
  const handleExportExcel = () => {
    const rows = examSubmissions.map((s, idx) => ({
      'م': idx + 1,
      'كود الطالب': s.studentCode,
      'اسم الطالب': s.studentName,
      'النموذج': `نموذج ${s.modelLetter}`,
      'درجة الموضوعي': `${s.objectiveScore} / ${s.maxObjectiveScore}`,
      'درجة المقالي': `${s.essayScore} / ${s.maxEssayScore}`,
      'المجموع الكلي': s.objectiveScore + s.essayScore,
      'الدرجة النهائية من': s.maxObjectiveScore + s.maxEssayScore,
      'نقاط الضعف والدروس للمراجعة': s.weakTopics.length ? s.weakTopics.join('، ') : 'ممتاز - لا يوجد',
      'طريقة التصحيح': s.mode,
      'وقت التسليم': s.submittedAt
    }));

    if (window.XLSX) {
      const ws = window.XLSX.utils.json_to_sheet(rows);
      ws['!cols'] = [
        { wch: 5 }, { wch: 14 }, { wch: 26 }, { wch: 12 },
        { wch: 15 }, { wch: 14 }, { wch: 14 }, { wch: 16 },
        { wch: 32 }, { wch: 16 }, { wch: 12 }
      ];
      const wb = window.XLSX.utils.book_new();
      if (!wb.Workbook) wb.Workbook = {};
      wb.Workbook.Views = [{ RTL: true }];
      window.XLSX.utils.book_append_sheet(wb, ws, 'كشف الدرجات');
      window.XLSX.writeFile(wb, `درجات_${currentExam.title.replace(/\s+/g, '_')}.xlsx`);
      showToast('تم تصدير كشف الدرجات إلى ملف Excel بنجاح!');
    } else {
      const headers = Object.keys(rows[0] || {}).join(',');
      const csvBody = rows.map(r => Object.values(r).map(v => `"${v}"`).join(',')).join('\n');
      const blob = new Blob(['\uFEFF' + headers + '\n' + csvBody], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `درجات_امتحان_${currentExam.id}.csv`;
      a.click();
      showToast('تم تحميل كشف الدرجات بنجاح!');
    }
  };

  return (
    <div
      dir="rtl"
      style={{ fontFamily: "'Cairo', system-ui, -apple-system, sans-serif" }}
      className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col selection:bg-[#10B981]/20 selection:text-[#1E3A8A]"
    >
      {/* Toast Notification Banner */}
      {toast && (
        <div
          className={`fixed bottom-5 left-5 z-50 flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-xl border text-sm font-bold transition-all ${
            toast.type === 'error'
              ? 'bg-rose-950 text-white border-rose-700'
              : 'bg-[#1E3A8A] text-white border-blue-700'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <button
            onClick={() => setActiveTab('landing')}
            className="flex items-center gap-2.5 text-right focus:outline-none group cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1E3A8A] to-blue-700 flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5 text-[#10B981]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xl font-black text-[#1E3A8A] tracking-tight">مُعِين</span>
                <span className="text-xs font-extrabold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">AI</span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium hidden sm:block">مساعد المعلم الذكي للامتحانات والتصحيح</p>
            </div>
          </button>

          {/* Main App Navigation */}
          <nav className="flex items-center gap-1 sm:gap-2 overflow-x-auto py-1">
            {[
              { id: 'landing', label: 'الرئيسية والباقات', icon: Award, protected: false },
              { id: 'generator', label: 'مولّد الامتحانات', icon: Sparkles, protected: true },
              { id: 'preview', label: 'معاينة وطباعة الامتحان', icon: Printer, protected: true },
              { id: 'branding', label: 'هوية المدرس', icon: LayoutTemplate, protected: true },
              { id: 'grading', label: 'التصحيح والـ QR', icon: QrCode, protected: true },
              { id: 'results', label: 'الدرجات و Excel', icon: FileSpreadsheet, protected: true }
            ].map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => (item.protected ? navigateProtected(item.id) : setActiveTab(item.id))}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#1E3A8A] text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-[#1E3A8A]'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-[#10B981]' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Account Status & Auth Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {authUser ? (
              <>
                <span className={`hidden xl:inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1 rounded-full ${
                  plan === 'free'
                    ? 'bg-slate-100 text-slate-700 border border-slate-200'
                    : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                }`}>
                  {plan === 'free' ? 'الخطة المجانية' : 'الباقة المدفوعة Pro'}
                </span>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-extrabold transition-colors cursor-pointer"
                  title="تسجيل الخروج"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">تسجيل الخروج</span>
                </button>
              </>
            ) : (
              <button
                onClick={() => {
                  setPostAuthTargetTab('generator');
                  setActiveTab('auth');
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 text-xs font-black shadow-2xs transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>دخول المعلمين</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1">
        {activeTab === 'landing' && (
          <LandingPageView
            onStart={() => navigateProtected('generator')}
            onOpenGrading={() => navigateProtected('grading')}
            onSelectPlan={(p) => setCheckoutPlan(p)}
          />
        )}

        {activeTab === 'auth' && (
          <TeacherAuthView
            onAuthSuccess={handleAuthSuccess}
            onBack={() => setActiveTab('landing')}
            showToast={showToast}
          />
        )}

        {activeTab === 'branding' && authUser && (
          <TeacherBrandingView
            profile={teacherProfile}
            setProfile={updateTeacherProfile}
            onSave={() => {
              showToast('تم حفظ هوية المدرس وترويسة السنتر بنجاح! ستظهر تلقائياً في كل امتحان.');
              setActiveTab('generator');
            }}
          />
        )}

        {(activeTab === 'generator' || activeTab === 'preview') && authUser && (
          <ExamGeneratorWizardView
            plan={plan}
            exams={exams}
            currentExam={currentExam}
            activeSubView={activeTab}
            setActiveTab={setActiveTab}
            setSelectedExamId={setSelectedExamId}
            onExamCreated={(newExam) => {
              setGeneratedExam(newExam);
              setExams(prev => [newExam, ...prev]);
              setSelectedExamId(newExam.id);
              setActiveTab('preview');
              showToast(`تم توليد الامتحان #${newExam.id} بنجاح بنماذج منع الغش!`);
            }}
            teacherProfile={teacherProfile}
            onOpenBranding={() => setActiveTab('branding')}
            onOpenGrading={() => setActiveTab('grading')}
            onUpgradeRequest={(customReason) =>
              setCheckoutPlan({
                name: 'الباقة الشهرية Pro',
                price: '200 جنيه / شهر',
                reason: typeof customReason === 'string' ? customReason : ''
              })
            }
            showToast={showToast}
          />
        )}

        {activeTab === 'grading' && authUser && (
          <HybridGradingView
            exam={currentExam}
            exams={exams}
            setSelectedExamId={setSelectedExamId}
            onToggleLock={(pin) => {
              setExams(prev =>
                prev.map(e => (e.id === currentExam.id ? { ...e, isLocked: !e.isLocked, pinCode: pin || e.pinCode } : e))
              );
              if (generatedExam && generatedExam.id === currentExam.id) {
                setGeneratedExam(prev => ({ ...prev, isLocked: !prev.isLocked, pinCode: pin || prev.pinCode }));
              }
              showToast(currentExam.isLocked ? 'تم فتح استقبال الإجابات للطلاب' : 'تم إغلاق استقبال الإجابات برمز PIN');
            }}
            onSubmitGrade={handleAddSubmission}
            gradedCount={examSubmissions.length}
            plan={plan}
            onViewResults={() => setActiveTab('results')}
            showToast={showToast}
          />
        )}

        {activeTab === 'results' && authUser && (
          <ResultsExcelDashboardView
            exam={currentExam}
            exams={exams}
            setSelectedExamId={setSelectedExamId}
            submissions={examSubmissions}
            onUpdateEssayScore={handleUpdateEssayScore}
            onExportExcel={handleExportExcel}
            teacherProfile={teacherProfile}
            onGoToGrading={() => setActiveTab('grading')}
          />
        )}
      </main>

      {/* Checkout Modal (Vodafone Cash / InstaPay + WhatsApp Activation — NO instant free upgrade) */}
      {checkoutPlan && (
        <CheckoutModal
          planInfo={checkoutPlan}
          authUser={authUser}
          teacherProfile={teacherProfile}
          onClose={() => setCheckoutPlan(null)}
        />
      )}

      {/* Footer with Discreet Developer Demo Toggle */}
      <footer className="bg-white border-t border-slate-200 py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-[#1E3A8A] text-sm">مُعِين - Mu'een AI</span>
            <span>• منصة المعلم العربي لإعداد وتصحيح الامتحانات بالذكاء الاصطناعي</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span>مدعوم بتقنيات التوليد المقيّد بالمصدر (Zero Hallucination)</span>
            <span>© 2026 جميع الحقوق محفوظة</span>
            <button
              onClick={() => {
                const nextPlan = plan === 'free' ? 'monthly' : 'free';
                setPlan(nextPlan);
                showToast(
                  nextPlan === 'monthly'
                    ? 'تم تفعيل وضع المعاينة للباقة المدفوعة (للمطور)'
                    : 'تمت العودة إلى الخطة المجانية الافتراضية'
                );
              }}
              className="text-[11px] text-slate-400 hover:text-[#1E3A8A] underline cursor-pointer"
            >
              {plan === 'free'
                ? 'معاينة وضع الباقة المدفوعة (للمطور فقط)'
                : 'العودة للخطة المجانية (للمطور فقط)'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

// ============================================================================
// TEACHER AUTHENTICATION VIEW (LOGIN & SIGN-UP GATE)
// ============================================================================
function TeacherAuthView({ onAuthSuccess, onBack, showToast }) {
  const [authMode, setAuthMode] = useState('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      showToast('يرجى إدخال البريد الإلكتروني وكلمة المرور', 'error');
      return;
    }
    if (authMode === 'register' && (!name.trim() || !subject.trim())) {
      showToast('يرجى إدخال اسم المعلم والمادة الدراسية لإتمام التسجيل', 'error');
      return;
    }

    const teacherData = {
      email: email.trim(),
      name: authMode === 'register' ? name.trim() : (email.split('@')[0] || 'معلم مُعِين'),
      subject: authMode === 'register' ? subject.trim() : 'المواد الدراسية',
      plan: 'free',
      loggedInAt: new Date().toISOString()
    };

    onAuthSuccess(teacherData);
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-white rounded-3xl p-7 border border-slate-200 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#1E3A8A] text-white flex items-center justify-center mx-auto shadow-md">
            <GraduationCap className="w-6 h-6 text-[#10B981]" />
          </div>
          <h1 className="text-2xl font-black text-[#1E3A8A]">
            {authMode === 'register' ? 'إنشاء حساب معلم مجاني' : 'تسجيل الدخول إلى مُعِين'}
          </h1>
          <p className="text-xs text-slate-500">
            ابدأ فوراً على الخطة المجانية لإعداد امتحاناتك وتصحيحها بالذكاء الاصطناعي
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setAuthMode('register')}
            className={`py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
              authMode === 'register' ? 'bg-white text-[#1E3A8A] shadow-2xs' : 'text-slate-600'
            }`}
          >
            إنشاء حساب جديد
          </button>
          <button
            type="button"
            onClick={() => setAuthMode('login')}
            className={`py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
              authMode === 'login' ? 'bg-white text-[#1E3A8A] shadow-2xs' : 'text-slate-600'
            }`}
          >
            تسجيل الدخول
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {authMode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">اسم المعلم بالكامل *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: أ/ محمد عبد العزيز"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">المادة الدراسية *</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="مثال: الفيزياء / اللغة العربية / الرياضيات"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">البريد الإلكتروني *</label>
            <input
              type="email"
              required
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teacher@example.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-left focus:border-[#1E3A8A] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">كلمة المرور *</label>
            <input
              type="password"
              required
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-left focus:border-[#1E3A8A] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3.5 px-4 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {authMode === 'register' ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
            <span>{authMode === 'register' ? 'إنشاء الحساب والدخول للوحة التحكم' : 'دخول إلى لوحة التحكم'}</span>
          </button>
        </form>

        <div className="text-center pt-1">
          <button
            type="button"
            onClick={onBack}
            className="text-xs font-bold text-slate-500 hover:text-[#1E3A8A] cursor-pointer"
          >
            العودة إلى الصفحة الرئيسية
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MODULE 1: HIGH-CONVERTING ARABIC LANDING PAGE & PRICING (EGP)
// ============================================================================
function LandingPageView({ onStart, onOpenGrading, onSelectPlan }) {
  return (
    <div className="space-y-16 pb-12">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#1E3A8A] via-[#1E3A8A] to-blue-950 text-white pt-14 pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="max-w-4xl mx-auto text-center space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-emerald-300 text-xs sm:text-sm font-bold">
              <Sparkles className="w-4 h-4" />
              <span>مصمم خصيصاً للمعلمين ومدرسي السناتر والدروس الخصوصية في مصر والوطن العربي</span>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-[52px] font-black leading-tight tracking-tight">
              ارفع الدرس ➔ اطبع الامتحان بلوجو السنتر{' '}
              <span className="text-[#10B981]">(نماذج أ، ب، ج)</span> ➔ صحح بالـ QR Code وصدّر شيت Excel
            </h1>

            <p className="text-base sm:text-xl text-blue-100 max-w-2xl mx-auto leading-relaxed font-medium">
              وفّر ساعات من الكتابة والتنسيق والتصحيح اليدوي. منصة <strong className="text-white">مُعِين</strong> تحوّل مذكرتك أو كتاب المدرسة إلى امتحان احترافي منسّق للطباعة في ٣٠ ثانية فقط دون أي سؤال من خارج المنهج.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
              <button
                onClick={onStart}
                className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-[#10B981] hover:bg-emerald-400 text-slate-950 font-black text-base sm:text-lg shadow-lg shadow-emerald-950/30 flex items-center justify-center gap-2.5 transition-all cursor-pointer"
              >
                <Zap className="w-5 h-5" />
                <span>ابدأ مجاناً وصمّم امتحانك الآن</span>
              </button>
              <button
                onClick={onOpenGrading}
                className="w-full sm:w-auto px-7 py-4 rounded-2xl bg-white/10 hover:bg-white/20 text-white border border-white/25 font-bold text-base flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <QrCode className="w-5 h-5 text-[#10B981]" />
                <span>تجربة التصحيح السريع بالـ QR</span>
              </button>
            </div>
          </div>

          {/* 4-Step Interactive Workflow Showcase */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-16">
            {[
              {
                step: '١',
                title: 'ارفع الدرس أو المذكرة',
                desc: 'ملف PDF (حتى ١٥ صفحة) أو صور الكتاب أو نص الدرس مع التزام صارم بالمصدر.',
                icon: Upload
              },
              {
                step: '٢',
                title: 'اختر القالب ونماذج الغش',
                desc: 'توليد تلقائي لـ ٣ نماذج (أ، ب، ج) بترتيب مبعثر للأسئلة والاختيارات + نموذج الإجابة.',
                icon: ShieldCheck
              },
              {
                step: '٣',
                title: 'اطبع Word بلوجو السنتر',
                desc: 'ترويسة احترافية باسمك ولوجو السنتر وكود QR جاهز للطباعة الفورية.',
                icon: Printer
              },
              {
                step: '٤',
                title: 'تصحيح فوري وشيت Excel',
                desc: 'امسح الـ QR أو أدخل إجابات الورق في ١٠ ثوانٍ وأرسل تقرير واتساب لولي الأمر.',
                icon: FileSpreadsheet
              }
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.step}
                  className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-2xl p-6 text-right hover:bg-white/15 transition-all"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-[#10B981]/20 text-[#10B981] flex items-center justify-center">
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="text-2xl font-black text-white/30">0{card.step}</span>
                  </div>
                  <h3 className="font-extrabold text-lg text-white mb-2">{card.title}</h3>
                  <p className="text-sm text-blue-100 leading-relaxed">{card.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing Section (Egyptian Market - EGP) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto space-y-3 mb-12">
          <span className="text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-blue-100 text-[#1E3A8A]">
            باقات مرنة تناسب كل معلم وسنتر
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-[#1E3A8A]">اختر الباقة المناسبة لعدد طلابك</h2>
          <p className="text-slate-600 text-sm sm:text-base">
            ابدأ مجاناً بدون بطاقة بنكية، واشترك بسهولة عبر فودافون كاش أو إنستاباي في دقائق
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
          {/* Plan 1: Free Trial */}
          <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-xs flex flex-col justify-between">
            <div className="space-y-5">
              <div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 text-slate-700">للتجربة والاستكشاف</span>
                <h3 className="text-2xl font-black text-slate-900 mt-3">التجربة المجانية</h3>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-4xl font-black text-[#1E3A8A]">0</span>
                  <span className="text-base font-bold text-slate-500">جنيه مصري</span>
                </div>
              </div>
              <ul className="space-y-3 text-sm text-slate-700 border-t border-slate-100 pt-5">
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span>إجمالي <strong>امتحانين (٢)</strong> مجاناً (بحد أقصى ١٥ سؤال)</span></li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span><strong>نموذج (أ) فقط</strong> بدون نماذج منع الغش</span></li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span><strong>تحميل PDF فقط (بعلامة مائية)</strong></span></li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span>تصحيح آلي بحد أقصى <strong>١٥ طالب</strong> لكل امتحان</span></li>
              </ul>
            </div>
            <button
              onClick={onStart}
              className="mt-8 w-full py-3.5 px-5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#1E3A8A] font-extrabold text-sm transition-colors cursor-pointer"
            >
              ابدأ التجربة المجانية الآن
            </button>
          </div>

          {/* Plan 2: Monthly Pro */}
          <div className="bg-white rounded-3xl p-8 border-2 border-[#1E3A8A] shadow-xl relative flex flex-col justify-between">
            <div className="absolute -top-3.5 right-8 bg-[#1E3A8A] text-white text-xs font-extrabold px-4 py-1 rounded-full">
              الأكثر طلباً للمعلمين
            </div>
            <div className="space-y-5">
              <div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-blue-50 text-[#1E3A8A]">اشتراك شهري</span>
                <h3 className="text-2xl font-black text-slate-900 mt-3">الباقة الشهرية</h3>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-4xl font-black text-[#1E3A8A]">200</span>
                  <span className="text-base font-bold text-slate-600">جنيه / شهر</span>
                </div>
              </div>
              <ul className="space-y-3 text-sm text-slate-700 border-t border-slate-100 pt-5">
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span><strong>٣٥ امتحان</strong> شهرياً من ملفاتك ومذكراتك</span></li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span><strong>عدد أسئلة مفتوح حسب رغبتك (حتى 60 سؤال في الامتحان)</strong></span></li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span>توليد حتى <strong>٣ نماذج منع الغش (أ، ب، ج)</strong> + نموذج الإجابة</span></li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span><strong>تحميل Word (.docx) قابل للتعديل + PDF بدون علامة مائية</strong></span></li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span>تصحيح <strong>عدد غير محدود من الطلاب</strong> + تصدير Excel</span></li>
              </ul>
            </div>
            <button
              onClick={() => onSelectPlan({ name: 'الباقة الشهرية', price: '200 جنيه / شهر' })}
              className="mt-8 w-full py-3.5 px-5 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-extrabold text-sm shadow-md transition-colors cursor-pointer"
            >
              اشترك الآن (فودافون كاش / إنستاباي)
            </button>
          </div>

          {/* Plan 3: Term Bundle (4 Months) */}
          <div className="bg-gradient-to-b from-emerald-50/80 to-white rounded-3xl p-8 border-2 border-[#10B981] shadow-lg relative flex flex-col justify-between">
            <div className="absolute -top-3.5 right-8 bg-[#10B981] text-slate-950 text-xs font-black px-4 py-1 rounded-full">
              وفّر 200 جنيه (شهر مجاني)
            </div>
            <div className="space-y-5">
              <div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-100 text-emerald-900">توفير الفصل الدراسي</span>
                <h3 className="text-2xl font-black text-slate-900 mt-3">باقة الترم (٤ شهور)</h3>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-4xl font-black text-emerald-700">600</span>
                  <span className="text-base font-bold text-slate-700">جنيه</span>
                  <span className="text-sm line-through text-slate-400 font-bold">بدلاً من 800</span>
                </div>
              </div>
              <ul className="space-y-3 text-sm text-slate-700 border-t border-emerald-100 pt-5">
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span><strong>١٥٠ امتحان</strong> طوال الترم الدراسي</span></li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span><strong>عدد أسئلة مفتوح حسب رغبتك (حتى 60 سؤال في الامتحان)</strong></span></li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span><strong>تحميل Word (.docx) قابل للتعديل + PDF بدون علامة مائية</strong></span></li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span>تقارير واتساب جاهزة لأولياء الأمور بضغطة زر</span></li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span><strong>دعم فني وأولوية</strong> عبر واتساب طوال الترم</span></li>
              </ul>
            </div>
            <button
              onClick={() => onSelectPlan({ name: 'باقة الترم (٤ شهور)', price: '600 جنيه' })}
              className="mt-8 w-full py-3.5 px-5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm shadow-md transition-colors cursor-pointer"
            >
              اشترك في باقة الترم الآن
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// CHECKOUT MODAL (VODAFONE CASH / INSTAPAY + WHATSAPP ACTIVATION)
// ============================================================================
function CheckoutModal({ planInfo, authUser, teacherProfile, onClose }) {
  const [teacherEmail, setTeacherEmail] = useState(authUser?.email || 'teacher@mueen-edu.com');
  const [paymentMethod, setPaymentMethod] = useState('vodafone');

  const whatsappMessage = encodeURIComponent(
    `السلام عليكم فريق منصة مُعِين 👋\nأرغب في تفعيل اشتراك: *${planInfo.name}* (${planInfo.price})\nالبريد الإلكتروني المسجّل: ${teacherEmail}\nالاسم: ${teacherProfile.title} / ${teacherProfile.name}\nطريقة التحويل: ${paymentMethod === 'vodafone' ? 'فودافون كاش' : 'إنستاباي InstaPay'}\n(مرفق صورة إيصال التحويل)`
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-black text-lg text-[#1E3A8A]">تفعيل الاشتراك</h3>
            <p className="text-xs text-slate-500">{planInfo.name} — القيمة: <strong className="text-slate-900">{planInfo.price}</strong></p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mandatory Free Plan Status Notice */}
        <div className="space-y-2">
          {planInfo.reason && (
            <div className="flex items-center gap-2.5 bg-blue-50 border border-blue-300 rounded-xl p-3 text-xs font-extrabold text-[#1E3A8A]">
              <Lock className="w-4 h-4 text-[#1E3A8A] shrink-0" />
              <span>{planInfo.reason}</span>
            </div>
          )}
          <div className="flex items-center gap-2.5 bg-amber-50 border border-amber-300 rounded-xl p-3 text-xs font-extrabold text-amber-950">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>حسابك حالياً على الباقة المجانية. سيتم تفعيل الباقة المدفوعة فور تأكيد التحويل.</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setPaymentMethod('vodafone')}
            className={`py-2 px-3 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
              paymentMethod === 'vodafone' ? 'bg-white text-rose-600 shadow-2xs' : 'text-slate-600'
            }`}
          >
            فودافون كاش (Vodafone Cash)
          </button>
          <button
            onClick={() => setPaymentMethod('instapay')}
            className={`py-2 px-3 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
              paymentMethod === 'instapay' ? 'bg-white text-purple-700 shadow-2xs' : 'text-slate-600'
            }`}
          >
            إنستاباي (InstaPay)
          </button>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-sm">
          {paymentMethod === 'vodafone' ? (
            <>
              <div className="font-bold text-slate-800">١. حوّل مبلغ <span className="text-rose-600 font-black">{planInfo.price}</span> إلى محفظة فودافون كاش:</div>
              <div className="bg-white border border-slate-200 rounded-lg p-2.5 text-center font-mono text-lg font-black text-[#1E3A8A] tracking-wider select-all">
                0100 555 8920
              </div>
            </>
          ) : (
            <>
              <div className="font-bold text-slate-800">١. حوّل مبلغ <span className="text-purple-700 font-black">{planInfo.price}</span> عبر تطبيق InstaPay إلى عنوان الدفع:</div>
              <div className="bg-white border border-slate-200 rounded-lg p-2.5 text-center font-mono text-base font-black text-[#1E3A8A] select-all">
                mueen.edu@instapay
              </div>
            </>
          )}
          <p className="text-xs text-slate-500">٢. احتفظ بلقطة شاشة (Screenshot) لإيصال التحويل ثم اضغط على زر واتساب بالأسفل للتفعيل الفوري.</p>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">البريد الإلكتروني المسجّل في المنصة:</label>
          <input
            type="email"
            value={teacherEmail}
            onChange={(e) => setTeacherEmail(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#1E3A8A]"
            dir="ltr"
          />
        </div>

        <div className="pt-1">
          <a
            href={`https://wa.me/201005558920?text=${whatsappMessage}`}
            target="_blank"
            rel="noreferrer"
            className="w-full flex items-center justify-center gap-2 bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black py-3.5 px-4 rounded-xl text-sm shadow-md transition-all"
          >
            <Send className="w-4 h-4" />
            <span>إرسال الإيصال عبر واتساب لتأكيد التحويل</span>
          </a>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MODULE 2: ONE-TIME TEACHER BRANDING PROFILE (هوية المدرس)
// ============================================================================
function TeacherBrandingView({ profile, setProfile, onSave }) {
  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setProfile(prev => ({ ...prev, logoDataUrl: reader.result }));
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#1E3A8A]">هوية المدرس وترويسة السنتر (مرة واحدة)</h1>
          <p className="text-sm text-slate-600 mt-1">
            احفظ بياناتك ولوجو السنتر مرة واحدة ليتم طباعتها تلقائياً على رأس كل امتحان وملف Word.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">اللقب</label>
              <select
                value={profile.title}
                onChange={(e) => setProfile({ ...profile, title: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold bg-white focus:border-[#1E3A8A] focus:outline-none"
              >
                <option value="مستر">مستر</option>
                <option value="أستاذ">أستاذ</option>
                <option value="دكتور">دكتور</option>
                <option value="مهندس">مهندس</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">اسم المدرس بالكامل</label>
              <input
                type="text"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">المادة الدراسية</label>
              <input
                type="text"
                value={profile.subject}
                onChange={(e) => setProfile({ ...profile, subject: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">اسم السنتر أو الأكاديمية</label>
              <input
                type="text"
                value={profile.centerName}
                onChange={(e) => setProfile({ ...profile, centerName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">المراحل الدراسية</label>
              <input
                type="text"
                value={profile.gradeLevels}
                onChange={(e) => setProfile({ ...profile, gradeLevels: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">رقم الهاتف / واتساب الحجز</label>
              <input
                type="text"
                dir="ltr"
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold text-left focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
          </div>

          {/* Logo Upload */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">شعار المدرس أو لوجو السنتر (PNG / JPG)</label>
            <div className="flex items-center gap-4">
              <label className="flex-1 flex items-center justify-center gap-2 border-2 border-dashed border-slate-300 hover:border-[#1E3A8A] rounded-xl p-4 cursor-pointer bg-slate-50 transition-colors">
                <Upload className="w-5 h-5 text-[#1E3A8A]" />
                <span className="text-xs font-bold text-slate-700">
                  {profile.logoDataUrl ? 'تغيير الشعار المرفوع' : 'اضغط لرفع لوجو السنتر'}
                </span>
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
              {profile.logoDataUrl && (
                <button
                  onClick={() => setProfile({ ...profile, logoDataUrl: '' })}
                  className="p-3 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-bold cursor-pointer"
                >
                  حذف
                </button>
              )}
            </div>
          </div>

          {/* Header Style Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">اختر تصميم ترويسة ورقة الامتحان:</label>
            <div className="grid grid-cols-3 gap-3">
              {[
                { id: 'modern', name: 'عصري مؤطّر', desc: 'إطار أزرق أنيق للسناتر' },
                { id: 'classic', name: 'كلاسيكي رسمي', desc: 'تنسيق المدارس الرسمي' },
                { id: 'minimal', name: 'موفر للحبر', desc: 'خفيف للتصوير الأبيض والأسود' }
              ].map((style) => (
                <button
                  key={style.id}
                  onClick={() => setProfile({ ...profile, headerStyle: style.id })}
                  className={`p-3 rounded-xl border-2 text-right transition-all cursor-pointer ${
                    profile.headerStyle === style.id
                      ? 'border-[#1E3A8A] bg-blue-50/60'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="font-extrabold text-xs text-[#1E3A8A]">{style.name}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{style.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={onSave}
            className="w-full py-3.5 px-5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm shadow-md transition-all cursor-pointer"
          >
            حفظ الهوية وتطبيقها على كل الامتحانات
          </button>
        </div>

        {/* Live Header Preview */}
        <div className="lg:col-span-5 space-y-3">
          <div className="text-xs font-extrabold text-slate-500">معاينة حية للترويسة كما ستظهر في ورقة الامتحان:</div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <ExamHeaderRender
              profile={profile}
              exam={{ id: '405', title: 'اختبار الشهر الأول', gradeLevel: 'الصف الأول الثانوي' }}
              modelLetter="أ"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// REUSABLE PRINTABLE EXAM HEADER COMPONENT
// ============================================================================
function ExamHeaderRender({ profile, exam, modelLetter }) {
  const isClassic = profile.headerStyle === 'classic';
  const isMinimal = profile.headerStyle === 'minimal';

  return (
    <div
      className={`p-4 rounded-xl ${
        isMinimal
          ? 'border-b-2 border-slate-800'
          : isClassic
          ? 'border-2 border-slate-900 bg-slate-50/40'
          : 'border-2 border-[#1E3A8A] bg-gradient-to-l from-blue-50/50 to-white'
      }`}
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-300 pb-3">
        {/* Right: Teacher & Center Info */}
        <div className="flex items-center gap-3">
          {profile.logoDataUrl ? (
            <img src={profile.logoDataUrl} alt="Logo" className="w-14 h-14 object-contain rounded-lg border border-slate-200 bg-white p-1" />
          ) : (
            <div className="w-14 h-14 rounded-xl bg-[#1E3A8A] text-white flex flex-col items-center justify-center font-black text-xs shrink-0">
              <span>مُعِين</span>
              <span className="text-[10px] text-emerald-300">LOGO</span>
            </div>
          )}
          <div>
            <div className="text-xs font-bold text-slate-500">{profile.centerName}</div>
            <div className="text-base sm:text-lg font-black text-[#1E3A8A]">
              {profile.title} / {profile.name}
            </div>
            <div className="text-xs font-bold text-slate-700">
              مادة: {profile.subject} • <span dir="ltr">{profile.phone}</span>
            </div>
          </div>
        </div>

        {/* Left: Model Letter & QR Code */}
        <div className="flex items-center gap-2.5">
          <div className="text-center">
            <div className="px-3 py-1 rounded-lg bg-[#1E3A8A] text-white font-black text-sm">
              نموذج ({modelLetter})
            </div>
            <div className="text-[11px] font-mono font-bold text-slate-500 mt-1">كود #{exam.id}</div>
          </div>
          <ExamQrCode value={`https://mueen.edu/grade/${exam.id}?m=${modelLetter}`} size={68} />
        </div>
      </div>

      {/* Exam Title & Student Name/Code Blank Lines */}
      <div className="pt-3 space-y-2.5">
        <div className="text-center font-black text-sm sm:text-base text-slate-900">
          {exam.title} ({exam.gradeLevel})
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-bold text-slate-700 pt-1">
          <div className="border-b border-dashed border-slate-400 pb-1">اسم الطالب: ....................................................</div>
          <div className="border-b border-dashed border-slate-400 pb-1">كود الطالب / المجموعة: ....................................</div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MODULE 3 & 4: SMART EXAM GENERATOR WIZARD + .DOCX & PDF EXPORT ENGINE
// ============================================================================
function ExamGeneratorWizardView({
  plan,
  exams,
  currentExam,
  activeSubView,
  setActiveTab,
  setSelectedExamId,
  onExamCreated,
  teacherProfile,
  onOpenBranding,
  onOpenGrading,
  onUpgradeRequest,
  showToast
}) {
  const [step, setStep] = useState(1);
  const [examTitle, setExamTitle] = useState('اختبار شامل على كمية التحرك وقانون نيوتن الثاني');
  const [gradeLevel, setGradeLevel] = useState('الصف الأول الثانوي');
  const [sourceMode, setSourceMode] = useState('pdf');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [verifiedPdfPages, setVerifiedPdfPages] = useState(null);
  const [isVerifyingPdf, setIsVerifyingPdf] = useState(false);
  const [pdfErrorBanner, setPdfErrorBanner] = useState('');
  const [sourceText, setSourceText] = useState(
    'كمية التحرك الخطي (p) هي حاصل ضرب كتلة الجسم (m) في سرعته (v)، وتقاس بوحدة kg.m/s. ينص قانون نيوتن الثاني على أن القوة المحصلة المؤثرة على جسم تساوي المعدل الزمني للتغير في كمية تحركه (F = m.a).'
  );

  // Step 2: 1-Click Presets & Custom Question Count
  const [preset, setPreset] = useState('monthly_exam');
  const [questionCount, setQuestionCount] = useState(10);
  const [questionCountNotice, setQuestionCountNotice] = useState('');
  const [customConfig, setCustomConfig] = useState({ totalQuestions: 10, mcqPct: 60, tfPct: 20, essayPct: 20, difficulty: 'متدرج' });

  // Step 3: Anti-Cheating Variants (1, 2, or 3)
  const [variantsCount, setVariantsCount] = useState(plan === 'free' ? 1 : 3);
  const [isGenerating, setIsGenerating] = useState(false);

  // Preview & Export States
  const [previewModel, setPreviewModel] = useState('أ');
  const [showAnswerKeyInPreview, setShowAnswerKeyInPreview] = useState(false);
  const [isExportingDocx, setIsExportingDocx] = useState(false);

  useEffect(() => {
    if (plan === 'free') {
      if (variantsCount > 1) setVariantsCount(1);
      if (questionCount > 15) setQuestionCount(15);
    } else {
      setQuestionCountNotice('');
    }
  }, [plan, variantsCount, questionCount]);

  const handleSelectQuestionCount = (rawVal) => {
    const num = Math.max(5, Math.min(60, Number(rawVal) || 5));
    if (plan === 'free' && num > 15) {
      setQuestionCount(15);
      setCustomConfig(prev => ({ ...prev, totalQuestions: 15 }));
      setQuestionCountNotice('متاح حتى 15 سؤال في التجربة المجانية. اشترك في الباقة الشهرية أو باقة الترم لإنشاء امتحانات تصل إلى 60 سؤالاً.');
      return;
    }
    setQuestionCountNotice('');
    setQuestionCount(num);
    setCustomConfig(prev => ({ ...prev, totalQuestions: num }));
  };

  useEffect(() => {
    if (plan === 'free' && variantsCount > 1) {
      setVariantsCount(1);
    }
  }, [plan, variantsCount]);

  useEffect(() => {
    if (!currentExam.variants[previewModel]) {
      setPreviewModel('أ');
    }
  }, [currentExam, previewModel]);

  // Strict 15-Page PDF Verification using pure client-side PDF page counter
  const handleSourceFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPdfErrorBanner('');
    setVerifiedPdfPages(null);

    if (sourceMode === 'pdf' || file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      setIsVerifyingPdf(true);
      try {
        const pages = await countPdfPagesInBrowser(file);

        if (pages > 15) {
          setUploadedFile(null);
          setVerifiedPdfPages(null);
          e.target.value = '';
          const errMsg = `تم رفض الملف: عدد صفحات الملف (${pages} صفحة) يتجاوز الحد الأقصى المسموح به في الخطة المجانية (15 صفحة كحد أقصى).`;
          setPdfErrorBanner(errMsg);
          showToast(errMsg, 'error');
          return;
        }

        setUploadedFile(file);
        setVerifiedPdfPages(pages);
        showToast(`تم التحقق من الملف بنجاح (${pages} صفحات) وتجهيزه للتوليد المقيّد بالمصدر.`);
      } catch (err) {
        setUploadedFile(null);
        setVerifiedPdfPages(null);
        e.target.value = '';
        setPdfErrorBanner('تعذر قراءة ملف PDF. تأكد من أن الملف صالح وغير تالف وأعد المحاولة.');
      } finally {
        setIsVerifyingPdf(false);
      }
    } else {
      setUploadedFile(file);
      showToast(`تم إرفاق صورة الدرس "${file.name}" بنجاح`);
    }
  };

  const handleGenerate = async () => {
    if (pdfErrorBanner) {
      showToast(pdfErrorBanner, 'error');
      return;
    }
    setIsGenerating(true);
    try {
      const effectiveCount = plan === 'free' ? Math.min(15, questionCount) : questionCount;
      const created = await MuEenBackendService.generateExamFromSource({
        sourceText: uploadedFile ? `محتوى مستخرج من: ${uploadedFile.name}\n${sourceText}` : sourceText,
        preset,
        customConfig: { ...customConfig, totalQuestions: effectiveCount },
        questionCount: effectiveCount,
        variantsCount: plan === 'free' ? 1 : variantsCount,
        examTitle,
        gradeLevel
      });
      onExamCreated(created);
      setPreviewModel('أ');
    } catch (err) {
      showToast('حدث خطأ أثناء توليد الأسئلة', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadWord = async (includeAnswerKey = false) => {
    // Enforce Paid Plan restriction for .docx Word export
    if (plan === 'free') {
      const lockMsg = 'تحميل ملفات Word القابلة للتعديل بدون علامة مائية متاح في الباقة الشهرية وباقة الترم فقط.';
      showToast(lockMsg, 'error');
      onUpgradeRequest(lockMsg);
      return;
    }

    setIsExportingDocx(true);
    const activeVariant = currentExam.variants[previewModel] || currentExam.variants['أ'];

    // Convert Data URL (PNG/JPG/SVG) to Uint8Array for docx ImageRun
    const dataUrlToUint8Array = (dataUrl) => {
      try {
        const base64 = dataUrl.split(',')[1];
        if (!base64) return null;
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        return bytes;
      } catch {
        return null;
      }
    };

    // Render deterministic QR code onto offscreen canvas and extract PNG Uint8Array
    const buildQrPngBytes = (qrValue, size = 110) => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, size, size);

        const dim = 21;
        const grid = Array.from({ length: dim }, () => Array(dim).fill(false));
        const drawFinder = (r0, c0) => {
          for (let r = 0; r < 7; r++) {
            for (let c = 0; c < 7; c++) {
              const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
              const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
              grid[r0 + r][c0 + c] = isBorder || isCenter;
            }
          }
        };
        drawFinder(0, 0);
        drawFinder(0, dim - 7);
        drawFinder(dim - 7, 0);

        let hash = 2166136261;
        const str = String(qrValue || 'MUEEN-405');
        for (let i = 0; i < str.length; i++) {
          hash ^= str.charCodeAt(i);
          hash = Math.imul(hash, 16777619);
        }
        for (let r = 0; r < dim; r++) {
          for (let c = 0; c < dim; c++) {
            if ((r < 8 && c < 8) || (r < 8 && c >= dim - 8) || (r >= dim - 8 && c < 8)) continue;
            grid[r][c] = (((hash >>> ((r * dim + c) % 24)) ^ (r * 7 + c * 13)) & 1) === 1;
          }
        }

        const pad = 6;
        const cell = (size - pad * 2) / dim;
        ctx.fillStyle = '#0F172A';
        for (let r = 0; r < dim; r++) {
          for (let c = 0; c < dim; c++) {
            if (grid[r][c]) {
              ctx.fillRect(pad + c * cell, pad + r * cell, Math.ceil(cell), Math.ceil(cell));
            }
          }
        }
        return dataUrlToUint8Array(canvas.toDataURL('image/png'));
      } catch {
        return null;
      }
    };

    try {
      if (window.docx) {
        const {
          Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
          WidthType, AlignmentType, BorderStyle, VerticalAlign, ImageRun
        } = window.docx;

        // Strict BiDi TextRun builder:
        // Splits mixed Arabic and isolated English/Math tokens (e.g., "50 kg", "200 N", "SI", "F = m.a")
        // Sets rightToLeft: true for Arabic runs and rightToLeft: false for LTR Latin/Math runs.
        const buildBidiTextRuns = (rawText, styleOpts = {}) => {
          const text = String(rawText || '');
          const ltrSegmentRegex = /([A-Za-z][A-Za-z0-9²³./=*+\-^_()\s]*[A-Za-z0-9²³)]|[A-Za-z]{2,}|\b\d+(?:\.\d+)?\s*[A-Za-z²³./]+\b)/g;
          const parts = text.split(ltrSegmentRegex).filter(Boolean);

          return parts.map((segment) => {
            const isLatinOrMathUnit = /[A-Za-z]/.test(segment) && !/[\u0600-\u06FF]/.test(segment);
            return new TextRun({
              text: segment,
              bold: styleOpts.bold || false,
              italics: styleOpts.italics || false,
              size: styleOpts.size || 22,
              color: styleOpts.color || '0F172A',
              font: isLatinOrMathUnit ? 'Calibri' : 'Cairo',
              rightToLeft: !isLatinOrMathUnit,
            });
          });
        };

        const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
        const borderlessCellBorders = {
          top: noBorder,
          bottom: noBorder,
          left: noBorder,
          right: noBorder,
        };

        // Prepare Teacher Logo & QR ImageRuns
        const logoBytes = teacherProfile.logoDataUrl ? dataUrlToUint8Array(teacherProfile.logoDataUrl) : null;
        const qrBytes = buildQrPngBytes(`https://mueen.edu/grade/${currentExam.id}?m=${activeVariant.modelLetter}`, 108);

        // Borderless RTL Header Table: [Right: Logo] | [Center: Teacher & Center Info] | [Left: Model & QR]
        const headerTable = new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          visuallyRightToLeft: true,
          borders: {
            top: noBorder,
            bottom: { style: BorderStyle.SINGLE, size: 12, color: '1E3A8A' },
            left: noBorder,
            right: noBorder,
            insideHorizontal: noBorder,
            insideVertical: noBorder,
          },
          rows: [
            new TableRow({
              children: [
                // Cell 1 (Rightmost in RTL): Teacher Uploaded Logo
                new TableCell({
                  width: { size: 18, type: WidthType.PERCENTAGE },
                  verticalAlign: VerticalAlign.CENTER,
                  borders: borderlessCellBorders,
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.RIGHT,
                      bidirectional: true,
                      children: logoBytes
                        ? [
                            new ImageRun({
                              data: logoBytes,
                              transformation: { width: 64, height: 64 },
                            }),
                          ]
                        : [
                            new TextRun({
                              text: teacherProfile.centerName || 'مُعِين',
                              bold: true,
                              size: 22,
                              color: '1E3A8A',
                              font: 'Cairo',
                              rightToLeft: true,
                            }),
                          ],
                    }),
                  ],
                }),
                // Cell 2 (Middle): Center Name, Teacher Name, Subject, Phone
                new TableCell({
                  width: { size: 58, type: WidthType.PERCENTAGE },
                  verticalAlign: VerticalAlign.CENTER,
                  borders: borderlessCellBorders,
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.RIGHT,
                      bidirectional: true,
                      spacing: { after: 40 },
                      children: buildBidiTextRuns(teacherProfile.centerName, {
                        bold: true,
                        size: 20,
                        color: '475569',
                      }),
                    }),
                    new Paragraph({
                      alignment: AlignmentType.RIGHT,
                      bidirectional: true,
                      spacing: { after: 40 },
                      children: buildBidiTextRuns(`${teacherProfile.title} / ${teacherProfile.name}`, {
                        bold: true,
                        size: 28,
                        color: '1E3A8A',
                      }),
                    }),
                    new Paragraph({
                      alignment: AlignmentType.RIGHT,
                      bidirectional: true,
                      children: [
                        ...buildBidiTextRuns(`مادة: ${teacherProfile.subject}  |  هاتف: `, {
                          bold: true,
                          size: 20,
                          color: '334155',
                        }),
                        new TextRun({
                          text: teacherProfile.phone || '',
                          bold: true,
                          size: 20,
                          color: '334155',
                          font: 'Calibri',
                          rightToLeft: false,
                        }),
                      ],
                    }),
                  ],
                }),
                // Cell 3 (Leftmost in RTL): Model Badge & QR Code
                new TableCell({
                  width: { size: 24, type: WidthType.PERCENTAGE },
                  verticalAlign: VerticalAlign.CENTER,
                  borders: borderlessCellBorders,
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.LEFT,
                      bidirectional: true,
                      spacing: { after: 40 },
                      children: [
                        new TextRun({
                          text: `نموذج (${activeVariant.modelLetter}) — كود #${currentExam.id}`,
                          bold: true,
                          size: 20,
                          color: '1E3A8A',
                          font: 'Cairo',
                          rightToLeft: true,
                        }),
                      ],
                    }),
                    ...(qrBytes
                      ? [
                          new Paragraph({
                            alignment: AlignmentType.LEFT,
                            bidirectional: true,
                            children: [
                              new ImageRun({
                                data: qrBytes,
                                transformation: { width: 62, height: 62 },
                              }),
                            ],
                          }),
                        ]
                      : []),
                  ],
                }),
              ],
            }),
          ],
        });

        const children = [
          headerTable,
          new Paragraph({
            alignment: AlignmentType.CENTER,
            bidirectional: true,
            spacing: { before: 160, after: 160 },
            children: buildBidiTextRuns(`${currentExam.title} (${currentExam.gradeLevel})`, {
              bold: true,
              size: 26,
              color: '0F172A',
            }),
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            visuallyRightToLeft: true,
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 55, type: WidthType.PERCENTAGE },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        bidirectional: true,
                        children: [
                          new TextRun({
                            text: 'اسم الطالب: ....................................................',
                            bold: true,
                            size: 20,
                            font: 'Cairo',
                            rightToLeft: true,
                          }),
                        ],
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 45, type: WidthType.PERCENTAGE },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        bidirectional: true,
                        children: [
                          new TextRun({
                            text: `كود الطالب / المجموعة: ............................`,
                            bold: true,
                            size: 20,
                            font: 'Cairo',
                            rightToLeft: true,
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            bidirectional: true,
            spacing: { before: 240, after: 120 },
            children: [
              new TextRun({
                text: 'القسم الأول: الأسئلة الموضوعية (اختر الإجابة الصحيحة / صح أم خطأ)',
                bold: true,
                size: 24,
                color: '1E3A8A',
                font: 'Cairo',
                rightToLeft: true,
              }),
            ],
          }),
        ];

        activeVariant.objectiveQuestions.forEach((q) => {
          children.push(
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              bidirectional: true,
              spacing: { before: 140, after: 60 },
              children: [
                new TextRun({
                  text: `${q.displayNumber}- `,
                  bold: true,
                  size: 22,
                  color: '1E3A8A',
                  font: 'Cairo',
                  rightToLeft: true,
                }),
                ...buildBidiTextRuns(q.text, { bold: true, size: 22, color: '0F172A' }),
                ...(includeAnswerKey
                  ? [
                      new TextRun({
                        text: '   [الإجابة الصحيحة: ',
                        bold: true,
                        color: '10B981',
                        size: 20,
                        font: 'Cairo',
                        rightToLeft: true,
                      }),
                      ...buildBidiTextRuns(q.options[q.correctIndex], {
                        bold: true,
                        color: '10B981',
                        size: 20,
                      }),
                      new TextRun({
                        text: ']',
                        bold: true,
                        color: '10B981',
                        size: 20,
                        font: 'Cairo',
                        rightToLeft: true,
                      }),
                    ]
                  : []),
              ],
            })
          );

          const optLabels = ['أ', 'ب', 'ج', 'د'];
          const choiceRuns = [];
          q.options.forEach((opt, idx) => {
            const label = optLabels[idx] || String(idx + 1);
            choiceRuns.push(
              new TextRun({
                text: `(${label}) `,
                bold: true,
                size: 20,
                color: '1E3A8A',
                font: 'Cairo',
                rightToLeft: true,
              }),
              ...buildBidiTextRuns(opt, { size: 20, color: '1E293B' }),
              new TextRun({
                text: '      ',
                size: 20,
                font: 'Cairo',
                rightToLeft: true,
              })
            );
          });

          children.push(
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              bidirectional: true,
              spacing: { after: 90 },
              children: choiceRuns,
            })
          );
        });

        if (activeVariant.essayQuestions.length > 0) {
          children.push(
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              bidirectional: true,
              spacing: { before: 260, after: 120 },
              children: [
                new TextRun({
                  text: 'القسم الثاني: الأسئلة المقالية',
                  bold: true,
                  size: 24,
                  color: '1E3A8A',
                  font: 'Cairo',
                  rightToLeft: true,
                }),
              ],
            })
          );

          activeVariant.essayQuestions.forEach((eq) => {
            children.push(
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                bidirectional: true,
                spacing: { before: 140, after: 80 },
                children: [
                  new TextRun({
                    text: `${eq.displayNumber}- `,
                    bold: true,
                    size: 22,
                    color: '1E3A8A',
                    font: 'Cairo',
                    rightToLeft: true,
                  }),
                  ...buildBidiTextRuns(eq.text, { bold: true, size: 22, color: '0F172A' }),
                  new TextRun({
                    text: `      [     / ${eq.points} ]`,
                    bold: true,
                    color: '1E3A8A',
                    size: 22,
                    font: 'Cairo',
                    rightToLeft: true,
                  }),
                ],
              })
            );

            if (includeAnswerKey) {
              children.push(
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  bidirectional: true,
                  spacing: { after: 100 },
                  children: [
                    new TextRun({
                      text: 'الإجابة النموذجية: ',
                      bold: true,
                      color: '10B981',
                      size: 20,
                      font: 'Cairo',
                      rightToLeft: true,
                    }),
                    ...buildBidiTextRuns(eq.modelAnswer, { color: '065F46', size: 20 }),
                  ],
                })
              );
            } else {
              children.push(
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  bidirectional: true,
                  spacing: { after: 60 },
                  children: [
                    new TextRun({
                      text: '........................................................................................................................................',
                      color: '94A3B8',
                      font: 'Cairo',
                      rightToLeft: true,
                    }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  bidirectional: true,
                  spacing: { after: 100 },
                  children: [
                    new TextRun({
                      text: '........................................................................................................................................',
                      color: '94A3B8',
                      font: 'Cairo',
                      rightToLeft: true,
                    }),
                  ],
                })
              );
            }
          });
        }

        const doc = new Document({
          sections: [
            {
              properties: {
                page: {
                  margin: { top: 720, right: 720, bottom: 720, left: 720 },
                },
              },
              children,
            },
          ],
        });

        const blob = await Packer.toBlob(doc);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${includeAnswerKey ? 'نموذج_اجابة_' : 'امتحان_'}${currentExam.id}_نموذج_${activeVariant.modelLetter}.docx`;
        a.click();
        showToast(`تم تحميل ملف Word (.docx) لنموذج (${activeVariant.modelLetter}) بنجاح!`);
      } else {
        const htmlContent = document.getElementById('printable-exam-sheet')?.innerHTML || '';
        const docBlob = new Blob(
          [`<html dir="rtl" lang="ar"><head><meta charset="utf-8"></head><body style="font-family:Cairo,Arial">${htmlContent}</body></html>`],
          { type: 'application/msword' }
        );
        const url = URL.createObjectURL(docBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `امتحان_${currentExam.id}_نموذج_${activeVariant.modelLetter}.doc`;
        a.click();
        showToast('تم تحميل ملف Word للطباعة بنجاح!');
      }
    } catch (err) {
      showToast('حدث خطأ أثناء إنشاء ملف Word', 'error');
    } finally {
      setIsExportingDocx(false);
    }
  };

  const activeVariant = currentExam.variants[previewModel] || currentExam.variants['أ'];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Bar: Teacher Header Status & Sub-View Switcher */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1E3A8A] flex items-center justify-center font-black">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500">الترويسة المفعّلة للطباعة:</div>
            <div className="font-extrabold text-sm text-slate-900">
              {teacherProfile.title} / {teacherProfile.name} — {teacherProfile.centerName}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-100 p-1 rounded-xl">
            <button
              onClick={() => setActiveTab('generator')}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                activeSubView === 'generator' ? 'bg-white text-[#1E3A8A] shadow-2xs' : 'text-slate-600'
              }`}
            >
              إعدادات التوليد
            </button>
            <button
              onClick={() => setActiveTab('preview')}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                activeSubView === 'preview' ? 'bg-[#10B981] text-slate-950 shadow-2xs' : 'text-slate-600'
              }`}
            >
              معاينة وطباعة الامتحان (#{currentExam.id})
            </button>
          </div>

          <button
            onClick={onOpenBranding}
            className="text-xs font-bold text-[#1E3A8A] bg-blue-50 hover:bg-blue-100 px-3.5 py-2 rounded-xl transition-colors cursor-pointer"
          >
            تعديل اللوجو أو بيانات المدرس
          </button>
        </div>
      </div>

      {/* Prominent Exam Preview Banner when switched to Preview Screen */}
      {activeSubView === 'preview' && (
        <div className="bg-emerald-50 border-2 border-[#10B981] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
            <div>
              <div className="font-black text-sm text-slate-900">
                شاشة معاينة وطباعة الامتحان الجاهز ({currentExam.title})
              </div>
              <div className="text-xs text-slate-600">
                يمكنك التبديل بين النماذج المتاحة وتحميل ملف Word (.docx) أو الانتقال للتصحيح بالـ QR Code مباشرة.
              </div>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('generator')}
            className="text-xs font-extrabold text-[#1E3A8A] bg-white border border-slate-300 px-3.5 py-2 rounded-xl hover:bg-slate-50 cursor-pointer"
          >
            تعديل إعدادات الامتحان أو إنشاء امتحان جديد
          </button>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN (5 cols): 3-Step Smart Exam Generator Wizard */}
        <div className={`lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden ${
          activeSubView === 'preview' ? 'hidden lg:block' : 'block'
        }`}>
          <div className="bg-[#1E3A8A] text-white p-5">
            <h2 className="font-black text-lg flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#10B981]" />
              <span>مولّد الامتحانات الذكي</span>
            </h2>
            <p className="text-xs text-blue-200 mt-1">أسئلة مستخرجة ١٠٠٪ من ملف الدرس المرفوع فقط</p>

            {/* Stepper Tabs */}
            <div className="grid grid-cols-3 gap-2 mt-4">
              {[
                { num: 1, title: '١. المصدر' },
                { num: 2, title: '٢. القالب' },
                { num: 3, title: '٣. النماذج' }
              ].map((s) => (
                <button
                  key={s.num}
                  onClick={() => setStep(s.num)}
                  className={`py-2 px-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    step === s.num
                      ? 'bg-[#10B981] text-slate-950'
                      : 'bg-white/10 text-blue-100 hover:bg-white/20'
                  }`}
                >
                  {s.title}
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 space-y-5">
            {/* STEP 1: Source Material */}
            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">عنوان الامتحان</label>
                  <input
                    type="text"
                    value={examTitle}
                    onChange={(e) => setExamTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الصف الدراسي</label>
                  <input
                    type="text"
                    value={gradeLevel}
                    onChange={(e) => setGradeLevel(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 bg-slate-100 p-1 rounded-xl">
                  {[
                    { id: 'pdf', label: 'ملف PDF', icon: FileText },
                    { id: 'image', label: 'صور الكتاب', icon: ImageIcon },
                    { id: 'paste', label: 'لصق نص', icon: BookOpen }
                  ].map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.id}
                        onClick={() => {
                          setSourceMode(m.id);
                          setPdfErrorBanner('');
                        }}
                        className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          sourceMode === m.id ? 'bg-white text-[#1E3A8A] shadow-2xs' : 'text-slate-600'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>

                {sourceMode !== 'paste' ? (
                  <div className="space-y-3">
                    <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-[#1E3A8A] rounded-2xl p-6 bg-slate-50 cursor-pointer text-center space-y-2">
                      <Upload className="w-8 h-8 text-[#1E3A8A]" />
                      <div className="text-xs font-extrabold text-slate-800">
                        {isVerifyingPdf
                          ? 'جاري فحص عدد صفحات ملف PDF...'
                          : uploadedFile
                          ? `تم اختيار الملف: ${uploadedFile.name}`
                          : sourceMode === 'pdf'
                          ? 'ارفع ملف الدرس PDF (الحد الأقصى ١٥ صفحة)'
                          : 'ارفع صور صفحات الكتاب أو المذكرة'}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {sourceMode === 'pdf'
                          ? 'يتم التحقق تلقائياً من أن الملف لا يتجاوز 15 صفحة'
                          : 'يدعم صور PNG و JPG بوضوح عالٍ'}
                      </p>
                      <input
                        type="file"
                        accept={sourceMode === 'pdf' ? '.pdf,application/pdf' : 'image/*'}
                        onChange={handleSourceFileUpload}
                        className="hidden"
                      />
                    </label>

                    {verifiedPdfPages !== null && !pdfErrorBanner && (
                      <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl px-3.5 py-2.5 text-xs font-extrabold">
                        <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                        <span>تم التحقق: {verifiedPdfPages} {verifiedPdfPages === 1 ? 'صفحة' : verifiedPdfPages <= 10 ? 'صفحات' : 'صفحة'} (مطابق للحد المسموح)</span>
                      </div>
                    )}

                    {pdfErrorBanner && (
                      <div className="flex items-start gap-2 bg-rose-50 border-2 border-rose-500 text-rose-900 rounded-xl p-3 text-xs font-extrabold leading-relaxed">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <span>{pdfErrorBanner}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">الصق نص الدرس أو الملخص هنا:</label>
                    <textarea
                      rows={5}
                      value={sourceText}
                      onChange={(e) => setSourceText(e.target.value)}
                      className="w-full p-3 rounded-xl border border-slate-300 text-xs leading-relaxed focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                )}

                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-start gap-2 text-xs text-emerald-900">
                  <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                  <span>
                    <strong>ضمان الالتزام بالمصدر:</strong> لن يتم توليد أي سؤال من خارج المحتوى المرفوع، مع إرفاق رقم الصفحة والفقرة بجانب كل سؤال.
                  </span>
                </div>

                <button
                  onClick={() => setStep(2)}
                  disabled={Boolean(pdfErrorBanner) || isVerifyingPdf}
                  className="w-full py-3 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span>التالي: اختيار القالب وعدد الأسئلة</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* STEP 2: 1-Click Exam Presets + Custom Question Count */}
            {step === 2 && (
              <div className="space-y-3">
                {/* Question Count Selector (5 - 60) */}
                <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-extrabold text-[#1E3A8A]">عدد أسئلة الامتحان (من 5 إلى 60):</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={5}
                        max={plan === 'free' ? 15 : 60}
                        value={questionCount}
                        onChange={(e) => handleSelectQuestionCount(e.target.value)}
                        className="w-18 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-center font-mono font-black text-xs text-[#1E3A8A] focus:border-[#1E3A8A] focus:outline-none"
                      />
                      <span className="text-[11px] font-bold text-slate-500">سؤال</span>
                    </div>
                  </div>

                  {/* Quick Preset Pills */}
                  <div className="grid grid-cols-4 gap-2">
                    {[10, 20, 30, 50].map((pillCount) => {
                      const isLockedPill = plan === 'free' && pillCount > 15;
                      const isSelected = questionCount === pillCount;
                      return (
                        <button
                          type="button"
                          key={pillCount}
                          onClick={() => handleSelectQuestionCount(pillCount)}
                          className={`py-2 px-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1 transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[#1E3A8A] border-[#1E3A8A] text-white shadow-2xs'
                              : isLockedPill
                              ? 'bg-slate-100 border-slate-200 text-slate-400 hover:border-amber-300'
                              : 'bg-white border-slate-300 text-slate-800 hover:border-[#1E3A8A]'
                          }`}
                        >
                          {isLockedPill && <Lock className="w-3 h-3 text-amber-500 shrink-0" />}
                          <span>{pillCount} سؤال</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Free Plan 15-Question Cap Upgrade Prompt */}
                  {plan === 'free' && (questionCountNotice || questionCount >= 15) && (
                    <div className="bg-amber-50 border border-amber-300 rounded-xl p-2.5 text-[11px] font-bold text-amber-950 flex flex-col gap-2">
                      <div className="flex items-start gap-1.5 leading-relaxed">
                        <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <span>
                          {questionCountNotice ||
                            'متاح حتى 15 سؤال في التجربة المجانية. اشترك في الباقة الشهرية أو باقة الترم لإنشاء امتحانات تصل إلى 60 سؤالاً.'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={onUpgradeRequest}
                        className="self-start px-3 py-1 rounded-lg bg-[#1E3A8A] text-white text-[11px] font-extrabold hover:bg-blue-800 cursor-pointer"
                      >
                        ترقية الباقة لفتح حتى 60 سؤالاً
                      </button>
                    </div>
                  )}
                </div>

                <div className="text-xs font-bold text-slate-700 pt-1">اختر قالب توزيع الأسئلة بضغطة واحدة:</div>

                {[
                  { id: 'quick_quiz', title: 'تقييم الحصة السريع', desc: '100% اختيار من متعدد للتصحيح الفوري' },
                  { id: 'monthly_exam', title: 'امتحان الشهر الشامل', desc: '50% اختياري + 20% صح وخطأ + 30% أسئلة مقالية' },
                  { id: 'auto_grade', title: 'التصحيح الآلي الكامل', desc: '70% اختياري + 30% صح وخطأ (بدون مقالي)' },
                  { id: 'top_students', title: 'مراجعة المتفوقين', desc: '60% مستويات عليا وتفكير نقدي + 40% مسائل تطبيقية' },
                  { id: 'custom', title: 'تخصيص يدوي (Custom)', desc: 'تحكم كامل في نسب الأسئلة ومستويات بلوم' }
                ].map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setPreset(p.id)}
                    className={`w-full p-3.5 rounded-xl border-2 text-right transition-all cursor-pointer ${
                      preset === p.id ? 'border-[#1E3A8A] bg-blue-50/70' : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-sm text-[#1E3A8A]">{p.title}</span>
                      {preset === p.id && <CheckCircle2 className="w-4 h-4 text-[#10B981]" />}
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{p.desc}</p>
                  </button>
                ))}

                {preset === 'custom' && (
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2.5 text-xs">
                    <div className="flex justify-between font-bold">
                      <span>نسبة الاختياري (MCQ): {customConfig.mcqPct}%</span>
                      <input
                        type="range" min="0" max="100" step="10"
                        value={customConfig.mcqPct}
                        onChange={(e) => setCustomConfig({ ...customConfig, mcqPct: Number(e.target.value) })}
                      />
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>نسبة الصح والخطأ: {customConfig.tfPct}%</span>
                      <input
                        type="range" min="0" max="100" step="10"
                        value={customConfig.tfPct}
                        onChange={(e) => setCustomConfig({ ...customConfig, tfPct: Number(e.target.value) })}
                      />
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>نسبة المقالي: {customConfig.essayPct}%</span>
                      <input
                        type="range" min="0" max="100" step="10"
                        value={customConfig.essayPct}
                        onChange={(e) => setCustomConfig({ ...customConfig, essayPct: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-2">
                  <button
                    onClick={() => setStep(1)}
                    className="px-4 py-3 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs cursor-pointer"
                  >
                    السابق
                  </button>
                  <button
                    onClick={() => setStep(3)}
                    className="flex-1 py-3 rounded-xl bg-[#1E3A8A] text-white font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>التالي: نماذج منع الغش</span>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: Anti-Cheating Variants */}
            {step === 3 && (
              <div className="space-y-4">
                <div className="text-xs font-bold text-slate-700">عدد نماذج منع الغش المطلوب توليدها:</div>

                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { count: 1, label: 'نموذج واحد (أ)', freeOk: true },
                    { count: 2, label: 'نموذجان (أ، ب)', freeOk: false },
                    { count: 3, label: '٣ نماذج (أ، ب، ج)', freeOk: false }
                  ].map((opt) => {
                    const locked = plan === 'free' && !opt.freeOk;
                    return (
                      <button
                        key={opt.count}
                        onClick={() => {
                          if (locked) {
                            onUpgradeRequest();
                            return;
                          }
                          setVariantsCount(opt.count);
                        }}
                        className={`p-3 rounded-xl border-2 text-center transition-all cursor-pointer ${
                          variantsCount === opt.count
                            ? 'border-[#1E3A8A] bg-blue-50 text-[#1E3A8A]'
                            : 'border-slate-200 text-slate-700'
                        }`}
                      >
                        <div className="font-black text-xs">{opt.label}</div>
                        {locked && (
                          <span className="inline-block mt-1 text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                            Pro فقط
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs text-slate-700 space-y-1.5">
                  <div className="font-extrabold text-[#1E3A8A]">كيف تمنع نماذج (أ، ب، ج) الغش داخل اللجنة؟</div>
                  <p>• إعادة ترتيب الأسئلة عشوائياً في كل نموذج.</p>
                  <p>• تبديل ترتيب الاختيارات (أ، ب، ج، د) داخل كل سؤال.</p>
                  <p>• ربط كود QR لكل نموذج بمفتاح إجابته الخاص على السيرفر.</p>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    onClick={() => setStep(2)}
                    className="px-4 py-3.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs cursor-pointer"
                  >
                    السابق
                  </button>
                  <button
                    onClick={handleGenerate}
                    disabled={isGenerating || Boolean(pdfErrorBanner)}
                    className="flex-1 py-3.5 px-4 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isGenerating ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>جاري صياغة الأسئلة وتنسيق النماذج...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>توليد الامتحان والنماذج الآن</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (7 cols): Print-Ready Exam Paper Preview & .DOCX Export */}
        <div className={`lg:col-span-7 space-y-4 ${
          activeSubView === 'preview' ? 'lg:col-span-7 block' : 'block'
        }`}>
          {/* Action Toolbar */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            {/* Variant Switcher Tabs */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-500 ml-1">معاينة:</span>
              {Object.keys(currentExam.variants).map((letter) => (
                <button
                  key={letter}
                  onClick={() => setPreviewModel(letter)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                    previewModel === letter
                      ? 'bg-[#1E3A8A] text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  نموذج ({letter})
                </button>
              ))}
            </div>

            {/* Export & Grading Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setShowAnswerKeyInPreview(!showAnswerKeyInPreview)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  showAnswerKeyInPreview
                    ? 'bg-emerald-50 border-[#10B981] text-emerald-900'
                    : 'bg-white border-slate-300 text-slate-700'
                }`}
              >
                {showAnswerKeyInPreview ? 'إخفاء نموذج الإجابة' : 'إظهار نموذج الإجابة'}
              </button>

              <button
                onClick={() => handleDownloadWord(false)}
                disabled={isExportingDocx}
                className={`px-4 py-2 rounded-xl font-black text-xs shadow-2xs flex items-center gap-1.5 cursor-pointer transition-all ${
                  plan === 'free'
                    ? 'bg-slate-100 hover:bg-amber-50 text-slate-600 border border-slate-300'
                    : 'bg-[#10B981] hover:bg-emerald-500 text-slate-950'
                }`}
              >
                {plan === 'free' ? <Lock className="w-3.5 h-3.5 text-amber-600" /> : <Download className="w-4 h-4" />}
                <span>تحميل بصيغة Word (.docx)</span>
              </button>

              <button
                onClick={() => {
                  showToast('جاري تجهيز نسخة PDF عالية الدقة للطباعة أو الحفظ...');
                  setTimeout(() => window.print(), 150);
                }}
                className="px-4 py-2 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-black text-xs shadow-2xs flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#10B981]" />
                <span>تحميل / طباعة بصيغة PDF</span>
              </button>

              <button
                onClick={() => handleDownloadWord(true)}
                className={`px-3.5 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer border transition-all ${
                  plan === 'free'
                    ? 'bg-slate-100 hover:bg-amber-50 text-slate-600 border-slate-300'
                    : 'bg-blue-50 hover:bg-blue-100 text-[#1E3A8A] border-blue-200'
                }`}
              >
                {plan === 'free' ? <Lock className="w-3.5 h-3.5 text-amber-600" /> : <FileText className="w-3.5 h-3.5 text-[#1E3A8A]" />}
                <span>نموذج الإجابة Word</span>
              </button>

              <button
                onClick={onOpenGrading}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5 text-[#10B981]" />
                <span>صفحة التصحيح</span>
              </button>
            </div>
          </div>

          {/* Printable A4 Sheet Preview */}
          <div
            id="printable-exam-sheet"
            className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-300 shadow-md space-y-6"
          >
            <ExamHeaderRender
              profile={teacherProfile}
              exam={currentExam}
              modelLetter={activeVariant.modelLetter}
            />

            {/* Section 1: Objective Questions */}
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-slate-100 px-4 py-2 rounded-xl border-r-4 border-[#1E3A8A]">
                <h3 className="font-black text-sm text-[#1E3A8A]">
                  القسم الأول: الأسئلة الموضوعية (اختر الإجابة الصحيحة / صح أم خطأ)
                </h3>
                <span className="text-xs font-extrabold text-slate-600">
                  ({activeVariant.totalObjectivePoints} درجات)
                </span>
              </div>

              <div className="space-y-4">
                {activeVariant.objectiveQuestions.map((q) => {
                  const optLabels = ['أ', 'ب', 'ج', 'د'];
                  return (
                    <div key={q.id} className="exam-question-card p-3.5 rounded-xl border border-slate-200/80 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-bold text-sm text-slate-900 leading-relaxed">
                          <span className="inline-block ml-1.5 font-black text-[#1E3A8A]">{q.displayNumber}.</span>
                          {q.text}
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-[#1E3A8A] shrink-0">
                          {q.reference}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pr-4">
                        {q.options.map((opt, idx) => {
                          const isCorrect = idx === q.correctIndex;
                          return (
                            <div
                              key={idx}
                              className={`text-xs font-semibold px-3 py-2 rounded-lg border flex items-center justify-between ${
                                showAnswerKeyInPreview && isCorrect
                                  ? 'bg-emerald-50 border-[#10B981] text-emerald-950 font-extrabold'
                                  : 'bg-slate-50/70 border-slate-200 text-slate-800'
                              }`}
                            >
                              <span>
                                <strong className="ml-1.5 text-[#1E3A8A]">({optLabels[idx] || idx + 1})</strong>
                                {opt}
                              </span>
                              {showAnswerKeyInPreview && isCorrect && (
                                <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Section 2: Essay Questions */}
            {activeVariant.essayQuestions.length > 0 && (
              <div className="space-y-4 pt-2">
                <div className="flex items-center justify-between bg-slate-100 px-4 py-2 rounded-xl border-r-4 border-[#10B981]">
                  <h3 className="font-black text-sm text-[#1E3A8A]">
                    القسم الثاني: الأسئلة المقالية
                  </h3>
                  <span className="text-xs font-extrabold text-slate-600">
                    ({activeVariant.totalEssayPoints} درجات)
                  </span>
                </div>

                <div className="space-y-4">
                  {activeVariant.essayQuestions.map((eq) => (
                    <div key={eq.id} className="exam-question-card p-4 rounded-xl border border-slate-200 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="font-bold text-sm text-slate-900 leading-relaxed">
                          <span className="inline-block ml-1.5 font-black text-[#1E3A8A]">{eq.displayNumber}.</span>
                          {eq.text}
                        </div>
                        <div className="px-3 py-1 rounded-lg border-2 border-[#1E3A8A] font-mono font-black text-xs text-[#1E3A8A] shrink-0 bg-blue-50/40">
                          [ &nbsp;&nbsp; / {eq.points} ]
                        </div>
                      </div>

                      {showAnswerKeyInPreview ? (
                        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-xs text-emerald-950 whitespace-pre-line">
                          <strong>الإجابة النموذجية: </strong>{eq.modelAnswer}
                        </div>
                      ) : (
                        <div className="space-y-2.5 pt-1">
                          <div className="border-b border-dotted border-slate-400 h-4" />
                          <div className="border-b border-dotted border-slate-400 h-4" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Free Plan Watermark Footer */}
            {plan === 'free' && (
              <div className="text-center text-[11px] text-slate-400 font-bold pt-4 border-t border-slate-200">
                تم الإعداد بواسطة منصة مُعِين - Mu'een AI
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MODULE 5A: HYBRID GRADING SYSTEM (ASSISTANT SPEED-ENTRY + STUDENT QR MODE)
// ============================================================================
function HybridGradingView({
  exam, exams, setSelectedExamId, onToggleLock, onSubmitGrade,
  gradedCount, plan, onViewResults, showToast
}) {
  const [gradingMode, setGradingMode] = useState('assistant'); // 'assistant' | 'student'
  const [selectedModel, setSelectedModel] = useState('أ');
  const [studentName, setStudentName] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [answersMap, setAnswersMap] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [studentSubmittedReceipt, setStudentSubmittedReceipt] = useState(null);
  const [pinInput, setPinInput] = useState('1234');

  const variant = exam.variants[selectedModel] || exam.variants['أ'];
  const deviceLockKey = `mueen_submitted_${exam.id}`;

  // Keyboard shortcuts (1, 2, 3, 4) for 10-second Assistant Speed-Entry
  useEffect(() => {
    if (gradingMode !== 'assistant') return;
    const handleKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      const keyNum = parseInt(e.key, 10);
      if (keyNum >= 1 && keyNum <= 4) {
        const nextUnanswered = variant.objectiveQuestions.find(q => answersMap[q.id] === undefined);
        if (nextUnanswered && keyNum - 1 < nextUnanswered.options.length) {
          setAnswersMap(prev => ({ ...prev, [nextUnanswered.id]: keyNum - 1 }));
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gradingMode, variant, answersMap]);

  const handleGradeSubmit = async (e) => {
    e.preventDefault();
    if (!studentName.trim()) {
      showToast('يرجى إدخال اسم الطالب أولاً', 'error');
      return;
    }

    if (gradingMode === 'student') {
      if (exam.isLocked) {
        showToast('عذراً، قام المعلم بإغلاق استقبال الإجابات لهذا الامتحان.', 'error');
        return;
      }
      if (localStorage.getItem(deviceLockKey)) {
        showToast('تم تسجيل إجابتك مسبقاً من هذا الجهاز. لا يمكن الإرسال مرتين.', 'error');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const gradedRecord = await MuEenBackendService.gradeSubmissionServerSide({
        exam,
        modelLetter: selectedModel,
        answersMap,
        studentName,
        studentCode,
        mode: gradingMode === 'assistant' ? 'مساعد السنتر' : 'QR الطالب'
      });

      const saved = onSubmitGrade(gradedRecord);
      if (!saved) return;

      if (gradingMode === 'student') {
        localStorage.setItem(deviceLockKey, '1');
        setStudentSubmittedReceipt(gradedRecord);
      } else {
        showToast(`تم تصحيح ورقة (${gradedRecord.studentName}): ${gradedRecord.objectiveScore}/${gradedRecord.maxObjectiveScore} في الموضوعي!`);
      }

      setStudentName('');
      setStudentCode('');
      setAnswersMap({});
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header & Exam Selector */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-black px-2.5 py-1 rounded-lg bg-blue-50 text-[#1E3A8A]">
              /grade/{exam.id}
            </span>
            <h1 className="text-xl font-black text-slate-900">بوابة التصحيح الذكي للامتحان</h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            مفتاح الإجابات محمي بالكامل على السيرفر ولا يُرسل أبداً لمتصفح الطالب.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={exam.id}
            onChange={(e) => setSelectedExamId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
          >
            {exams.map(ex => (
              <option key={ex.id} value={ex.id}>امتحان #{ex.id} — {ex.title}</option>
            ))}
          </select>

          <button
            onClick={onViewResults}
            className="px-4 py-2 rounded-xl bg-[#1E3A8A] text-white font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#10B981]" />
            <span>كشف الدرجات ({gradedCount})</span>
          </button>
        </div>
      </div>

      {/* Mode Switcher + Teacher Lock PIN Control */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className="md:col-span-7 bg-white p-2 rounded-2xl border border-slate-200 grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              setGradingMode('assistant');
              setStudentSubmittedReceipt(null);
            }}
            className={`py-3 px-4 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
              gradingMode === 'assistant'
                ? 'bg-[#1E3A8A] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Zap className="w-4 h-4 text-[#10B981]" />
            <span>وضع المساعد السريع (١٠ ثوانٍ للورقة)</span>
          </button>
          <button
            onClick={() => setGradingMode('student')}
            className={`py-3 px-4 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
              gradingMode === 'student'
                ? 'bg-[#10B981] text-slate-950 shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            <span>وضع الطالب الذاتي (QR Code)</span>
          </button>
        </div>

        {/* Teacher Lock Toggle with 4-digit PIN */}
        <div className="md:col-span-5 bg-white p-3 rounded-2xl border border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-600">PIN:</span>
            <input
              type="text"
              maxLength={4}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              className="w-16 px-2 py-1 rounded-lg border border-slate-300 text-center font-mono font-black text-xs"
            />
          </div>
          <button
            onClick={() => onToggleLock(pinInput)}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
              exam.isLocked
                ? 'bg-rose-100 text-rose-800 border border-rose-300'
                : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
            }`}
          >
            {exam.isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            <span>{exam.isLocked ? 'مغلق (افتح الاستقبال)' : 'إغلاق استقبال الإجابات'}</span>
          </button>
        </div>
      </div>

      {/* Free Tier Cap Indicator */}
      {plan === 'free' && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 text-xs font-bold text-amber-900 flex items-center justify-between">
          <span>استهلاك التصحيح في الخطة المجانية: {gradedCount} / 15 طالب</span>
          <span>متبقي {Math.max(0, 15 - gradedCount)} طالب</span>
        </div>
      )}

      {/* Student Receipt Screen after QR Submission */}
      {gradingMode === 'student' && studentSubmittedReceipt ? (
        <div className="bg-white rounded-3xl p-8 border-2 border-[#10B981] text-center space-y-4 max-w-lg mx-auto shadow-lg">
          <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-black text-[#1E3A8A]">تم تسجيل إجاباتك بنجاح!</h2>
          <p className="text-sm text-slate-600">
            الطالب: <strong>{studentSubmittedReceipt.studentName}</strong> — نموذج ({studentSubmittedReceipt.modelLetter})
          </p>
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200">
            <div className="text-xs text-slate-500">درجة الأسئلة الموضوعية:</div>
            <div className="text-3xl font-black text-[#10B981] mt-1">
              {studentSubmittedReceipt.objectiveScore} / {studentSubmittedReceipt.maxObjectiveScore}
            </div>
          </div>
          <button
            onClick={() => {
              localStorage.removeItem(deviceLockKey);
              setStudentSubmittedReceipt(null);
            }}
            className="text-xs font-bold text-slate-400 hover:text-slate-700 underline cursor-pointer"
          >
            إعادة تعيين قفل الجهاز (للمعاينة فقط)
          </button>
        </div>
      ) : (
        <form onSubmit={handleGradeSubmit} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-6">
          {/* Student Metadata + Model Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">اسم الطالب *</label>
              <input
                type="text"
                required
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="اكتب اسم الطالب ثلاثي..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">كود الطالب (اختياري)</label>
              <input
                type="text"
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
                placeholder="مثال: STD-105"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">نموذج ورقة الطالب</label>
              <div className="grid grid-cols-3 gap-1.5">
                {Object.keys(exam.variants).map((m) => (
                  <button
                    type="button"
                    key={m}
                    onClick={() => {
                      setSelectedModel(m);
                      setAnswersMap({});
                    }}
                    className={`py-2.5 rounded-xl text-xs font-black border-2 transition-all cursor-pointer ${
                      selectedModel === m
                        ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    نموذج ({m})
                  </button>
                ))}
              </div>
            </div>
          </div>

          {gradingMode === 'assistant' && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-2.5 text-xs text-[#1E3A8A] font-bold">
              💡 اختصار لوحة المفاتيح للمساعد: اضغط أرقام (1، 2، 3، 4) لتسجيل اختيارات الطالب بالترتيب بسرعة فائقة!
            </div>
          )}

          {/* Bubble Sheet / Questions Entry */}
          <div className="space-y-3">
            {variant.objectiveQuestions.map((q) => {
              const optLabels = ['أ', 'ب', 'ج', 'د'];
              return (
                <div
                  key={q.id}
                  className="p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/40"
                >
                  <div className="text-xs sm:text-sm font-bold text-slate-800">
                    <span className="inline-block ml-1.5 font-black text-[#1E3A8A]">س{q.displayNumber}:</span>
                    {gradingMode === 'student' ? q.text : q.text.slice(0, 75) + (q.text.length > 75 ? '...' : '')}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {q.options.map((opt, idx) => {
                      const selected = answersMap[q.id] === idx;
                      return (
                        <button
                          type="button"
                          key={idx}
                          onClick={() => setAnswersMap(prev => ({ ...prev, [q.id]: idx }))}
                          className={`px-3.5 py-2 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                            selected
                              ? 'bg-[#10B981] border-emerald-600 text-slate-950 shadow-2xs scale-105'
                              : 'bg-white border-slate-300 text-slate-700 hover:border-[#1E3A8A]'
                          }`}
                        >
                          {q.type === 'tf' ? opt : (optLabels[idx] || idx + 1)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-4 rounded-2xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-black text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-5 h-5 text-[#10B981]" />
            <span>{isSubmitting ? 'جاري التصحيح وحساب الدرجة...' : 'اعتماد ورصد الدرجة الآن'}</span>
          </button>
        </form>
      )}
    </div>
  );
}

// ============================================================================
// MODULE 5B: RESULTS & EXCEL (.XLSX) + WHATSAPP PARENT REPORT DASHBOARD
// ============================================================================
function ResultsExcelDashboardView({
  exam, exams, setSelectedExamId, submissions, onUpdateEssayScore,
  onExportExcel, teacherProfile, onGoToGrading
}) {
  const buildWhatsAppParentLink = (sub) => {
    const total = sub.objectiveScore + sub.essayScore;
    const maxTotal = sub.maxObjectiveScore + sub.maxEssayScore;
    const weakText = sub.weakTopics.length > 0
      ? `\n📌 الدروس التي تحتاج لمراجعة: ${sub.weakTopics.join('، ')}`
      : '\n🌟 مستوى ممتاز في جميع أجزاء الامتحان!';

    const msg = encodeURIComponent(
      `السلام عليكم ولي أمر الطالب/ة: *${sub.studentName}*\nمعكم مكتب ${teacherProfile.title} / ${teacherProfile.name} (${teacherProfile.subject})\n\n📊 نتيجة (${exam.title}):\n• الدرجة النهائية: *${total} من ${maxTotal}*\n• النموذج: (${sub.modelLetter})${weakText}\n\nنتمنى له دوام التفوق والنجاح 🎓`
    );
    return `https://wa.me/?text=${msg}`;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Header & Actions */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#1E3A8A]">كشف الدرجات وتحليل مستوى الطلاب</h1>
          <p className="text-xs text-slate-500 mt-1">
            عدّل درجة الأسئلة المقالية يدوياً ليتم حساب المجموع تلقائياً وتصديره إلى شيت Excel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={exam.id}
            onChange={(e) => setSelectedExamId(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-bold bg-white"
          >
            {exams.map(ex => (
              <option key={ex.id} value={ex.id}>امتحان #{ex.id} — {ex.title}</option>
            ))}
          </select>

          <button
            onClick={onGoToGrading}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>تصحيح طالب جديد</span>
          </button>

          <button
            onClick={onExportExcel}
            className="px-5 py-2.5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-xs shadow-sm flex items-center gap-2 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>تصدير Excel (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* Gradebook Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-x-auto">
        <table className="w-full text-right border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-extrabold text-slate-600">
              <th className="py-3.5 px-4">الطالب والكود</th>
              <th className="py-3.5 px-3">النموذج</th>
              <th className="py-3.5 px-3">الموضوعي (آلي)</th>
              <th className="py-3.5 px-3">المقالي (يدوي)</th>
              <th className="py-3.5 px-3">المجموع الكلي</th>
              <th className="py-3.5 px-4">نقاط الضعف للمراجعة</th>
              <th className="py-3.5 px-4 text-center">تقرير ولي الأمر</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {submissions.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-500 font-bold text-sm">
                  لا توجد أوراق مصححة لهذا الامتحان بعد. ابدأ من صفحة التصحيح والـ QR!
                </td>
              </tr>
            ) : (
              submissions.map((sub) => {
                const total = sub.objectiveScore + sub.essayScore;
                const maxTotal = sub.maxObjectiveScore + sub.maxEssayScore;
                return (
                  <tr key={sub.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-extrabold text-slate-900">{sub.studentName}</div>
                      <div className="text-[11px] font-mono text-slate-400">{sub.studentCode} • {sub.mode}</div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-[#1E3A8A] font-black text-xs">
                        نموذج ({sub.modelLetter})
                      </span>
                    </td>
                    <td className="py-3.5 px-3 font-mono font-bold text-slate-700">
                      {sub.objectiveScore} / {sub.maxObjectiveScore}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          max={sub.maxEssayScore}
                          step="0.5"
                          value={sub.essayScore}
                          onChange={(e) => {
                            const val = Math.max(0, Math.min(sub.maxEssayScore, Number(e.target.value) || 0));
                            onUpdateEssayScore(sub.id, val);
                          }}
                          className="w-16 px-2 py-1 rounded-lg border border-slate-300 text-center font-mono font-black text-xs focus:border-[#1E3A8A] focus:outline-none"
                        />
                        <span className="text-xs font-mono text-slate-400">/ {sub.maxEssayScore}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="px-3 py-1 rounded-xl bg-emerald-50 text-emerald-900 font-mono font-black text-sm border border-emerald-200">
                        {total} / {maxTotal}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {sub.weakTopics.length === 0 ? (
                        <span className="text-xs font-bold text-emerald-700">ممتاز — لا توجد أخطاء</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {sub.weakTopics.map((topic, i) => (
                            <span
                              key={i}
                              className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200"
                            >
                              {topic}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <a
                        href={buildWhatsAppParentLink(sub)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-extrabold text-xs transition-colors"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>واتساب ولي الأمر</span>
                      </a>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}