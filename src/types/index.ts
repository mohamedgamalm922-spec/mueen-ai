export type PlanType = 'free' | 'monthly' | 'term';
export type HeaderStyleType = 'modern' | 'classic' | 'minimal';

export interface TeacherProfile {
  id: string;
  email: string;
  fullName: string;
  title: string;
  subject: string;
  centerName: string;
  phone: string;
  logoUrl: string;
  headerStyle: HeaderStyleType;
  plan: PlanType;
  examsLimit: number;
  examsCreatedCount: number;
  planExpiresAt: string | null;
  isAdmin: boolean;
}

export interface ObjectiveQuestion {
  id: string;
  displayNumber: number;
  text: string;
  type: 'mcq' | 'tf';
  options: string[];
  correctIndex: number;
  points: number;
  reference: string;
  topic: string;
}

export interface EssayQuestion {
  id: string;
  displayNumber: number;
  text: string;
  points: number;
  modelAnswer: string;
}

export interface ExamVariant {
  modelLetter: string;
  objectiveQuestions: ObjectiveQuestion[];
  essayQuestions: EssayQuestion[];
  totalObjectivePoints: number;
  totalEssayPoints: number;
}

export interface Exam {
  id: string;
  teacherId: string;
  title: string;
  gradeLevel: string;
  presetUsed: string;
  variants: Record<string, ExamVariant>;
  createdAt: string;
}

export interface Submission {
  id: string;
  examId: string;
  studentName: string;
  parentPhone: string;
  modelLetter: string;
  objectiveScore: number;
  maxObjectiveScore: number;
  essayScore: number;
  maxEssayScore: number;
  weakTopics: string[];
  submittedAt: string;
}