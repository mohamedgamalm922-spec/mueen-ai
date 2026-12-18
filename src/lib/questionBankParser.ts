import * as XLSX from 'xlsx';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType
} from 'docx';
import { parseEducationalFile } from './fileParser';

export interface BankObjectiveQuestion {
  text: string;
  type: 'mcq' | 'tf';
  options: string[];
  correctIndex: number;
  points: number;
  reference?: string;
  topic?: string;
}

export interface BankEssayQuestion {
  text: string;
  points: number;
  modelAnswer: string;
}

export interface ParsedQuestionBank {
  objectiveQuestions: BankObjectiveQuestion[];
  essayQuestions: BankEssayQuestion[];
  totalCount: number;
  mcqCount: number;
  tfCount: number;
  essayCount: number;
}
export const ParsedQuestionBank = {} as ParsedQuestionBank;

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function resolveCorrectOptionIndex(rawAnswer: string, options: string[]): number {
  const clean = rawAnswer.trim();
  if (!clean) return 0;

  // تطابق مع الحروف العربية أو الإنجليزية أو الأرقام
  const letterMap: Record<string, number> = {
    'أ': 0, 'ا': 0, 'a': 0, '1': 0,
    'ب': 1, 'b': 1, '2': 1,
    'ج': 2, 'c': 2, '3': 2,
    'د': 3, 'd': 3, '4': 3
  };

  const normalizedKey = clean.replace(/[()[\].\-:]/g, '').trim().toLowerCase();
  if (normalizedKey in letterMap && letterMap[normalizedKey] < options.length) {
    return letterMap[normalizedKey];
  }

  // تطابق مع صواب / خطأ
  if (/^(صواب|صح|true|t|نعم)$/i.test(normalizedKey)) return 0;
  if (/^(خطأ|خطا|false|f|لا)$/i.test(normalizedKey)) return 1;

  // تطابق نص الإجابة مع أحد الاختيارات
  const exactIdx = options.findIndex(
    (opt) => opt.trim().toLowerCase() === clean.toLowerCase()
  );
  if (exactIdx !== -1) return exactIdx;

  const partialIdx = options.findIndex(
    (opt) =>
      opt.trim().length > 1 &&
      (opt.trim().includes(clean) || clean.includes(opt.trim()))
  );
  return partialIdx !== -1 ? partialIdx : 0;
}

function parseExcelQuestionBank(buffer: ArrayBuffer): ParsedQuestionBank {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) {
    throw new Error('ملف Excel فارغ ولا يحتوي على أوراق عمل.');
  }

  const worksheet = workbook.Sheets[firstSheet];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    defval: ''
  });

  const objectiveQuestions: BankObjectiveQuestion[] = [];
  const essayQuestions: BankEssayQuestion[] = [];

  for (const row of rows) {
    const entries = Object.entries(row);
    let qText = '';
    let qTypeRaw = '';
    let optA = '';
    let optB = '';
    let optC = '';
    let optD = '';
    let correctRaw = '';
    let pointsRaw = '';
    let topicRaw = '';

    for (const [rawKey, rawVal] of entries) {
      const k = rawKey.trim().toLowerCase();
      const v = String(rawVal ?? '').trim();
      if (!v) continue;

      if (!qText && (k.includes('سؤال') || k.includes('question') || k === 'q')) {
        qText = v;
      } else if (!qTypeRaw && (k.includes('نوع') || k.includes('type'))) {
        qTypeRaw = v.toLowerCase();
      } else if (!optA && (k === 'أ' || k === 'a' || k.includes('الأول') || k.includes('option 1') || k.includes('opt1'))) {
        optA = v;
      } else if (!optB && (k === 'ب' || k === 'b' || k.includes('الثاني') || k.includes('option 2') || k.includes('opt2'))) {
        optB = v;
      } else if (!optC && (k === 'ج' || k === 'c' || k.includes('الثالث') || k.includes('option 3') || k.includes('opt3'))) {
        optC = v;
      } else if (!optD && (k === 'د' || k === 'd' || k.includes('الرابع') || k.includes('option 4') || k.includes('opt4'))) {
        optD = v;
      } else if (!correctRaw && (k.includes('إجابة') || k.includes('اجابة') || k.includes('صحيح') || k.includes('answer') || k.includes('correct'))) {
        correctRaw = v;
      } else if (!pointsRaw && (k.includes('درجة') || k.includes('نقاط') || k.includes('point') || k.includes('score'))) {
        pointsRaw = v;
      } else if (!topicRaw && (k.includes('درس') || k.includes('وحدة') || k.includes('topic'))) {
        topicRaw = v;
      }
    }

    if (!qText) continue;

    const points = Math.max(1, Number(pointsRaw) || 0);
    const options = [optA, optB, optC, optD].filter(Boolean);

    const isExplicitEssay =
      qTypeRaw.includes('مقال') || qTypeRaw.includes('essay') || qTypeRaw.includes('علل');
    const isExplicitTf =
      qTypeRaw.includes('صح') || qTypeRaw.includes('خطأ') || qTypeRaw.includes('tf') || qTypeRaw.includes('true');

    if (isExplicitEssay || options.length === 0) {
      essayQuestions.push({
        text: qText,
        points: points || 2,
        modelAnswer: correctRaw || 'راجع الإجابة النموذجية في مذكرة المادة.'
      });
    } else if (
      isExplicitTf ||
      (options.length === 2 &&
        options.some((o) => /صواب|صح/i.test(o)) &&
        options.some((o) => /خطأ|خطا/i.test(o)))
    ) {
      const tfOptions = ['صواب', 'خطأ'];
      objectiveQuestions.push({
        text: qText,
        type: 'tf',
        options: tfOptions,
        correctIndex: resolveCorrectOptionIndex(correctRaw, tfOptions),
        points: points || 1,
        reference: 'بنك أسئلة المعلم',
        topic: topicRaw || 'عام'
      });
    } else {
      objectiveQuestions.push({
        text: qText,
        type: 'mcq',
        options,
        correctIndex: resolveCorrectOptionIndex(correctRaw, options),
        points: points || 1,
        reference: 'بنك أسئلة المعلم',
        topic: topicRaw || 'عام'
      });
    }
  }

  return summarizeBank(objectiveQuestions, essayQuestions);
}

