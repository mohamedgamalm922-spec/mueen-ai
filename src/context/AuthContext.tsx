import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import type { Center, Exam, PlanType, Submission, TeacherProfile } from '../types';
import { PLAN_LIMITS } from '../lib/variantBuilder';

type SubmissionInput = Omit<Submission, 'id' | 'submittedAt'> & {
  studentCode?: string | null;
};

interface AuthContextValue {
  teacher: TeacherProfile | null;
  center: Center | null;
  isLoading: boolean;
  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
  exams: Exam[];
  submissions: Submission[];
  refreshCloudData: () => Promise<void>;
  updateTeacherProfile: (updates: Partial<TeacherProfile>) => Promise<boolean>;
  saveNewExam: (examData: Omit<Exam, 'id' | 'teacherId' | 'createdAt'>) => Promise<Exam | null>;
  deleteExam: (examId: string) => Promise<boolean>;
  addSubmission: (subData: SubmissionInput) => Promise<boolean>;
  updateEssayScore: (subId: string, newScore: number) => Promise<void>;
  activatePlanCode: (code: string) => Promise<{ ok: boolean; message: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const CACHE_KEY = 'mueen_auth_cache_v1';

interface CachedSnapshot {
  userId: string;
  teacher: TeacherProfile;
  center: Center | null;
  exams: Exam[];
  submissions: Submission[];
}

function readCache(): CachedSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedSnapshot;
    if (!parsed?.userId || !parsed?.teacher) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(snapshot: CachedSnapshot) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // تجاهل الخطأ لو مساحة localStorage ممتلئة
  }
}

function clearCache() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CACHE_KEY);
  } catch {
    // ignore
  }
}

function detectRecoveryFromUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash || '';
  const search = window.location.search || '';
  return hash.includes('type=recovery') || search.includes('type=recovery');
}

