import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  parents,
  type StoredTestQuestion,
  testResults,
  tests,
  usedQuestions,
} from './schema.ts';
import { getCanonicalQuestionBank } from '../lib/canonicalBank.ts';

function dbError(context: string, error: unknown): Error {
  console.error(`Database error (${context}):`, error);
  return new Error('حدث خطأ في قاعدة البيانات. الرجاء المحاولة مرة أخرى.', {
    cause: error,
  });
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function formatArabicDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-SA', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export class AppLogicError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function getOrCreateParent(uid: string, email: string) {
  try {
    const [row] = await db
      .insert(parents)
      .values({ uid, email })
      .onConflictDoUpdate({
        target: parents.uid,
        set: { email },
      })
      .returning();
    return row;
  } catch (error) {
    throw dbError('getOrCreateParent', error);
  }
}

export async function getParentDashboardData(uid: string) {
  try {
    const canonicalQuestions = getCanonicalQuestionBank();

    const [usedRows, testRows, resultRows] = await Promise.all([
      db
        .select({
          subjectId: usedQuestions.subjectId,
          unitId: usedQuestions.unitId,
          questionKey: usedQuestions.questionKey,
        })
        .from(usedQuestions)
        .where(eq(usedQuestions.userId, uid)),
      db
        .select()
        .from(tests)
        .where(eq(tests.userId, uid))
        .orderBy(desc(tests.createdAt)),
      db
        .select()
        .from(testResults)
        .where(eq(testResults.userId, uid)),
    ]);

    const resultByTestId = new Map<number, (typeof resultRows)[number]>();
    for (const r of resultRows) {
      resultByTestId.set(r.testId, r);
    }

    const usedIds: Record<string, string[]> = {};
    for (const u of usedRows) {
      const key = `${u.subjectId}::${u.unitId}`;
      if (!usedIds[key]) usedIds[key] = [];
      usedIds[key].push(u.questionKey);
    }

    return {
      questions: canonicalQuestions,
      usedIds,
      tests: testRows.map((t) => {
        const res = resultByTestId.get(t.id);
        return {
          id: String(t.id),
          code: t.code,
          name: t.name,
          subjectId: t.subjectId as 'math' | 'kafaayat',
          subjectName: t.subjectName,
          unitId: t.unitId,
          unitName: t.unitName,
          createdAt: t.createdAt.toISOString(),
          dateLabel: t.dateLabel,
          questions: t.questionsJson,
          status: (res ? 'solved' : t.status) as 'waiting' | 'solved',
          studentName: res?.studentName,
          answers: res?.answersJson,
          score: res?.score,
          percentage: res?.percentage,
          solvedAt: res?.solvedAt?.toISOString(),
          noteFromLimit: t.noteFromLimit ?? undefined,
        };
      }),
    };
  } catch (error) {
    throw dbError('getParentDashboardData', error);
  }
}

async function generateUniqueDbCode(): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    const existing = await db
      .select({ id: tests.id })
      .from(tests)
      .where(eq(tests.code, code))
      .limit(1);
    if (existing.length === 0) return code;
  }
  throw new Error('تعذر توليد رمز اختبار فريد، حاول مرة أخرى.');
}

export async function createTestForParent(
  uid: string,
  subjectId: 'math' | 'kafaayat',
  unitId: string,
  requestedCount: number,
) {
  try {
    const unitQuestions = getCanonicalQuestionBank().filter(
      (q) => q.subjectId === subjectId && q.unitId === unitId,
    );

    if (unitQuestions.length === 0) {
      throw new AppLogicError('لا توجد أسئلة متاحة في هذه الوحدة.', 400);
    }

    const usedRows = await db
      .select({ questionKey: usedQuestions.questionKey })
      .from(usedQuestions)
      .where(
        and(
          eq(usedQuestions.userId, uid),
          eq(usedQuestions.subjectId, subjectId),
          eq(usedQuestions.unitId, unitId),
        ),
      );

    const usedSet = new Set(usedRows.map((r) => r.questionKey));
    const remaining = unitQuestions.filter((q) => !usedSet.has(q.id));

    if (remaining.length === 0) {
      throw new AppLogicError(
        'تم استخدام جميع أسئلة هذه الوحدة بالكامل لحسابك (0 متبقية). لا يتم حذف البيانات أو تكرار الأسئلة.',
        409,
      );
    }

    const actualCount = Math.min(requestedCount, remaining.length);
    const pickedQuestions: StoredTestQuestion[] = shuffleArray(remaining)
      .slice(0, actualCount)
      .map((q) => ({
        id: q.id,
        subjectId: q.subjectId,
        subjectName: q.subjectName,
        unitId: q.unitId,
        unitName: q.unitName,
        lessonName: q.lessonName,
        numberLabel: q.numberLabel,
        type: q.type,
        text: q.text,
        options: q.options,
        correctAnswer: q.correctAnswer,
      }));

    const noteFromLimit =
      actualCount < requestedCount
        ? `المتبقي في هذه الوحدة ${remaining.length} سؤال فقط، فتم إنشاء الاختبار بـ ${actualCount} سؤال دون تكرار.`
        : null;

    const code = await generateUniqueDbCode();
    const nowIso = new Date().toISOString();
    const dateLabel = formatArabicDate(nowIso);
    const subjectName = pickedQuestions[0].subjectName;
    const unitName = pickedQuestions[0].unitName;
    const name = `${subjectName} - ${unitName} - ${dateLabel}`;

    const created = await db.transaction(async (tx) => {
      const [insertedTest] = await tx
        .insert(tests)
        .values({
          userId: uid,
          code,
          name,
          subjectId,
          subjectName,
          unitId,
          unitName,
          questionsJson: pickedQuestions,
          status: 'waiting',
          noteFromLimit,
          dateLabel,
        })
        .returning();

      await tx
        .insert(usedQuestions)
        .values(
          pickedQuestions.map((q) => ({
            userId: uid,
            subjectId,
            unitId,
            questionKey: q.id,
          })),
        )
        .onConflictDoNothing();

      return insertedTest;
    });

    return {
      id: String(created.id),
      code: created.code,
      name: created.name,
      subjectId: created.subjectId as 'math' | 'kafaayat',
      subjectName: created.subjectName,
      unitId: created.unitId,
      unitName: created.unitName,
      createdAt: created.createdAt.toISOString(),
      dateLabel: created.dateLabel,
      questions: created.questionsJson,
      status: 'waiting' as const,
      noteFromLimit: created.noteFromLimit ?? undefined,
    };
  } catch (error) {
    if (error instanceof AppLogicError) throw error;
    throw dbError('createTestForParent', error);
  }
}

