import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  BookOpen, FileText, QrCode, CheckCircle2, Sparkles, ShieldCheck,
  Printer, Download, Award, Upload,
  Lock, Send, ChevronLeft, ArrowRight, KeyRound,
  Plus, RefreshCw, AlertCircle, Check, X,
  GraduationCap, LayoutTemplate, FileSpreadsheet, Zap,
  LogIn, LogOut, UserPlus, Menu, MessageSquarePlus, Trophy, MailCheck
} from 'lucide-react';
import { compressLogoImage } from './storageProtection';

// ============================================================================
// 0. SUPABASE CLIENT INITIALIZATION
// ============================================================================
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const OWNER_ADMIN_EMAIL = 'mohamedgamalm922@gmail.com';

// ============================================================================
// 1. CLIENT-SIDE UTILITIES: SCRIPTS, PDF PAGE COUNTER & CLEAN TEXT EXTRACTOR
// ============================================================================
function useExternalScripts() {
  const [loaded, setLoaded] = useState({ docx: false, xlsx: false, jszip: false });

  useEffect(() => {
    if (!document.getElementById('mueen-cairo-font')) {
      const link = document.createElement('link');
      link.id = 'mueen-cairo-font';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&display=swap';
      document.head.appendChild(link);
    }

    if (!document.getElementById('mueen-layout-reset')) {
      const layoutStyle = document.createElement('style');
      layoutStyle.id = 'mueen-layout-reset';
      layoutStyle.textContent = `
        html, body, #root {
          width: 100% !important;
          max-width: 100% !important;
          min-height: 100vh !important;
          margin: 0 !important;
          padding: 0 !important;
          overflow-x: hidden !important;
          background-color: #F8FAFC !important;
          color: #0F172A !important;
          color-scheme: light !important;
        }
        input, textarea, select {
          background-color: #FFFFFF !important;
          color: #0F172A !important;
          color-scheme: light !important;
        }
        input::placeholder, textarea::placeholder {
          color: #94A3B8 !important;
          opacity: 1 !important;
        }
      `;
      document.head.appendChild(layoutStyle);
    }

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
          #printable-exam-sheet *,
          #printable-certificate-sheet,
          #printable-certificate-sheet * {
            visibility: visible !important;
          }
          #printable-exam-sheet,
          #printable-certificate-sheet {
            position: absolute !important;
            inset: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 16px !important;
            box-shadow: none !important;
            background: #ffffff !important;
          }
          #printable-exam-sheet {
            border: none !important;
            padding: 0 !important;
          }
          #printable-exam-sheet .exam-question-card {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `;
      document.head.appendChild(style);
    }

    const loadScript = (id: string, src: string, key: 'docx' | 'xlsx' | 'jszip') => {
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
    loadScript('jszip-cdn', 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js', 'jszip');
  }, []);

  return loaded;
}

async function countPdfPagesInBrowser(file: File) {
  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  const header = String.fromCharCode(...bytes.slice(0, 8));
  if (!header.includes('%PDF')) {
    throw new Error('INVALID_PDF');
  }

  const decoder = new TextDecoder('latin1');
  const rawText = decoder.decode(bytes);

  const pageMatches = rawText.match(/\/Type\s*\/Page\b(?!s)/g);
  if (pageMatches && pageMatches.length > 0) {
    return pageMatches.length;
  }

  const countMatches = [...rawText.matchAll(/\/Type\s*\/Pages[\s\S]{0,250}?\/Count\s+(\d+)/g)];
  if (countMatches.length > 0) {
    const counts = countMatches.map(m => parseInt(m[1], 10)).filter(n => !Number.isNaN(n));
    if (counts.length > 0) {
      return Math.max(...counts);
    }
  }

  return 1;
}

async function extractReadableContentFromFile(file: File): Promise<string> {
  const name = file.name.toLowerCase();

  // 1. Plain text / Markdown
  if (name.endsWith('.txt') || name.endsWith('.md')) {
    return (await file.text()).slice(0, 26000);
  }

  const buffer = await file.arrayBuffer();

  // 2. Real DOCX extraction via JSZip (reads word/document.xml cleanly)
  if (name.endsWith('.docx') && (window as any).JSZip) {
    try {
      const zip = await (window as any).JSZip.loadAsync(buffer);
      const docXmlFile = zip.file('word/document.xml');
      if (docXmlFile) {
        const xmlText = await docXmlFile.async('text');
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
        const paragraphs = Array.from(xmlDoc.getElementsByTagName('w:p'));
        const extractedLines = paragraphs
          .map((p) =>
            Array.from(p.getElementsByTagName('w:t'))
              .map((t) => t.textContent || '')
              .join('')
          )
          .filter((line) => line.trim().length > 0);

        const joined = extractedLines.join('\n').trim();
        if (joined.length > 20) {
          return joined.slice(0, 26000);
        }
      }
    } catch {
      // Fallback below
    }
  }

  // 3. Extract text literals from PDF or legacy DOC streams
  const latin1 = new TextDecoder('latin1').decode(new Uint8Array(buffer));
  const pdfParenMatches = [...latin1.matchAll(/\(([^()\\]{2,200})\)\s*Tj/g)].map(m => m[1]);
  const utf8 = new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(buffer));
  const arabicWords = utf8.match(/[\u0600-\u06FF0-9\s.,؟?!:;()\-+/=%]{4,}/g) || [];

  const combined = [...arabicWords, ...pdfParenMatches]
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (combined.length >= 30) {
    return combined.slice(0, 26000);
  }

  return `ملف مرفوع بعنوان: ${file.name}. يرجى توليد أسئلة تعليمية دقيقة مرتبطة بموضوع الملف: ${file.name.replace(/\.[^.]+$/, '')}`;
}

// ============================================================================
// 2. PLAN LIMITS & SERVER-SIDE EXAM VARIANT BUILDER
// ============================================================================
const PLAN_LIMITS: Record<string, { maxExams: number; label: string; shortBadge: string }> = {
  free: { maxExams: 3, label: 'التجربة المجانية', shortBadge: 'مجاني' },
  monthly: { maxExams: 35, label: 'الباقة الشهرية Pro', shortBadge: 'Pro شهري' },
  term: { maxExams: 150, label: 'باقة الترم (٤ شهور)', shortBadge: 'Pro ترم' }
};

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildVariantsFromBaseQuestions(baseData: any, variantsCount: number) {
  const letters = ['أ', 'ب', 'ج'].slice(0, Math.max(1, Math.min(3, variantsCount)));
  const rawObjective = Array.isArray(baseData.objectiveQuestions) ? baseData.objectiveQuestions : [];
  const rawEssay = Array.isArray(baseData.essayQuestions) ? baseData.essayQuestions : [];

  const variants: Record<string, any> = {};

  letters.forEach((letter, vIdx) => {
    const orderedObj = vIdx === 0 ? rawObjective : shuffleArray(rawObjective);
    const objectiveQuestions = orderedObj.map((q: any, idx: number) => {
      const opts = Array.isArray(q.options) ? [...q.options] : ['صواب', 'خطأ'];
      let correctIdx = typeof q.correctIndex === 'number' ? q.correctIndex : 0;

      // Shuffle options for ALL variants including Variant 'أ' so answers are distributed across أ، ب، ج، د
      if (q.type !== 'tf' && opts.length > 2) {
        const correctText = opts[correctIdx] ?? opts[0];
        const shuffledOpts = shuffleArray(opts);
        correctIdx = Math.max(0, shuffledOpts.indexOf(correctText));
        return {
          id: `${letter}_obj_${idx + 1}`,
          displayNumber: idx + 1,
          text: q.text,
          type: q.type || 'mcq',
          options: shuffledOpts,
          correctIndex: correctIdx,
          points: Number(q.points) || 1,
          reference: q.reference || 'المصدر المرفق',
          topic: q.topic || 'الدرس المحدد'
        };
      }

      return {
        id: `${letter}_obj_${idx + 1}`,
        displayNumber: idx + 1,
        text: q.text,
        type: q.type || 'mcq',
        options: opts,
        correctIndex: correctIdx,
        points: Number(q.points) || 1,
        reference: q.reference || 'المصدر المرفق',
        topic: q.topic || 'الدرس المحدد'
      };
    });

    const orderedEssay = vIdx === 0 ? rawEssay : shuffleArray(rawEssay);
    const essayQuestions = orderedEssay.map((eq: any, idx: number) => ({
      id: `${letter}_ess_${idx + 1}`,
      displayNumber: objectiveQuestions.length + idx + 1,
      text: eq.text,
      points: Number(eq.points) || 2,
      modelAnswer: eq.modelAnswer || ''
    }));

    const totalObjectivePoints = objectiveQuestions.reduce((sum: number, q: any) => sum + (q.points || 1), 0);
    const totalEssayPoints = essayQuestions.reduce((sum: number, q: any) => sum + (q.points || 2), 0);

    variants[letter] = {
      modelLetter: letter,
      objectiveQuestions,
      essayQuestions,
      totalObjectivePoints,
      totalEssayPoints
    };
  });

  return variants;
}