const PLAN_LABELS: Record<string, string> = {
  teacher: 'باقة الأستاذ (فردي)',
  small_center: 'باقة السنتر الصغير',
  large_center: 'باقة السنتر الكبير',
  monthly: 'باقة الأستاذ (فردي)',
  term: 'باقة السنتر الصغير',
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const initialCache = !detectRecoveryFromUrl() ? readCache() : null;

  const [teacher, setTeacher] = useState<TeacherProfile | null>(initialCache?.teacher ?? null);
  const [center, setCenter] = useState<Center | null>(initialCache?.center ?? null);
  const [exams, setExams] = useState<Exam[]>(initialCache?.exams ?? []);
  const [submissions, setSubmissions] = useState<Submission[]>(initialCache?.submissions ?? []);
  const [isLoading, setIsLoading] = useState(!initialCache);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(() =>
    detectRecoveryFromUrl()
  );

  const inFlightUserRef = useRef<string | null>(null);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
    if (typeof window !== 'undefined' && window.location.hash.includes('type=recovery')) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  const loadTeacherData = useCallback(
    async (userId: string, email: string, meta?: any, force = false) => {
      if (!force && inFlightUserRef.current === userId) return;
      inFlightUserRef.current = userId;

      const cleanEmail = email.trim().toLowerCase();

      try {
        const [teacherRes, ownedCenterRes, memberCenterRes, examsRes] = await Promise.all([
          supabase.from('teachers').select('*').eq('id', userId).maybeSingle(),
          supabase.from('centers').select('*').eq('owner_id', userId).limit(1).maybeSingle(),
          supabase
            .from('center_members')
            .select('center_id, centers(*)')
            .eq('user_id', userId)
            .limit(1)
            .maybeSingle(),
          supabase
            .from('exams')
            .select('*')
            .eq('teacher_id', userId)
            .order('created_at', { ascending: false }),
        ]);

        let row = teacherRes.data;
        if (teacherRes.error || !row) {
          const initialProfile = {
            id: userId,
            email: cleanEmail,
            full_name: meta?.full_name || cleanEmail.split('@')[0],
            subject: meta?.subject || '',
            plan: 'free',
            exams_limit: 3,
            exams_created_count: 0,
          };
          const { data: inserted } = await supabase
            .from('teachers')
            .upsert(initialProfile, { onConflict: 'id' })
            .select()
            .maybeSingle();
          row = inserted || initialProfile;
        }

        const isExpired =
          row.plan !== 'free' &&
          row.plan_expires_at &&
          new Date(row.plan_expires_at) < new Date();

        const activePlan: PlanType = isExpired ? 'free' : row.plan || 'free';
        const activeLimit = isExpired
          ? 3
          : row.exams_limit || PLAN_LIMITS[activePlan]?.maxExams || 3;

        const mappedTeacher: TeacherProfile = {
          id: userId,
          email: row.email || cleanEmail,
          fullName: row.full_name || meta?.full_name || cleanEmail.split('@')[0],
          title: row.title || 'أستاذ',
          subject: row.subject || meta?.subject || '',
          centerName: row.center_name || '',
          phone: row.phone || '',
          logoUrl: row.logo_url || '',
          headerStyle: row.header_style || 'modern',
          plan: activePlan,
          examsLimit: activeLimit,
          examsCreatedCount: row.exams_created_count || 0,
          planExpiresAt: row.plan_expires_at || null,
          isAdmin: Boolean(row.is_admin),
        };
        setTeacher(mappedTeacher);

        const resolvedCenter: Center | null =
          (ownedCenterRes.data as Center | null) ||
          (((memberCenterRes.data as any)?.centers as Center) || null);
        setCenter(resolvedCenter);

        let mappedExams: Exam[] = [];
        let mappedSubmissions: Submission[] = [];

        if (examsRes.data) {
          mappedExams = examsRes.data.map((ex: any) => ({
            id: ex.id,
            teacherId: ex.teacher_id,
            title: ex.title,
            gradeLevel: ex.grade_level,
            presetUsed: ex.preset_used,
            variants: ex.variants,
            createdAt: ex.created_at,
          }));
          setExams(mappedExams);

          if (mappedExams.length > 0) {
            const examIds = mappedExams.map((e) => e.id);
            const { data: cloudSubs } = await supabase
              .from('submissions')
              .select('*')
              .in('exam_id', examIds)
              .order('submitted_at', { ascending: false });

            if (cloudSubs) {
              mappedSubmissions = cloudSubs.map((s: any) => ({
                id: s.id,
                examId: s.exam_id,
                studentId: s.student_id || null,
                centerId: s.center_id || null,
                studentCode: s.student_code || '',
                studentName: s.student_name,
                parentPhone: s.parent_phone || '',
                modelLetter: s.model_letter,
                objectiveScore: Number(s.objective_score) || 0,
                maxObjectiveScore: Number(s.max_objective_score) || 0,
                essayScore: Number(s.essay_score) || 0,
                maxEssayScore: Number(s.max_essay_score) || 0,
                weakTopics: s.weak_topics || [],
                submittedAt: new Date(s.submitted_at).toLocaleTimeString('ar-EG', {
                  hour: '2-digit',
                  minute: '2-digit',
                }),
              })) as Submission[];
            }
          }
          setSubmissions(mappedSubmissions);
        }

        writeCache({
          userId,
          teacher: mappedTeacher,
          center: resolvedCenter,
          exams: mappedExams,
          submissions: mappedSubmissions,
        });
      } finally {
        inFlightUserRef.current = null;
        setIsLoading(false);
      }
    },
    []
  );

  const refreshCloudData = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session?.user) {
      await loadTeacherData(
        data.session.user.id,
        data.session.user.email || '',
        data.session.user.user_metadata,
        true
      );
    }
  }, [loadTeacherData]);

  useEffect(() => {
    const recoveryInUrl = detectRecoveryFromUrl();

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (recoveryInUrl) {
        setIsPasswordRecovery(true);
        setTeacher(null);
        setCenter(null);
        clearCache();
        setIsLoading(false);
        return;
      }

      if (session?.user) {
        loadTeacherData(session.user.id, session.user.email || '', session.user.user_metadata);
      } else {
        clearCache();
        setTeacher(null);
        setCenter(null);
        setExams([]);
        setSubmissions([]);
        setIsLoading(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || detectRecoveryFromUrl()) {
        setIsPasswordRecovery(true);
        setTeacher(null);
        setCenter(null);
        clearCache();
        setIsLoading(false);
        return;
      }

      if (event === 'INITIAL_SESSION') return;

      if (session?.user) {
        loadTeacherData(session.user.id, session.user.email || '', session.user.user_metadata);
      } else if (event === 'SIGNED_OUT') {
        clearCache();
        setTeacher(null);
        setCenter(null);
        setExams([]);
        setSubmissions([]);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [loadTeacherData]);

  const updateTeacherProfile = async (updates: Partial<TeacherProfile>): Promise<boolean> => {
    if (!teacher) return false;
    const { error } = await supabase
      .from('teachers')
      .update({
        full_name: updates.fullName ?? teacher.fullName,
        title: updates.title ?? teacher.title,
        subject: updates.subject ?? teacher.subject,
        center_name: updates.centerName ?? teacher.centerName,
        phone: updates.phone ?? teacher.phone,
        logo_url: updates.logoUrl ?? teacher.logoUrl,
        header_style: updates.headerStyle ?? teacher.headerStyle,
      })
      .eq('id', teacher.id);

    if (error) return false;
    setTeacher((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...updates };
      writeCache({ userId: updated.id, teacher: updated, center, exams, submissions });
      return updated;
    });
    return true;
  };

  const saveNewExam = async (
    examData: Omit<Exam, 'id' | 'teacherId' | 'createdAt'>
  ): Promise<Exam | null> => {
    if (!teacher) return null;

    const { data, error } = await supabase
      .from('exams')
      .insert({
        teacher_id: teacher.id,
        title: examData.title,
        grade_level: examData.gradeLevel,
        preset_used: examData.presetUsed,
        variants: examData.variants,
      })
      .select()
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'فشل حفظ الامتحان في السحابة');
    }

    const created: Exam = {
      id: data.id,
      teacherId: data.teacher_id,
      title: data.title,
      gradeLevel: data.grade_level,
      presetUsed: data.preset_used,
      variants: data.variants,
      createdAt: data.created_at,
    };

    const nextExams = [created, ...exams];
    setExams(nextExams);
    const updatedTeacher = {
      ...teacher,
      examsCreatedCount: (teacher.examsCreatedCount || 0) + 1,
    };
    setTeacher(updatedTeacher);
    writeCache({
      userId: teacher.id,
      teacher: updatedTeacher,
      center,
      exams: nextExams,
      submissions,
    });
    return created;
  };

  const deleteExam = async (examId: string): Promise<boolean> => {
    if (!teacher || !examId) return false;

    await supabase.from('submissions').delete().eq('exam_id', examId);

    const { error } = await supabase
      .from('exams')
      .delete()
      .eq('id', examId)
      .eq('teacher_id', teacher.id);

    if (error) {
      return false;
    }

    const nextExams = exams.filter((ex) => ex.id !== examId);
    const nextSubs = submissions.filter((sub) => sub.examId !== examId);
    setExams(nextExams);
    setSubmissions(nextSubs);
    writeCache({
      userId: teacher.id,
      teacher,
      center,
      exams: nextExams,
      submissions: nextSubs,
    });
    return true;
  };

  const addSubmission = async (subData: SubmissionInput): Promise<boolean> => {
    if (!teacher) return false;

    const cleanCode = subData.studentCode ? subData.studentCode.trim().toUpperCase() : null;
    let resolvedStudentId = subData.studentId ?? null;

    // ربط تلقائي بـ student_id في حالة تمرير studentCode فقط
    if (!resolvedStudentId && cleanCode) {
      const { data: matchedStudent } = await supabase
        .from('students')
        .select('id')
        .eq('teacher_id', teacher.id)
        .eq('student_code', cleanCode)
        .maybeSingle();
      if (matchedStudent?.id) {
        resolvedStudentId = matchedStudent.id;
      }
    }

    const { data, error } = await supabase
      .from('submissions')
      .insert({
        exam_id: subData.examId,
        student_id: resolvedStudentId,
        student_code: cleanCode,
        center_id: subData.centerId ?? center?.id ?? null,
        student_name: subData.studentName,
        parent_phone: subData.parentPhone,
        model_letter: subData.modelLetter,
        objective_score: subData.objectiveScore,
        max_objective_score: subData.maxObjectiveScore,
        essay_score: subData.essayScore,
        max_essay_score: subData.maxEssayScore,
        weak_topics: subData.weakTopics,
      })
      .select()
      .single();

    if (error || !data) return false;

    const saved = {
      ...subData,
      id: data.id,
      studentId: resolvedStudentId,
      studentCode: cleanCode || '',
      centerId: data.center_id ?? center?.id ?? null,
      submittedAt: new Date(data.submitted_at).toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    } as Submission;

    const nextSubs = [saved, ...submissions];
    setSubmissions(nextSubs);
    writeCache({ userId: teacher.id, teacher, center, exams, submissions: nextSubs });
    return true;
  };

  const updateEssayScore = async (subId: string, newScore: number) => {
    setSubmissions((prev) =>
      prev.map((s) => (s.id === subId ? { ...s, essayScore: newScore } : s))
    );
    await supabase.from('submissions').update({ essay_score: newScore }).eq('id', subId);
  };

  const activatePlanCode = async (
    rawCode: string
  ): Promise<{ ok: boolean; message: string }> => {
    const cleanCode = rawCode.trim().toUpperCase();
    if (!cleanCode) return { ok: false, message: 'يرجى إدخال كود التفعيل أولاً.' };

    const { data, error } = await supabase.functions.invoke('verify-code', {
      body: { code: cleanCode },
    });

    if (error || data?.error) {
      return {
        ok: false,
        message: data?.error || error?.message || 'كود التفعيل غير صحيح أو مستخدم من قبل.',
      };
    }

    await refreshCloudData();
    const label = PLAN_LABELS[String(data.plan)] || 'الباقة المفعّلة';
    return { ok: true, message: `تم تفعيل اشتراكك بنجاح: ${label}!` };
  };

  const signOut = async () => {
    clearPasswordRecovery();
    clearCache();
    await supabase.auth.signOut();
    setTeacher(null);
    setCenter(null);
    setExams([]);
    setSubmissions([]);
  };

  return (
    <AuthContext.Provider
      value={{
        teacher,
        center,
        isLoading,
        isPasswordRecovery,
        clearPasswordRecovery,
        exams,
        submissions,
        refreshCloudData,
        updateTeacherProfile,
        saveNewExam,
        deleteExam,
        addSubmission,
        updateEssayScore,
        activatePlanCode,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}