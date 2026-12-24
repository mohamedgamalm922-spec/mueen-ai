export function cleanLessonText(
    rawText: string,
    options?: { maxChars?: number }
  ): string {
    const maxChars = options?.maxChars ?? 18000;
    if (!rawText) return '';
  
    // 1. تقسيم الأسطر وحذف الفارغ وأرقام الصفحات المنفصلة
    const rawLines = rawText
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((l) => l.replace(/\s+/g, ' ').trim())
      .filter((l) => l.length > 0)
      .filter((l) => {
        // حذف أرقام الصفحات مثل: "12" أو "- 12 -" أو "صفحة 12" أو "Page 12"
        if (/^[-–—]?\s*\d+\s*[-–—]?$/.test(l)) return false;
        if (/^(صفحة|ص|page)\s*\d+(\s*(من|of)\s*\d+)?$/i.test(l)) return false;
        return true;
      });
  
    // 2. كشف وحذف الهيدر والفوتر المتكرر (الأسطر القصيرة اللي بتتكرر 3 مرات أو أكتر)
    const freq = new Map<string, number>();
    for (const line of rawLines) {
      if (line.length <= 80) {
        freq.set(line, (freq.get(line) || 0) + 1);
      }
    }
  
    const cleanedLines = rawLines.filter((line) => {
      if (line.length <= 80 && (freq.get(line) || 0) >= 3) return false;
      return true;
    });
  
    // 3. تجميع النص وتقليص الفراغات
    return cleanedLines
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .slice(0, maxChars);
  }
  
  /** لاختيار صفحات محددة فقط من نص مقسّم بصفحات (مثال: من صفحة 5 إلى 8) */
  export function pickPageRange(
    pages: string[],
    fromPage: number,
    toPage: number
  ): string {
    const start = Math.max(0, fromPage - 1);
    const end = Math.min(pages.length, toPage);
    return cleanLessonText(pages.slice(start, end).join('\n'));
  }