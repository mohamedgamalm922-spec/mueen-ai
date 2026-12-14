import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import JSZip from 'jszip';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/**
 * فحص جودة النص المستخرج للتأكد من أنه يحتوي على كلمات حقيقية
 * وليس أرقام رموز خطوط (Glyph IDs) أو نصاً فارغاً من ملف مصوّر (Scan)
 */
export function validateExtractedText(rawText: string): { valid: boolean; reason?: string } {
  const cleaned = rawText.replace(/\s+/g, ' ').trim();
  if (cleaned.length < 40) {
    return {
      valid: false,
      reason: 'لم يتم العثور على نص قابل للقراءة في هذا الملف (يبدو أنه ملف مصوّر Scan أو صور فقط).'
    };
  }

  // استخراج الكلمات التي تحتوي على حروف عربية أو إنجليزية حقيقية (3 حروف فأكثر)
  const realWords = cleaned.match(/[\u0621-\u064Aa-zA-Z]{3,}/g) || [];
  const digitsOnlyTokens = cleaned.match(/\b\d{2,}\b/g) || [];

  // إذا كانت الأرقام أكثر من الكلمات الحقيقية أو عدد الكلمات الحقيقية قليل جداً
  if (realWords.length < 15 || digitsOnlyTokens.length > realWords.length) {
    return {
      valid: false,
      reason:
        'تنبيه: ترميز الخطوط العربية في ملف الـ PDF هذا غير قياسي (يُستخرج كأرقام رموز بدلاً من كلمات). لحل ذلك: افتح الملف في Word واحفظه بصيغة (.docx) ثم ارفعه هنا، أو انسخ النص والصقه في تبويب "لصق نص الدرس".'
    };
  }

  return { valid: true };
}

export async function parseEducationalFile(
  file: File,
  maxPdfPages: number
): Promise<{ text: string; pageCount: number }> {
  const name = file.name.toLowerCase();

  if (name.endsWith('.txt')) {
    const text = await file.text();
    const check = validateExtractedText(text);
    if (!check.valid) throw new Error(check.reason);
    return { text: text.trim(), pageCount: 1 };
  }

  if (name.endsWith('.docx')) {
    const arrayBuffer = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(arrayBuffer);
    const docXml = await zip.file('word/document.xml')?.async('string');
    if (!docXml) {
      throw new Error('تعذر قراءة محتوى ملف Word. تأكد أن الملف غير تالف.');
    }
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(docXml, 'application/xml');
    const paragraphs = Array.from(xmlDoc.getElementsByTagName('w:p'));
    const extracted = paragraphs
      .map((p) =>
        Array.from(p.getElementsByTagName('w:t'))
          .map((t) => t.textContent || '')
          .join('')
      )
      .filter((line) => line.trim().length > 0)
      .join('\n');

    const check = validateExtractedText(extracted);
    if (!check.valid) throw new Error(check.reason);
    return { text: extracted.trim(), pageCount: 1 };
  }

  if (name.endsWith('.pdf')) {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const totalPages = pdf.numPages;

    if (totalPages > maxPdfPages) {
      throw new Error(
        `عدد صفحات الملف (${totalPages} صفحة) يتجاوز الحد المسموح لباقتك (${maxPdfPages} صفحة).`
      );
    }

    const pagesText: string[] = [];
    for (let i = 1; i <= totalPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const pageStrings = content.items
        .map((item: any) => ('str' in item ? item.str : ''))
        .join(' ');
      if (pageStrings.trim()) {
        pagesText.push(`[صفحة ${i}]\n${pageStrings.trim()}`);
      }
    }

    const fullText = pagesText.join('\n\n');
    const check = validateExtractedText(fullText);
    if (!check.valid) {
      throw new Error(check.reason);
    }

    return { text: fullText, pageCount: totalPages };
  }

  throw new Error('صيغة الملف غير مدعومة. يرجى رفع ملف PDF أو Word (.docx) أو ملف نصي (.txt).');
}

export async function compressLogoImage(
  file: File,
  maxSize = 250,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas error'));
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/png', quality));
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}