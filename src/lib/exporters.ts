import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
  VerticalAlign,
  ImageRun,
  TableLayoutType
} from 'docx';
import * as XLSX from 'xlsx';
import { Exam, ExamVariant, Submission, TeacherProfile } from '../types';

function sanitizeXmlText(val: unknown): string {
  return String(val ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .trim();
}

function parseDataUrlImage(
  dataUrl?: string
): { bytes: Uint8Array; type: 'png' | 'jpg' } | null {
  try {
    if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;
    const [header, base64] = dataUrl.split(',');
    if (!header || !base64) return null;

    let type: 'png' | 'jpg' | null = null;
    if (header.includes('image/png')) type = 'png';
    else if (header.includes('image/jpeg') || header.includes('image/jpg')) type = 'jpg';
    else return null; // تجاهل صيغ SVG أو WebP غير المدعومة مباشرة في Word

    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.length > 0 ? { bytes, type } : null;
  } catch {
    return null;
  }
}

function buildBidiTextRuns(
  rawText: unknown,
  styleOpts: { bold?: boolean; size?: number; color?: string } = {}
): TextRun[] {
  const text = sanitizeXmlText(rawText);
  if (!text) return [new TextRun({ text: '' })];

  const ltrSegmentRegex =
    /([A-Za-z][A-Za-z0-9²³./=*+\-^_()\s]*[A-Za-z0-9²³)]|[A-Za-z]{2,}|\b\d+(?:\.\d+)?\s*[A-Za-z²³./]+\b)/g;
  const parts = text.split(ltrSegmentRegex).filter(Boolean);

  return parts.map((segment) => {
    const isLatin = /[A-Za-z]/.test(segment) && !/[\u0600-\u06FF]/.test(segment);
    return new TextRun({
      text: segment,
      bold: styleOpts.bold || false,
      size: styleOpts.size || 22,
      color: styleOpts.color || '0F172A',
      font: isLatin ? 'Calibri' : 'Cairo',
      rightToLeft: !isLatin
    });
  });
}

