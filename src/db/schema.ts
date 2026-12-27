import {
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export interface StoredQuestionOption {
  letter: 'أ' | 'ب' | 'ج' | 'د';
  text: string;
}

export interface StoredTestQuestion {
  id: string;
  subjectId: 'math' | 'kafaayat';
  subjectName: string;
  unitId: string;
  unitName: string;
  lessonName: string;
  numberLabel: string;
  type: 'mcq' | 'tf';
  text: string;
  options: StoredQuestionOption[];
  correctAnswer: string;
}

/**
 * Authenticated parent accounts synced from Firebase Auth UID.
 * Every domain table below carries user_id referencing parents.uid
 * to enforce strict per-parent isolation on all queries and writes.
 */
export const parents = pgTable('parents', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

/**
 * Per-parent imported question bank grouped by Subject > Unit > Lesson.
 */
export const questionBank = pgTable(
  'question_bank',
  {
    id: serial('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => parents.uid, { onDelete: 'restrict' }),
    questionKey: text('question_key').notNull(),
    subjectId: text('subject_id').notNull(),
    subjectName: text('subject_name').notNull(),
    unitId: text('unit_id').notNull(),
    unitName: text('unit_name').notNull(),
    lessonName: text('lesson_name').notNull(),
    numberLabel: text('number_label').notNull(),
    type: text('type').notNull(),
    text: text('text').notNull(),
    optionsJson: jsonb('options_json').$type<StoredQuestionOption[]>().notNull(),
    correctAnswer: text('correct_answer').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('question_bank_user_key_idx').on(table.userId, table.questionKey),
  ],
);

/**
 * Tracks every question already used by a parent inside a specific unit
 * so questions never repeat until all unit questions are exhausted.
 */
export const usedQuestions = pgTable(
  'used_questions',
  {
    id: serial('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => parents.uid, { onDelete: 'restrict' }),
    subjectId: text('subject_id').notNull(),
    unitId: text('unit_id').notNull(),
    questionKey: text('question_key').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('used_questions_user_unit_key_idx').on(
      table.userId,
      table.subjectId,
      table.unitId,
      table.questionKey,
    ),
  ],
);

/**
 * Tests created by a parent. Stores a unique 4-digit code for the son.
 * No delete operations are exposed anywhere in the app.
 */
export const tests = pgTable('tests', {
  id: serial('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => parents.uid, { onDelete: 'restrict' }),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  subjectId: text('subject_id').notNull(),
  subjectName: text('subject_name').notNull(),
  unitId: text('unit_id').notNull(),
  unitName: text('unit_name').notNull(),
  questionsJson: jsonb('questions_json').$type<StoredTestQuestion[]>().notNull(),
  status: text('status').notNull().default('waiting'),
  noteFromLimit: text('note_from_limit'),
  dateLabel: text('date_label').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

/**
 * Son's submitted test results. Stores the parent's exact user_id from the test
 * so only that parent can read the result.
 */
export const testResults = pgTable('test_results', {
  id: serial('id').primaryKey(),
  testId: integer('test_id')
    .notNull()
    .unique()
    .references(() => tests.id, { onDelete: 'restrict' }),
  userId: text('user_id')
    .notNull()
    .references(() => parents.uid, { onDelete: 'restrict' }),
  studentName: text('student_name').notNull(),
  answersJson: jsonb('answers_json').$type<Record<string, string>>().notNull(),
  score: integer('score').notNull(),
  total: integer('total').notNull(),
  percentage: integer('percentage').notNull(),
  solvedAt: timestamp('solved_at').defaultNow().notNull(),
});
