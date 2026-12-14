import * as pdfjsLib from 'pdfjs-dist';
import JSZip from 'jszip';

// ربط محرك قراءة PDF
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

/**
 * قراءة ملف PDF أو Word أو نصي واستخراج المحتوى بدقة مع أرقام الصفحات
 */
export async function parseEducationalFile(
  file: File,
  maxAllowedPages: number
): Promise<{ text: string; pageCount: number }> {
  const name = file.name.toLowerCase();

  // 1. الملفات النصية
  if (name.endsWith('.txt') || name.endsWith('.md')) {
    const text = (await file.text()).trim();
    if (text.length < 30) {
      throw new Error('الملف النصي قصير جداً أو فارغ.');
    }
    return { text: text.slice(0, 26000), pageCount: 1 };
  }

  const buffer = await file.arrayBuffer();

  // 2. ملفات PDF
  if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    const totalPages = pdf.numPages;

    if (totalPages > maxAllowedPages) {
      throw new Error(
        `عدد صفحات الملف (${totalPages} صفحة) يتجاوز الحد المسموح لباقتك (${maxAllowedPages} صفحة).`
      );
    }

    const pagesText: string[] = [];
    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      const pageStr = textContent.items
        .map((item: any) => item.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

      if (pageStr) {
        pagesText.push(`[صفحة ${pageNum}]: ${pageStr}`);
      }
    }

    const fullText = pagesText.join('\n\n').trim();
    if (fullText.length < 30) {
      throw new Error(
        'هذا الملف عبارة عن صور ممسوحة ضوئياً (Scan) ولا يحتوي على نص قابل للقراءة.'
      );
    }

    return { text: fullText.slice(0, 26000), pageCount: totalPages };
  }

  // 3. ملفات Word (.docx)
  if (name.endsWith('.docx')) {
    const zip = await JSZip.loadAsync(buffer);
    const docXmlFile = zip.file('word/document.xml');
    if (!docXmlFile) {
      throw new Error('ملف Word تالف أو غير مدعوم.');
    }

    const xmlText = await docXmlFile.async('text');
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
    const paragraphs = Array.from(xmlDoc.getElementsByTagName('w:p'));

    const lines = paragraphs
      .map((p) =>
        Array.from(p.getElementsByTagName('w:t'))
          .map((t) => t.textContent || '')
          .join('')
      )
      .filter((line) => line.trim().length > 0);

    const fullText = lines.join('\n').trim();
    if (fullText.length < 30) {
      throw new Error('ملف Word فارغ أو لا يحتوي على نص كافٍ.');
    }

    return { text: fullText.slice(0, 26000), pageCount: 1 };
  }

  throw new Error('صيغة الملف غير مدعومة. يرجى رفع ملف PDF أو Word (.docx) أو TXT.');
}

/**
 * ضغط وتصغير صورة شعار المدرس أو السنتر قبل حفظها في قاعدة البيانات
 */
export function compressLogoImage(
  file: File,
  maxWidth = 250,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, maxWidth / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('فشل معالجة الصورة'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/webp', quality));
      };
      img.onerror = () => reject(new Error('ملف الصورة غير صالح'));
      img.src = event.target?.result as string;
    };
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
    reader.readAsDataURL(file);
  });
}