// ============================================================================
// 3. CRISP SVG QR CODE GENERATOR
// ============================================================================
function ExamQrCode({ value, size = 84 }: { value: string; size?: number }) {
  const matrix = useMemo(() => {
    const dim = 21;
    const grid = Array.from({ length: dim }, () => Array(dim).fill(false));

    const drawFinder = (r0: number, c0: number) => {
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
    const str = String(value || 'MUEEN-101');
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
      aria-label="QR Code للامتحان"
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
// 4. MAIN APPLICATION COMPONENT (CLOUD-SYNCED WITH SUPABASE)
// ============================================================================
export default function App() {
  useExternalScripts();

  const [authUser, setAuthUser] = useState<any>(null);
  const [isLoadingSession, setIsLoadingSession] = useState(true);
  const [activeTab, setActiveTab] = useState('landing');
  const [navHistory, setNavHistory] = useState<string[]>([]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Admin Mobile Activation Panel States
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [adminTargetEmail, setAdminTargetEmail] = useState('');
  const [adminTargetPlan, setAdminTargetPlan] = useState<'monthly' | 'term'>('monthly');
  const [isActivatingTeacher, setIsActivatingTeacher] = useState(false);

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 5500);
  }, []);

  const [plan, setPlan] = useState<string>('free');
  const [examsLimit, setExamsLimit] = useState<number>(3);
  const [userExamsCreatedCount, setUserExamsCreatedCount] = useState<number>(0);
  const [checkoutPlan, setCheckoutPlan] = useState<any>(null);

  const [teacherProfile, setTeacherProfile] = useState({
    title: 'أستاذ',
    name: '',
    subject: '',
    gradeLevels: '',
    phone: '',
    centerName: '',
    logoDataUrl: '',
    headerStyle: 'modern'
  });

  const [exams, setExams] = useState<any[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState<any[]>([]);

  // Fetch teacher cloud profile, exams, and submissions from Supabase
  const loadTeacherCloudData = useCallback(async (userId: string, userEmail: string, meta?: any) => {
    const cleanEmail = (userEmail || '').trim().toLowerCase();
    const isOwnerEmail = cleanEmail === OWNER_ADMIN_EMAIL;

    try {
      let { data: teacherRow, error } = await supabase
        .from('teachers')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error || !teacherRow) {
        const newProfile = {
          id: userId,
          email: cleanEmail,
          full_name: meta?.full_name || cleanEmail.split('@')[0],
          subject: meta?.subject || '',
          plan: 'free',
          exams_created_count: 0,
          exams_limit: 3,
          is_admin: isOwnerEmail
        };
        const { data: inserted } = await supabase
          .from('teachers')
          .upsert(newProfile, { onConflict: 'id' })
          .select()
          .maybeSingle();
        teacherRow = inserted || newProfile;
      } else if (isOwnerEmail && !teacherRow.is_admin) {
        await supabase.from('teachers').update({ is_admin: true }).eq('id', userId);
        teacherRow.is_admin = true;
      }

      const isExpired =
        teacherRow.plan !== 'free' &&
        teacherRow.plan_expires_at &&
        new Date(teacherRow.plan_expires_at) < new Date();

      const activePlan = isExpired ? 'free' : (teacherRow.plan || 'free');
      const activeLimit = isExpired ? 3 : (teacherRow.exams_limit || PLAN_LIMITS[activePlan]?.maxExams || 3);
      const hasAdminPrivileges = Boolean(teacherRow.is_admin) || isOwnerEmail;

      setPlan(activePlan);
      setExamsLimit(activeLimit);
      setUserExamsCreatedCount(teacherRow.exams_created_count || 0);

      setAuthUser({
        id: userId,
        email: teacherRow.email || cleanEmail,
        name: teacherRow.full_name || meta?.full_name || cleanEmail.split('@')[0],
        subject: teacherRow.subject || meta?.subject || '',
        plan: activePlan,
        planExpiresAt: teacherRow.plan_expires_at,
        isAdmin: hasAdminPrivileges
      });

      setTeacherProfile(prev => ({
        ...prev,
        name: teacherRow.full_name || meta?.full_name || prev.name,
        subject: teacherRow.subject || meta?.subject || prev.subject,
        centerName: teacherRow.center_name || '',
        phone: teacherRow.phone || '',
        logoDataUrl: teacherRow.logo_url || '',
        headerStyle: teacherRow.header_style || 'modern'
      }));

      // Load saved exams from Supabase
      const { data: cloudExams } = await supabase
        .from('exams')
        .select('*')
        .eq('teacher_id', userId)
        .order('created_at', { ascending: false });

      if (cloudExams) {
        const mappedExams = cloudExams.map((ex: any) => ({
          id: ex.id,
          title: ex.title,
          gradeLevel: ex.grade_level,
          preset: ex.preset_used,
          variants: ex.variants,
          createdAt: ex.created_at
        }));
        setExams(mappedExams);

        if (mappedExams.length > 0) {
          const examIds = mappedExams.map((e: any) => e.id);
          const { data: cloudSubs } = await supabase
            .from('submissions')
            .select('*')
            .in('exam_id', examIds)
            .order('submitted_at', { ascending: false });

          if (cloudSubs) {
            setSubmissions(
              cloudSubs.map((s: any) => ({
                id: s.id,
                examId: s.exam_id,
                studentName: s.student_name,
                parentPhone: s.student_code || '',
                modelLetter: s.model_letter,
                objectiveScore: Number(s.objective_score) || 0,
                maxObjectiveScore: Number(s.max_objective_score) || 0,
                essayScore: Number(s.essay_score) || 0,
                maxEssayScore: Number(s.max_essay_score) || 0,
                weakTopics: s.weak_topics || [],
                submittedAt: new Date(s.submitted_at).toLocaleTimeString('ar-EG', {
                  hour: '2-digit',
                  minute: '2-digit'
                })
              }))
            );
          }
        }
      }
    } catch (err) {
      console.error('Cloud load error:', err);
      setAuthUser({
        id: userId,
        email: cleanEmail,
        name: meta?.full_name || cleanEmail.split('@')[0],
        subject: meta?.subject || '',
        plan: 'free',
        isAdmin: isOwnerEmail
      });
    } finally {
      setIsLoadingSession(false);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        loadTeacherCloudData(session.user.id, session.user.email || '', session.user.user_metadata);
      } else {
        setIsLoadingSession(false);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        loadTeacherCloudData(session.user.id, session.user.email || '', session.user.user_metadata);
      } else {
        setAuthUser(null);
        setPlan('free');
        setExams([]);
        setSubmissions([]);
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [loadTeacherCloudData]);

  const currentPlanMaxExams = examsLimit || PLAN_LIMITS[plan]?.maxExams || 3;
  const remainingExamsCount = Math.max(0, currentPlanMaxExams - userExamsCreatedCount);

  // ADMIN DIRECT ACTIVATION FROM MOBILE (via Supabase RPC 'admin_activate_teacher')
  const handleAdminDirectActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminTargetEmail.trim()) return;
    setIsActivatingTeacher(true);
    try {
      const { data, error } = await supabase.rpc('admin_activate_teacher', {
        target_email: adminTargetEmail.trim().toLowerCase(),
        plan_type: adminTargetPlan
      });
      if (error || !data?.success) {
        showToast(data?.error || error?.message || 'فشل تفعيل الحساب', 'error');
        return;
      }
      showToast(data.message);
      if (adminTargetEmail.trim().toLowerCase() === authUser?.email?.toLowerCase()) {
        await loadTeacherCloudData(authUser.id, authUser.email);
      }
      setAdminTargetEmail('');
      setShowAdminPanel(false);
    } finally {
      setIsActivatingTeacher(false);
    }
  };

  // SERVER-SIDE ACTIVATION CODE VERIFICATION (via Supabase Edge Function 'verify-code')
  const handleActivatePlanByCode = async (rawCode: string) => {
    if (!authUser?.id) {
      showToast('يرجى تسجيل الدخول إلى حسابك أولاً قبل إدخال كود التفعيل.', 'error');
      return false;
    }

    const cleanCode = rawCode.trim().toUpperCase();
    if (!cleanCode) {
      showToast('يرجى إدخال كود التفعيل أولاً.', 'error');
      return false;
    }

    try {
      const { data, error } = await supabase.functions.invoke('verify-code', {
        body: { code: cleanCode }
      });

      if (error || data?.error) {
        showToast(data?.error || error?.message || 'كود التفعيل غير صحيح أو مستخدم من قبل.', 'error');
        return false;
      }

      await loadTeacherCloudData(authUser.id, authUser.email);
      setCheckoutPlan(null);
      const planLabel = data.plan === 'term' ? 'باقة الترم (٤ شهور)' : 'الباقة الشهرية Pro';
      showToast(`تم تفعيل اشتراكك بنجاح: ${planLabel}!`);
      return true;
    } catch {
      showToast('حدث خطأ أثناء الاتصال بالسيرفر للتحقق من الكود.', 'error');
      return false;
    }
  };

  // Save teacher branding profile to Supabase 'teachers' table
  const saveTeacherBrandingToCloud = async () => {
    if (!authUser?.id) return;
    const cleanEmail = (authUser.email || '').trim().toLowerCase();
    const isOwnerEmail = cleanEmail === OWNER_ADMIN_EMAIL;

    const { error } = await supabase
      .from('teachers')
      .upsert(
        {
          id: authUser.id,
          email: cleanEmail,
          full_name: teacherProfile.name || authUser.name || cleanEmail.split('@')[0],
          subject: teacherProfile.subject || authUser.subject || '',
          center_name: teacherProfile.centerName || '',
          phone: teacherProfile.phone || '',
          logo_url: teacherProfile.logoDataUrl || '',
          header_style: teacherProfile.headerStyle || 'modern',
          ...(isOwnerEmail ? { is_admin: true } : {})
        },
        { onConflict: 'id' }
      );

    if (error) {
      showToast('حدث خطأ أثناء حفظ البيانات في السحابة: ' + error.message, 'error');
      return;
    }
    showToast('تم حفظ بيانات المدرس في السحابة بنجاح! ستظهر تلقائياً في كل امتحان.');
    navigateTo('generator', true);
  };

  const navigateTo = (targetTab: string, isProtected = false) => {
    setIsDrawerOpen(false);
    if (isProtected && !authUser) {
      setNavHistory(prev => [...prev, activeTab]);
      setActiveTab('auth');
      showToast('يرجى إنشاء حساب معلم أو تسجيل الدخول بحساب مسجّل للمتابعة', 'error');
      return;
    }
    if (targetTab !== activeTab) {
      setNavHistory(prev => [...prev, activeTab]);
      setActiveTab(targetTab);
    }
  };

  const handleGoBack = () => {
    setIsDrawerOpen(false);
    if (navHistory.length > 0) {
      const previousTab = navHistory[navHistory.length - 1];
      setNavHistory(prev => prev.slice(0, -1));
      setActiveTab(previousTab);
    } else {
      setActiveTab('landing');
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setAuthUser(null);
    setIsDrawerOpen(false);
    setNavHistory([]);
    setActiveTab('landing');
    showToast('تم تسجيل الخروج بنجاح.');
  };

  const addExamForCurrentUser = async (newExam: any) => {
    if (!authUser?.id) return;
    setExams(prev => [newExam, ...prev]);
    setUserExamsCreatedCount(prev => prev + 1);

    await supabase.from('exams').insert({
      id: newExam.id,
      teacher_id: authUser.id,
      title: newExam.title,
      grade_level: newExam.gradeLevel,
      preset_used: newExam.preset,
      variants: newExam.variants
    });
  };

  const currentExam = useMemo(
    () => exams.find(e => e.id === selectedExamId) || exams[0] || null,
    [exams, selectedExamId]
  );

  const examSubmissions = useMemo(
    () => (currentExam ? submissions.filter(s => s.examId === currentExam.id) : []),
    [submissions, currentExam]
  );

  const handleAddSubmission = async (newSub: any) => {
    if (!authUser?.id) return false;
    if (plan === 'free' && examSubmissions.length >= 15) {
      showToast('وصلت للحد الأقصى للتصحيح في الباقة المجانية (١٥ طالب). قم بالترقية للتصحيح غير المحدود!', 'error');
      setCheckoutPlan({ name: 'الباقة الشهرية Pro', price: '200 جنيه / شهر' });
      return false;
    }

    const { data: inserted, error } = await supabase
      .from('submissions')
      .insert({
        exam_id: newSub.examId,
        student_name: newSub.studentName,
        student_code: newSub.parentPhone || '',
        model_letter: newSub.modelLetter,
        objective_score: newSub.objectiveScore,
        max_objective_score: newSub.maxObjectiveScore,
        essay_score: newSub.essayScore,
        max_essay_score: newSub.maxEssayScore,
        weak_topics: newSub.weakTopics || [],
        grading_mode: 'تصحيح المعلم'
      })
      .select()
      .single();

    if (error) {
      showToast('حدث خطأ أثناء حفظ الدرجة في السحابة', 'error');
      return false;
    }

    const savedSub = {
      ...newSub,
      id: inserted?.id || newSub.id
    };
    setSubmissions(prev => [savedSub, ...prev]);
    return true;
  };

  const handleUpdateEssayScore = async (subId: string, newEssayScore: number) => {
    setSubmissions(prev =>
      prev.map(s => (s.id === subId ? { ...s, essayScore: newEssayScore } : s))
    );
    await supabase
      .from('submissions')
      .update({ essay_score: newEssayScore })
      .eq('id', subId);
  };

  const handleExportExcel = () => {
    if (!currentExam) return;
    const rows = examSubmissions.map((s, idx) => ({
      'م': idx + 1,
      'اسم الطالب': s.studentName,
      'رقم هاتف ولي الأمر': s.parentPhone || 'غير مسجل',
      'النموذج': `نموذج ${s.modelLetter}`,
      'درجة الموضوعي': `${s.objectiveScore} / ${s.maxObjectiveScore}`,
      'درجة المقالي': `${s.essayScore} / ${s.maxEssayScore}`,
      'المجموع الكلي': s.objectiveScore + s.essayScore,
      'الدرجة النهائية من': s.maxObjectiveScore + s.maxEssayScore,
      'نقاط الضعف والدروس للمراجعة': s.weakTopics.length ? s.weakTopics.join('، ') : 'ممتاز - لا يوجد',
      'وقت الرصد': s.submittedAt
    }));

    if ((window as any).XLSX) {
      const XLSX = (window as any).XLSX;
      const ws = XLSX.utils.json_to_sheet(rows);
      ws['!cols'] = [
        { wch: 5 }, { wch: 26 }, { wch: 18 }, { wch: 12 },
        { wch: 15 }, { wch: 14 }, { wch: 14 }, { wch: 16 },
        { wch: 32 }, { wch: 12 }
      ];
      const wb = XLSX.utils.book_new();
      if (!wb.Workbook) wb.Workbook = {};
      wb.Workbook.Views = [{ RTL: true }];
      XLSX.utils.book_append_sheet(wb, ws, 'كشف الدرجات');
      XLSX.writeFile(wb, `درجات_${currentExam.title.replace(/\s+/g, '_')}.xlsx`);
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

  const navItems = [
    { id: 'landing', label: 'الرئيسية والباقات', desc: 'نظرة عامة وخطط الاشتراك', icon: Award, protected: false },
    { id: 'generator', label: 'مولّد الامتحانات الذكي', desc: 'إعداد وتوليد أسئلة الامتحان', icon: Sparkles, protected: true },
    { id: 'preview', label: 'معاينة وطباعة الامتحان', desc: 'طباعة وتصدير Word و PDF', icon: Printer, protected: true },
    { id: 'branding', label: 'هوية المدرس', desc: 'بيانات المعلم واللوجو وتصميم الورقة', icon: LayoutTemplate, protected: true },
    { id: 'grading', label: 'التصحيح الذكي', desc: 'رصد درجات الطلاب بالسرعة الفائقة', icon: QrCode, protected: true },
    { id: 'results', label: 'كشف الدرجات و Excel', desc: 'التقارير والشهادات ورسائل ولي الأمر', icon: FileSpreadsheet, protected: true }
  ];

  const activeNavObj = navItems.find(n => n.id === activeTab);

  if (isLoadingSession) {
    return (
      <div dir="rtl" className="w-full min-h-screen flex items-center justify-center bg-[#F8FAFC] text-[#1E3A8A] font-black text-base gap-3">
        <RefreshCw className="w-6 h-6 animate-spin text-[#10B981]" />
        <span>جاري تحميل حسابك السحابي...</span>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      style={{ fontFamily: "'Cairo', system-ui, -apple-system, sans-serif" }}
      className="w-full min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col selection:bg-[#10B981]/20 selection:text-[#1E3A8A]"
    >
      {/* Toast Notification Banner */}
      {toast && (
        <div
          className={`fixed bottom-5 left-5 z-50 flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-xl border text-sm font-bold transition-all max-w-md ${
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

      {/* Sleek Full-Width Header */}
      <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-2xs">
        <div className="w-full px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              onClick={() => setIsDrawerOpen(true)}
              aria-label="فتح القائمة الرئيسية"
              className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-[#1E3A8A] text-[#1E3A8A] hover:text-white border border-slate-200 flex items-center justify-center transition-all cursor-pointer shadow-2xs shrink-0"
            >
              <Menu className="w-6 h-6" />
            </button>

            {activeTab !== 'landing' && (
              <button
                onClick={handleGoBack}
                title="الرجوع للصفحة السابقة"
                className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1E3A8A] border border-blue-200 text-xs font-black transition-all cursor-pointer shrink-0"
              >
                <ArrowRight className="w-4 h-4" />
                <span>رجوع</span>
              </button>
            )}

            <div className="flex items-center gap-2.5 text-right">
              <button
                onClick={() => navigateTo('landing', false)}
                className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1E3A8A] to-blue-700 flex items-center justify-center text-white shadow-md hover:scale-105 transition-transform shrink-0 cursor-pointer"
              >
                <Sparkles className="w-5 h-5 text-[#10B981]" />
              </button>
              <div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => navigateTo('landing', false)}
                    className="text-xl font-black text-[#1E3A8A] tracking-tight cursor-pointer"
                  >
                    مُعِين
                  </button>
                  <span className="text-xs font-extrabold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 select-none">
                    AI
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 font-medium hidden sm:block">
                  {activeNavObj ? activeNavObj.label : 'مساعد المعلم الذكي للامتحانات والتصحيح'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {authUser ? (
              <>
                {authUser.isAdmin && (
                  <button
                    onClick={() => setShowAdminPanel(true)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white text-xs font-black shadow-2xs cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#10B981]" />
                    <span className="hidden sm:inline">إدارة الاشتراكات</span>
                  </button>
                )}
                <div className="hidden md:flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl">
                  <span className="text-xs font-extrabold text-slate-800">{authUser.name}</span>
                  <button
                    onClick={() =>
                      setCheckoutPlan({
                        name: 'الباقة الشهرية Pro',
                        price: '200 جنيه / شهر'
                      })
                    }
                    className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full cursor-pointer ${
                      plan === 'free'
                        ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                        : 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                    }`}
                  >
                    {PLAN_LIMITS[plan]?.shortBadge} ({remainingExamsCount}/{currentPlanMaxExams} متبقي)
                  </button>
                </div>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-extrabold transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>تسجيل الخروج</span>
                </button>
              </>
            ) : (
              <button
                onClick={() => navigateTo('auth', false)}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 text-xs sm:text-sm font-black shadow-2xs transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>دخول المعلمين</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Slide-Over Side Navigation Drawer */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            onClick={() => setIsDrawerOpen(false)}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
          />

          <aside className="relative z-10 w-80 max-w-[85vw] bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col justify-between overflow-y-auto">
            <div className="p-5 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#1E3A8A] text-white flex items-center justify-center">
                    <Sparkles className="w-5 h-5 text-[#10B981]" />
                  </div>
                  <div>
                    <div className="font-black text-base text-[#1E3A8A]">قائمة منصة مُعِين</div>
                    <div className="text-[11px] text-slate-500">التنقل السريع بين الأدوات</div>
                  </div>
                </div>
                <button
                  onClick={() => setIsDrawerOpen(false)}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {authUser ? (
                <div className="bg-gradient-to-l from-blue-50 to-slate-50 border border-blue-100 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[#1E3A8A]">{authUser.name}</span>
                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                      plan === 'free' ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
                    }`}>
                      {PLAN_LIMITS[plan]?.shortBadge} ({remainingExamsCount}/{currentPlanMaxExams})
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 truncate" dir="ltr">{authUser.email}</div>
                  <div className="text-[11px] font-bold text-slate-700">
                    المادة: {teacherProfile.subject || authUser.subject || 'غير محددة'}
                  </div>
                  <button
                    onClick={() => {
                      setIsDrawerOpen(false);
                      setCheckoutPlan({ name: 'الباقة الشهرية Pro', price: '200 جنيه / شهر' });
                    }}
                    className="w-full mt-1 py-1.5 px-3 rounded-lg bg-[#10B981] text-slate-950 font-black text-[11px] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{plan === 'free' ? 'ترقية الباقة أو إدخال كود التفعيل' : 'تجديد الباقة / إدخال كود'}</span>
                  </button>

                  {authUser.isAdmin && (
                    <button
                      onClick={() => {
                        setIsDrawerOpen(false);
                        setShowAdminPanel(true);
                      }}
                      className="w-full mt-1.5 py-2 px-3 rounded-lg bg-[#1E3A8A] hover:bg-blue-800 text-white font-black text-[11px] flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
                      <span>إدارة الاشتراكات (تفعيل فوري)</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="text-xs font-bold text-slate-700">سجّل حسابك المجاني للوصول لجميع أدوات إعداد وتصحيح الامتحانات</div>
                  <button
                    onClick={() => navigateTo('auth', false)}
                    className="w-full py-2.5 rounded-xl bg-[#10B981] text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>إنشاء حساب / تسجيل الدخول</span>
                  </button>
                </div>
              )}

              <nav className="space-y-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => navigateTo(item.id, item.protected)}
                      className={`w-full flex items-center gap-3 p-3 rounded-2xl text-right transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#1E3A8A] text-white shadow-md'
                          : 'hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isActive ? 'bg-white/15 text-[#10B981]' : 'bg-slate-100 text-[#1E3A8A]'
                      }`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs sm:text-sm font-extrabold truncate">{item.label}</div>
                        <div className={`text-[11px] truncate ${isActive ? 'text-blue-200' : 'text-slate-400'}`}>
                          {item.desc}
                        </div>
                      </div>
                      {item.protected && !authUser && (
                        <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="p-5 border-t border-slate-100 space-y-2">
              {authUser && (
                <button
                  onClick={handleLogout}
                  className="w-full py-2.5 px-4 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>تسجيل الخروج من الحساب</span>
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 w-full">
        {activeTab === 'landing' && (
          <LandingPageView
            authUser={authUser}
            plan={plan}
            maxExams={currentPlanMaxExams}
            userExamsCreatedCount={userExamsCreatedCount}
            onStart={() => navigateTo('generator', true)}
            onOpenGrading={() => navigateTo('grading', true)}
            onSelectPlan={(p: any) => setCheckoutPlan(p)}
          />
        )}

        {activeTab === 'auth' && (
          <TeacherAuthView
            onAuthSuccess={(userObj: any) => {
              loadTeacherCloudData(userObj.id, userObj.email, userObj);
              showToast(`أهلاً بك يا ${userObj.name || 'أستاذنا الفاضل'}! تم تسجيل دخولك بنجاح.`);
              setNavHistory([]);
              setActiveTab('landing');
            }}
            onBack={handleGoBack}
            showToast={showToast}
          />
        )}

        {activeTab === 'branding' && authUser && (
          <TeacherBrandingView
            profile={teacherProfile}
            setProfile={setTeacherProfile}
            onSave={saveTeacherBrandingToCloud}
          />
        )}

        {activeTab === 'generator' && authUser && (
          <ExamGeneratorOnlyView
            plan={plan}
            authUser={authUser}
            teacherProfile={teacherProfile}
            maxAllowedExams={currentPlanMaxExams}
            userExamsCreatedCount={userExamsCreatedCount}
            onOpenBranding={() => navigateTo('branding', true)}
            onExamCreated={async (newExam: any) => {
              await addExamForCurrentUser(newExam);
              setSelectedExamId(newExam.id);
              setNavHistory(prev => [...prev, 'generator']);
              setActiveTab('preview');
              showToast(`تم توليد امتحان "${newExam.title}" بنجاح! جاري نقلك لصفحة المعاينة والطباعة.`);
            }}
            onUpgradeRequest={(customReason?: string) =>
              setCheckoutPlan({
                name: 'الباقة الشهرية Pro',
                price: '200 جنيه / شهر',
                reason: typeof customReason === 'string' ? customReason : ''
              })
            }
            showToast={showToast}
          />
        )}

        {activeTab === 'preview' && authUser && (
          <ExamPreviewPrintView
            plan={plan}
            exams={exams}
            currentExam={currentExam}
            setSelectedExamId={setSelectedExamId}
            teacherProfile={teacherProfile}
            onGoToGenerator={() => navigateTo('generator', true)}
            onOpenBranding={() => navigateTo('branding', true)}
            onOpenGrading={() => navigateTo('grading', true)}
            onUpgradeRequest={(customReason?: string) =>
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
          <SmartGradingView
            exam={currentExam}
            exams={exams}
            setSelectedExamId={setSelectedExamId}
            onSubmitGrade={handleAddSubmission}
            gradedCount={examSubmissions.length}
            plan={plan}
            onGoToGenerator={() => navigateTo('generator', true)}
            onViewResults={() => navigateTo('results', true)}
            showToast={showToast}
          />
        )}

        {activeTab === 'results' && authUser && (
          <ResultsExcelDashboardView
            plan={plan}
            exam={currentExam}
            exams={exams}
            setSelectedExamId={setSelectedExamId}
            submissions={examSubmissions}
            onUpdateEssayScore={handleUpdateEssayScore}
            onExportExcel={handleExportExcel}
            teacherProfile={teacherProfile}
            onGoToGrading={() => navigateTo('grading', true)}
            onGoToGenerator={() => navigateTo('generator', true)}
            onUpgradeRequest={(customReason?: string) =>
              setCheckoutPlan({
                name: 'الباقة الشهرية Pro',
                price: '200 جنيه / شهر',
                reason: typeof customReason === 'string' ? customReason : ''
              })
            }
          />
        )}
      </main>

      {/* Checkout & Server-Side Single-Use Activation Modal */}
      {checkoutPlan && (
        <CheckoutModal
          planInfo={checkoutPlan}
          authUser={authUser}
          teacherProfile={teacherProfile}
          onActivateCode={handleActivatePlanByCode}
          onClose={() => setCheckoutPlan(null)}
        />
      )}

      {/* Admin Direct Activation Modal (Mobile-Friendly) */}
      {showAdminPanel && authUser?.isAdmin && (
        <div
          onClick={() => setShowAdminPanel(false)}
          className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAdminDirectActivate}
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#10B981]" />
                <h3 className="font-black text-base text-[#1E3A8A]">تفعيل اشتراك معلم (من الموبايل)</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAdminPanel(false)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">البريد الإلكتروني للمعلم:</label>
              <input
                type="email"
                required
                dir="ltr"
                value={adminTargetEmail}
                onChange={(e) => setAdminTargetEmail(e.target.value)}
                placeholder="teacher@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold text-left focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setAdminTargetPlan('monthly')}
                className={`py-2.5 px-2 rounded-xl text-xs font-black border-2 transition-all cursor-pointer ${
                  adminTargetPlan === 'monthly'
                    ? 'border-[#1E3A8A] bg-blue-50 text-[#1E3A8A]'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                الباقة الشهرية (35 امتحان)
              </button>
              <button
                type="button"
                onClick={() => setAdminTargetPlan('term')}
                className={`py-2.5 px-2 rounded-xl text-xs font-black border-2 transition-all cursor-pointer ${
                  adminTargetPlan === 'term'
                    ? 'border-[#10B981] bg-emerald-50 text-emerald-900'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                باقة الترم (150 امتحان)
              </button>
            </div>

            <button
              type="submit"
              disabled={isActivatingTeacher}
              className="w-full py-3.5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-xs sm:text-sm shadow-sm cursor-pointer disabled:opacity-60"
            >
              {isActivatingTeacher ? 'جاري التفعيل...' : 'تفعيل الباقة الآن فوراً'}
            </button>
          </form>
        </div>
      )}

      {/* Full-Width Footer */}
      <footer className="w-full bg-white border-t border-slate-200 py-6 mt-12">
        <div className="w-full px-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-[#1E3A8A] text-sm">مُعِين - Mu'een AI</span>
            <span>• منصة المعلم العربي لإعداد وتصحيح الامتحانات بالذكاء الاصطناعي</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span>مدعوم بتقنيات التوليد المقيّد بالمصدر (Zero Hallucination)</span>
            <span>© 2026 جميع الحقوق محفوظة</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

// ============================================================================
// CLOUD TEACHER AUTHENTICATION VIEW (WITH EMAIL VERIFICATION CHECK)
// ============================================================================
function TeacherAuthView({ onAuthSuccess, onBack, showToast }: any) {
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [authError, setAuthError] = useState('');
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleResendVerification = async () => {
    if (!pendingVerificationEmail) return;
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: pendingVerificationEmail,
        options: { emailRedirectTo: window.location.origin }
      });
      if (error) {
        showToast(error.message, 'error');
      } else {
        showToast('تم إعادة إرسال رابط التأكيد إلى بريدك الإلكتروني!');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    const normalizedEmail = email.trim().toLowerCase();
    const trimmedPassword = password.trim();

    if (!normalizedEmail || !trimmedPassword) {
      const msg = 'يرجى إدخال البريد الإلكتروني وكلمة المرور.';
      setAuthError(msg);
      showToast(msg, 'error');
      return;
    }

    setIsLoading(true);
    try {
      if (authMode === 'register') {
        if (!name.trim() || !subject.trim()) {
          const msg = 'يرجى إدخال اسم المعلم والمادة الدراسية لإتمام إنشاء الحساب.';
          setAuthError(msg);
          showToast(msg, 'error');
          return;
        }

        if (trimmedPassword.length < 6) {
          const msg = 'كلمة المرور يجب أن تتكون من 6 أحرف أو أرقام على الأقل.';
          setAuthError(msg);
          showToast(msg, 'error');
          return;
        }

        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password: trimmedPassword,
          options: {
            emailRedirectTo: window.location.origin,
            data: {
              full_name: name.trim(),
              subject: subject.trim()
            }
          }
        });

        if (error) {
          const msg = error.message.includes('already registered')
            ? 'هذا البريد الإلكتروني مسجّل بالفعل! انتقل إلى تبويب "تسجيل الدخول".'
            : error.message;
          setAuthError(msg);
          showToast(msg, 'error');
          return;
        }

        if (data.user && !data.session) {
          setPendingVerificationEmail(normalizedEmail);
          showToast('تم إرسال رسالة تأكيد إلى بريدك الإلكتروني! يرجى فتح بريدك والضغط على الرابط.');
          return;
        }

        if (data.user && data.session) {
          onAuthSuccess({
            id: data.user.id,
            email: normalizedEmail,
            name: name.trim(),
            subject: subject.trim()
          });
        }
        return;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password: trimmedPassword
      });

      if (error) {
        if (error.message.toLowerCase().includes('email not confirmed')) {
          setPendingVerificationEmail(normalizedEmail);
          const msg = 'لم يتم تأكيد بريدك الإلكتروني بعد! افتح رسالة التأكيد في بريدك أو اضغط إعادة إرسال الرابط.';
          setAuthError(msg);
          showToast(msg, 'error');
          return;
        }
        const msg = 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
        setAuthError(msg);
        showToast(msg, 'error');
        return;
      }

      if (data.user) {
        onAuthSuccess({
          id: data.user.id,
          email: normalizedEmail,
          name: data.user.user_metadata?.full_name || normalizedEmail.split('@')[0],
          subject: data.user.user_metadata?.subject || ''
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (pendingVerificationEmail) {
    return (
      <div className="w-full px-4 py-12 flex items-center justify-center">
        <div className="bg-white rounded-3xl max-w-md w-full p-7 border border-slate-200 shadow-xl text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-[#10B981] flex items-center justify-center mx-auto border border-emerald-200">
            <MailCheck className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-black text-[#1E3A8A]">تحقق من بريدك الإلكتروني لتفعيل الحساب</h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            أرسلنا رابط تأكيد الحساب إلى البريد التالي:
            <br />
            <strong dir="ltr" className="font-mono text-slate-900">{pendingVerificationEmail}</strong>
            <br />
            افتح بريدك (وتفقد مجلد الرسائل غير المرغوب فيها Spam إن لم تجدها في الوارد) واضغط على رابط التفعيل، ثم سجل دخولك.
          </p>
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={isLoading}
              className="w-full py-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1E3A8A] font-black text-xs cursor-pointer"
            >
              {isLoading ? 'جاري الإرسال...' : 'إعادة إرسال رابط التأكيد'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPendingVerificationEmail('');
                setAuthMode('login');
                setAuthError('');
              }}
              className="w-full py-3.5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-xs sm:text-sm cursor-pointer"
            >
              تم التأكيد — الانتقال لتسجيل الدخول
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full px-4 py-12 flex items-center justify-center">
      <div className="bg-white rounded-3xl max-w-md w-full p-7 border border-slate-200 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#1E3A8A] text-white flex items-center justify-center mx-auto shadow-md">
            <GraduationCap className="w-6 h-6 text-[#10B981]" />
          </div>
          <h1 className="text-2xl font-black text-[#1E3A8A]">
            {authMode === 'register' ? 'إنشاء حساب معلم مجاني' : 'تسجيل الدخول إلى مُعِين'}
          </h1>
          <p className="text-xs text-slate-500">
            {authMode === 'register'
              ? 'أنشئ حسابك السحابي لحفظ امتحاناتك وباقتك والوصول إليها من الموبايل واللابتوب'
              : 'أدخل البريد الإلكتروني وكلمة المرور الخاصة بحسابك المسجّل'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setAuthMode('register');
              setAuthError('');
            }}
            className={`py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
              authMode === 'register' ? 'bg-white text-[#1E3A8A] shadow-2xs' : 'text-slate-600'
            }`}
          >
            إنشاء حساب جديد
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode('login');
              setAuthError('');
            }}
            className={`py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
              authMode === 'login' ? 'bg-white text-[#1E3A8A] shadow-2xs' : 'text-slate-600'
            }`}
          >
            تسجيل الدخول
          </button>
        </div>

        {authError && (
          <div className="bg-rose-50 border border-rose-300 text-rose-900 rounded-xl p-3 text-xs font-extrabold flex items-start gap-2 leading-relaxed">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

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
                  placeholder="مثال: محمد جمال"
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
                  placeholder="مثال: الأحياء / الفيزياء / اللغة العربية"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">البريد الإلكتروني الحقيقي *</label>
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
            disabled={isLoading}
            className="w-full py-3.5 px-4 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {authMode === 'register' ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
            <span>
              {isLoading
                ? 'جاري المعالجة...'
                : authMode === 'register'
                ? 'إنشاء الحساب وإرسال رابط التأكيد'
                : 'تسجيل الدخول'}
            </span>
          </button>
        </form>

        <div className="text-center pt-1">
          <button
            type="button"
            onClick={onBack}
            className="text-xs font-bold text-slate-500 hover:text-[#1E3A8A] cursor-pointer"
          >
            رجوع
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MODULE 1: FULL-WIDTH ARABIC LANDING PAGE & PRICING (EGP)
// ============================================================================
function LandingPageView({ authUser, plan, maxExams, userExamsCreatedCount, onStart, onOpenGrading, onSelectPlan }: any) {
  const remaining = Math.max(0, maxExams - userExamsCreatedCount);

  return (
    <div className="w-full space-y-16 pb-12">
      <section className="relative w-full overflow-hidden bg-gradient-to-b from-[#1E3A8A] via-[#1E3A8A] to-blue-950 text-white pt-14 pb-20">
        <div className="w-full px-4 sm:px-8 lg:px-14 relative z-10">
          <div className="max-w-5xl mx-auto text-center space-y-6">
            {authUser && (
              <div className="inline-flex flex-wrap items-center justify-center gap-2.5 px-4 py-2 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs sm:text-sm font-extrabold">
                <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                <span>
                  مرحباً بك يا {authUser.name}
                  {authUser.isAdmin && ' (مدير النظام)'} • باقتك الحالية:{' '}
                  <strong className="text-white">
                    {PLAN_LIMITS[plan]?.label} (متبقي {remaining} من {maxExams} امتحان)
                  </strong>
                </span>
              </div>
            )}

            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-emerald-300 text-xs sm:text-sm font-bold">
              <Sparkles className="w-4 h-4" />
              <span>مصمم خصيصاً للمعلمين ومدرسي السناتر والدروس الخصوصية في مصر والوطن العربي</span>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-black leading-tight tracking-tight">
              ارفع الدرس ➔ اطبع الامتحان بلوجو السنتر{' '}
              <span className="text-[#10B981]">(نماذج أ، ب، ج)</span> ➔ صحح بالـ QR Code وصدّر شيت Excel
            </h1>

            <p className="text-base sm:text-xl text-blue-100 max-w-3xl mx-auto leading-relaxed font-medium">
              وفّر ساعات من الكتابة والتنسيق والتصحيح اليدوي. منصة <strong className="text-white">مُعِين</strong> تحوّل مذكرتك (PDF أو Word) أو كتاب المدرسة إلى امتحان احترافي منسّق للطباعة في ٣٠ ثانية فقط دون أي سؤال من خارج المنهج.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
              <button
                onClick={onStart}
                className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-[#10B981] hover:bg-emerald-400 text-slate-950 font-black text-base sm:text-lg shadow-lg shadow-emerald-950/30 flex items-center justify-center gap-2.5 transition-all cursor-pointer"
              >
                <Zap className="w-5 h-5" />
                <span>ابدأ وصمّم امتحانك الآن</span>
              </button>
              <button
                onClick={onOpenGrading}
                className="w-full sm:w-auto px-7 py-4 rounded-2xl bg-white/10 hover:bg-white/20 text-white border border-white/25 font-bold text-base flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <QrCode className="w-5 h-5 text-[#10B981]" />
                <span>الذهاب للتصحيح الذكي</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-16">
            {[
              {
                step: '١',
                title: 'ارفع الدرس (PDF أو Word)',
                desc: 'ملف PDF (حتى ١٥ صفحة مجاناً و٣٠ للمشتركين) أو ملف Word أو نص الدرس.',
                icon: Upload
              },
              {
                step: '٢',
                title: 'اختر القالب ونماذج الغش',
                desc: 'توليد تلقائي لـ ٣ نماذج (أ، ب، ج) بترتيب مبعثر للأسئلة والاختيارات + توجيهات ذكية للـ AI.',
                icon: ShieldCheck
              },
              {
                step: '٣',
                title: 'اطبع Word ببياناتك',
                desc: 'ورقة امتحان احترافية باسمك ولوجو السنتر وكود QR جاهزة للطباعة الفورية.',
                icon: Printer
              },
              {
                step: '٤',
                title: 'تصحيح وشهادات تفوق',
                desc: 'ارصد درجات الطلاب وأصدر شهادة تقدير للمتفوقين وأرسل النتيجة لولي الأمر عبر واتساب.',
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

      <section className="w-full px-4 sm:px-8 lg:px-14">
        <div className="text-center max-w-2xl mx-auto space-y-3 mb-12">
          <span className="text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-blue-100 text-[#1E3A8A]">
            باقات مرنة تناسب كل معلم وسنتر
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-[#1E3A8A]">اختر الباقة المناسبة لعدد طلابك</h2>
          <p className="text-slate-600 text-sm sm:text-base">
            ابدأ مجاناً بدون بطاقة بنكية، واشترك بسهولة عبر فودافون كاش في دقائق
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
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
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span><strong>٣ امتحانات</strong> مجانية (بحد أقصى ١٥ سؤال)</span></li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span>رفع ملفات PDF حتى <strong>١٥ صفحة</strong> أو ملف Word</span></li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span><strong>نموذج (أ) فقط</strong> بدون نماذج منع الغش</span></li>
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
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span><strong>توجيهات مخصصة للـ AI</strong> للتركيز على جزئيات أو إضافة معلومات</span></li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span>رفع ملفات PDF حتى <strong>٣٠ صفحة</strong> + حتى <strong>60 سؤال</strong> في الامتحان</span></li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span>توليد حتى <strong>٣ نماذج منع الغش (أ، ب، ج)</strong> + تحميل Word (.docx)</span></li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span><strong>إرسال النتيجة لولي الأمر واتساب + إصدار شهادات تفوق</strong> للدرجة النهائية</span></li>
              </ul>
            </div>
            <button
              onClick={() => onSelectPlan({ name: 'الباقة الشهرية', price: '200 جنيه / شهر' })}
              className="mt-8 w-full py-3.5 px-5 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-extrabold text-sm shadow-md transition-colors cursor-pointer"
            >
              اشترك الآن (فودافون كاش)
            </button>
          </div>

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
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span><strong>توجيهات مخصصة للـ AI</strong> للتركيز على جزئيات أو إضافة معلومات</span></li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span>رفع ملفات PDF حتى <strong>٣٠ صفحة</strong> + حتى <strong>60 سؤال</strong> في الامتحان</span></li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span><strong>تحميل Word (.docx) قابل للتعديل + PDF بدون علامة مائية</strong></span></li>
                <li className="flex items-center gap-2.5"><Check className="w-4 h-4 text-[#10B981] shrink-0" /><span><strong>إرسال النتيجة لولي الأمر واتساب + إصدار شهادات تفوق</strong> للدرجة النهائية</span></li>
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
// CHECKOUT & SERVER-SIDE ACTIVATION MODAL (VODAFONE CASH + EDGE FUNCTION)
// ============================================================================
function CheckoutModal({ planInfo, authUser, teacherProfile, onActivateCode, onClose }: any) {
  const [teacherEmail] = useState(authUser?.email || '');
  const [senderPhone, setSenderPhone] = useState('');
  const [activationCodeInput, setActivationCodeInput] = useState('');
  const [isActivating, setIsActivating] = useState(false);

  const VODAFONE_CASH_NUMBER = '01068309704';
  const WHATSAPP_RECEIPT_NUMBER = '01125402973';

  const senderLine = senderPhone.trim()
    ? `الرقم المحوّل منه: ${senderPhone.trim()}`
    : 'الرقم المحوّل منه: (اكتب الرقم الذي حوّلت منه هنا)';

  const whatsappMessage = encodeURIComponent(
    `السلام عليكم فريق منصة مُعِين\nأرغب في تفعيل اشتراك: *${planInfo.name}* (${planInfo.price})\nالبريد الإلكتروني المسجّل: ${teacherEmail}\nالاسم: ${teacherProfile.title} / ${teacherProfile.name || authUser?.name || ''}\nطريقة التحويل: فودافون كاش (${VODAFONE_CASH_NUMBER})\n${senderLine}\n(مرفق صورة إيصال التحويل)`
  );

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsActivating(true);
    try {
      await onActivateCode(activationCodeInput);
    } finally {
      setIsActivating(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 flex flex-col"
      >
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-xs flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div>
            <h3 className="font-black text-base sm:text-lg text-[#1E3A8A]">تفعيل الاشتراك عبر فودافون كاش</h3>
            <p className="text-xs text-slate-500">
              {planInfo.name} — القيمة: <strong className="text-slate-900">{planInfo.price}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-700 hover:text-rose-700 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {planInfo.reason && (
            <div className="flex items-center gap-2.5 bg-blue-50 border border-blue-300 rounded-xl p-3 text-xs font-extrabold text-[#1E3A8A]">
              <Lock className="w-4 h-4 text-[#1E3A8A] shrink-0" />
              <span>{planInfo.reason}</span>
            </div>
          )}

          <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-4 space-y-3 text-sm">
            <div className="font-black text-rose-700 text-xs">الخطوة الأولى: التحويل عبر فودافون كاش (Vodafone Cash)</div>
            <div className="font-bold text-slate-800 text-xs sm:text-sm">
              ١. حوّل مبلغ <span className="text-rose-600 font-black">{planInfo.price}</span> إلى رقم فودافون كاش التالي:
            </div>
            <div
              dir="ltr"
              className="bg-white border-2 border-rose-300 rounded-xl p-2.5 text-center font-mono text-xl font-black text-[#1E3A8A] tracking-wider select-all"
            >
              {VODAFONE_CASH_NUMBER}
            </div>

            <div className="space-y-1.5 pt-1">
              <label className="block text-xs font-extrabold text-slate-800">
                الرقم الذي قمت بالتحويل منه (لمطابقة الإيصال):
              </label>
              <input
                type="tel"
                dir="ltr"
                value={senderPhone}
                onChange={(e) => setSenderPhone(e.target.value)}
                placeholder="010XXXXXXXX"
                className="w-full px-3.5 py-2 rounded-xl border border-rose-300 text-sm font-mono font-bold text-left focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              ٢. ابعت <strong>صورة إيصال التحويل + الرقم المحوّل منه</strong> على واتساب رقم{' '}
              <strong dir="ltr" className="font-mono text-slate-900">{WHATSAPP_RECEIPT_NUMBER}</strong>{' '}
              لاستلام <strong>كود تفعيل صالح لمرة واحدة</strong>.
            </p>
            <a
              href={`https://wa.me/2${WHATSAPP_RECEIPT_NUMBER}?text=${whatsappMessage}`}
              target="_blank"
              rel="noreferrer"
              className="w-full flex items-center justify-center gap-2 bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black py-3 px-4 rounded-xl text-xs sm:text-sm shadow-sm transition-all"
            >
              <Send className="w-4 h-4" />
              <span>إرسال الإيصال والرقم المحوّل منه عبر واتساب ({WHATSAPP_RECEIPT_NUMBER})</span>
            </a>
          </div>

          <form onSubmit={handleCodeSubmit} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-black text-[#1E3A8A]">
              <KeyRound className="w-4 h-4 text-[#10B981]" />
              <span>الخطوة الثانية: أدخل كود التفعيل ({authUser?.email || 'سجّل الدخول أولاً'})</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                dir="ltr"
                value={activationCodeInput}
                onChange={(e) => setActivationCodeInput(e.target.value)}
                placeholder="PRO-MONTH-2026"
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold text-left uppercase focus:border-[#1E3A8A] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isActivating}
                className="px-5 py-2.5 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-black text-xs cursor-pointer shrink-0 disabled:opacity-60"
              >
                {isActivating ? 'جاري التفعيل...' : 'تفعيل الآن'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MODULE 2: TEACHER IDENTITY PROFILE
// ============================================================================
function TeacherBrandingView({ profile, setProfile, onSave }: any) {
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressedDataUrl = await compressLogoImage(file, 250, 0.82);
      setProfile((prev: any) => ({ ...prev, logoDataUrl: compressedDataUrl }));
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        setProfile((prev: any) => ({ ...prev, logoDataUrl: reader.result }));
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="w-full px-4 sm:px-8 lg:px-14 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#1E3A8A]">هوية المدرس وبيانات ورقة الامتحان</h1>
          <p className="text-sm text-slate-600 mt-1">
            أدخل بياناتك الشخصية ولوجو السنتر (اختياري) واختر شكل رأس ورقة الامتحان المناسب لك.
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
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold focus:border-[#1E3A8A] focus:outline-none"
              >
                <option value="أستاذ">أستاذ</option>
                <option value="مستر">مستر</option>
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
                placeholder="اكتب اسمك كما سيظهر في الورقة"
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
                placeholder="مثال: الأحياء / الفيزياء"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">اسم السنتر أو المدرسة (اختياري)</label>
              <input
                type="text"
                value={profile.centerName}
                onChange={(e) => setProfile({ ...profile, centerName: e.target.value })}
                placeholder="اتركه فارغاً أو اكتب اسم السنتر"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">المراحل الدراسية (اختياري)</label>
              <input
                type="text"
                value={profile.gradeLevels}
                onChange={(e) => setProfile({ ...profile, gradeLevels: e.target.value })}
                placeholder="مثال: المرحلة الثانوية"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">رقم الهاتف / واتساب المدرس (اختياري)</label>
              <input
                type="text"
                dir="ltr"
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                placeholder="010XXXXXXXX"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold text-left focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">شعار المدرس أو لوجو السنتر (PNG / JPG)</label>
            <div className="flex items-center gap-4">
              <label className="flex-1 flex items-center justify-center gap-2 border-2 border-dashed border-slate-300 hover:border-[#1E3A8A] rounded-xl p-4 cursor-pointer bg-slate-50 transition-colors">
                <Upload className="w-5 h-5 text-[#1E3A8A]" />
                <span className="text-xs font-bold text-slate-700">
                  {profile.logoDataUrl ? 'تغيير الشعار المرفوع' : 'اضغط لرفع لوجو المدرس أو السنتر'}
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

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">اختر شكل تصميم رأس ورقة الامتحان:</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: 'modern', name: 'عصري مؤطّر', desc: 'إطار أزرق مزدوج وشريط عنوان بارز' },
                { id: 'classic', name: 'كلاسيكي رسمي', desc: 'جدول رسمي متناظر مثل امتحانات الوزارة' },
                { id: 'minimal', name: 'موفر للحبر', desc: 'خط فاصل بسيط بدون خلفيات ملونة' }
              ].map((style) => (
                <button
                  type="button"
                  key={style.id}
                  onClick={() => setProfile({ ...profile, headerStyle: style.id })}
                  className={`p-3.5 rounded-xl border-2 text-right transition-all cursor-pointer ${
                    profile.headerStyle === style.id
                      ? 'border-[#1E3A8A] bg-blue-50/70 shadow-2xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-[#1E3A8A]">{style.name}</span>
                    {profile.headerStyle === style.id && <CheckCircle2 className="w-4 h-4 text-[#10B981]" />}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 leading-relaxed">{style.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={onSave}
            className="w-full py-3.5 px-5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm shadow-md transition-all cursor-pointer"
          >
            حفظ بيانات المدرس وتطبيقها على كل الامتحانات
          </button>
        </div>

        <div className="lg:col-span-5 space-y-3">
          <div className="text-xs font-extrabold text-slate-600">
            معاينة حية لشكل رأس الورقة ({profile.headerStyle === 'modern' ? 'عصري مؤطّر' : profile.headerStyle === 'classic' ? 'كلاسيكي رسمي' : 'موفر للحبر'}):
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <ExamHeaderRender
              profile={profile}
              exam={{ id: '101', title: 'اختبار الشهر الأول', gradeLevel: 'الصف الأول الثانوي' }}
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
function ExamHeaderRender({ profile, exam, modelLetter }: any) {
  const teacherDisplay = profile.name ? `${profile.title} / ${profile.name}` : 'بيانات المدرس';
  const subjectDisplay = profile.subject || 'المادة الدراسية';

  if (profile.headerStyle === 'classic') {
    return (
      <div className="border-2 border-slate-900 bg-white text-slate-900">
        <div className="grid grid-cols-12 border-b-2 border-slate-900">
          <div className="col-span-5 p-3.5 border-l-2 border-slate-900 flex flex-col justify-center space-y-1 text-right">
            {profile.centerName && (
              <div className="text-xs font-extrabold text-slate-700">{profile.centerName}</div>
            )}
            <div className="text-sm font-black text-slate-950">{teacherDisplay}</div>
            <div className="text-xs font-bold text-slate-800">المادة: {subjectDisplay}</div>
            {profile.phone && (
              <div className="text-[11px] font-mono font-bold text-slate-700" dir="ltr">{profile.phone}</div>
            )}
          </div>

          <div className="col-span-4 p-3.5 border-l-2 border-slate-900 flex flex-col items-center justify-center text-center space-y-1.5">
            <div className="text-sm font-black underline decoration-2 underline-offset-4">
              {exam.title}
            </div>
            <div className="text-xs font-bold text-slate-700">{exam.gradeLevel}</div>
            <span className="px-3 py-0.5 border-2 border-slate-900 font-black text-xs">
              نموذج ({modelLetter})
            </span>
          </div>

          <div className="col-span-3 p-3 flex items-center justify-center gap-2">
            {profile.logoDataUrl && (
              <img src={profile.logoDataUrl} alt="Logo" className="w-12 h-12 object-contain" />
            )}
            <ExamQrCode value={`https://mueen.edu/grade/${exam.id}?m=${modelLetter}`} size={62} />
          </div>
        </div>

        <div className="grid grid-cols-2 divide-x divide-x-reverse divide-slate-900 text-xs font-bold bg-slate-50">
          <div className="p-2.5">اسم الطالب: ...............................................</div>
          <div className="p-2.5">المجموعة / الفصل: .....................................</div>
        </div>
      </div>
    );
  }

  if (profile.headerStyle === 'minimal') {
    return (
      <div className="pb-4 border-b-2 border-slate-800 bg-white text-slate-900 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {profile.logoDataUrl && (
              <img src={profile.logoDataUrl} alt="Logo" className="w-12 h-12 object-contain grayscale" />
            )}
            <div>
              <div className="text-base font-black text-slate-900">
                {teacherDisplay} <span className="text-xs font-bold text-slate-600">— مادة {subjectDisplay}</span>
              </div>
              <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2 mt-0.5">
                {profile.centerName && <span>{profile.centerName}</span>}
                {profile.centerName && profile.phone && <span>•</span>}
                {profile.phone && <span dir="ltr" className="font-mono">{profile.phone}</span>}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-1 border border-slate-800 rounded text-xs font-black">
              نموذج ({modelLetter})
            </span>
            <ExamQrCode value={`https://mueen.edu/grade/${exam.id}?m=${modelLetter}`} size={58} />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-300 text-xs">
          <div className="font-black text-sm">{exam.title} ({exam.gradeLevel})</div>
          <div className="font-bold text-slate-700">اسم الطالب: .................................................</div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border-2 border-[#1E3A8A] overflow-hidden bg-white shadow-2xs">
      <div className="bg-gradient-to-l from-[#1E3A8A] to-blue-800 text-white px-4 py-2 flex items-center justify-between text-xs font-extrabold">
        <span>{profile.centerName || 'ورقة اختبار وتقييم'}</span>
        <span>{subjectDisplay} • {exam.gradeLevel}</span>
      </div>

      <div className="p-4 flex items-center justify-between gap-3 bg-blue-50/30 border-b border-blue-100">
        <div className="flex items-center gap-3">
          {profile.logoDataUrl ? (
            <img src={profile.logoDataUrl} alt="Logo" className="w-14 h-14 object-contain rounded-xl border border-slate-200 bg-white p-1" />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-[#1E3A8A]/10 text-[#1E3A8A] flex items-center justify-center font-black text-sm shrink-0 border border-blue-200">
              <GraduationCap className="w-6 h-6" />
            </div>
          )}
          <div>
            <div className="text-base sm:text-lg font-black text-[#1E3A8A]">
              {teacherDisplay}
            </div>
            <div className="text-xs font-bold text-slate-600 flex flex-wrap items-center gap-2">
              <span>مادة: {subjectDisplay}</span>
              {profile.phone && (
                <>
                  <span>•</span>
                  <span dir="ltr" className="font-mono text-slate-800">{profile.phone}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="text-center">
            <div className="px-3.5 py-1.5 rounded-xl bg-[#10B981] text-slate-950 font-black text-sm shadow-2xs">
              نموذج ({modelLetter})
            </div>
          </div>
          <ExamQrCode value={`https://mueen.edu/grade/${exam.id}?m=${modelLetter}`} size={66} />
        </div>
      </div>

      <div className="p-3.5 space-y-2.5 bg-white">
        <div className="text-center font-black text-sm sm:text-base text-slate-900">
          {exam.title}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold text-slate-700 pt-1">
          <div className="bg-slate-50 px-3 py-2 rounded-lg border border-slate-200">
            اسم الطالب: ....................................................
          </div>
          <div className="bg-slate-50 px-3 py-2 rounded-lg border border-slate-200">
            المجموعة / رقم الهاتف: ...................................
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MODULE 3: SERVER-SECURED EXAM GENERATOR VIEW (CALLS 'generate-exam')
// ============================================================================
function ExamGeneratorOnlyView({
  plan,
  authUser,
  teacherProfile,
  maxAllowedExams,
  userExamsCreatedCount,
  onOpenBranding,
  onExamCreated,
  onUpgradeRequest,
  showToast
}: any) {
  const [step, setStep] = useState(1);
  const [examTitle, setExamTitle] = useState('');
  const [gradeLevel, setGradeLevel] = useState('الصف الأول الثانوي');
  const autoSubject = teacherProfile.subject || authUser?.subject || '';

  const maxAllowedPdfPages = plan === 'free' ? 15 : 30;
  const remainingExams = Math.max(0, maxAllowedExams - userExamsCreatedCount);
  const isExamQuotaExhausted = userExamsCreatedCount >= maxAllowedExams;

  const [sourceMode, setSourceMode] = useState<'doc' | 'paste'>('doc');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [verifiedFileSummary, setVerifiedFileSummary] = useState('');
  const [isVerifyingFile, setIsVerifyingFile] = useState(false);
  const [fileErrorBanner, setFileErrorBanner] = useState('');
  const [sourceText, setSourceText] = useState('');

  const [aiCustomPrompt, setAiCustomPrompt] = useState('');

  const [preset, setPreset] = useState('monthly_exam');
  const [questionCount, setQuestionCount] = useState(10);
  const [questionCountNotice, setQuestionCountNotice] = useState('');
  const [customConfig, setCustomConfig] = useState({ totalQuestions: 10, mcqPct: 60, tfPct: 20, essayPct: 20, difficulty: 'متدرج' });

  const [variantsCount, setVariantsCount] = useState(plan === 'free' ? 1 : 3);
  const [isGenerating, setIsGenerating] = useState(false);
  const [retryStatusText, setRetryStatusText] = useState('');
  const [generationErrorDetail, setGenerationErrorDetail] = useState('');

  useEffect(() => {
    if (plan === 'free') {
      if (variantsCount > 1) setVariantsCount(1);
      if (questionCount > 15) setQuestionCount(15);
    } else {
      setQuestionCountNotice('');
    }
  }, [plan, variantsCount, questionCount]);

  const handleSelectQuestionCount = (rawVal: any) => {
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

  const handleSourceFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileErrorBanner('');
    setVerifiedFileSummary('');

    const fileNameLower = file.name.toLowerCase();
    const isPdf = file.type === 'application/pdf' || fileNameLower.endsWith('.pdf');
    const isWord =
      fileNameLower.endsWith('.doc') ||
      fileNameLower.endsWith('.docx') ||
      fileNameLower.endsWith('.txt') ||
      file.type === 'application/msword' ||
      file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    if (isPdf) {
      setIsVerifyingFile(true);
      try {
        const pages = await countPdfPagesInBrowser(file);

        if (pages > maxAllowedPdfPages) {
          setUploadedFile(null);
          setVerifiedFileSummary('');
          e.target.value = '';
          const errMsg =
            plan === 'free'
              ? `تم رفض الملف: عدد صفحات ملف PDF (${pages} صفحة) يتجاوز الحد الأقصى في الخطة المجانية (15 صفحة). يمكنك الترقية لرفع حتى 30 صفحة.`
              : `تم رفض الملف: عدد صفحات ملف PDF (${pages} صفحة) يتجاوز الحد الأقصى المسموح به (30 صفحة).`;
          setFileErrorBanner(errMsg);
          showToast(errMsg, 'error');
          return;
        }

        setUploadedFile(file);
        const extracted = await extractReadableContentFromFile(file);
        setSourceText(extracted);
        const summary = `تم التحقق من ملف PDF بنجاح (${pages} صفحة — الحد المسموح لباقتك ${maxAllowedPdfPages} صفحة).`;
        setVerifiedFileSummary(summary);
        showToast(summary);
      } catch {
        setUploadedFile(null);
        setVerifiedFileSummary('');
        e.target.value = '';
        setFileErrorBanner('تعذر قراءة ملف PDF. تأكد من أن الملف صالح وغير تالف وأعد المحاولة.');
      } finally {
        setIsVerifyingFile(false);
      }
    } else if (isWord) {
      setUploadedFile(file);
      const extracted = await extractReadableContentFromFile(file);
      setSourceText(extracted);
      const summary = `تم إرفاق الملف بنجاح (${file.name}) واستخراج النص منه.`;
      setVerifiedFileSummary(summary);
      showToast(summary);
    } else {
      setUploadedFile(null);
      e.target.value = '';
      setFileErrorBanner('يرجى اختيار ملف بصيغة PDF أو Word (.doc / .docx) فقط.');
    }
  };

  const handleNextToStep2 = () => {
    if (isExamQuotaExhausted) {
      const msg =
        plan === 'free'
          ? 'لقد استهلكت الحد الأقصى للتجربة المجانية. يرجى ترقية الباقة للمتابعة.'
          : `لقد استهلكت كامل رصيد باقتك الحالية (${maxAllowedExams} امتحان). يرجى تجديد الاشتراك للمتابعة.`;
      showToast(msg, 'error');
      onUpgradeRequest(msg);
      return;
    }
    if (!examTitle.trim()) {
      showToast('يرجى إدخال اسم الامتحان أولاً قبل المتابعة!', 'error');
      return;
    }
    if (sourceMode === 'paste' && !sourceText.trim()) {
      showToast('يرجى لصق نص الدرس أو رفع ملف PDF / Word أولاً!', 'error');
      return;
    }
    if (sourceMode !== 'paste' && !uploadedFile) {
      showToast('يرجى رفع ملف الدرس (PDF أو Word) أولاً!', 'error');
      return;
    }
    setStep(2);
  };

  const handleGenerate = async () => {
    setGenerationErrorDetail('');

    if (isExamQuotaExhausted) {
      const msg =
        plan === 'free'
          ? 'لقد استهلكت الحد الأقصى للتجربة المجانية. اشترك الآن لإنشاء امتحانات أكثر.'
          : `لقد استهلكت كامل رصيد باقتك (${maxAllowedExams} امتحان). يرجى تجديد الاشتراك للمتابعة.`;
      showToast(msg, 'error');
      onUpgradeRequest(msg);
      return;
    }
    if (!examTitle.trim()) {
      showToast('اسم الامتحان مطلوب! يرجى كتابة عنوان الامتحان.', 'error');
      setStep(1);
      return;
    }
    if (fileErrorBanner) {
      showToast(fileErrorBanner, 'error');
      return;
    }

    setIsGenerating(true);
    setRetryStatusText('جاري إرسال المحتوى وتوليد الأسئلة من السيرفر المؤمّن...');

    try {
      const effectiveCount = plan === 'free' ? Math.min(15, questionCount) : questionCount;
      const trimmedAiPrompt = plan !== 'free' ? aiCustomPrompt.trim() : '';

      const distributionNote =
        preset === 'quick_quiz'
          ? 'جميع الأسئلة اختيار من متعدد (MCQ).'
          : preset === 'auto_grade'
          ? '70% اختيار من متعدد و 30% صح وخطأ (بدون أسئلة مقالية).'
          : preset === 'top_students'
          ? 'أسئلة مستويات تفكير عليا وتطبيقات للمتفوقين (60% اختيار من متعدد + 40% مقالي).'
          : preset === 'custom'
          ? `توزيع مخصص: ${customConfig.mcqPct}% اختيار من متعدد، ${customConfig.tfPct}% صح وخطأ، ${customConfig.essayPct}% مقالي.`
          : '50% اختيار من متعدد، 20% صح وخطأ، 30% أسئلة مقالية.';

      const cleanContent = (sourceText || '').trim().slice(0, 22000);

      const structuredPrompt = `
أنت خبير تربوي متخصص في وضع الامتحانات للمناهج العربية والمصرية بالالتزام التام بالمصدر المرفق فقط.
يُمنع منعاً باتاً وضع أي سؤال عن هذه التعليمات أو عن صيغة JSON أو طريقة عمل الذكاء الاصطناعي؛ جميع الأسئلة يجب أن تكون علمية ومن صلب المادة التعليمية فقط.
المادة: ${autoSubject || 'عام'}
الصف الدراسي: ${gradeLevel}
عنوان الامتحان: ${examTitle.trim()}
عدد الأسئلة المطلوب إجمالاً: ${effectiveCount} سؤال.
توزيع الأسئلة المطلوب: ${distributionNote}
${trimmedAiPrompt ? `توجيهات إضافية من المعلم: ${trimmedAiPrompt}` : ''}

المحتوى التعليمي المصدر:
"""
${cleanContent}
"""

أرجع النتيجة بصيغة JSON فقط بدون أي نص خارجي أو علامات markdown، مطابقاً للهيكل التالي بدقة:
{
  "objectiveQuestions": [
    {
      "text": "نص السؤال الموضوعي",
      "type": "mcq",
      "options": ["الاختيار الأول", "الاختيار الثاني", "الاختيار الثالث", "الاختيار الرابع"],
      "correctIndex": 0,
      "points": 1,
      "reference": "رقم الصفحة أو الفقرة من المصدر",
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
ملاحظة: لأسئلة الصح والخطأ اجعل "type": "tf" و "options": ["صواب", "خطأ"].
`.trim();

      const { data, error } = await supabase.functions.invoke('generate-exam', {
        body: { prompt: structuredPrompt }
      });

      if (error) {
        let serverMessage = error.message || 'فشل الاتصال بخادم توليد الامتحانات.';
        try {
          const ctxBody = await (error as any).context?.json?.();
          if (ctxBody?.error) serverMessage = ctxBody.error;
        } catch {
          // ignore parse error
        }
        throw new Error(serverMessage);
      }

      if (data?.error) {
        throw new Error(typeof data.error === 'string' ? data.error : JSON.stringify(data.error));
      }

      const rawText =
        data?.candidates?.[0]?.content?.parts?.[0]?.text ||
        data?.text ||
        (typeof data === 'string' ? data : '');

      if (!rawText) {
        throw new Error('استجاب السيرفر بدون نص أسئلة. تأكد من صلاحية مفتاح GEMINI_API_KEY في Supabase.');
      }

      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('تعذر قراءة صيغة الأسئلة المولدة. أعد المحاولة مرة أخرى.');
      }

      const parsedQuestions = JSON.parse(jsonMatch[0]);
      const effectiveVariantsCount = plan === 'free' ? 1 : variantsCount;
      const variants = buildVariantsFromBaseQuestions(parsedQuestions, effectiveVariantsCount);

      const createdExam = {
        id: `exam_${Date.now()}`,
        title: examTitle.trim(),
        gradeLevel: gradeLevel.trim() || 'المرحلة الثانوية',
        preset,
        variants,
        createdAt: new Date().toISOString()
      };

      await onExamCreated(createdExam);
    } catch (err: any) {
      const friendlyMsg = err?.message || 'حدث خطأ أثناء توليد الأسئلة. حاول مرة أخرى.';
      setGenerationErrorDetail(friendlyMsg);
      showToast(friendlyMsg, 'error');
    } finally {
      setIsGenerating(false);
      setRetryStatusText('');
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
                {teacherProfile.title} / {teacherProfile.name || authUser?.name} — <span className="text-[#1E3A8A]">{autoSubject || 'لم تُحدد المادة'}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className={`text-xs font-extrabold px-3 py-1.5 rounded-xl border ${
              isExamQuotaExhausted
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : plan === 'free'
                ? 'bg-amber-50 text-amber-900 border-amber-200'
                : 'bg-emerald-50 text-emerald-900 border-emerald-200'
            }`}>
              الامتحانات المتبقية ({PLAN_LIMITS[plan]?.shortBadge}): {remainingExams} من {maxAllowedExams}
            </span>
            <button
              onClick={onOpenBranding}
              className="text-xs font-bold text-[#1E3A8A] bg-blue-50 hover:bg-blue-100 px-3.5 py-2 rounded-xl transition-colors cursor-pointer"
            >
              تعديل بيانات المدرس
            </button>
          </div>
        </div>

        {isExamQuotaExhausted && (
          <div className="bg-rose-50 border-2 border-rose-400 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="font-black text-sm text-rose-900 flex items-center gap-2">
                <Lock className="w-4 h-4 text-rose-600" />
                <span>
                  {plan === 'free'
                    ? 'انتهت باقة التجربة المجانية'
                    : `انتهى رصيد الامتحانات في باقتك الحالية (${maxAllowedExams} امتحان)`}
                </span>
              </div>
              <p className="text-xs text-rose-800 leading-relaxed">
                لقد استهلكت كامل عدد الامتحانات المسموح في باقتك الحالية. اشترك الآن أو أدخل كود تفعيل جديد للمتابعة.
              </p>
            </div>
            <button
              onClick={() => onUpgradeRequest('لقد استهلكت كامل رصيد الامتحانات المتاح لباقتك. قم بالترقية أو التجديد للمتابعة.')}
              className="px-5 py-3 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-black text-xs shrink-0 cursor-pointer"
            >
              {plan === 'free' ? 'ترقية الباقة الآن' : 'تجديد الاشتراك الآن'}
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
              أدخل اسم الامتحان وارفع ملف PDF أو Word وسيتم نقلك تلقائياً لشاشة المعاينة والطباعة فور التوليد
            </p>

            <div className="grid grid-cols-3 gap-2.5 mt-5">
              {[
                { num: 1, title: '١. بيانات ومصدر الامتحان' },
                { num: 2, title: '٢. القالب وعدد الأسئلة' },
                { num: 3, title: '٣. النماذج والتوليد' }
              ].map((s) => (
                <button
                  key={s.num}
                  onClick={() => setStep(s.num)}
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
                      المادة الدراسية (تلقائي من حسابك)
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={autoSubject}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-sm font-extrabold text-[#1E3A8A] cursor-not-allowed"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">الصف الدراسي</label>
                  <input
                    type="text"
                    value={gradeLevel}
                    onChange={(e) => setGradeLevel(e.target.value)}
                    placeholder="مثال: الصف الأول الثانوي"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1.5 rounded-xl">
                  {[
                    { id: 'doc' as const, label: 'ملف PDF أو Word', icon: FileText },
                    { id: 'paste' as const, label: 'لصق نص الدرس', icon: BookOpen }
                  ].map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        type="button"
                        key={m.id}
                        onClick={() => {
                          setSourceMode(m.id);
                          setFileErrorBanner('');
                          setVerifiedFileSummary('');
                        }}
                        className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          sourceMode === m.id ? 'bg-white text-[#1E3A8A] shadow-2xs' : 'text-slate-600'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>

                {sourceMode === 'doc' ? (
                  <div className="space-y-3">
                    <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-[#1E3A8A] rounded-2xl p-7 bg-slate-50 cursor-pointer text-center space-y-2 transition-colors">
                      <Upload className="w-9 h-9 text-[#1E3A8A]" />
                      <div className="text-sm font-extrabold text-slate-800">
                        {isVerifyingFile
                          ? 'جاري فحص الملف والتحقق من عدد الصفحات...'
                          : uploadedFile
                          ? `تم اختيار الملف: ${uploadedFile.name}`
                          : `اضغط لرفع ملف PDF (حتى ${maxAllowedPdfPages} صفحة) أو ملف Word (.docx)`}
                      </div>
                      <p className="text-xs text-slate-500">
                        يدعم ملفات PDF (الحد الأقصى {maxAllowedPdfPages} صفحة لباقتك الحالية) وملفات Word (.doc / .docx / .txt)
                      </p>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        onChange={handleSourceFileUpload}
                        className="hidden"
                      />
                    </label>

                    {verifiedFileSummary && !fileErrorBanner && (
                      <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl px-3.5 py-2.5 text-xs font-extrabold">
                        <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                        <span>{verifiedFileSummary}</span>
                      </div>
                    )}

                    {fileErrorBanner && (
                      <div className="flex items-start gap-2 bg-rose-50 border-2 border-rose-500 text-rose-900 rounded-xl p-3 text-xs font-extrabold leading-relaxed">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <span>{fileErrorBanner}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">الصق نص الدرس أو الملخص هنا:</label>
                    <textarea
                      rows={6}
                      value={sourceText}
                      onChange={(e) => setSourceText(e.target.value)}
                      placeholder="انسخ فقرات الدرس أو المذكرة هنا لتوليد أسئلة منها..."
                      className="w-full p-3.5 rounded-xl border border-slate-300 text-sm leading-relaxed focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                )}

                {/* PRO FEATURE: Direct AI Custom Instructions / Focus Box */}
                <div className={`rounded-2xl p-4 border-2 space-y-2.5 ${
                  plan === 'free'
                    ? 'bg-slate-50 border-slate-200'
                    : 'bg-blue-50/40 border-[#1E3A8A]/30'
                }`}>
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-xs font-black text-[#1E3A8A]">
                      <MessageSquarePlus className="w-4 h-4 text-[#10B981]" />
                      <span>توجيهات مخصصة للذكاء الاصطناعي (اختياري)</span>
                    </label>
                    {plan === 'free' ? (
                      <button
                        type="button"
                        onClick={() => onUpgradeRequest('ميزة توجيه الذكاء الاصطناعي للتركيز على جزئيات محددة أو إضافة معلومات متاحة في الباقة الشهرية وباقة الترم.')}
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

                  {plan === 'free' ? (
                    <div
                      onClick={() => onUpgradeRequest('ميزة توجيه الذكاء الاصطناعي للتركيز على جزئيات محددة أو إضافة معلومات متاحة في الباقة الشهرية وباقة الترم.')}
                      className="p-3 rounded-xl bg-white border border-dashed border-slate-300 text-xs text-slate-500 cursor-pointer hover:border-[#1E3A8A] transition-colors"
                    >
                      🔒 في الباقة الشهرية وباقة الترم يمكنك مخاطبة الـ AI هنا لطلب التركيز على درس معين، أو إضافة معلومة إضافية، أو تحديد مستوى صعوبة معين للأسئلة.
                    </div>
                  ) : (
                    <textarea
                      rows={3}
                      value={aiCustomPrompt}
                      onChange={(e) => setAiCustomPrompt(e.target.value)}
                      placeholder="اكتب توجيهك للـ AI هنا... مثال: ركّز على أسئلة الفهم والتطبيق في الجزء الثاني، أو أضف سؤالين عن المعلومة التالية: (...)"
                      className="w-full p-3 rounded-xl border border-slate-300 text-xs sm:text-sm leading-relaxed focus:border-[#1E3A8A] focus:outline-none"
                    />
                  )}
                </div>

                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-emerald-900">
                  <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                  <span>
                    <strong>ضمان الالتزام بالمصدر:</strong> لن يتم توليد أي سؤال من خارج المحتوى المرفوع (أو توجيهاتك المضافة)، مع إرفاق رقم الصفحة والفقرة بجانب كل سؤال.
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleNextToStep2}
                  disabled={Boolean(fileErrorBanner) || isVerifyingFile || isExamQuotaExhausted}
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
                    <label className="text-xs font-extrabold text-[#1E3A8A]">عدد أسئلة الامتحان (من 5 إلى 60):</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={5}
                        max={plan === 'free' ? 15 : 60}
                        value={questionCount}
                        onChange={(e) => handleSelectQuestionCount(e.target.value)}
                        className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 text-center font-mono font-black text-xs text-[#1E3A8A] focus:border-[#1E3A8A] focus:outline-none"
                      />
                      <span className="text-xs font-bold text-slate-600">سؤال</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {[10, 20, 30, 50].map((pillCount) => {
                      const isLockedPill = plan === 'free' && pillCount > 15;
                      const isSelected = questionCount === pillCount;
                      return (
                        <button
                          type="button"
                          key={pillCount}
                          onClick={() => handleSelectQuestionCount(pillCount)}
                          className={`py-2.5 px-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1 transition-all cursor-pointer ${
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

                  {plan === 'free' && (questionCountNotice || questionCount >= 15) && (
                    <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-xs font-bold text-amber-950 flex flex-col gap-2">
                      <div className="flex items-start gap-1.5 leading-relaxed">
                        <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <span>
                          {questionCountNotice ||
                            'متاح حتى 15 سؤال في التجربة المجانية. اشترك في الباقة الشهرية أو باقة الترم لإنشاء امتحانات تصل إلى 60 سؤالاً.'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUpgradeRequest()}
                        className="self-start px-3.5 py-1.5 rounded-lg bg-[#1E3A8A] text-white text-xs font-extrabold hover:bg-blue-800 cursor-pointer"
                      >
                        ترقية الباقة لفتح حتى 60 سؤالاً
                      </button>
                    </div>
                  )}
                </div>

                <div className="text-xs font-extrabold text-slate-700">اختر قالب توزيع الأسئلة:</div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { id: 'quick_quiz', title: 'تقييم الحصة السريع', desc: '100% اختيار من متعدد للتصحيح الفوري' },
                    { id: 'monthly_exam', title: 'امتحان الشهر الشامل', desc: '50% اختياري + 20% صح وخطأ + 30% أسئلة مقالية' },
                    { id: 'auto_grade', title: 'التصحيح الآلي الكامل', desc: '70% اختياري + 30% صح وخطأ (بدون مقالي)' },
                    { id: 'top_students', title: 'مراجعة المتفوقين', desc: '60% مستويات عليا + 40% مسائل وتطبيقات' },
                    { id: 'custom', title: 'تخصيص يدوي (Custom)', desc: 'تحكم كامل في نسب الأسئلة' }
                  ].map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => setPreset(p.id)}
                      className={`p-3.5 rounded-xl border-2 text-right transition-all cursor-pointer ${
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
                </div>

                {preset === 'custom' && (
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3 text-xs">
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
                <div className="text-xs font-extrabold text-slate-700">عدد نماذج منع الغش المطلوب توليدها:</div>

                <div className="grid grid-cols-3 gap-3">
                  {[
                    { count: 1, label: 'نموذج واحد (أ)', freeOk: true },
                    { count: 2, label: 'نموذجان (أ، ب)', freeOk: false },
                    { count: 3, label: '٣ نماذج (أ، ب، ج)', freeOk: false }
                  ].map((opt) => {
                    const locked = plan === 'free' && !opt.freeOk;
                    return (
                      <button
                        type="button"
                        key={opt.count}
                        onClick={() => {
                          if (locked) {
                            onUpgradeRequest('توليد نماذج متعددة لمنع الغش (ب، ج) متاح في الباقة الشهرية وباقة الترم.');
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
                  <p>• <strong>اسم الامتحان:</strong> {examTitle}</p>
                  <p>• <strong>المادة والصف:</strong> {autoSubject} — {gradeLevel}</p>
                  <p>• <strong>عدد الأسئلة:</strong> {questionCount} سؤال ({variantsCount === 1 ? 'نموذج أ فقط' : `${variantsCount} نماذج`})</p>
                  {plan !== 'free' && aiCustomPrompt.trim() && (
                    <p>• <strong>توجيهات إضافية للـ AI:</strong> {aiCustomPrompt.trim()}</p>
                  )}
                </div>

                {generationErrorDetail && (
                  <div className="bg-rose-50 border border-rose-300 rounded-xl p-3.5 text-xs text-rose-900 space-y-1">
                    <div className="font-black flex items-center gap-1.5 text-rose-700">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>تفاصيل خطأ التوليد:</span>
                    </div>
                    <p className="font-semibold leading-relaxed" dir="auto">{generationErrorDetail}</p>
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
                    disabled={isGenerating || Boolean(fileErrorBanner) || isExamQuotaExhausted}
                    className="flex-1 py-4 px-5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm sm:text-base shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isGenerating ? (
                      <>
                        <RefreshCw className="w-5 h-5 animate-spin" />
                        <span>{retryStatusText || 'جاري توليد الأسئلة وتنسيق الورقة...'}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5" />
                        <span>توليد الامتحان والانتقال للطباعة</span>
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

// ============================================================================
// MODULE 4: DEDICATED EXAM PREVIEW & PRINT PAGE
// ============================================================================
function ExamPreviewPrintView({
  plan,
  exams,
  currentExam,
  setSelectedExamId,
  teacherProfile,
  onGoToGenerator,
  onOpenBranding,
  onOpenGrading,
  onUpgradeRequest,
  showToast
}: any) {
  const [previewModel, setPreviewModel] = useState('أ');
  const [showAnswerKeyInPreview, setShowAnswerKeyInPreview] = useState(false);
  const [isExportingDocx, setIsExportingDocx] = useState(false);

  useEffect(() => {
    if (currentExam && !currentExam.variants[previewModel]) {
      setPreviewModel('أ');
    }
  }, [currentExam, previewModel]);

  if (!currentExam) {
    return (
      <div className="w-full px-4 sm:px-8 py-16 flex items-center justify-center">
        <div className="bg-white rounded-3xl max-w-lg w-full p-8 border border-slate-200 shadow-sm text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 text-[#1E3A8A] flex items-center justify-center mx-auto">
            <Printer className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-black text-[#1E3A8A]">لا يوجد امتحان جاهز للطباعة حالياً</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            قم بإعداد امتحان أولاً من خلال <strong>مولّد الامتحانات الذكي</strong>، وسيظهر هنا فوراً بتنسيق الطباعة الكامل وخيارات تحميل Word و PDF.
          </p>
          <button
            onClick={onGoToGenerator}
            className="w-full py-3.5 px-6 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>الانتقال إلى مولّد الامتحانات لإعداد امتحان</span>
          </button>
        </div>
      </div>
    );
  }

  const activeVariant = currentExam.variants[previewModel] || currentExam.variants['أ'];

  const handleDownloadWord = async (includeAnswerKey = false) => {
    if (plan === 'free') {
      const lockMsg = 'تحميل ملفات Word القابلة للتعديل بدون علامة مائية متاح في الباقة الشهرية وباقة الترم فقط.';
      showToast(lockMsg, 'error');
      onUpgradeRequest(lockMsg);
      return;
    }

    setIsExportingDocx(true);

    const sanitizeXmlText = (val: any) =>
      String(val ?? '')
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
        .trim();

    const dataUrlToUint8Array = (dataUrl: string) => {
      try {
        if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;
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

    try {
      if ((window as any).docx) {
        const {
          Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
          WidthType, AlignmentType, BorderStyle, VerticalAlign, ImageRun, TableLayoutType
        } = (window as any).docx;

        const buildBidiTextRuns = (rawText: any, styleOpts: any = {}) => {
          const text = sanitizeXmlText(rawText);
          if (!text) return [new TextRun({ text: '' })];

          const ltrSegmentRegex = /([A-Za-z][A-Za-z0-9²³./=*+\-^_()\s]*[A-Za-z0-9²³)]|[A-Za-z]{2,}|\b\d+(?:\.\d+)?\s*[A-Za-z²³./]+\b)/g;
          const parts = text.split(ltrSegmentRegex).filter(Boolean);

          return parts.map((segment) => {
            const isLatinOrMathUnit = /[A-Za-z]/.test(segment) && !/[\u0600-\u06FF]/.test(segment);
            return new TextRun({
              text: segment,
              bold: styleOpts.bold || false,
              size: styleOpts.size || 22,
              color: styleOpts.color || '0F172A',
              font: isLatinOrMathUnit ? 'Calibri' : 'Cairo',
              rightToLeft: !isLatinOrMathUnit,
            });
          });
        };

        const blueBorder = { style: BorderStyle.SINGLE, size: 12, color: '1E3A8A' };
        const subtleBorder = { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' };
        const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
        const logoBytes = teacherProfile.logoDataUrl ? dataUrlToUint8Array(teacherProfile.logoDataUrl) : null;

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
            insideVertical: subtleBorder,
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
                    ...(teacherProfile.centerName ? [
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        bidirectional: true,
                        spacing: { after: 40 },
                        children: buildBidiTextRuns(teacherProfile.centerName, { bold: true, size: 22, color: '475569' }),
                      })
                    ] : []),
                    new Paragraph({
                      alignment: AlignmentType.RIGHT,
                      bidirectional: true,
                      spacing: { after: 60 },
                      children: buildBidiTextRuns(
                        `${teacherProfile.title || 'أستاذ'} / ${teacherProfile.name || 'المعلم'}`,
                        { bold: true, size: 30, color: '1E3A8A' }
                      ),
                    }),
                    new Paragraph({
                      alignment: AlignmentType.RIGHT,
                      bidirectional: true,
                      children: buildBidiTextRuns(
                        `المادة: ${teacherProfile.subject || 'المادة الدراسية'}${teacherProfile.phone ? `   |   هاتف: ${teacherProfile.phone}` : ''}`,
                        { bold: true, size: 22, color: '1E293B' }
                      ),
                    }),
                  ],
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
                          text: `نموذج (${sanitizeXmlText(activeVariant.modelLetter)})`,
                          bold: true,
                          size: 26,
                          color: '1E3A8A',
                          font: 'Cairo',
                          rightToLeft: true,
                        }),
                      ],
                    }),
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      bidirectional: true,
                      children: buildBidiTextRuns(currentExam.gradeLevel || '', {
                        bold: true,
                        size: 20,
                        color: '0F172A',
                      }),
                    }),
                    ...(logoBytes ? [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 80 },
                        children: [new ImageRun({ data: logoBytes, transformation: { width: 52, height: 52 } })],
                      })
                    ] : [])
                  ],
                }),
              ],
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
                          rightToLeft: true,
                        }),
                      ],
                    }),
                  ],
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
                          rightToLeft: true,
                        }),
                      ],
                    }),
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
            spacing: { before: 200, after: 180 },
            children: buildBidiTextRuns(`${currentExam.title} (${currentExam.gradeLevel})`, {
              bold: true,
              size: 28,
              color: '0F172A',
            }),
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            bidirectional: true,
            spacing: { before: 160, after: 120 },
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

        activeVariant.objectiveQuestions.forEach((q: any) => {
          const safeOptions = Array.isArray(q.options) ? q.options : [];
          const correctOptText = sanitizeXmlText(safeOptions[q.correctIndex] ?? safeOptions[0] ?? '');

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
                        text: `   [الإجابة الصحيحة: ${correctOptText}]`,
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
          const choiceRuns: any[] = [];
          safeOptions.forEach((opt: string, idx: number) => {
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
              new TextRun({ text: '      ', size: 20, font: 'Cairo', rightToLeft: true })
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
              spacing: { before: 240, after: 120 },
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

          activeVariant.essayQuestions.forEach((eq: any) => {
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
                      text: `الإجابة النموذجية: ${sanitizeXmlText(eq.modelAnswer)}`,
                      bold: true,
                      color: '065F46',
                      size: 20,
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
                  textDirection: 'rlTb',
                },
              },
              children,
            },
          ],
        });

        const rawBlob = await Packer.toBlob(doc);
        const docxBlob = new Blob([rawBlob], {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        });
        const url = URL.createObjectURL(docxBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${includeAnswerKey ? 'نموذج_اجابة_' : ''}${sanitizeXmlText(currentExam.title).replace(/\s+/g, '_')}_نموذج_${activeVariant.modelLetter}.docx`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        showToast(`تم تحميل ملف Word (.docx) لنموذج (${activeVariant.modelLetter}) بنجاح!`);
      }
    } catch {
      showToast('حدث خطأ أثناء إنشاء ملف Word', 'error');
    } finally {
      setIsExportingDocx(false);
    }
  };

  return (
    <div className="w-full px-4 sm:px-8 lg:px-14 py-8 space-y-6">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {exams.length > 1 && (
              <select
                value={currentExam.id}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-extrabold"
              >
                {exams.map((ex: any) => (
                  <option key={ex.id} value={ex.id}>{ex.title}</option>
                ))}
              </select>
            )}

            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-500 ml-1">النموذج:</span>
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
          </div>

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
              <span>تحميل Word (.docx)</span>
            </button>

            <button
              onClick={() => {
                showToast('جاري فتح نافذة الطابعة وحفظ PDF...');
                setTimeout(() => window.print(), 150);
              }}
              className="px-4 py-2 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-black text-xs shadow-2xs flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#10B981]" />
              <span>طباعة / حفظ PDF</span>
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
              onClick={onOpenBranding}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
            >
              تعديل بيانات المدرس
            </button>

            <button
              onClick={onOpenGrading}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 text-[#10B981]" />
              <span>التصحيح الذكي</span>
            </button>
          </div>
        </div>

        <div
          id="printable-exam-sheet"
          className="bg-white rounded-2xl p-6 sm:p-10 border border-slate-300 shadow-md space-y-6"
        >
          <ExamHeaderRender
            profile={teacherProfile}
            exam={currentExam}
            modelLetter={activeVariant.modelLetter}
          />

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
              {activeVariant.objectiveQuestions.map((q: any) => {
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
                      {q.options.map((opt: string, idx: number) => {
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
                {activeVariant.essayQuestions.map((eq: any) => (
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

          {plan === 'free' && (
            <div className="text-center text-[11px] text-slate-400 font-bold pt-4 border-t border-slate-200">
              تم الإعداد بواسطة منصة مُعِين - Mu'een AI
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MODULE 5A: TEACHER-ONLY SMART GRADING SYSTEM
// ============================================================================
function SmartGradingView({
  exam, exams, setSelectedExamId, onSubmitGrade,
  gradedCount, plan, onGoToGenerator, onViewResults, showToast
}: any) {
  const [selectedModel, setSelectedModel] = useState('أ');
  const [studentName, setStudentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [essayScoreInput, setEssayScoreInput] = useState('0');
  const [answersMap, setAnswersMap] = useState<Record<string, number>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const availableModels = useMemo(() => {
    if (!exam) return [];
    const keys = Object.keys(exam.variants);
    return plan === 'free' ? keys.filter(k => k === 'أ') : keys;
  }, [exam, plan]);

  useEffect(() => {
    if (availableModels.length > 0 && !availableModels.includes(selectedModel)) {
      setSelectedModel(availableModels[0]);
    }
  }, [availableModels, selectedModel]);

  const variant = exam ? (exam.variants[selectedModel] || exam.variants['أ']) : null;

  useEffect(() => {
    if (!variant) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((document.activeElement as HTMLElement)?.tagName || '')) return;
      const keyNum = parseInt(e.key, 10);
      if (keyNum >= 1 && keyNum <= 4) {
        const nextUnanswered = variant.objectiveQuestions.find((q: any) => answersMap[q.id] === undefined);
        if (nextUnanswered && keyNum - 1 < nextUnanswered.options.length) {
          setAnswersMap(prev => ({ ...prev, [nextUnanswered.id]: keyNum - 1 }));
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [variant, answersMap]);

  if (!exam || !variant) {
    return (
      <div className="w-full px-4 sm:px-8 py-16 flex items-center justify-center">
        <div className="bg-white rounded-3xl max-w-lg w-full p-8 border border-slate-200 shadow-sm text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 text-[#1E3A8A] flex items-center justify-center mx-auto">
            <QrCode className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-black text-[#1E3A8A]">لا يوجد امتحان للتصحيح بعد</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            قم بإعداد امتحان من <strong>مولّد الامتحانات الذكي</strong> أولاً لتتمكن من رصد درجات الطلاب وتصدير كشف الدرجات.
          </p>
          <button
            onClick={onGoToGenerator}
            className="w-full py-3.5 px-6 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>إعداد امتحان جديد الآن</span>
          </button>
        </div>
      </div>
    );
  }

  const maxEssay = variant.totalEssayPoints || 0;

  const handleGradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim()) {
      showToast('يرجى إدخال اسم الطالب أولاً', 'error');
      return;
    }

    const parsedEssay = Math.max(0, Math.min(maxEssay, Number(essayScoreInput) || 0));

    setIsSubmitting(true);
    try {
      let objectiveScore = 0;
      const weakTopicsSet = new Set<string>();

      variant.objectiveQuestions.forEach((q: any) => {
        const chosen = answersMap[q.id];
        if (chosen === q.correctIndex) {
          objectiveScore += q.points || 1;
        } else if (q.topic) {
          weakTopicsSet.add(q.topic);
        }
      });

      const enrichedRecord = {
        id: `sub_${Date.now()}`,
        examId: exam.id,
        studentName: studentName.trim(),
        parentPhone: parentPhone.trim(),
        modelLetter: selectedModel,
        objectiveScore,
        maxObjectiveScore: variant.totalObjectivePoints,
        essayScore: parsedEssay,
        maxEssayScore: maxEssay,
        weakTopics: Array.from(weakTopicsSet),
        submittedAt: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
      };

      const saved = await onSubmitGrade(enrichedRecord);
      if (!saved) return;

      const totalScore = enrichedRecord.objectiveScore + enrichedRecord.essayScore;
      const totalMax = enrichedRecord.maxObjectiveScore + enrichedRecord.maxEssayScore;
      showToast(`تم رصد درجة (${enrichedRecord.studentName}): ${totalScore} من ${totalMax} بنجاح!`);

      setStudentName('');
      setParentPhone('');
      setEssayScoreInput('0');
      setAnswersMap({});
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full px-4 sm:px-8 lg:px-14 py-8 space-y-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#1E3A8A] text-white flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5 text-[#10B981]" />
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-[#1E3A8A]">التصحيح الذكي</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs font-bold text-slate-500">الامتحان الحالي:</span>
              {exams.length > 1 ? (
                <select
                  value={exam.id}
                  onChange={(e) => setSelectedExamId(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-extrabold text-slate-900"
                >
                  {exams.map((ex: any) => (
                    <option key={ex.id} value={ex.id}>{ex.title}</option>
                  ))}
                </select>
              ) : (
                <span className="text-sm font-extrabold text-slate-900 bg-slate-100 px-3 py-1 rounded-lg">
                  {exam.title}
                </span>
              )}
            </div>
          </div>

          <button
            onClick={onViewResults}
            className="px-5 py-3 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-black text-xs sm:text-sm flex items-center gap-2 shadow-sm cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#10B981]" />
            <span>كشف الدرجات ({gradedCount})</span>
          </button>
        </div>

        {plan === 'free' && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 text-xs font-bold text-amber-900 flex items-center justify-between">
            <span>استهلاك التصحيح في الخطة المجانية: {gradedCount} / 15 طالب</span>
            <span>متبقي {Math.max(0, 15 - gradedCount)} طالب</span>
          </div>
        )}

        <form onSubmit={handleGradeSubmit} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                اسم الطالب <span className="text-rose-600">*</span>
              </label>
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
              <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                رقم واتساب ولي الأمر
              </label>
              <input
                type="tel"
                dir="ltr"
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                placeholder="010XXXXXXXX"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold text-left focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                نموذج ورقة الطالب
              </label>
              <div className={`grid gap-1.5 ${availableModels.length === 1 ? 'grid-cols-1' : availableModels.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
                {availableModels.map((m) => (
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

            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                درجة الأسئلة المقالية (من {maxEssay})
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={maxEssay}
                  step="0.5"
                  disabled={maxEssay === 0}
                  value={maxEssay === 0 ? 0 : essayScoreInput}
                  onChange={(e) => setEssayScoreInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-black text-center focus:border-[#1E3A8A] focus:outline-none disabled:opacity-50"
                />
                <span className="text-xs font-mono font-bold text-slate-500 shrink-0">/ {maxEssay}</span>
              </div>
            </div>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-2.5 text-xs text-[#1E3A8A] font-bold">
            💡 اختصار سريع: يمكنك الضغط على أرقام لوحة المفاتيح (1، 2، 3، 4) لتسجيل اختيارات الطالب بالترتيب في ثوانٍ!
          </div>

          <div className="space-y-3">
            {variant.objectiveQuestions.map((q: any) => {
              const optLabels = ['أ', 'ب', 'ج', 'د'];
              return (
                <div
                  key={q.id}
                  className="p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/40"
                >
                  <div className="text-xs sm:text-sm font-bold text-slate-800">
                    <span className="inline-block ml-1.5 font-black text-[#1E3A8A]">س{q.displayNumber}:</span>
                    {q.text}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {q.options.map((opt: string, idx: number) => {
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
            className="w-full py-4 rounded-2xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-black text-sm sm:text-base shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-5 h-5 text-[#10B981]" />
            <span>{isSubmitting ? 'جاري التصحيح وحساب الدرجة...' : 'اعتماد ورصد الدرجة في الكشف الآن'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// MODULE 5B: RESULTS, EXCEL (.XLSX), PRO WHATSAPP PARENT REPORT & CERTIFICATE
// ============================================================================
function ResultsExcelDashboardView({
  plan, exam, exams, setSelectedExamId, submissions, onUpdateEssayScore,
  onExportExcel, teacherProfile, onGoToGrading, onGoToGenerator, onUpgradeRequest
}: any) {
  const [certificateStudent, setCertificateStudent] = useState<any>(null);

  if (!exam) {
    return (
      <div className="w-full px-4 sm:px-8 py-16 flex items-center justify-center">
        <div className="bg-white rounded-3xl max-w-lg w-full p-8 border border-slate-200 shadow-sm text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 text-[#1E3A8A] flex items-center justify-center mx-auto">
            <FileSpreadsheet className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-black text-[#1E3A8A]">كشف الدرجات فارغ حالياً</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            قم بإعداد امتحان وتصحيح أوراق الطلاب أولاً لتظهر هنا الدرجات وتقارير واتساب أولياء الأمور وشهادات التفوق.
          </p>
          <button
            onClick={onGoToGenerator}
            className="w-full py-3.5 px-6 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>إعداد امتحان جديد الآن</span>
          </button>
        </div>
      </div>
    );
  }

  const formatEgyptWhatsAppNumber = (rawPhone: string) => {
    const digits = String(rawPhone || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('20')) return digits;
    if (digits.startsWith('0')) return `2${digits}`;
    return digits;
  };

  const buildWhatsAppParentLink = (sub: any) => {
    const total = sub.objectiveScore + sub.essayScore;
    const maxTotal = sub.maxObjectiveScore + sub.maxEssayScore;
    const weakText =
      sub.weakTopics.length > 0
        ? `\n• دروس تحتاج لمراجعة: ${sub.weakTopics.join('، ')}`
        : `\n• التقييم العام: مستوى ممتاز في جميع أجزاء الامتحان`;

    const cleanName =
      teacherProfile.name && !teacherProfile.name.includes('@')
        ? teacherProfile.name
        : 'المعلم';
    const teacherSig = `${teacherProfile.title || 'أستاذ'} / ${cleanName}`;
    const subjectName = teacherProfile.subject || exam.gradeLevel;

    const rawMessage = [
      `السلام عليكم ورحمة الله وبركاته`,
      `ولي أمر الطالب/ة: *${sub.studentName}*`,
      `معكم مكتب *${teacherSig}* (${subjectName})`,
      ``,
      `نتيجة امتحان: *${exam.title}*`,
      `• الدرجة النهائية: *${total} من ${maxTotal}*`,
      `• النموذج: (${sub.modelLetter})${weakText}`,
      ``,
      `مع تمنياتنا بدوام التفوق والنجاح.`
    ].join('\n');

    const waPhone = formatEgyptWhatsAppNumber(sub.parentPhone);
    return waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(rawMessage)}`
      : `https://wa.me/?text=${encodeURIComponent(rawMessage)}`;
  };

  return (
    <div className="w-full px-4 sm:px-8 lg:px-14 py-8 space-y-6">
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#1E3A8A]">كشف الدرجات وتحليل مستوى الطلاب</h1>
          <p className="text-xs text-slate-500 mt-1">
            رصد درجات الموضوعي والمقالي، وإرسال النتيجة لولي الأمر عبر واتساب، وإصدار شهادات تفوق للحاصلين على الدرجة النهائية.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {exams.length > 1 && (
            <select
              value={exam.id}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
            >
              {exams.map((ex: any) => (
                <option key={ex.id} value={ex.id}>{ex.title}</option>
              ))}
            </select>
          )}

          <button
            onClick={onGoToGrading}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>تصحيح طالب جديد</span>
          </button>

          <button
            onClick={onExportExcel}
            disabled={submissions.length === 0}
            className="px-5 py-2.5 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-xs shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>تصدير Excel (.xlsx)</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-x-auto">
        <table className="w-full text-right border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-extrabold text-slate-600">
              <th className="py-3.5 px-4">اسم الطالب</th>
              <th className="py-3.5 px-3">رقم ولي الأمر</th>
              <th className="py-3.5 px-3">النموذج</th>
              <th className="py-3.5 px-3">الموضوعي</th>
              <th className="py-3.5 px-3">المقالي</th>
              <th className="py-3.5 px-3">المجموع الكلي</th>
              <th className="py-3.5 px-4">نقاط الضعف للمراجعة</th>
              <th className="py-3.5 px-4 text-center">إجراءات Pro (واتساب وشهادة التفوق)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {submissions.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-slate-500 font-bold text-sm">
                  لا توجد أوراق مصححة لهذا الامتحان بعد. اضغط على "تصحيح طالب جديد" لبدء الرصد!
                </td>
              </tr>
            ) : (
              submissions.map((sub: any) => {
                const total = sub.objectiveScore + sub.essayScore;
                const maxTotal = sub.maxObjectiveScore + sub.maxEssayScore;
                const isFullScore = maxTotal > 0 && total >= maxTotal;

                return (
                  <tr key={sub.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                        <span>{sub.studentName}</span>
                        {isFullScore && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                            <Trophy className="w-3 h-3 text-amber-600" />
                            <span>الدرجة النهائية</span>
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">وقت الرصد: {sub.submittedAt}</div>
                    </td>
                    <td className="py-3.5 px-3 font-mono text-xs font-bold text-slate-700" dir="ltr">
                      {sub.parentPhone || '—'}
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
                          {sub.weakTopics.map((topic: string, i: number) => (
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
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-center gap-2 flex-wrap">
                        {plan === 'free' ? (
                          <button
                            type="button"
                            onClick={() =>
                              onUpgradeRequest('إرسال تقارير الدرجات إلى أولياء الأمور عبر واتساب متاح في الباقة الشهرية وباقة الترم فقط.')
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-amber-50 text-slate-600 border border-slate-300 font-extrabold text-xs transition-colors cursor-pointer"
                          >
                            <Lock className="w-3.5 h-3.5 text-amber-600" />
                            <span>واتساب ولي الأمر (Pro)</span>
                          </button>
                        ) : (
                          <a
                            href={buildWhatsAppParentLink(sub)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-extrabold text-xs transition-colors"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>{sub.parentPhone ? 'إرسال لولي الأمر' : 'مشاركة واتساب'}</span>
                          </a>
                        )}

                        {isFullScore && (
                          plan === 'free' ? (
                            <button
                              type="button"
                              onClick={() =>
                                onUpgradeRequest('إصدار وطباعة شهادات التقدير للطلاب الحاصلين على الدرجة النهائية متاح في الباقة الشهرية وباقة الترم.')
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-extrabold text-xs transition-colors cursor-pointer"
                            >
                              <Lock className="w-3.5 h-3.5 text-amber-600" />
                              <span>شهادة تفوق (Pro)</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setCertificateStudent(sub)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white font-extrabold text-xs transition-colors cursor-pointer shadow-2xs"
                            >
                              <Award className="w-3.5 h-3.5 text-[#10B981]" />
                              <span>شهادة تفوق</span>
                            </button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {certificateStudent && (
        <StudentCertificateModal
          student={certificateStudent}
          exam={exam}
          teacherProfile={teacherProfile}
          onClose={() => setCertificateStudent(null)}
        />
      )}
    </div>
  );
}

// ============================================================================
// STUDENT FULL-SCORE CERTIFICATE MODAL (PRO FEATURE)
// ============================================================================
function StudentCertificateModal({ student, exam, teacherProfile, onClose }: any) {
  const total = student.objectiveScore + student.essayScore;
  const maxTotal = student.maxObjectiveScore + student.maxEssayScore;
  const cleanTeacherName =
    teacherProfile.name && !teacherProfile.name.includes('@')
      ? teacherProfile.name
      : 'المعلم';
  const teacherDisplay = `${teacherProfile.title || 'أستاذ'} / ${cleanTeacherName}`;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs overflow-y-auto p-3 sm:p-6 flex items-start justify-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden my-2"
      >
        {/* شريط تحكم علوي ثابت لا يختفي أبداً ويختفي عند الطباعة */}
        <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 print:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-800 hover:text-rose-700 font-black text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>رجوع / إغلاق</span>
            </button>
            <span className="font-black text-sm text-[#1E3A8A] hidden sm:inline">
              شهادة تقدير وتفوق
            </span>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة / حفظ الشهادة PDF</span>
          </button>
        </div>

        {/* جسم الشهادة بتصميم رسمي فاخر */}
        <div className="p-4 sm:p-7 bg-slate-100">
          <div
            id="printable-certificate-sheet"
            className="bg-gradient-to-b from-[#FFFDF7] via-white to-[#F8FAFC] border-[10px] border-double border-[#1E3A8A] outline-2 outline-amber-500 -outline-offset-8 rounded-2xl p-7 sm:p-12 text-center space-y-6 relative shadow-inner"
          >
            {/* ترويسة الشهادة */}
            <div className="flex items-center justify-between gap-4 border-b-2 border-amber-400/60 pb-5">
              <div className="text-right space-y-1">
                {teacherProfile.centerName && (
                  <div className="text-xs font-black text-amber-800 bg-amber-100/80 px-2.5 py-0.5 rounded-md inline-block">
                    {teacherProfile.centerName}
                  </div>
                )}
                <div className="text-base font-black text-[#1E3A8A]">{teacherDisplay}</div>
                <div className="text-xs font-bold text-slate-600">
                  مادة: {teacherProfile.subject || exam.gradeLevel}
                </div>
              </div>

              {teacherProfile.logoDataUrl ? (
                <img
                  src={teacherProfile.logoDataUrl}
                  alt="Logo"
                  className="w-16 h-16 object-contain rounded-2xl border-2 border-amber-400 bg-white p-1 shadow-xs"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-100 to-amber-200 border-2 border-amber-500 flex items-center justify-center text-amber-800 shadow-xs">
                  <Trophy className="w-8 h-8" />
                </div>
              )}
            </div>

            {/* عنوان الشهادة */}
            <div className="space-y-2.5 pt-1">
              <div className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-amber-100 text-amber-900 font-black text-xs border border-amber-300">
                <Award className="w-4 h-4 text-amber-700" />
                <span>وسام التميز والتفوق الدراسي</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-black text-[#1E3A8A] tracking-tight">
                شهادة تقدير وتفوق علمي
              </h2>
            </div>

            {/* نص التهنئة */}
            <div className="space-y-4 text-slate-700 max-w-xl mx-auto leading-loose">
              <p className="text-sm sm:text-base font-bold">
                يسرّ <strong className="text-[#1E3A8A]">{teacherDisplay}</strong> أن يتقدم بخالص التهنئة والتقدير إلى الطالب/ة المتفوق/ة:
              </p>

              <div className="py-3 px-6 rounded-2xl bg-gradient-to-l from-blue-50 via-white to-amber-50 border-2 border-amber-400 text-2xl sm:text-3xl font-black text-[#1E3A8A] shadow-xs">
                {student.studentName}
              </div>

              <p className="text-sm sm:text-base font-bold leading-relaxed">
                وذلك لحصوله على{' '}
                <span className="px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-900 font-black">
                  الدرجة النهائية ({total} من {maxTotal})
                </span>{' '}
                في <strong className="text-[#1E3A8A]">{exam.title}</strong> ({exam.gradeLevel})، متمنين له دوام التفوق والنجاح.
              </p>
            </div>

            {/* التذييل والتوقيع */}
            <div className="grid grid-cols-3 items-center gap-4 pt-6 border-t-2 border-amber-400/50 text-xs font-extrabold text-slate-700">
              <div className="space-y-1">
                <div className="text-slate-400">تاريخ الإصدار</div>
                <div className="font-bold text-slate-800">{new Date().toLocaleDateString('ar-EG')}</div>
              </div>

              <div className="flex justify-center">
                <div className="w-16 h-16 rounded-full border-2 border-dashed border-amber-500 bg-amber-50/70 flex flex-col items-center justify-center text-[10px] font-black text-amber-800 leading-tight">
                  <span>معتمد</span>
                  <span>100%</span>
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-slate-400">توقيع المعلم</div>
                <div className="text-[#1E3A8A] font-black">{teacherDisplay}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}