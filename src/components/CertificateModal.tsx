import React, { useState, useEffect, useCallback } from 'react';
import {
  Download,
  Phone,
  Printer,
  Send,
  Sparkles,
  X
} from 'lucide-react';

interface CertificateModalProps {
  studentName: string;
  parentPhone?: string;
  score: number;
  maxScore: number;
  examTitle: string;
  subject?: string;
  teacherName: string;
  teacherTitle?: string;
  centerName?: string;
  logoUrl?: string;
  dateStr?: string;
  onClose: () => void;
}

function normalizeDigits(str: string): string {
  return str
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

function formatEgyptWhatsApp(phone?: string): string {
  if (!phone) return '';
  const ascii = normalizeDigits(phone);
  const digits = ascii.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0020')) return digits.slice(2);
  if (digits.startsWith('20') && digits.length >= 12) return digits;
  if (digits.startsWith('01') && digits.length === 11) return `2${digits}`;
  if (digits.startsWith('1') && digits.length === 10) return `20${digits}`;
  return digits;
}

function stripTashkeel(text: string): string {
  return text.replace(/[\u064B-\u065F\u0670]/g, '');
}

function rtlText(text: string): string {
  return `\u200F${text}\u200F`;
}

function wrapArabicText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width <= maxWidth) {
      currentLine = testLine;
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// رسم الأوشحة الحريرية المنحنية والجواهر المرصعة في الأركان المتقابلة
function drawSilkRibbonAndJewel(
  ctx: CanvasRenderingContext2D,
  isBottomRight: boolean,
  W: number,
  H: number
) {
  ctx.save();
  if (isBottomRight) {
    ctx.translate(W, H);
    ctx.rotate(Math.PI);
  }

  // طبقة الحرير الأزرق الملكي الرئيسية
  const navyGrad = ctx.createLinearGradient(0, 0, 420, 320);
  navyGrad.addColorStop(0, '#0F235C');
  navyGrad.addColorStop(0.5, '#1E3A8A');
  navyGrad.addColorStop(1, '#102663');

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(490, 0);
  ctx.bezierCurveTo(370, 120, 210, 165, 0, 385);
  ctx.closePath();
  ctx.fillStyle = navyGrad;
  ctx.fill();

  // طية حريرية مضيئة لإعطاء عمق ثلاثي الأبعاد
  const foldGrad = ctx.createLinearGradient(0, 0, 340, 240);
  foldGrad.addColorStop(0, 'rgba(255,255,255,0.16)');
  foldGrad.addColorStop(0.5, 'rgba(255,255,255,0.02)');
  foldGrad.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = foldGrad;
  ctx.fill();

  // شريط الحرير الأخضر الزمردي السفلي
  const emeraldGrad = ctx.createLinearGradient(0, 240, 460, 0);
  emeraldGrad.addColorStop(0, '#064E3B');
  emeraldGrad.addColorStop(0.5, '#10B981');
  emeraldGrad.addColorStop(1, '#065F46');

  ctx.beginPath();
  ctx.moveTo(0, 385);
  ctx.bezierCurveTo(210, 165, 370, 120, 490, 0);
  ctx.lineTo(545, 0);
  ctx.bezierCurveTo(400, 155, 235, 205, 0, 445);
  ctx.closePath();
  ctx.fillStyle = emeraldGrad;
  ctx.fill();

  // شريط ذهبي فاصل بين الأزرق والأخضر
  const goldTrim = ctx.createLinearGradient(0, 0, 520, 420);
  goldTrim.addColorStop(0, '#FDE68A');
  goldTrim.addColorStop(0.5, '#D4AF37');
  goldTrim.addColorStop(1, '#926C15');

  ctx.strokeStyle = goldTrim;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, 385);
  ctx.bezierCurveTo(210, 165, 370, 120, 490, 0);
  ctx.stroke();

  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 445);
  ctx.bezierCurveTo(235, 205, 400, 155, 545, 0);
  ctx.stroke();

  // البروش الذهبي والجوهرة الكريمة
  const jx = 152;
  const jy = 188;
  ctx.save();
  ctx.translate(jx, jy);
  ctx.rotate(-0.62);

  // أوراق ذهبية مشعة حول الجوهرة
  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 6);
    const leafGrad = ctx.createLinearGradient(0, -108, 0, -56);
    leafGrad.addColorStop(0, '#FDE68A');
    leafGrad.addColorStop(0.5, '#D4AF37');
    leafGrad.addColorStop(1, '#8C6512');
    ctx.fillStyle = leafGrad;
    ctx.beginPath();
    ctx.moveTo(0, -60);
    ctx.quadraticCurveTo(18, -84, 0, -110);
    ctx.quadraticCurveTo(-18, -84, 0, -60);
    ctx.fill();
    ctx.restore();
  }

  // فصوص زمردية صغيرة جانبية
  [-1, 1].forEach((side) => {
    ctx.save();
    ctx.translate(side * 76, 0);
    ctx.rotate((side * Math.PI) / 4);
    ctx.fillStyle = isBottomRight ? '#1E3A8A' : '#059669';
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(14, 0);
    ctx.lineTo(0, 18);
    ctx.lineTo(-14, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });

  // الإطار الذهبي للجوهرة الرئيسية
  ctx.beginPath();
  ctx.ellipse(0, 0, 56, 72, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#D4AF37';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#FFFBEB';
  ctx.stroke();

  // الجوهرة الكريمة متعددة الأوجه (ياقوت أزرق في الأعلى وزمرد أخضر في الأسفل)
  const gemGrad = ctx.createRadialGradient(-14, -20, 6, 0, 0, 68);
  if (isBottomRight) {
    gemGrad.addColorStop(0, '#6EE7B7');
    gemGrad.addColorStop(0.45, '#059669');
    gemGrad.addColorStop(1, '#022C22');
  } else {
    gemGrad.addColorStop(0, '#93C5FD');
    gemGrad.addColorStop(0.45, '#1D4ED8');
    gemGrad.addColorStop(1, '#0F172A');
  }

  ctx.beginPath();
  ctx.ellipse(0, 0, 48, 64, 0, 0, Math.PI * 2);
  ctx.fillStyle = gemGrad;
  ctx.fill();

  // خطوط صقل الجوهرة (Facets)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 36, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * 26, Math.sin(ang) * 36);
    ctx.lineTo(Math.cos(ang) * 48, Math.sin(ang) * 64);
    ctx.stroke();
  }

  // لمعة ضوئية بيضاء على الجوهرة
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.ellipse(-16, -24, 9, 5, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

// رسم الزخرفة النباتية الذهبية في الركنين المتبقيين (أعلى اليمين وأسفل اليسار)
function drawFiligreeCorner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scaleX: number,
  scaleY: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scaleX, scaleY);

  const goldGrad = ctx.createLinearGradient(0, 0, 140, 140);
  goldGrad.addColorStop(0, '#B88924');
  goldGrad.addColorStop(0.5, '#E5C158');
  goldGrad.addColorStop(1, '#926C15');

  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 3.5;

  // أقواس أرابيسك متداخلة
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(65, 5, 110, 35, 145, 0);
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(5, 65, 35, 110, 0, 145);
  ctx.stroke();

  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(14, 14);
  ctx.quadraticCurveTo(75, 18, 95, 52);
  ctx.moveTo(14, 14);
  ctx.quadraticCurveTo(18, 75, 52, 95);
  ctx.stroke();

  // فص زمردي صغير في قلب الزخرفة
  ctx.save();
  ctx.translate(28, 28);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#059669';
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 2;
  ctx.fillRect(-9, -9, 18, 18);
  ctx.strokeRect(-9, -9, 18, 18);
  ctx.restore();

  // أوراق ذهبية رقيقة
  ctx.fillStyle = '#D4AF37';
  [
    { px: 68, py: 22, rot: 0.3 },
    { px: 22, py: 68, rot: 1.2 },
    { px: 108, py: 14, rot: 0.1 },
    { px: 14, py: 108, rot: 1.4 }
  ].forEach((leaf) => {
    ctx.save();
    ctx.translate(leaf.px, leaf.py);
    ctx.rotate(leaf.rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  ctx.restore();
}

// رسم الخرطوشة الملكية لعنوان "شهادة تقدير وتفوق"
function drawHeaderCartouche(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number
) {
  ctx.save();

  // تاج الجوهرة العلوي فوق اللافتة
  const crownY = cy - h / 2 - 22;
  ctx.fillStyle = '#D4AF37';
  ctx.beginPath();
  ctx.moveTo(cx - 130, cy - h / 2);
  ctx.quadraticCurveTo(cx - 75, crownY - 12, cx, crownY - 26);
  ctx.quadraticCurveTo(cx + 75, crownY - 12, cx + 130, cy - h / 2);
  ctx.closePath();
  ctx.fill();

  // جوهرة التاج الوسطى
  ctx.save();
  ctx.translate(cx, crownY - 4);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#059669';
  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 2.5;
  ctx.fillRect(-15, -15, 30, 30);
  ctx.strokeRect(-15, -15, 30, 30);
  ctx.restore();

  // جسم الخرطوشة ذات الأقواس الجانبية
  const halfW = w / 2;
  const halfH = h / 2;
  const drawCartouchePath = (inset: number) => {
    const hw = halfW - inset;
    const hh = halfH - inset;
    ctx.beginPath();
    ctx.moveTo(cx - hw + 28, cy - hh);
    ctx.lineTo(cx + hw - 28, cy - hh);
    ctx.quadraticCurveTo(cx + hw - 18, cy - hh + 18, cx + hw, cy - hh + 24);
    ctx.quadraticCurveTo(cx + hw + 22, cy, cx + hw, cy + hh - 24);
    ctx.quadraticCurveTo(cx + hw - 18, cy + hh - 18, cx + hw - 28, cy + hh);
    ctx.lineTo(cx - hw + 28, cy + hh);
    ctx.quadraticCurveTo(cx - hw + 18, cy + hh - 18, cx - hw, cy + hh - 24);
    ctx.quadraticCurveTo(cx - hw - 22, cy, cx - hw, cy - hh + 24);
    ctx.quadraticCurveTo(cx - hw + 18, cy - hh + 18, cx - hw + 28, cy - hh);
    ctx.closePath();
  };

  // ظل ناعم تحت اللافتة
  ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;

  const bannerGrad = ctx.createLinearGradient(cx - halfW, cy - halfH, cx + halfW, cy + halfH);
  bannerGrad.addColorStop(0, '#0F235C');
  bannerGrad.addColorStop(0.5, '#1E3A8A');
  bannerGrad.addColorStop(1, '#0F235C');

  drawCartouchePath(0);
  ctx.fillStyle = bannerGrad;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#D4AF37';
  ctx.stroke();

  drawCartouchePath(9);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#FDE68A';
  ctx.stroke();

  // معينات ذهبية على طرفي اللافتة
  [-1, 1].forEach((dir) => {
    ctx.save();
    ctx.translate(cx + dir * (halfW + 10), cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#059669';
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 2.5;
    ctx.fillRect(-9, -9, 18, 18);
    ctx.strokeRect(-9, -9, 18, 18);
    ctx.restore();
  });

  ctx.restore();
}

// رسم إطار اسم الطالب المزخرف بالأقواس الذهبية
function drawStudentNameFrame(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number
) {
  ctx.save();
  const hw = w / 2;
  const hh = h / 2;

  const buildPath = (inset: number) => {
    const xw = hw - inset;
    const xh = hh - inset;
    ctx.beginPath();
    ctx.moveTo(cx - xw + 24, cy - xh);
    ctx.lineTo(cx + xw - 24, cy - xh);
    ctx.quadraticCurveTo(cx + xw - 14, cy - xh + 14, cx + xw, cy - xh + 20);
    ctx.quadraticCurveTo(cx + xw + 18, cy, cx + xw, cy + xh - 20);
    ctx.quadraticCurveTo(cx + xw - 14, cy + xh - 14, cx + xw - 24, cy + xh);
    ctx.lineTo(cx - xw + 24, cy + xh);
    ctx.quadraticCurveTo(cx - xw + 14, cy + xh - 14, cx - xw, cy + xh - 20);
    ctx.quadraticCurveTo(cx - xw - 18, cy, cx - xw, cy - xh + 20);
    ctx.quadraticCurveTo(cx - xw + 14, cy - xh + 14, cx - xw + 24, cy - xh);
    ctx.closePath();
  };

  const fillGrad = ctx.createLinearGradient(cx - hw, cy, cx + hw, cy);
  fillGrad.addColorStop(0, 'rgba(212, 175, 55, 0.14)');
  fillGrad.addColorStop(0.5, 'rgba(255, 253, 247, 0.92)');
  fillGrad.addColorStop(1, 'rgba(212, 175, 55, 0.14)');

  buildPath(0);
  ctx.fillStyle = fillGrad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#B88924';
  ctx.stroke();

  buildPath(6);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#1E3A8A';
  ctx.stroke();

  // زخرفة الجانبين
  [-1, 1].forEach((dir) => {
    ctx.save();
    ctx.translate(cx + dir * (hw + 12), cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#1E3A8A';
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 2;
    ctx.fillRect(-8, -8, 16, 16);
    ctx.strokeRect(-8, -8, 16, 16);
    ctx.restore();
  });

  ctx.restore();
}

// رسم وسام التاج الذهبي في أسفل الشهادة
function drawBottomGoldMedal(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();

  // الشريطان المتدليان باللون الأخضر الزمردي بحواف ذهبية
  [-1, 1].forEach((dir) => {
    ctx.save();
    ctx.translate(cx + dir * 18, cy + 36);
    ctx.rotate(dir * 0.22);
    ctx.fillStyle = '#065F46';
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(14, 0);
    ctx.lineTo(14, 58);
    ctx.lineTo(0, 44);
    ctx.lineTo(-14, 58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });

  // الحواف المسننة للوسام الذهبي
  const teeth = 24;
  const outerR = 54;
  const innerR = 48;
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / teeth;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  const medalGrad = ctx.createLinearGradient(cx - 54, cy - 54, cx + 54, cy + 54);
  medalGrad.addColorStop(0, '#FDE68A');
  medalGrad.addColorStop(0.5, '#D4AF37');
  medalGrad.addColorStop(1, '#926C15');
  ctx.fillStyle = medalGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#78550B';
  ctx.stroke();

  // الدائرة الداخلية للوسام
  ctx.beginPath();
  ctx.arc(cx, cy, 40, 0, Math.PI * 2);
  ctx.fillStyle = '#FFF7D6';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#B88924';
  ctx.stroke();

  // رسم التاج الملكي داخل الوسام
  ctx.fillStyle = '#926C15';
  ctx.beginPath();
  ctx.moveTo(cx - 20, cy + 12);
  ctx.lineTo(cx - 24, cy - 8);
  ctx.lineTo(cx - 10, cy + 2);
  ctx.lineTo(cx, cy - 14);
  ctx.lineTo(cx + 10, cy + 2);
  ctx.lineTo(cx + 24, cy - 8);
  ctx.lineTo(cx + 20, cy + 12);
  ctx.closePath();
  ctx.fill();

  ctx.fillRect(cx - 20, cy + 15, 40, 4);

  ctx.restore();
}

export function CertificateModal({
  studentName,
  parentPhone,
  score,
  maxScore,
  examTitle,
  subject,
  teacherName,
  teacherTitle = 'أستاذ',
  centerName,
  logoUrl,
  dateStr,
  onClose
}: CertificateModalProps) {
  const [phoneInput, setPhoneInput] = useState(parentPhone || '');
  const [certDataUrl, setCertDataUrl] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  useEffect(() => {
    setPhoneInput(parentPhone || '');
  }, [parentPhone]);

  const formattedDate =
    dateStr ||
    new Date().toLocaleDateString('en-GB', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });

  const displayCenter = stripTashkeel(centerName || 'منصة معين التعليمية');
  const waPhone = formatEgyptWhatsApp(phoneInput);

  const renderCertificateCanvas = useCallback(async (): Promise<HTMLCanvasElement> => {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const W = 1400;
    const H = 990;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    canvas.dir = 'rtl';
    canvas.setAttribute('dir', 'rtl');

    const ctx = canvas.getContext('2d')!;
    ctx.direction = 'rtl';
    if ('letterSpacing' in ctx) {
      (ctx as any).letterSpacing = '0px';
    }

    const fontFamily = '"Cairo", "Tahoma", "Segoe UI", sans-serif';

    // 1. خلفية ورق البردي الكريمي الفاخر
    const bgGrad = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 860);
    bgGrad.addColorStop(0, '#FFFDF8');
    bgGrad.addColorStop(0.65, '#FAF3E3');
    bgGrad.addColorStop(1, '#EFE2C6');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. الإطار الذهبي المزدوج المحيط بالشهادة
    ctx.strokeStyle = '#B88924';
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, 32, 32, W - 64, H - 64, 14);
    ctx.stroke();

    ctx.strokeStyle = '#1E3A8A';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, 42, 42, W - 84, H - 84, 10);
    ctx.stroke();

    // 3. الزخارف النباتية الذهبية في الركن العلوي الأيمن والسفلي الأيسر
    drawFiligreeCorner(ctx, W - 36, 36, -1, 1);
    drawFiligreeCorner(ctx, 36, H - 36, 1, -1);

    // 4. الأوشحة الحريرية الملكية والجواهر في الركن العلوي الأيسر والسفلي الأيمن
    drawSilkRibbonAndJewel(ctx, false, W, H);
    drawSilkRibbonAndJewel(ctx, true, W, H);

    // 5. البسملة في أعلى اليمين
    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1E293B';
    ctx.font = `900 24px ${fontFamily}`;
    ctx.fillText(rtlText('بسم الله الرحمن الرحيم'), 1135, 105);

    ctx.strokeStyle = '#B88924';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(1015, 124);
    ctx.lineTo(1255, 124);
    ctx.stroke();

    ctx.save();
    ctx.translate(1135, 124);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#059669';
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
    ctx.restore();

    // 6. اسم المنصة وشعارها أعلى المنتصف
    const centerX = W / 2;
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';

    if (logoUrl) {
      try {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        await new Promise<void>((res, rej) => {
          img.onload = () => res();
          img.onerror = () => rej();
          img.src = logoUrl;
        });
        ctx.save();
        drawRoundedRect(ctx, centerX - 34, 54, 68, 68, 14);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#D4AF37';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.drawImage(img, centerX - 28, 60, 56, 56);
        ctx.restore();
      } catch {
        // تجاهل خطأ تحميل الشعار إن وجد
      }
    }

    ctx.fillStyle = '#1E3A8A';
    ctx.font = `900 22px ${fontFamily}`;
    ctx.fillText(rtlText(displayCenter), centerX, logoUrl ? 148 : 96);

    // 7. الخرطوشة الملكية الرئيسية: شهادة تقدير وتفوق
    const bannerY = 235;
    drawHeaderCartouche(ctx, centerX, bannerY, 640, 118);

    const titleGoldGrad = ctx.createLinearGradient(0, bannerY - 35, 0, bannerY + 35);
    titleGoldGrad.addColorStop(0, '#FFFBEB');
    titleGoldGrad.addColorStop(0.5, '#FDE68A');
    titleGoldGrad.addColorStop(1, '#D4AF37');

    ctx.fillStyle = titleGoldGrad;
    ctx.font = `900 46px ${fontFamily}`;
    ctx.fillText(rtlText('شهادة تقدير وتفوق'), centerX, bannerY + 15);

    // 8. سطر التقديم وخطوط الزينة الجانبية
    const introY = 365;
    ctx.strokeStyle = '#B88924';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(250, introY - 8);
    ctx.lineTo(410, introY - 8);
    ctx.moveTo(990, introY - 8);
    ctx.lineTo(1150, introY - 8);
    ctx.stroke();

    ctx.fillStyle = '#1E293B';
    ctx.font = `700 25px ${fontFamily}`;
    ctx.fillText(
      rtlText('تُمنح هذه الشهادة بكل فخر واعتزاز إلى الطالب/ة المتفوق/ة:'),
      centerX,
      introY
    );

    // 9. إطار اسم الطالب المزخرف
    const nameFrameY = 455;
    drawStudentNameFrame(ctx, centerX, nameFrameY, 760, 96);

    ctx.fillStyle = '#065F46';
    ctx.font = `900 44px ${fontFamily}`;
    ctx.fillText(rtlText(studentName), centerX, nameFrameY + 15);

    // 10. نص التفوق والدرجة النهائية واسم الامتحان
    const scoreBadge = `(${score} من ${maxScore})`;
    const cleanExam = stripTashkeel(examTitle);
    const cleanSubject = subject ? stripTashkeel(subject) : '';

    const detailLine1 = cleanSubject
      ? `وذلك لحصوله/ها على الدرجة النهائية ${scoreBadge} في ${cleanExam} - مادة ${cleanSubject}`
      : `وذلك لحصوله/ها على الدرجة النهائية ${scoreBadge} في ${cleanExam}`;

    ctx.fillStyle = '#0F172A';
    ctx.font = `700 23px ${fontFamily}`;
    const wrappedDetails = wrapArabicText(ctx, detailLine1, 900);
    wrappedDetails.forEach((line, i) => {
      ctx.fillText(rtlText(line), centerX, 568 + i * 36);
    });

    const wishY = 568 + wrappedDetails.length * 36 + 10;
    ctx.fillStyle = '#334155';
    ctx.font = `700 21px ${fontFamily}`;
    ctx.fillText(
      rtlText(`بإشراف ${teacherTitle} / ${teacherName} • متمنين له/ها دوام التوفيق والنجاح.`),
      centerX,
      wishY
    );

    // 11. خط فاصل ذهبي مزخرف قبل التذييل
    const divY = 710;
    ctx.strokeStyle = '#B88924';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(430, divY);
    ctx.lineTo(665, divY);
    ctx.moveTo(735, divY);
    ctx.lineTo(970, divY);
    ctx.stroke();

    ctx.save();
    ctx.translate(centerX, divY);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#D4AF37';
    ctx.fillRect(-7, -7, 14, 14);
    ctx.restore();

    // 12. التذييل: التاريخ (يمين) + وسام التاج الذهبي (وسط) + التوقيع (يسار)
    const footerLineY = 795;

    // التاريخ على اليمين
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(860, footerLineY);
    ctx.lineTo(1110, footerLineY);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 20px ${fontFamily}`;
    ctx.fillText(rtlText(formattedDate), 985, footerLineY - 12);

    ctx.fillStyle = '#1E3A8A';
    ctx.font = `900 21px ${fontFamily}`;
    ctx.fillText(rtlText('التاريخ'), 985, footerLineY + 34);

    // وسام التاج الذهبي في المنتصف
    drawBottomGoldMedal(ctx, centerX, 800);

    // التوقيع على اليسار
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(290, footerLineY);
    ctx.lineTo(540, footerLineY);
    ctx.stroke();

    ctx.fillStyle = '#065F46';
    ctx.font = `900 20px ${fontFamily}`;
    ctx.fillText(rtlText(`${teacherTitle} / ${teacherName}`), 415, footerLineY - 12);

    ctx.fillStyle = '#1E3A8A';
    ctx.font = `900 21px ${fontFamily}`;
    ctx.fillText(rtlText('توقيع المعلم'), 415, footerLineY + 34);

    return canvas;
  }, [
    studentName,
    score,
    maxScore,
    examTitle,
    subject,
    teacherName,
    teacherTitle,
    displayCenter,
    logoUrl,
    formattedDate
  ]);

  useEffect(() => {
    let active = true;
    renderCertificateCanvas().then((canvas) => {
      if (active) {
        setCertDataUrl(canvas.toDataURL('image/png'));
      }
    });
    return () => {
      active = false;
    };
  }, [renderCertificateCanvas]);

  const downloadDataUrl = (dataUrl: string, fileName: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadImage = async () => {
    setStatusNotice(null);
    const dataUrl = certDataUrl || (await renderCertificateCanvas()).toDataURL('image/png');
    const safeName = studentName.trim().replace(/\s+/g, '_');
    downloadDataUrl(dataUrl, `شهادة_تقدير_${safeName}.png`);
    setStatusNotice('تم حفظ صورة الشهادة في الاستوديو / التنزيلات بنجاح.');
  };

  const handleShareWhatsApp = async () => {
    setStatusNotice(null);

    if (!waPhone) {
      setStatusNotice('يرجى كتابة رقم هاتف ولي الأمر في الخانة أعلاه أولاً لفتح محادثته مباشرة.');
      return;
    }

    const dataUrl = certDataUrl || (await renderCertificateCanvas()).toDataURL('image/png');
    const safeName = studentName.trim().replace(/\s+/g, '_');

    downloadDataUrl(dataUrl, `شهادة_تقدير_${safeName}.png`);

    const messageText = `تهنئة من ${displayCenter} (${teacherTitle} / ${teacherName}) 🎉\nنبارك للطالب/ة المتفوق/ة: *${studentName}*\nلحصوله/ها على الدرجة النهائية (${score}/${maxScore}) في ${examTitle}.`;
    const waUrl = `https://api.whatsapp.com/send?phone=${waPhone}&text=${encodeURIComponent(
      messageText
    )}`;

    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isMobile) {
      setStatusNotice('تم حفظ الشهادة وجاري فتح محادثة ولي الأمر مباشرة — أرفق الصورة من المعرض واضغط إرسال.');
      window.location.href = waUrl;
    } else {
      setStatusNotice('تم تنزيل صورة الشهادة وفتح واتساب في تبويب جديد — اسحب الصورة أو أرفقها في المحادثة.');
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs overflow-y-auto p-3 sm:p-6"
      dir="rtl"
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@700;900&display=swap');

        @media print {
          body * {
            visibility: hidden !important;
          }
          #mueen-certificate-print-img,
          #mueen-certificate-print-img * {
            visibility: visible !important;
          }
          #mueen-certificate-print-img {
            position: fixed !important;
            inset: 0 !important;
            width: 100% !important;
            height: 100% !important;
            object-fit: contain !important;
            margin: 0 !important;
          }
          @page {
            size: A4 landscape;
            margin: 4mm;
          }
        }
      `}</style>

      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl shadow-2xl max-w-5xl w-full mx-auto overflow-hidden border border-slate-200 my-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 bg-slate-50 border-b border-slate-200 print:hidden">
          <div className="flex items-center gap-2 text-[#1E3A8A] font-black text-sm sm:text-base">
            <Sparkles className="w-5 h-5 text-amber-500" />
            <span>معاينة شهادة التقدير والتفوق</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5">
              <Phone className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
              <input
                type="tel"
                dir="ltr"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="رقم ولي الأمر (010...)"
                className="w-32 sm:w-36 text-xs font-bold text-slate-900 text-left focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-xs sm:text-sm shadow-sm transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>إرسال لواتساب ولي الأمر</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadImage}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-extrabold text-xs sm:text-sm transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>حفظ صورة</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-extrabold text-xs sm:text-sm shadow-sm transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة / PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="w-9 h-9 rounded-xl bg-white border border-slate-200 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {statusNotice && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-5 py-2.5 text-xs font-extrabold text-emerald-900 text-center print:hidden">
            {statusNotice}
          </div>
        )}

        <div className="p-3 sm:p-6 bg-slate-200/75 flex items-center justify-center">
          {certDataUrl ? (
            <img
              id="mueen-certificate-print-img"
              src={certDataUrl}
              alt={`شهادة تقدير ${studentName}`}
              className="w-full max-w-4xl h-auto rounded-xl shadow-xl border border-amber-300"
            />
          ) : (
            <div className="py-20 text-center text-sm font-extrabold text-[#1E3A8A]">
              جاري تجهيز الشهادة...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}