function parseTextQuestionBank(rawText: string): ParsedQuestionBank {
  const objectiveQuestions: BankObjectiveQuestion[] = [];
  const essayQuestions: BankEssayQuestion[] = [];

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // تقسيم النص إلى كتل أسئلة بناءً على الترقيم (1- أو 1. أو س1:)
  const blocks: string[][] = [];
  let currentBlock: string[] = [];

  const questionStartRegex = /^(?:س\s*\d+\s*[:\-.)]|\d+\s*[\-.)])\s*(.+)/;

  for (const line of lines) {
    if (questionStartRegex.test(line)) {
      if (currentBlock.length > 0) blocks.push(currentBlock);
      currentBlock = [line.replace(questionStartRegex, '$1').trim()];
    } else if (currentBlock.length > 0) {
      currentBlock.push(line);
    }
  }
  if (currentBlock.length > 0) blocks.push(currentBlock);

  for (const block of blocks) {
    const fullBlockText = block.join('\n');
    let questionText = block[0];
    let correctRaw = '';
    let points = 0;

    // استخراج الدرجة إن وجدت مثل [2 درجة] أو (3 درجات)
    const pointsMatch = fullBlockText.match(/[\[(]\s*(\d+)\s*(?:درجة|درجات|نقطة)?\s*[\])]/);
    if (pointsMatch) {
      points = Number(pointsMatch[1]) || 0;
      questionText = questionText.replace(pointsMatch[0], '').trim();
    }

    // استخراج الإجابة إن وجدت مثل [الإجابة: أ] أو الإجابة: ب
    const ansMatch = fullBlockText.match(
      /(?:الإجابة(?:\s+الصحيحة|\s+النموذجية)?|الحل|الجواب)\s*[:\-]\s*([^\n\]\)]+)/i
    );
    if (ansMatch) {
      correctRaw = ansMatch[1].trim();
      questionText = questionText.replace(ansMatch[0], '').replace(/[\[(]\s*[\])]/g, '').trim();
    }

    // استخراج الاختيارات سواء كانت في سطر واحد (أ) ... (ب) ... أو في أسطر منفصلة
    const remainingText = block
      .slice(1)
      .filter((l) => !/^(?:الإجابة|الحل|الجواب)/i.test(l))
      .join(' ');

    const inlineOptions: string[] = [];
    const optRegex = /(?:^|\s)[\[(]?\s*([أابجدهـ]|a|b|c|d)\s*[\]).\-:]\s*([^\[(\n]+?)(?=(?:\s+[\[(]?\s*[أابجدهـabcd]\s*[\]).\-:])|$)/gi;
    let m: RegExpExecArray | null;
    while ((m = optRegex.exec(remainingText)) !== null) {
      const optVal = m[2].trim();
      if (optVal) inlineOptions.push(optVal);
    }

    const isTfQuestion =
      /صح\s*(?:أم|أو|\/|-)\s*خطأ|صواب\s*(?:أم|أو|\/|-)\s*خطأ/i.test(fullBlockText) ||
      /^(صواب|صح|خطأ|خطا)$/i.test(correctRaw);

    if (isTfQuestion && inlineOptions.length === 0) {
      const tfOptions = ['صواب', 'خطأ'];
      objectiveQuestions.push({
        text: questionText.replace(/[\[(]\s*(?:صح|صواب).*?(?:خطأ|خطا)\s*[\])]/g, '').trim(),
        type: 'tf',
        options: tfOptions,
        correctIndex: resolveCorrectOptionIndex(correctRaw, tfOptions),
        points: points || 1,
        reference: 'بنك أسئلة المعلم',
        topic: 'عام'
      });
    } else if (inlineOptions.length >= 2) {
      // التحقق مما إذا كان المعلم وضع علامة * بجانب الاختيار الصحيح
      let starIndex = -1;
      const cleanedOptions = inlineOptions.map((opt, idx) => {
        if (opt.startsWith('*') || opt.endsWith('*')) {
          starIndex = idx;
          return opt.replace(/\*/g, '').trim();
        }
        return opt;
      });

      objectiveQuestions.push({
        text: questionText,
        type: 'mcq',
        options: cleanedOptions,
        correctIndex:
          starIndex !== -1 ? starIndex : resolveCorrectOptionIndex(correctRaw, cleanedOptions),
        points: points || 1,
        reference: 'بنك أسئلة المعلم',
        topic: 'عام'
      });
    } else {
      essayQuestions.push({
        text: questionText,
        points: points || 2,
        modelAnswer: correctRaw || 'راجع الإجابة النموذجية في مذكرة المادة.'
      });
    }
  }

  return summarizeBank(objectiveQuestions, essayQuestions);
}

