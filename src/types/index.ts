export type PlanType = 'free' | 'monthly' | 'term';

export type HeaderStyle = 'modern' | 'classic' | 'official' | 'minimal';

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

export interface EssayQuestion {
  id?: string;
  text: string;
  points?: number;
  modelAnswer?: string;
  reference?: string;
  topic?: string;
}

export interface ExamVariant {
  variantLetter: string; // 'أ' | 'ب' | 'ج'
  objectiveQuestions: ObjectiveQuestion[];
  essayQuestions: EssayQuestion[];
}

export interface Exam {
  id: string;
  teacherId: string;
  title: string;
  gradeLevel: string;
  presetUsed?: string;
  variants: ExamVariant[];
  createdAt: string;
}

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