export async function exportExamToDocx(
  exam: Exam,
  variant: ExamVariant,
  profile: Partial<TeacherProfile>,
  includeAnswerKey = false
): Promise<void> {
  const blueBorder = { style: BorderStyle.SINGLE, size: 12, color: '1E3A8A' };
  const subtleBorder = { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' };
  const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const logoImage = parseDataUrlImage(profile.logoUrl);
  const modelLetter = sanitizeXmlText(
    (variant as any).modelLetter || variant.variantLetter || 'أ'
  );

  // تحديد عناوين الأقسام ديناميكياً بناءً على أنواع الأسئلة الموجودة في النموذج
  const objectiveList = Array.isArray(variant.objectiveQuestions) ? variant.objectiveQuestions : [];
  const essayList = Array.isArray(variant.essayQuestions) ? variant.essayQuestions : [];
  const hasObjective = objectiveList.length > 0;
  const hasEssay = essayList.length > 0;

  const hasMcq = objectiveList.some(
    (q: any) => q.type !== 'tf' && Array.isArray(q.options) && q.options.length > 2
  );
  const hasTf = objectiveList.some(
    (q: any) => q.type === 'tf' || (Array.isArray(q.options) && q.options.length === 2)
  );

  const objectiveSectionTitle =
    hasMcq && hasTf
      ? 'القسم الأول: الأسئلة الموضوعية (اختر الإجابة الصحيحة / صح أم خطأ)'
      : hasTf
      ? 'القسم الأول: الأسئلة الموضوعية (ضع علامة صح أو خطأ)'
      : 'القسم الأول: الأسئلة الموضوعية (اختر الإجابة الصحيحة)';

  const essaySectionTitle = hasObjective
    ? 'القسم الثاني: الأسئلة المقالية'
    : 'القسم الأول: الأسئلة المقالية';

  const headerTable = new Table({
    width: { size: 10466, type: WidthType.DXA },
    columnWidths: [7266, 3200],
    layout: TableLayoutType.FIXED,
    visuallyRightToLeft: true,
    borders: {
      top: blueBorder,
      bottom: blueBorder,
      left: blueBorder,
      right: blueBorder,
      insideHorizontal: subtleBorder,
      insideVertical: subtleBorder
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 7266, type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 140, bottom: 140, left: 180, right: 180 },
            borders: { top: noBorder, bottom: subtleBorder, left: subtleBorder, right: noBorder },
            children: [
              ...(profile.centerName
                ? [
                    new Paragraph({
                      alignment: AlignmentType.RIGHT,
                      bidirectional: true,
                      spacing: { after: 40 },
                      children: buildBidiTextRuns(profile.centerName, {
                        bold: true,
                        size: 22,
                        color: '475569'
                      })
                    })
                  ]
                : []),
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                bidirectional: true,
                spacing: { after: 60 },
                children: buildBidiTextRuns(
                  `${profile.title || 'أستاذ'} / ${profile.fullName || 'المعلم'}`,
                  { bold: true, size: 30, color: '1E3A8A' }
                )
              }),
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                bidirectional: true,
                children: buildBidiTextRuns(
                  `المادة: ${profile.subject || 'المادة الدراسية'}${
                    profile.phone ? `   |   هاتف: ${profile.phone}` : ''
                  }`,
                  { bold: true, size: 22, color: '1E293B' }
                )
              })
            ]
          }),
          new TableCell({
            width: { size: 3200, type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 140, bottom: 140, left: 140, right: 140 },
            borders: { top: noBorder, bottom: subtleBorder, left: noBorder, right: subtleBorder },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                bidirectional: true,
                spacing: { after: 60 },
                children: [
                  new TextRun({
                    text: `نموذج (${modelLetter})`,
                    bold: true,
                    size: 26,
                    color: '1E3A8A',
                    font: 'Cairo',
                    rightToLeft: true
                  })
                ]
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                bidirectional: true,
                children: buildBidiTextRuns(exam.gradeLevel || '', {
                  bold: true,
                  size: 20,
                  color: '0F172A'
                })
              }),
              ...(logoImage
                ? [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 80 },
                      children: [
                        new ImageRun({
                          data: logoImage.bytes,
                          transformation: { width: 52, height: 52 },
                          type: logoImage.type
                        })
                      ]
                    })
                  ]
                : [])
            ]
          })
        ]
      }),
      new TableRow({
        children: [
          new TableCell({
            width: { size: 7266, type: WidthType.DXA },
            margins: { top: 100, bottom: 100, left: 180, right: 180 },
            borders: { top: subtleBorder, bottom: noBorder, left: subtleBorder, right: noBorder },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                bidirectional: true,
                children: [
                  new TextRun({
                    text: 'اسم الطالب: ........................................................................',
                    bold: true,
                    size: 22,
                    color: '0F172A',
                    font: 'Cairo',
                    rightToLeft: true
                  })
                ]
              })
            ]
          }),
          new TableCell({
            width: { size: 3200, type: WidthType.DXA },
            margins: { top: 100, bottom: 100, left: 140, right: 140 },
            borders: { top: subtleBorder, bottom: noBorder, left: noBorder, right: subtleBorder },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                bidirectional: true,
                children: [
                  new TextRun({
                    text: 'المجموعة: ...........................',
                    bold: true,
                    size: 22,
                    color: '0F172A',
                    font: 'Cairo',
                    rightToLeft: true
                  })
                ]
              })
            ]
          })
        ]
      })
    ]
  });

  const children: (Paragraph | Table)[] = [
    headerTable,
    new Paragraph({
      alignment: AlignmentType.CENTER,
      bidirectional: true,
      spacing: { before: 200, after: 180 },
      children: buildBidiTextRuns(`${exam.title} (${exam.gradeLevel})`, {
        bold: true,
        size: 28,
        color: '0F172A'
      })
    })
  ];

  if (hasObjective) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        bidirectional: true,
        spacing: { before: 160, after: 120 },
        children: [
          new TextRun({
            text: objectiveSectionTitle,
            bold: true,
            size: 24,
            color: '1E3A8A',
            font: 'Cairo',
            rightToLeft: true
          })
        ]
      })
    );

    objectiveList.forEach((q: any, qIdx: number) => {
      const safeOptions = Array.isArray(q.options) ? q.options : [];
      const correctOptText = sanitizeXmlText(safeOptions[q.correctIndex] ?? safeOptions[0] ?? '');
      const displayNum = q.displayNumber ?? qIdx + 1;

      children.push(
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          bidirectional: true,
          spacing: { before: 140, after: 60 },
          children: [
            new TextRun({
              text: `${displayNum}- `,
              bold: true,
              size: 22,
              color: '1E3A8A',
              font: 'Cairo',
              rightToLeft: true
            }),
            ...buildBidiTextRuns(q.text, { bold: true, size: 22, color: '0F172A' }),
            ...(includeAnswerKey
              ? [
                  new TextRun({
                    text: `   [الإجابة الصحيحة: ${correctOptText}]`,
                    bold: true,
                    color: '10B981',
                    size: 20,
                    font: 'Cairo',
                    rightToLeft: true
                  })
                ]
              : [])
          ]
        })
      );

      const optLabels = ['أ', 'ب', 'ج', 'د'];
      const choiceRuns: TextRun[] = [];
      safeOptions.forEach((opt: unknown, idx: number) => {
        const label = optLabels[idx] || String(idx + 1);
        choiceRuns.push(
          new TextRun({
            text: `(${label}) `,
            bold: true,
            size: 20,
            color: '1E3A8A',
            font: 'Cairo',
            rightToLeft: true
          }),
          ...buildBidiTextRuns(opt, { size: 20, color: '1E293B' }),
          new TextRun({ text: '      ', size: 20, font: 'Cairo', rightToLeft: true })
        );
      });

      if (choiceRuns.length > 0) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            bidirectional: true,
            spacing: { after: 90 },
            children: choiceRuns
          })
        );
      }
    });
  }

  if (hasEssay) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        bidirectional: true,
        spacing: { before: 240, after: 120 },
        children: [
          new TextRun({
            text: essaySectionTitle,
            bold: true,
            size: 24,
            color: '1E3A8A',
            font: 'Cairo',
            rightToLeft: true
          })
        ]
      })
    );

    essayList.forEach((eq: any, eIdx: number) => {
      const displayNum = eq.displayNumber ?? objectiveList.length + eIdx + 1;
      children.push(
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          bidirectional: true,
          spacing: { before: 140, after: 80 },
          children: [
            new TextRun({
              text: `${displayNum}- `,
              bold: true,
              size: 22,
              color: '1E3A8A',
              font: 'Cairo',
              rightToLeft: true
            }),
            ...buildBidiTextRuns(eq.text, { bold: true, size: 22, color: '0F172A' }),
            new TextRun({
              text: `      [     / ${eq.points ?? 2} ]`,
              bold: true,
              color: '1E3A8A',
              size: 22,
              font: 'Cairo',
              rightToLeft: true
            })
          ]
        })
      );

      if (includeAnswerKey && eq.modelAnswer) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            bidirectional: true,
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: `الإجابة النموذجية: ${sanitizeXmlText(eq.modelAnswer)}`,
                bold: true,
                color: '065F46',
                size: 20,
                font: 'Cairo',
                rightToLeft: true
              })
            ]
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
            margin: { top: 720, right: 720, bottom: 720, left: 720 }
          }
        },
        children
      }
    ]
  });

  const docxBlob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(docxBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${includeAnswerKey ? 'نموذج_اجابة_' : ''}${sanitizeXmlText(exam.title).replace(
    /\s+/g,
    '_'
  )}_نموذج_${modelLetter}.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function exportSubmissionsToExcel(exam: Exam, submissions: Submission[]): void {
  const rows = submissions.map((s, idx) => ({
    'م': idx + 1,
    'اسم الطالب': s.studentName,
    'رقم هاتف ولي الأمر': s.parentPhone || 'غير مسجل',
    'النموذج': `نموذج ${s.modelLetter}`,
    'درجة الموضوعي': `${s.objectiveScore} / ${s.maxObjectiveScore}`,
    'درجة المقالي': `${s.essayScore} / ${s.maxEssayScore}`,
    'المجموع الكلي': s.objectiveScore + s.essayScore,
    'الدرجة النهائية من': s.maxObjectiveScore + s.maxEssayScore,
    'نقاط الضعف والدروس للمراجعة': s.weakTopics?.length ? s.weakTopics.join('، ') : 'ممتاز - لا يوجد',
    'وقت الرصد': s.submittedAt
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 26 },
    { wch: 18 },
    { wch: 12 },
    { wch: 15 },
    { wch: 14 },
    { wch: 14 },
    { wch: 16 },
    { wch: 32 },
    { wch: 12 }
  ];

  const wb = XLSX.utils.book_new();
  if (!wb.Workbook) wb.Workbook = {};
  wb.Workbook.Views = [{ RTL: true }];
  XLSX.utils.book_append_sheet(wb, ws, 'كشف الدرجات');
  XLSX.writeFile(wb, `درجات_${exam.title.replace(/\s+/g, '_')}.xlsx`);
}
export interface ImportedStudentRecord {
  name: string;
  parentPhone: string;
}

function normalizeImportedPhone(raw: unknown): string {
  const str = String(raw ?? '')
    .trim()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));

  const digits = str.replace(/\D/g, '');
  if (!digits) return '';
  // Excel يحذف الصفر الأول من أرقام الموبايل المصرية أحياناً (1012345678 -> 01012345678)
  if (digits.startsWith('1') && digits.length === 10) return `0${digits}`;
  if (digits.startsWith('201') && digits.length === 12) return `0${digits.slice(2)}`;
  if (digits.startsWith('00201') && digits.length === 14) return `0${digits.slice(4)}`;
  return digits;
}

