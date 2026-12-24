import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import type { Center, Exam, PlanType, Submission, TeacherProfile } from '../types';
import { PLAN_LIMITS } from '../lib/variantBuilder';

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
  addSubmission: (subData: Omit<Submission, 'id' | 'submittedAt'>) => Promise<boolean>;
  updateEssayScore: (subId: string, newScore: number) => Promise<void>;
  activatePlanCode: (code: string) => Promise<{ ok: boolean; message: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function detectRecoveryFromUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash || '';
  const search = window.location.search || '';
  return hash.includes('type=recovery') || search.includes('type=recovery');
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [teacher, setTeacher] = useState<TeacherProfile | null>(null);
  const [center, setCenter] = useState<Center | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(() =>
    detectRecoveryFromUrl()
  );
  const [exams, setExams] = useState<Exam[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
    if (typeof window !== 'undefined' && window.location.hash.includes('type=recovery')) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  const loadTeacherData = useCallback(async (userId: string, email: string, meta?: any) => {
    const cleanEmail = email.trim().toLowerCase();

    try {
      let { data: row, error } = await supabase
        .from('teachers')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error || !row) {
        const initialProfile = {
          id: userId,
          email: cleanEmail,
          full_name: meta?.full_name || cleanEmail.split('@')[0],
          subject: meta?.subject || '',
          plan: 'free',
          exams_limit: 3,
          exams_created_count: 0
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

      const activePlan: PlanType = isExpired ? 'free' : (row.plan || 'free');
      const activeLimit = isExpired
        ? 3
        : row.exams_limit || PLAN_LIMITS[activePlan]?.maxExams || 3;

      setTeacher({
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
        isAdmin: Boolean(row.is_admin)
      });

      // جلب بيانات السنتر (إن وجد) كمالك أو كعضو بدون كسر التطبيق إذا لم تُنشأ الجداول بعد
      try {
        const { data: ownedCenter } = await supabase
          .from('centers')
          .select('*')
          .eq('owner_id', userId)
          .limit(1)
          .maybeSingle();

        if (ownedCenter) {
          setCenter(ownedCenter as Center);
        } else {
          const { data: memberRow } = await supabase
            .from('center_members')
            .select('center_id, centers(*)')
            .eq('user_id', userId)
            .limit(1)
            .maybeSingle();

          setCenter(((memberRow as any)?.centers as Center) || null);
        }
      } catch {
        setCenter(null);
      }

      const { data: cloudExams } = await supabase
        .from('exams')
        .select('*')
        .eq('teacher_id', userId)
        .order('created_at', { ascending: false });

      if (cloudExams) {
        const mappedExams: Exam[] = cloudExams.map((ex: any) => ({
          id: ex.id,
          teacherId: ex.teacher_id,
          title: ex.title,
          gradeLevel: ex.grade_level,
          presetUsed: ex.preset_used,
          variants: ex.variants,
          createdAt: ex.created_at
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
            setSubmissions(
              cloudSubs.map((s: any) => ({
                id: s.id,
                examId: s.exam_id,
                studentId: s.student_id || null,
                centerId: s.center_id || null,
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
                  minute: '2-digit'
                })
              }))
            );
          }
        } else {
          setSubmissions([]);
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const refreshCloudData = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session?.user) {
      await loadTeacherData(
        data.session.user.id,
        data.session.user.email || '',
        data.session.user.user_metadata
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
        setIsLoading(false);
        return;
      }

      if (session?.user) {
        loadTeacherData(session.user.id, session.user.email || '', session.user.user_metadata);
      } else {
        setIsLoading(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || detectRecoveryFromUrl()) {
        setIsPasswordRecovery(true);
        setTeacher(null);
        setCenter(null);
        setIsLoading(false);
        return;
      }

      if (session?.user) {
        loadTeacherData(session.user.id, session.user.email || '', session.user.user_metadata);
      } else {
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
        header_style: updates.headerStyle ?? teacher.headerStyle
      })
      .eq('id', teacher.id);

    if (error) return false;
    setTeacher((prev) => (prev ? { ...prev, ...updates } : null));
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
        variants: examData.variants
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
      createdAt: data.created_at
    };

    setExams((prev) => [created, ...prev]);
    await refreshCloudData();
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

    setExams((prev) => prev.filter((ex) => ex.id !== examId));
    setSubmissions((prev) => prev.filter((sub) => sub.examId !== examId));
    return true;
  };

  const addSubmission = async (
    subData: Omit<Submission, 'id' | 'submittedAt'>
  ): Promise<boolean> => {
    if (!teacher) return false;
    const { data, error } = await supabase
      .from('submissions')
      .insert({
        exam_id: subData.examId,
        student_id: subData.studentId ?? null,
        center_id: subData.centerId ?? center?.id ?? null,
        student_name: subData.studentName,
        parent_phone: subData.parentPhone,
        model_letter: subData.modelLetter,
        objective_score: subData.objectiveScore,
        max_objective_score: subData.maxObjectiveScore,
        essay_score: subData.essayScore,
        max_essay_score: subData.maxEssayScore,
        weak_topics: subData.weakTopics
      })
      .select()
      .single();

    if (error || !data) return false;

    const saved: Submission = {
      ...subData,
      id: data.id,
      submittedAt: new Date(data.submitted_at).toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit'
      })
    };

    setSubmissions((prev) => [saved, ...prev]);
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
      body: { code: cleanCode }
    });

    if (error || data?.error) {
      return {
        ok: false,
        message: data?.error || error?.message || 'كود التفعيل غير صحيح أو مستخدم من قبل.'
      };
    }

    await refreshCloudData();
    const label = data.plan === 'term' ? 'باقة الترم (٤ شهور)' : 'الباقة الشهرية Pro';
    return { ok: true, message: `تم تفعيل اشتراكك بنجاح: ${label}!` };
  };

  const signOut = async () => {
    clearPasswordRecovery();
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
        signOut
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