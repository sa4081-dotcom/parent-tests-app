import { useCallback, useEffect, useMemo, useState } from 'react';
import { Question, SUBJECT_MAP, SubjectId, TestRecord } from './types';
import { TopBar } from './components/TopBar';
import { HomeScreen } from './components/HomeScreen';
import { ParentScreen, ParentTab } from './components/ParentScreen';
import { SonScreen } from './components/SonScreen';
import {
  clearTestParamFromLocation,
  decodeTestFromParam,
  getTestParamFromLocation,
} from './utils/shareCodec';
import {
  buildUnitSummaries,
  formatArabicDate,
  generateUniqueTestCode,
  getUnitKey,
  loadQuestionBank,
  loadTests,
  loadUsedIds,
  mergeQuestionsIntoBank,
  saveQuestionBank,
  saveTests,
  saveUsedIds,
  shuffleArray,
  UsedIdsMap,
} from './utils/storage';

type AppRoute = 'home' | 'parent' | 'son';

export default function App() {
  const [route, setRoute] = useState<AppRoute>('home');
  const [parentInitialTab, setParentInitialTab] = useState<ParentTab>('create');

  const [bank, setBank] = useState<Question[]>(() => loadQuestionBank());
  const [usedIds, setUsedIds] = useState<UsedIdsMap>(() => loadUsedIds());
  const [tests, setTests] = useState<TestRecord[]>(() => loadTests());

  const [sharedTest, setSharedTest] = useState<TestRecord | null>(null);
  const [sharedLinkError, setSharedLinkError] = useState<boolean>(false);

  // Detect shareable test link on initial load
  useEffect(() => {
    const param = getTestParamFromLocation();
    if (!param) return;
    const decoded = decodeTestFromParam(param);
    if (decoded) {
      setSharedTest(decoded);
      setSharedLinkError(false);
    } else {
      setSharedTest(null);
      setSharedLinkError(true);
    }
    setRoute('son');
  }, []);

  const mathCount = useMemo(
    () => bank.filter((q) => q.subjectId === 'math').length,
    [bank],
  );
  const kafaayatCount = useMemo(
    () => bank.filter((q) => q.subjectId === 'kafaayat').length,
    [bank],
  );

  const getUnitSummaries = useCallback(
    (subjectId: SubjectId) => buildUnitSummaries(bank, subjectId, usedIds),
    [bank, usedIds],
  );

  const handleGoHome = useCallback(() => {
    setRoute('home');
    setSharedLinkError(false);
    clearTestParamFromLocation();
    setSharedTest(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleImportQuestions = useCallback(
    (incoming: Question[]) => {
      const result = mergeQuestionsIntoBank(bank, incoming);
      setBank(result.merged);
      saveQuestionBank(result.merged);
      return {
        addedCount: result.addedCount,
        duplicateCount: result.duplicateCount,
      };
    },
    [bank],
  );

  const handleClearBank = useCallback(() => {
    setBank([]);
    setUsedIds({});
    saveQuestionBank([]);
    saveUsedIds({});
  }, []);

  const handleResetUnit = useCallback(
    (subjectId: SubjectId, unitId: string) => {
      const key = getUnitKey(subjectId, unitId);
      setUsedIds((prev) => {
        const next = { ...prev };
        delete next[key];
        saveUsedIds(next);
        return next;
      });
    },
    [],
  );

  const handleCreateTest = useCallback(
    (
      subjectId: SubjectId,
      unitId: string,
      requestedCount: number,
    ): { test: TestRecord | null; error?: string } => {
      const unitQuestions = bank.filter(
        (q) => q.subjectId === subjectId && q.unitId === unitId,
      );

      if (unitQuestions.length === 0) {
        return {
          test: null,
          error: 'لا توجد أسئلة متاحة في هذه الوحدة.',
        };
      }

      const unitKey = getUnitKey(subjectId, unitId);
      const validIds = new Set(unitQuestions.map((q) => q.id));
      const alreadyUsedList = (usedIds[unitKey] || []).filter((id) =>
        validIds.has(id),
      );
      const alreadyUsedSet = new Set(alreadyUsedList);

      const remaining = unitQuestions.filter((q) => !alreadyUsedSet.has(q.id));

      if (remaining.length === 0) {
        return {
          test: null,
          error:
            'تم استخدام جميع أسئلة هذه الوحدة بالكامل (0 متبقية). أعد تعيين الوحدة لبدء دورة جديدة دون تكرار.',
        };
      }

      const actualCount = Math.min(requestedCount, remaining.length);
      const picked = shuffleArray(remaining).slice(0, actualCount);
      const noteFromLimit =
        actualCount < requestedCount
          ? `المتبقي في هذه الوحدة ${remaining.length} سؤال فقط، فتم إنشاء الاختبار بـ ${actualCount} سؤال دون تكرار.`
          : undefined;

      const nowIso = new Date().toISOString();
      const dateLabel = formatArabicDate(nowIso);
      const subjectName = SUBJECT_MAP[subjectId].name;
      const unitName = unitQuestions[0].unitName;
      const code = generateUniqueTestCode(tests);

      const newTest: TestRecord = {
        id: `test_${Date.now()}_${code}`,
        code,
        name: `${subjectName} - ${unitName} - ${dateLabel}`,
        subjectId,
        subjectName,
        unitId,
        unitName,
        createdAt: nowIso,
        dateLabel,
        questions: picked,
        status: 'waiting',
        noteFromLimit,
      };

      const nextUsed: UsedIdsMap = {
        ...usedIds,
        [unitKey]: [...alreadyUsedList, ...picked.map((q) => q.id)],
      };
      const nextTests = [newTest, ...tests];

      setUsedIds(nextUsed);
      setTests(nextTests);
      saveUsedIds(nextUsed);
      saveTests(nextTests);

      return { test: newTest };
    },
    [bank, usedIds, tests],
  );

  const handleDeleteTest = useCallback(
    (testId: string) => {
      const next = tests.filter((t) => t.id !== testId);
      setTests(next);
      saveTests(next);
    },
    [tests],
  );

  const handleFindTestByCode = useCallback(
    (code: string): TestRecord | null => {
      return tests.find((t) => t.code === code) || null;
    },
    [tests],
  );

  const handleCompleteTest = useCallback(
    (
      test: TestRecord,
      studentName: string,
      answers: Record<string, string>,
    ): TestRecord => {
      const total = test.questions.length;
      const score = test.questions.reduce(
        (sum, q) => sum + (answers[q.id] === q.correctAnswer ? 1 : 0),
        0,
      );
      const percentage = Math.round((score / Math.max(total, 1)) * 100);
      const solvedAt = new Date().toISOString();

      const updated: TestRecord = {
        ...test,
        status: 'solved',
        studentName,
        answers,
        score,
        percentage,
        solvedAt,
      };

      setTests((prev) => {
        const existsIdx = prev.findIndex(
          (item) => item.id === test.id || item.code === test.code,
        );
        let next: TestRecord[];
        if (existsIdx !== -1) {
          next = prev.map((item, idx) =>
            idx === existsIdx ? { ...item, ...updated, id: item.id } : item,
          );
        } else {
          next = [updated, ...prev];
        }
        saveTests(next);
        return next;
      });

      return updated;
    },
    [],
  );

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#14202E] pb-safe">
      <TopBar onGoHome={handleGoHome} showHomeButton={route !== 'home'} />

      {route === 'home' && (
        <HomeScreen
          totalQuestions={bank.length}
          mathCount={mathCount}
          kafaayatCount={kafaayatCount}
          testsCount={tests.length}
          onSelectParent={() => {
            setParentInitialTab('create');
            setRoute('parent');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onSelectSon={() => {
            setRoute('son');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenImport={() => {
            setParentInitialTab('bank');
            setRoute('parent');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}

      {route === 'parent' && (
        <ParentScreen
          bank={bank}
          tests={tests}
          initialTab={parentInitialTab}
          getUnitSummaries={getUnitSummaries}
          onCreateTest={handleCreateTest}
          onResetUnit={handleResetUnit}
          onDeleteTest={handleDeleteTest}
          onImportQuestions={handleImportQuestions}
          onClearBank={handleClearBank}
        />
      )}

      {route === 'son' && (
        <SonScreen
          sharedTest={sharedTest}
          sharedLinkError={sharedLinkError}
          onClearSharedTest={() => {
            setSharedTest(null);
            setSharedLinkError(false);
            clearTestParamFromLocation();
          }}
          onFindTestByCode={handleFindTestByCode}
          onCompleteTest={handleCompleteTest}
        />
      )}
    </div>
  );
}
