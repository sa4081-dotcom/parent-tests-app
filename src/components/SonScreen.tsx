import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  MessageCircle,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { TestRecord } from '../types';
import {
  buildSonResultMessage,
  getWhatsAppUrl,
} from '../utils/shareCodec';
import {
  copyTextToClipboard,
  formatAnswerLabel,
  getEncouragingMessage,
  loadLastStudentName,
  saveLastStudentName,
} from '../utils/storage';

interface SonScreenProps {
  sharedTest: TestRecord | null;
  sharedLinkError: boolean;
  onClearSharedTest: () => void;
  onFindTestByCode: (code: string) => TestRecord | null;
  onCompleteTest: (
    test: TestRecord,
    studentName: string,
    answers: Record<string, string>,
  ) => TestRecord;
}

type SonPhase = 'entry' | 'taking' | 'result';

export function SonScreen({
  sharedTest,
  sharedLinkError,
  onClearSharedTest,
  onFindTestByCode,
  onCompleteTest,
}: SonScreenProps) {
  const [phase, setPhase] = useState<SonPhase>('entry');
  const [studentName, setStudentName] = useState<string>(() =>
    loadLastStudentName(),
  );
  const [codeInput, setCodeInput] = useState<string>('');
  const [entryError, setEntryError] = useState<string | null>(
    sharedLinkError
      ? 'رابط الاختبار غير صالح أو غير مكتمل. اطلب من والدك إعادة إرسال الرابط أو أدخل رمز الاختبار.'
      : null,
  );
  const [sameUnitHint, setSameUnitHint] = useState<string | null>(null);

  const [activeTest, setActiveTest] = useState<TestRecord | null>(null);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [finishWarning, setFinishWarning] = useState<string | null>(null);

  const [completedTest, setCompletedTest] = useState<TestRecord | null>(null);
  const [copiedResult, setCopiedResult] = useState<boolean>(false);

  const totalQuestions = activeTest?.questions.length ?? 0;
  const currentQuestion = activeTest?.questions[currentIndex] ?? null;

  const answeredCount = useMemo(() => {
    if (!activeTest) return 0;
    return activeTest.questions.filter((q) => Boolean(answers[q.id])).length;
  }, [activeTest, answers]);

  const allAnswered = totalQuestions > 0 && answeredCount === totalQuestions;

  const resultMessage = useMemo(
    () => (completedTest ? buildSonResultMessage(completedTest) : ''),
    [completedTest],
  );

  function startTest(test: TestRecord, trimmedName: string) {
    saveLastStudentName(trimmedName);
    setActiveTest(test);
    setAnswers({});
    setCurrentIndex(0);
    setFinishWarning(null);
    setEntryError(null);
    setCompletedTest(null);
    setCopiedResult(false);
    setPhase('taking');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleStartFromShared() {
    if (!sharedTest) return;
    const trimmed = studentName.trim();
    if (!trimmed) {
      setEntryError('الرجاء كتابة اسمك قبل بدء الاختبار.');
      return;
    }
    startTest(sharedTest, trimmed);
  }

  function handleStartFromCode() {
    setEntryError(null);
    const trimmedName = studentName.trim();
    const cleanedCode = codeInput.replace(/\D/g, '').trim();

    if (!trimmedName) {
      setEntryError('الرجاء كتابة اسمك أولاً.');
      return;
    }

    if (cleanedCode.length !== 4) {
      setEntryError('الرجاء إدخال رمز الاختبار المكون من 4 أرقام.');
      return;
    }

    const found = onFindTestByCode(cleanedCode);
    if (!found) {
      setEntryError(
        'رمز الاختبار غير صحيح أو غير موجود على هذا الجهاز. تأكد من الأرقام أو افتح رابط الاختبار الذي أرسله والدك.',
      );
      return;
    }

    startTest(found, trimmedName);
  }

  function handleSelectAnswer(questionId: string, answer: string) {
    setAnswers((prev) => ({ ...prev, [questionId]: answer }));
    setFinishWarning(null);
  }

  function handleFinishAttempt() {
    if (!activeTest) return;
    const firstUnansweredIndex = activeTest.questions.findIndex(
      (q) => !answers[q.id],
    );
    if (firstUnansweredIndex !== -1) {
      const remaining = totalQuestions - answeredCount;
      setFinishWarning(
        `لا يمكن إنهاء الاختبار قبل الإجابة عن جميع الأسئلة. المتبقي: ${remaining} سؤال.`,
      );
      setCurrentIndex(firstUnansweredIndex);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const saved = onCompleteTest(activeTest, studentName.trim(), answers);
    setCompletedTest(saved);
    setPhase('result');
    onClearSharedTest();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleCopyResult() {
    if (!resultMessage) return;
    const ok = await copyTextToClipboard(resultMessage);
    if (ok) {
      setCopiedResult(true);
      setTimeout(() => setCopiedResult(false), 2200);
    }
  }

  function handleNewTestSameUnit() {
    const unitHint = completedTest
      ? `${completedTest.subjectName} — ${completedTest.unitName}`
      : null;
    setSameUnitHint(unitHint);
    setCodeInput('');
    setEntryError(null);
    setActiveTest(null);
    setCompletedTest(null);
    setAnswers({});
    setCurrentIndex(0);
    onClearSharedTest();
    setPhase('entry');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* PHASE 1: ENTRY */
  if (phase === 'entry') {
    return (
      <main className="max-w-lg mx-auto px-4 sm:px-6 py-8 sm:py-12 animate-soft-enter">
        <div className="text-center mb-7">
          <p className="text-sm font-semibold text-[#16795A] mb-1">صفحة الابن</p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#14202E]">
            {sharedTest ? 'اختبار المراجعة جاهز لك' : 'الدخول إلى الاختبار'}
          </h1>
          <p className="text-sm sm:text-base text-[#4D6073] mt-2 leading-relaxed">
            {sharedTest
              ? 'اكتب اسمك ثم اضغط ابدأ الاختبار.'
              : 'أدخل اسمك ورمز الاختبار المكون من 4 أرقام للبدء.'}
          </p>
        </div>

        {sameUnitHint && !sharedTest && (
          <div className="mb-5 rounded-2xl bg-[#E8F4F0] text-[#125B44] px-4 py-3.5 text-sm font-medium text-center">
            أدخل رمز الاختبار الجديد لوحدة: <strong>{sameUnitHint}</strong>
          </div>
        )}

        <section className="bg-[#FFFFFF] rounded-3xl border border-[#DCE4EC] p-6 sm:p-7 space-y-5">
          {sharedTest && (
            <div className="rounded-2xl bg-[#F4F7FA] p-4 space-y-1">
              <p className="font-display text-lg font-bold text-[#14202E]">
                {sharedTest.subjectName} — {sharedTest.unitName}
              </p>
              <p className="text-sm text-[#4D6073] tabular-nums">
                {sharedTest.questions.length} سؤال
                <span className="mx-2 text-[#C3D0DC]" aria-hidden="true">·</span>
                رمز الاختبار{' '}
                <span className="font-mono font-semibold text-[#14202E]">
                  {sharedTest.code}
                </span>
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClearSharedTest();
                    setEntryError(null);
                  }}
                  className="text-xs font-semibold text-[#0E5A8A] hover:underline cursor-pointer"
                >
                  استخدام رمز اختبار آخر بدلاً من الرابط
                </button>
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="son-name-input"
              className="block text-sm font-semibold text-[#14202E] mb-2"
            >
              اسمك
            </label>
            <input
              id="son-name-input"
              type="text"
              value={studentName}
              onChange={(e) => {
                setStudentName(e.target.value);
                setEntryError(null);
              }}
              placeholder="مثال: أحمد"
              autoComplete="given-name"
              className="w-full min-h-[54px] px-4 rounded-2xl border border-[#C3D0DC] bg-[#FFFFFF] text-[#14202E] focus:outline-none focus:ring-2 focus:ring-[#16795A] focus:border-[#16795A]"
            />
          </div>

          {!sharedTest && (
            <div>
              <label
                htmlFor="test-code-input"
                className="block text-sm font-semibold text-[#14202E] mb-2"
              >
                رمز الاختبار (4 أرقام)
              </label>
              <input
                id="test-code-input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                dir="ltr"
                value={codeInput}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                  setCodeInput(digits);
                  setEntryError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleStartFromCode();
                }}
                placeholder="1234"
                className="w-full min-h-[60px] px-4 rounded-2xl border border-[#C3D0DC] bg-[#FFFFFF] text-[#14202E] text-center font-mono text-2xl font-semibold tracking-[0.4em] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#16795A] focus:border-[#16795A]"
              />
            </div>
          )}

          {entryError && (
            <div className="rounded-xl bg-[#FDEEEC] text-[#B42318] px-4 py-3 text-sm font-medium flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{entryError}</span>
            </div>
          )}

          <button
            type="button"
            onClick={sharedTest ? handleStartFromShared : handleStartFromCode}
            className="w-full min-h-[56px] px-6 rounded-2xl bg-[#16795A] hover:bg-[#126249] text-white font-display text-lg font-bold flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
          >
            <span>ابدأ الاختبار</span>
            <ArrowLeft className="w-5 h-5" />
          </button>
        </section>
      </main>
    );
  }

  /* PHASE 2: TAKING TEST (ONE QUESTION AT A TIME) */
  if (phase === 'taking' && activeTest && currentQuestion) {
    const selectedAnswer = answers[currentQuestion.id];
    const progressPct = Math.round(((currentIndex + 1) / totalQuestions) * 100);
    const isLast = currentIndex === totalQuestions - 1;

    return (
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-soft-enter">
        {/* Progress bar & counters */}
        <div className="mb-6">
          <div className="flex items-baseline justify-between gap-3 mb-2">
            <p className="font-display text-lg sm:text-xl font-bold text-[#14202E] tabular-nums">
              سؤال {currentIndex + 1} من {totalQuestions}
            </p>
            <p className="text-sm text-[#4D6073] tabular-nums">
              أجبت على <strong className="text-[#16795A]">{answeredCount}</strong> من {totalQuestions}
            </p>
          </div>
          <div className="h-2.5 rounded-full bg-[#DCE4EC] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#16795A] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-xs text-[#66788A] mt-2">
            {activeTest.subjectName}
            <span className="mx-1.5 text-[#C3D0DC]" aria-hidden="true">·</span>
            {activeTest.unitName}
          </p>
        </div>

        {/* Warning if tried to finish early */}
        {finishWarning && (
          <div className="mb-4 rounded-xl bg-[#FEF5E6] text-[#9A5B06] px-4 py-3 text-sm font-semibold flex items-start gap-2.5 animate-soft-enter">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{finishWarning}</span>
          </div>
        )}

        {/* Question card */}
        <section
          key={currentQuestion.id}
          className="bg-[#FFFFFF] rounded-3xl border border-[#DCE4EC] p-6 sm:p-8 animate-soft-enter"
        >
          <p className="text-xs text-[#66788A] mb-3">
            {currentQuestion.lessonName}
            <span className="mx-1.5 text-[#C3D0DC]" aria-hidden="true">·</span>
            {currentQuestion.type === 'mcq' ? 'اختيار من متعدد' : 'صح وخطأ'}
          </p>

          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#14202E] leading-relaxed mb-7">
            {currentQuestion.text}
          </h2>

          {/* Big option buttons */}
          {currentQuestion.type === 'mcq' ? (
            <div className="space-y-3">
              {currentQuestion.options.map((opt) => {
                const isSelected = selectedAnswer === opt.letter;
                return (
                  <button
                    key={opt.letter}
                    type="button"
                    onClick={() =>
                      handleSelectAnswer(currentQuestion.id, opt.letter)
                    }
                    className={`w-full min-h-[60px] px-4 sm:px-5 py-3.5 rounded-2xl border-2 text-right flex items-center gap-3.5 transition active:scale-[0.99] cursor-pointer ${
                      isSelected
                        ? 'bg-[#E8F4F0] border-[#16795A] text-[#125B44]'
                        : 'bg-[#FFFFFF] border-[#DCE4EC] hover:border-[#0E5A8A]/40 text-[#14202E]'
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-xl font-bold text-base flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-[#16795A] text-white'
                          : 'bg-[#ECF1F6] text-[#14202E]'
                      }`}
                    >
                      {opt.letter}
                    </span>
                    <span className="text-base sm:text-lg font-medium leading-snug flex-1">
                      {opt.text}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3.5">
              {(['صح', 'خطأ'] as const).map((choice) => {
                const isSelected = selectedAnswer === choice;
                return (
                  <button
                    key={choice}
                    type="button"
                    onClick={() =>
                      handleSelectAnswer(currentQuestion.id, choice)
                    }
                    className={`min-h-[84px] px-5 rounded-2xl border-2 font-display text-2xl font-bold flex items-center justify-center gap-2.5 transition active:scale-[0.98] cursor-pointer ${
                      isSelected
                        ? choice === 'صح'
                          ? 'bg-[#E8F4F0] border-[#16795A] text-[#125B44]'
                          : 'bg-[#FDEEEC] border-[#B42318] text-[#8F1D14]'
                        : 'bg-[#FFFFFF] border-[#DCE4EC] hover:border-[#0E5A8A]/40 text-[#14202E]'
                    }`}
                  >
                    {choice === 'صح' ? (
                      <CheckCircle2 className="w-6 h-6" />
                    ) : (
                      <XCircle className="w-6 h-6" />
                    )}
                    <span>{choice}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Navigation buttons */}
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-3">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={() => {
              setCurrentIndex((i) => Math.max(0, i - 1));
              setFinishWarning(null);
            }}
            className="min-h-[54px] px-5 rounded-2xl bg-[#ECF1F6] hover:bg-[#E0E8F0] disabled:opacity-45 disabled:pointer-events-none text-[#14202E] font-semibold text-base flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
          >
            <ArrowRight className="w-5 h-5" />
            <span>السابق</span>
          </button>

          {!isLast ? (
            <button
              type="button"
              onClick={() => {
                setCurrentIndex((i) => Math.min(totalQuestions - 1, i + 1));
                setFinishWarning(null);
              }}
              className="min-h-[54px] px-5 rounded-2xl bg-[#0E5A8A] hover:bg-[#0B4970] text-white font-semibold text-base flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
            >
              <span>التالي</span>
              <ArrowLeft className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinishAttempt}
              className={`min-h-[54px] px-5 rounded-2xl font-display font-bold text-base sm:text-lg flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer ${
                allAnswered
                  ? 'bg-[#16795A] hover:bg-[#126249] text-white'
                  : 'bg-[#DCE4EC] text-[#4D6073]'
              }`}
            >
              <Check className="w-5 h-5" />
              <span>إنهاء الاختبار</span>
            </button>
          )}

          {!isLast && (
            <button
              type="button"
              onClick={handleFinishAttempt}
              className={`col-span-2 sm:col-span-1 min-h-[54px] px-4 rounded-2xl font-semibold text-base flex items-center justify-center gap-1.5 transition cursor-pointer ${
                allAnswered
                  ? 'bg-[#16795A] hover:bg-[#126249] text-white'
                  : 'bg-[#FFFFFF] border border-[#DCE4EC] text-[#66788A]'
              }`}
            >
              <Check className="w-4 h-4" />
              <span>إنهاء</span>
            </button>
          )}
        </div>
      </main>
    );
  }

  /* PHASE 3: RESULT & FULL REVIEW */
  if (phase === 'result' && completedTest) {
    const score = completedTest.score ?? 0;
    const total = completedTest.questions.length;
    const percentage = completedTest.percentage ?? 0;

    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-7 sm:py-10 space-y-6 animate-soft-enter">
        {/* Score summary card */}
        <section className="bg-[#FFFFFF] rounded-3xl border border-[#DCE4EC] p-6 sm:p-8 text-center">
          <p className="text-sm text-[#4D6073] mb-2">
            {completedTest.studentName}
            <span className="mx-2 text-[#C3D0DC]" aria-hidden="true">·</span>
            {completedTest.subjectName}
            <span className="mx-2 text-[#C3D0DC]" aria-hidden="true">·</span>
            {completedTest.unitName}
          </p>

          <p
            className={`font-display text-5xl sm:text-6xl font-extrabold tabular-nums my-2 ${
              percentage >= 60 ? 'text-[#16795A]' : 'text-[#0E5A8A]'
            }`}
          >
            {percentage}%
          </p>

          <p className="text-xl sm:text-2xl font-bold text-[#14202E] tabular-nums mb-3">
            الدرجة: {score} من {total}
          </p>

          <p className="text-base text-[#4D6073] max-w-md mx-auto leading-relaxed mb-7">
            {getEncouragingMessage(percentage)}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => void handleCopyResult()}
              className="min-h-[52px] px-4 rounded-2xl bg-[#0E5A8A] hover:bg-[#0B4970] text-white text-sm sm:text-base font-semibold flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              {copiedResult ? (
                <Check className="w-4 h-4" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span>
                {copiedResult ? 'تم نسخ النتيجة' : 'مشاركة النتيجة مع أبي'}
              </span>
            </button>

            <a
              href={getWhatsAppUrl(resultMessage)}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[52px] px-4 rounded-2xl bg-[#16795A] hover:bg-[#126249] text-white text-sm sm:text-base font-semibold flex items-center justify-center gap-2 transition active:scale-[0.98] whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              <span>إرسال عبر واتساب</span>
            </a>

            <button
              type="button"
              onClick={handleNewTestSameUnit}
              className="min-h-[52px] px-4 rounded-2xl bg-[#ECF1F6] hover:bg-[#DFE7EF] text-[#14202E] text-sm sm:text-base font-semibold flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>اختبار جديد في نفس الوحدة</span>
            </button>
          </div>
        </section>

        {/* Full review */}
        <section className="bg-[#FFFFFF] rounded-3xl border border-[#DCE4EC] overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-[#DCE4EC] bg-[#F8FAFC]">
            <h2 className="font-display text-xl font-bold text-[#14202E]">
              مراجعة جميع الأسئلة والإجابات
            </h2>
          </div>

          <div className="divide-y divide-[#ECF1F6]">
            {completedTest.questions.map((q, idx) => {
              const userAns = completedTest.answers?.[q.id];
              const isCorrect = userAns === q.correctAnswer;

              return (
                <div
                  key={q.id}
                  className={`p-5 sm:p-6 ${
                    isCorrect ? 'bg-[#F8FCF9]' : 'bg-[#FFF9F8]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="text-xs text-[#66788A] tabular-nums">
                      سؤال {idx + 1} من {total}
                      <span className="mx-1.5 text-[#C3D0DC]" aria-hidden="true">·</span>
                      {q.lessonName}
                    </span>

                    <span
                      className={`text-sm font-bold flex items-center gap-1 ${
                        isCorrect ? 'text-[#16795A]' : 'text-[#B42318]'
                      }`}
                    >
                      {isCorrect ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>صحيح</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4" />
                          <span>خطأ</span>
                        </>
                      )}
                    </span>
                  </div>

                  <p className="text-base sm:text-lg font-semibold text-[#14202E] leading-relaxed mb-3.5">
                    {q.text}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm sm:text-base">
                    <div
                      className={`rounded-xl px-4 py-3 ${
                        isCorrect
                          ? 'bg-[#E8F4F0] text-[#125B44]'
                          : 'bg-[#FDEEEC] text-[#8F1D14]'
                      }`}
                    >
                      <span className="block text-xs opacity-80 mb-0.5">
                        إجابتك
                      </span>
                      <span className="font-semibold">
                        {formatAnswerLabel(q, userAns)}
                      </span>
                    </div>

                    <div className="rounded-xl px-4 py-3 bg-[#E8F4F0]/70 text-[#125B44]">
                      <span className="block text-xs opacity-80 mb-0.5">
                        الإجابة الصحيحة
                      </span>
                      <span className="font-semibold">
                        {formatAnswerLabel(q, q.correctAnswer)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    );
  }

  return null;
}