function summarizeBank(
  objectiveQuestions: BankObjectiveQuestion[],
  essayQuestions: BankEssayQuestion[]
): ParsedQuestionBank {
  const mcqCount = objectiveQuestions.filter((q) => q.type === 'mcq').length;
  const tfCount = objectiveQuestions.filter((q) => q.type === 'tf').length;
  const essayCount = essayQuestions.length;
  const totalCount = mcqCount + tfCount + essayCount;

  if (totalCount === 0) {
    throw new Error(
      'لم يتم العثور على أسئلة بالصيغة المطلوبة داخل الملف. يمكنك تحميل نموذج Excel أو Word الجاهز لمعرفة التنسيق الصحيح.'
    );
  }

  return {
    objectiveQuestions,
    essayQuestions,
    totalCount,
    mcqCount,
    tfCount,
    essayCount
  };
}

export async function parseTeacherQuestionBankFile(
  file: File
): Promise<ParsedQuestionBank> {
  const lowerName = file.name.toLowerCase();
  if (
    lowerName.endsWith('.xlsx') ||
    lowerName.endsWith('.xls') ||
    lowerName.endsWith('.csv')
  ) {
    const buffer = await file.arrayBuffer();
    return parseExcelQuestionBank(buffer);
  }

  const { text } = await parseEducationalFile(file, 100);
  return parseTextQuestionBank(text);
}

