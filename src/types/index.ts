export type PlanType =
  | 'free'
  | 'monthly'
  | 'term'
  | 'teacher'
  | 'small_center'
  | 'large_center'
  | 'solo'
  | 'center_sm'
  | 'center_md'
  | 'center_lg';
export const PlanType = 'free' as PlanType;

export type HeaderStyle = 'modern' | 'classic' | 'official' | 'minimal';
export const HeaderStyle = 'modern' as HeaderStyle;

export type CenterRole = 'owner' | 'teacher' | 'assistant';
export const CenterRole = 'teacher' as CenterRole;

export type AttendanceStatus = 'present' | 'absent' | 'late';
export const AttendanceStatus = 'present' as AttendanceStatus;

export type EngagementLevel = 'excellent' | 'normal' | 'weak';
export const EngagementLevel = 'normal' as EngagementLevel;

export type BankQuestionType = 'mcq' | 'tf' | 'essay';
export const BankQuestionType = 'mcq' as BankQuestionType;

export type DifficultyLevel = 'easy' | 'medium' | 'hard';
export const DifficultyLevel = 'medium' as DifficultyLevel;

export interface TeacherProfile {
  id: string;
  email: string;
  fullName: string;
  title?: string;
  subject?: string;
  centerName?: string;
  phone?: string;
  logoUrl?: string;
  headerStyle?: HeaderStyle | string;
  plan: PlanType;
  examsLimit: number;
  examsCreatedCount: number;
  planExpiresAt?: string | null;
  isAdmin?: boolean;
  createdAt?: string;
}
export const TeacherProfile = {} as TeacherProfile;

export interface ObjectiveQuestion {
  id?: string;
  text: string;
  type: 'mcq' | 'tf';
  options: string[];
  correctIndex: number;
  points?: number;
  reference?: string;
  topic?: string;
}
export const ObjectiveQuestion = {} as ObjectiveQuestion;

export interface EssayQuestion {
  id?: string;
  text: string;
  points?: number;
  modelAnswer?: string;
  reference?: string;
  topic?: string;
}
export const EssayQuestion = {} as EssayQuestion;

export interface ExamVariant {
  variantLetter: string;
  objectiveQuestions: ObjectiveQuestion[];
  essayQuestions: EssayQuestion[];
}
export const ExamVariant = {} as ExamVariant;

export interface Exam {
  id: string;
  teacherId: string;
  title: string;
  gradeLevel: string;
  presetUsed?: string;
  variants: ExamVariant[];
  createdAt: string;
}
export const Exam = {} as Exam;

export interface Submission {
  id: string;
  examId: string;
  studentId?: string | null;
  centerId?: string | null;
  studentName: string;
  parentPhone?: string;
  modelLetter: string;
  objectiveScore: number;
  maxObjectiveScore: number;
  essayScore: number;
  maxEssayScore: number;
  weakTopics?: string[];
  submittedAt: string;
}
export const Submission = {} as Submission;

export type HeaderStyleType = HeaderStyle;
export const HeaderStyleType = HeaderStyle;

// ============================================================
// أنواع النظام الجديد (السناتر، الطلاب، الحضور والسلوك، بنك الأسئلة، ولي الأمر)
// ============================================================

export interface Center {
  id: string;
  name: string;
  slug?: string | null;
  code_prefix: string;
  logo_url?: string;
  owner_id: string;
  plan: PlanType | string;
  ai_quota_limit: number;
  ai_quota_used: number;
  created_at?: string;
}
export const Center = {} as Center;

export interface CenterMember {
  id: string;
  center_id: string;
  user_id: string;
  role: CenterRole;
  created_at?: string;
}
export const CenterMember = {} as CenterMember;

export interface Student {
  id: string;
  center_id?: string | null;
  teacher_id: string;
  student_code: string;
  full_name: string;
  parent_phone: string;
  grade_level?: string;
  group_name?: string;
  created_at?: string;
}
export const Student = {} as Student;

export interface Session {
  id: string;
  center_id?: string | null;
  teacher_id: string;
  group_name: string;
  title?: string;
  session_date: string;
  created_at?: string;
}
export const Session = {} as Session;

export interface AttendanceLog {
  id?: string;
  session_id: string;
  student_id: string;
  center_id?: string | null;
  status: AttendanceStatus;
  engagement: EngagementLevel;
  behavior_note?: string;
  created_at?: string;
}
export const AttendanceLog = {} as AttendanceLog;

export interface QuestionBankItem {
  id?: string;
  center_id?: string | null;
  teacher_id: string;
  subject: string;
  grade_level?: string;
  topic?: string;
  q_type: BankQuestionType;
  difficulty: DifficultyLevel;
  question_text: string;
  options: string[];
  correct_answer: string;
  is_shared_in_center?: boolean;
  created_at?: string;
}
export const QuestionBankItem = {} as QuestionBankItem;

export interface ParentReportAttendanceItem {
  session_date: string;
  group_name: string;
  title: string;
  status: AttendanceStatus;
  engagement: EngagementLevel;
  behavior_note: string;
}
export const ParentReportAttendanceItem = {} as ParentReportAttendanceItem;

export interface ParentReportExamItem {
  objective_score: number;
  max_objective_score: number;
  essay_score: number;
  max_essay_score: number;
  weak_topics: string[];
  submitted_at: string;
}
export const ParentReportExamItem = {} as ParentReportExamItem;

export interface ParentReportResponse {
  ok: boolean;
  error?: string;
  student?: {
    full_name: string;
    student_code: string;
    grade_level: string;
    group_name: string;
  };
  attendance?: ParentReportAttendanceItem[];
  exams?: ParentReportExamItem[];
}
export const ParentReportResponse = {} as ParentReportResponse;