/**
 * Public read for Son by 4-digit code ONLY.
 * Never exposes parent user_id or email.
 * Strips correctAnswer while status is waiting.
 */
export async function getPublicTestByCode(code: string) {
  try {
    const [testRow] = await db
      .select()
      .from(tests)
      .where(eq(tests.code, code))
      .limit(1);

    if (!testRow) {
      return null;
    }

    const [resultRow] = await db
      .select()
      .from(testResults)
      .where(eq(testResults.testId, testRow.id))
      .limit(1);

    const isSolved = Boolean(resultRow) || testRow.status === 'solved';

    return {
      id: String(testRow.id),
      code: testRow.code,
      name: testRow.name,
      subjectId: testRow.subjectId as 'math' | 'kafaayat',
      subjectName: testRow.subjectName,
      unitId: testRow.unitId,
      unitName: testRow.unitName,
      createdAt: testRow.createdAt.toISOString(),
      dateLabel: testRow.dateLabel,
      status: (isSolved ? 'solved' : 'waiting') as 'waiting' | 'solved',
      questions: testRow.questionsJson.map((q) => ({
        id: q.id,
        subjectId: q.subjectId,
        subjectName: q.subjectName,
        unitId: q.unitId,
        unitName: q.unitName,
        lessonName: q.lessonName,
        numberLabel: q.numberLabel,
        type: q.type,
        text: q.text,
        options: q.options,
        ...(isSolved ? { correctAnswer: q.correctAnswer } : { correctAnswer: '' }),
      })),
      ...(resultRow
        ? {
            studentName: resultRow.studentName,
            answers: resultRow.answersJson,
            score: resultRow.score,
            percentage: resultRow.percentage,
            solvedAt: resultRow.solvedAt.toISOString(),
          }
        : {}),
    };
  } catch (error) {
    throw dbError('getPublicTestByCode', error);
  }
}

/**
 * Public submit for Son by 4-digit code.
 * Grades strictly on the server and saves test_results with the TEST'S own parent user_id.
 */
export async function submitSonTestByCode(
  code: string,
  studentName: string,
  answers: Record<string, string>,
) {
  try {
    return await db.transaction(async (tx) => {
      const [testRow] = await tx
        .select()
        .from(tests)
        .where(eq(tests.code, code))
        .limit(1);

      if (!testRow) {
        throw new AppLogicError('رمز الاختبار غير صحيح أو غير موجود.', 404);
      }

      const [existingResult] = await tx
        .select({ id: testResults.id })
        .from(testResults)
        .where(eq(testResults.testId, testRow.id))
        .limit(1);

      if (existingResult || testRow.status === 'solved') {
        throw new AppLogicError('تم حل هذا الاختبار مسبقاً.', 409);
      }

      const questions = testRow.questionsJson;
      const sanitizedAnswers: Record<string, string> = {};
      let score = 0;

      for (const q of questions) {
        const val = answers[q.id];
        if (typeof val !== 'string' || !val.trim()) {
          throw new AppLogicError(
            'لا يمكن إنهاء الاختبار قبل الإجابة عن جميع الأسئلة.',
            400,
          );
        }
        const trimmed = val.trim();
        sanitizedAnswers[q.id] = trimmed;
        if (trimmed === q.correctAnswer) {
          score++;
        }
      }

      const total = questions.length;
      const percentage = Math.round((score / Math.max(total, 1)) * 100);

      const [insertedResult] = await tx
        .insert(testResults)
        .values({
          testId: testRow.id,
          userId: testRow.userId,
          studentName: studentName.trim(),
          answersJson: sanitizedAnswers,
          score,
          total,
          percentage,
        })
        .returning();

      await tx
        .update(tests)
        .set({ status: 'solved' })
        .where(and(eq(tests.id, testRow.id), eq(tests.userId, testRow.userId)));

      return {
        id: String(testRow.id),
        code: testRow.code,
        name: testRow.name,
        subjectId: testRow.subjectId as 'math' | 'kafaayat',
        subjectName: testRow.subjectName,
        unitId: testRow.unitId,
        unitName: testRow.unitName,
        createdAt: testRow.createdAt.toISOString(),
        dateLabel: testRow.dateLabel,
        status: 'solved' as const,
        questions: testRow.questionsJson,
        studentName: insertedResult.studentName,
        answers: insertedResult.answersJson,
        score: insertedResult.score,
        percentage: insertedResult.percentage,
        solvedAt: insertedResult.solvedAt.toISOString(),
      };
    });
  } catch (error) {
    if (error instanceof AppLogicError) throw error;
    throw dbError('submitSonTestByCode', error);
  }
}