export function selectQuestionsFromBank(
  bank: ParsedQuestionBank,
  requestedCount: number,
  preset: string,
  customConfig: { mcqPct: number; tfPct: number; essayPct: number }
) {
  const totalToPick = Math.min(requestedCount, bank.totalCount);

  let mcqRatio = 0.5;
  let tfRatio = 0.2;
  let essayRatio = 0.3;

  if (preset === 'quick_quiz') {
    mcqRatio = 1;
    tfRatio = 0;
    essayRatio = 0;
  } else if (preset === 'auto_grade') {
    mcqRatio = 0.7;
    tfRatio = 0.3;
    essayRatio = 0;
  } else if (preset === 'top_students') {
    mcqRatio = 0.6;
    tfRatio = 0;
    essayRatio = 0.4;
  } else if (preset === 'custom') {
    mcqRatio = customConfig.mcqPct / 100;
    tfRatio = customConfig.tfPct / 100;
    essayRatio = customConfig.essayPct / 100;
  }

  const mcqPool = shuffleArray(
    bank.objectiveQuestions.filter((q) => q.type === 'mcq')
  );
  const tfPool = shuffleArray(
    bank.objectiveQuestions.filter((q) => q.type === 'tf')
  );
  const essayPool = shuffleArray(bank.essayQuestions);

  let targetMcq = Math.min(mcqPool.length, Math.round(totalToPick * mcqRatio));
  let targetTf = Math.min(tfPool.length, Math.round(totalToPick * tfRatio));
  let targetEssay = Math.min(
    essayPool.length,
    Math.max(0, totalToPick - targetMcq - targetTf)
  );

  // تعويض أي نقص من الأنواع الأخرى المتاحة في بنك المعلم للوصول للعدد المطلوب
  let currentTotal = targetMcq + targetTf + targetEssay;
  while (currentTotal < totalToPick) {
    if (targetMcq < mcqPool.length) {
      targetMcq++;
    } else if (targetTf < tfPool.length) {
      targetTf++;
    } else if (targetEssay < essayPool.length) {
      targetEssay++;
    } else {
      break;
    }
    currentTotal = targetMcq + targetTf + targetEssay;
  }

  const selectedObjective = [
    ...mcqPool.slice(0, targetMcq),
    ...tfPool.slice(0, targetTf)
  ];
  const selectedEssay = essayPool.slice(0, targetEssay);

  return {
    objectiveQuestions: selectedObjective,
    essayQuestions: selectedEssay
  };
}

export function downloadQuestionBankTemplateExcel(): void {
  const rows = [
    {
      'السؤال': 'ما وحدة قياس شدة التيار الكهربائي في النظام الدولي؟',
      'النوع': 'اختياري',
      'أ': 'الأمبير',
      'ب': 'الفولت',
      'ج': 'الأوم',
      'د': 'الواط',
      'الإجابة الصحيحة': 'أ',
      'الدرجة': 1,
      'الدرس': 'التيار الكهربائي'
    },
    {
      'السؤال': 'تزداد مقاومة الموصل الفلزي بارتفاع درجة حرارته.',
      'النوع': 'صح وخطأ',
      'أ': 'صواب',
      'ب': 'خطأ',
      'ج': '',
      'د': '',
      'الإجابة الصحيحة': 'صواب',
      'الدرجة': 1,
      'الدرس': 'المقاومة الكهربائية'
    },
    {
      'السؤال': 'علل: تُصنع أسلاك التوصيل الكهربائية غالباً من النحاس.',
      'النوع': 'مقالي',
      'أ': '',
      'ب': '',
      'ج': '',
      'د': '',
      'الإجابة الصحيحة': 'لأن مقاومته النوعية صغيرة وتوصيليته الكهربائية عالية.',
      'الدرجة': 2,
      'الدرس': 'المقاومة النوعية'
    }
  ];

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 42 },
    { wch: 12 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 8 },
    { wch: 20 }
  ];

  const wb = XLSX.utils.book_new();
  if (!wb.Workbook) wb.Workbook = {};
  wb.Workbook.Views = [{ RTL: true }];
  XLSX.utils.book_append_sheet(wb, ws, 'بنك الأسئلة');
  XLSX.writeFile(wb, 'نموذج_بنك_اسئلة_المعلم.xlsx');
}

export async function downloadQuestionBankTemplateDocx(): Promise<void> {
  const sampleLines = [
    '1- ما وحدة قياس شدة التيار الكهربائي؟ [1 درجة]',
    '(أ) الأمبير   (ب) الفولت   (ج) الأوم   (د) الواط',
    '[الإجابة: أ]',
    '',
    '2- تزداد مقاومة الموصل الفلزي بارتفاع درجة حرارته. (صواب / خطأ) [1 درجة]',
    '[الإجابة: صواب]',
    '',
    '3- علل: تُصنع أسلاك التوصيل الكهربائية غالباً من النحاس. [2 درجة]',
    '[الإجابة النموذجية: لأن مقاومته النوعية صغيرة وتوصيليته الكهربائية عالية.]'
  ];

  const doc = new Document({
    sections: [
      {
        children: sampleLines.map(
          (line) =>
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              bidirectional: true,
              spacing: { after: 100 },
              children: [
                new TextRun({
                  text: line,
                  font: 'Cairo',
                  size: 24,
                  rightToLeft: true
                })
              ]
            })
        )
      }
    ]
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'نموذج_بنك_اسئلة_المعلم.docx';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}