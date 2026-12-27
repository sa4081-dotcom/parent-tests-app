export type SubjectId = 'math' | 'kafaayat';

export type QuestionType = 'mcq' | 'tf';

export type OptionLetter = 'أ' | 'ب' | 'ج' | 'د';

export interface QuestionOption {
  letter: OptionLetter;
  text: string;
}

export interface Question {
  id: string;
  subjectId: SubjectId;
  subjectName: string;
  unitId: string;
  unitName: string;
  lessonName: string;
  numberLabel: string;
  type: QuestionType;
  text: string;
  options: QuestionOption[];
  /** For mcq: 'أ' | 'ب' | 'ج' | 'د'. For tf: 'صح' | 'خطأ'. */
  correctAnswer: string;
}

export interface SubjectMeta {
  id: SubjectId;
  name: string;
  shortName: string;
  expectedQuestions: number;
  expectedLessons: number;
}

export const SUBJECTS: SubjectMeta[] = [
  {
    id: 'math',
    name: 'الرياضيات',
    shortName: 'رياضيات',
    expectedQuestions: 130,
    expectedLessons: 26,
  },
  {
    id: 'kafaayat',
    name: 'الكفايات اللغوية',
    shortName: 'كفايات لغوية',
    expectedQuestions: 110,
    expectedLessons: 22,
  },
];

export const SUBJECT_MAP: Record<SubjectId, SubjectMeta> = {
  math: SUBJECTS[0],
  kafaayat: SUBJECTS[1],
};

export interface UnitSummary {
  unitId: string;
  unitKey: string;
  subjectId: SubjectId;
  subjectName: string;
  unitName: string;
  lessonCount: number;
  totalQuestions: number;
  usedQuestions: number;
  remainingQuestions: number;
  lessons: {
    name: string;
    questions: Question[];
  }[];
  questions: Question[];
}

export interface TestRecord {
  id: string;
  code: string;
  name: string;
  subjectId: SubjectId;
  subjectName: string;
  unitId: string;
  unitName: string;
  createdAt: string;
  dateLabel: string;
  questions: Question[];
  status: 'waiting' | 'solved';
  studentName?: string;
  answers?: Record<string, string>;
  score?: number;
  percentage?: number;
  solvedAt?: string;
  noteFromLimit?: string;
}

export interface ParseResult {
  questions: Question[];
  skippedLines: string[];
  detectedSubjects: SubjectId[];
  unitsCount: number;
  lessonsCount: number;
}
