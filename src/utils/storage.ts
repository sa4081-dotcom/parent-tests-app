import { Question, SUBJECT_MAP, SubjectId, TestRecord, UnitSummary } from '../types';

const STORAGE_KEYS = {
  questionBank: 'parent_review_app_bank_v1',
  usedIds: 'parent_review_app_used_ids_v1',
  tests: 'parent_review_app_tests_v1',
  lastStudentName: 'parent_review_app_student_name_v1',
} as const;

export type UsedIdsMap = Record<string, string[]>;

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function getUnitKey(subjectId: SubjectId, unitId: string): string {
  return `${subjectId}::${unitId}`;
}

export function loadQuestionBank(): Question[] {
  const data = safeReadJson<Question[]>(STORAGE_KEYS.questionBank, []);
  return Array.isArray(data) ? data : [];
}

export function saveQuestionBank(questions: Question[]): boolean {
  return safeWriteJson(STORAGE_KEYS.questionBank, questions);
}

export function mergeQuestionsIntoBank(
  existing: Question[],
  incoming: Question[],
): { merged: Question[]; addedCount: number; duplicateCount: number } {
  const map = new Map<string, Question>();
  for (const q of existing) map.set(q.id, q);

  let addedCount = 0;
  let duplicateCount = 0;
  for (const q of incoming) {
    if (map.has(q.id)) {
      duplicateCount++;
    } else {
      map.set(q.id, q);
      addedCount++;
    }
  }

  return {
    merged: Array.from(map.values()),
    addedCount,
    duplicateCount,
  };
}

export function loadUsedIds(): UsedIdsMap {
  const data = safeReadJson<UsedIdsMap>(STORAGE_KEYS.usedIds, {});
  return data && typeof data === 'object' ? data : {};
}

export function saveUsedIds(usedIds: UsedIdsMap): boolean {
  return safeWriteJson(STORAGE_KEYS.usedIds, usedIds);
}

export function loadTests(): TestRecord[] {
  const data = safeReadJson<TestRecord[]>(STORAGE_KEYS.tests, []);
  return Array.isArray(data) ? data : [];
}

export function saveTests(tests: TestRecord[]): boolean {
  return safeWriteJson(STORAGE_KEYS.tests, tests);
}

export function loadLastStudentName(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.lastStudentName) || '';
  } catch {
    return '';
  }
}

export function saveLastStudentName(name: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.lastStudentName, name.trim());
  } catch {
    // Ignore storage errors
  }
}

export function buildUnitSummaries(
  questions: Question[],
  subjectId: SubjectId,
  usedIds: UsedIdsMap,
): UnitSummary[] {
  const filtered = questions.filter((q) => q.subjectId === subjectId);
  const unitMap = new Map<
    string,
    {
      unitId: string;
      unitName: string;
      lessonsMap: Map<string, Question[]>;
      questions: Question[];
    }
  >();

  for (const q of filtered) {
    let unitEntry = unitMap.get(q.unitId);
    if (!unitEntry) {
      unitEntry = {
        unitId: q.unitId,
        unitName: q.unitName,
        lessonsMap: new Map(),
        questions: [],
      };
      unitMap.set(q.unitId, unitEntry);
    }
    unitEntry.questions.push(q);

    const lessonList = unitEntry.lessonsMap.get(q.lessonName) || [];
    lessonList.push(q);
    unitEntry.lessonsMap.set(q.lessonName, lessonList);
  }

  return Array.from(unitMap.values()).map((entry) => {
    const unitKey = getUnitKey(subjectId, entry.unitId);
    const validIds = new Set(entry.questions.map((q) => q.id));
    const usedSet = new Set(
      (usedIds[unitKey] || []).filter((id) => validIds.has(id)),
    );
    const totalQuestions = entry.questions.length;
    const usedQuestions = usedSet.size;
    const remainingQuestions = Math.max(0, totalQuestions - usedQuestions);

    return {
      unitId: entry.unitId,
      unitKey,
      subjectId,
      subjectName: SUBJECT_MAP[subjectId].name,
      unitName: entry.unitName,
      lessonCount: entry.lessonsMap.size,
      totalQuestions,
      usedQuestions,
      remainingQuestions,
      lessons: Array.from(entry.lessonsMap.entries()).map(([name, qs]) => ({
        name,
        questions: qs,
      })),
      questions: entry.questions,
    };
  });
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function generateUniqueTestCode(existingTests: TestRecord[]): string {
  const used = new Set(existingTests.map((t) => t.code));
  for (let attempt = 0; attempt < 200; attempt++) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    if (!used.has(code)) return code;
  }
  return String(1000 + (Date.now() % 9000));
}

export function formatArabicDate(iso: string): string {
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

export function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => fallbackCopy(text));
  }
  return Promise.resolve(fallbackCopy(text));
}

function fallbackCopy(text: string): boolean {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function getEncouragingMessage(percentage: number): string {
  if (percentage >= 90) {
    return 'أداء ممتاز ومشرّف جداً! استمر على هذا المستوى الرائع.';
  }
  if (percentage >= 75) {
    return 'أحسنت يا بطل! نتيجة طيبة، ومراجعة بسيطة للأخطاء توصلك للعلامة الكاملة.';
  }
  if (percentage >= 60) {
    return 'بداية جيدة جداً! راجع الأسئلة التي أخطأت فيها وجرّب اختباراً جديداً.';
  }
  return 'لا تقلق، المراجعة طريق التفوق. اقرأ الحلول الصحيحة بهدوء ثم حاول مرة أخرى.';
}

export function formatAnswerLabel(question: Question, answer?: string): string {
  if (!answer) return 'لم تتم الإجابة';
  if (question.type === 'tf') return answer;
  const opt = question.options.find((o) => o.letter === answer);
  return opt ? `${opt.letter}) ${opt.text}` : answer;
}
