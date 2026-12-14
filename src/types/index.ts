export type PlanType = 'free' | 'monthly' | 'term';
export const PlanType = 'free' as PlanType;

export type HeaderStyle = 'modern' | 'classic' | 'official' | 'minimal';
export const HeaderStyle = 'modern' as HeaderStyle;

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