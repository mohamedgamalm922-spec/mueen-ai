// ============================================================================
// MU'EEN CLIENT PROTECTION & STORAGE UTILITIES
// 1. Free-Tier Device Lock | 2. Canvas Logo Compression | 3. JSON Backup/Restore
// ============================================================================

const DEVICE_TRIAL_LOCK_KEY = 'mueen_device_free_trial_claimed_v1';

/**
 * ١. التحقق مما إذا كان هذا المتصفح/الجهاز قد استهلك التجربة المجانية مسبقاً
 */
export function hasDeviceClaimedFreeTrial(): boolean {
  try {
    return localStorage.getItem(DEVICE_TRIAL_LOCK_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * تسجيل أن هذا الجهاز استهلك الباقة المجانية (يُستدعى فور إنشاء أول حساب مجاني)
 */
export function markDeviceFreeTrialClaimed(email?: string): void {
  try {
    localStorage.setItem(DEVICE_TRIAL_LOCK_KEY, 'true');
    if (email) {
      localStorage.setItem(`${DEVICE_TRIAL_LOCK_KEY}_owner`, email.trim().toLowerCase());
    }
  } catch {}
}

/**
 * ٢. ضغط صورة اللوجو تلقائياً عبر Canvas لتقليل الحجم من ميجابايت إلى ~25 كيلوبايت
 */
export function compressLogoImage(
  file: File,
  maxDimension = 250,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;

        // الحفاظ على نسبة الطول إلى العرض دون تشويه اللوجو
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('تعذر تهيئة Canvas لضغط الصورة'));
          return;
        }

        // خلفية بيضاء ناعمة في حال كان اللوجو PNG شفاف وتم تحويله إلى JPEG
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // استخدام WebP إن دعمه المتصفح وإلا JPEG
        const compressedDataUrl = canvas.toDataURL('image/webp', quality);
        resolve(compressedDataUrl);
      };
      img.onerror = () => reject(new Error('ملف الصورة غير صالح'));
      img.src = String(event.target?.result || '');
    };
    reader.onerror = () => reject(new Error('فشل قراءة ملف الصورة'));
    reader.readAsDataURL(file);
  });
}

/**
 * ٣. تصدير نسخة احتياطية كاملة (حساب المعلم + الامتحانات + درجات الطلاب) كملف JSON
 */
export function exportBackupJson(teacherEmail: string): void {
  const backupData: Record<string, any> = {
    app: 'Mueen_Backup',
    exportedAt: new Date().toISOString(),
    teacherEmail,
    storage: {},
  };

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key !== DEVICE_TRIAL_LOCK_KEY) {
      backupData.storage[key] = localStorage.getItem(key);
    }
  }

  const blob = new Blob([JSON.stringify(backupData, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateTag = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `Mueen_Backup_${dateTag}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * ٤. استعادة النسخة الاحتياطية من ملف JSON على أي جهاز آخر
 */
export function importBackupJson(file: File): Promise<void> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(String(e.target?.result || '{}'));
        if (parsed?.app !== 'Mueen_Backup' || typeof parsed.storage !== 'object') {
          reject(new Error('ملف النسخة الاحتياطية غير صالح أو تالف.'));
          return;
        }

        Object.entries(parsed.storage).forEach(([key, value]) => {
          if (typeof value === 'string') {
            localStorage.setItem(key, value);
          }
        });

        resolve();
      } catch {
        reject(new Error('تعذر قراءة ملف النسخة الاحتياطية.'));
      }
    };
    reader.onerror = () => reject(new Error('فشل فتح الملف.'));
    reader.readAsText(file);
  });
}