export async function parseStudentsFromExcel(file: File): Promise<ImportedStudentRecord[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];

  const worksheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    defval: ''
  });

  const seenNames = new Set<string>();
  const students: ImportedStudentRecord[] = [];

  for (const row of rawRows) {
    const entries = Object.entries(row);
    let foundName = '';
    let foundPhone = '';

    for (const [key, val] of entries) {
      const k = key.trim().toLowerCase();
      const v = String(val ?? '').trim();
      if (!v) continue;

      if (
        !foundName &&
        (k.includes('اسم') || k.includes('طالب') || k.includes('name') || k.includes('student'))
      ) {
        foundName = v;
      } else if (
        !foundPhone &&
        (k.includes('هاتف') ||
          k.includes('رقم') ||
          k.includes('ولي') ||
          k.includes('واتس') ||
          k.includes('موبايل') ||
          k.includes('تليفون') ||
          k.includes('phone') ||
          k.includes('mobile') ||
          k.includes('whatsapp'))
      ) {
        foundPhone = normalizeImportedPhone(v);
      }
    }

    // في حال كان الشيت بدون عناوين أعمدة واضحة، نأخذ أول عمود نصي كاسم وأول عمود أرقام كهاتف
    if (!foundName) {
      const values = Object.values(row)
        .map((v) => String(v ?? '').trim())
        .filter(Boolean);
      const textVal = values.find((v) => /[\u0600-\u06FFa-zA-Z]{2,}/.test(v));
      const phoneVal = values.find((v) => normalizeImportedPhone(v).length >= 10);
      if (textVal) foundName = textVal;
      if (!foundPhone && phoneVal) foundPhone = normalizeImportedPhone(phoneVal);
    }

    if (foundName && !seenNames.has(foundName)) {
      seenNames.add(foundName);
      students.push({
        name: foundName,
        parentPhone: foundPhone
      });
    }
  }

  return students;
}

export function downloadStudentsTemplateExcel(): void {
  const sampleRows = [
    { 'اسم الطالب': 'أحمد محمد محمود', 'رقم ولي الأمر': '01012345678' },
    { 'اسم الطالب': 'سارة إبراهيم علي', 'رقم ولي الأمر': '01123456789' },
    { 'اسم الطالب': 'يوسف خالد حسن', 'رقم ولي الأمر': '01234567890' }
  ];

  const ws = XLSX.utils.json_to_sheet(sampleRows);
  ws['!cols'] = [{ wch: 30 }, { wch: 20 }];

  const wb = XLSX.utils.book_new();
  if (!wb.Workbook) wb.Workbook = {};
  wb.Workbook.Views = [{ RTL: true }];
  XLSX.utils.book_append_sheet(wb, ws, 'قائمة الطلاب');
  XLSX.writeFile(wb, 'نموذج_قائمة_الطلاب.xlsx');
}