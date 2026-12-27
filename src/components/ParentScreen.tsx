import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Copy,
  Link2,
  MessageCircle,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { Question, SUBJECTS, SubjectId, TestRecord, UnitSummary } from '../types';
import {
  buildParentWhatsAppMessage,
  buildShareableTestUrl,
  getWhatsAppUrl,
} from '../utils/shareCodec';
import { copyTextToClipboard } from '../utils/storage';
import { ConfirmDialog } from './ConfirmDialog';
import { QuestionBankBrowser } from './QuestionBankBrowser';
import { QuestionBankImporter } from './QuestionBankImporter';
import { ParentTestDetail } from './ParentTestDetail';

export type ParentTab = 'create' | 'tests' | 'bank';

interface ParentScreenProps {
  bank: Question[];
  tests: TestRecord[];
  initialTab?: ParentTab;
  getUnitSummaries: (subjectId: SubjectId) => UnitSummary[];
  onCreateTest: (
    subjectId: SubjectId,
    unitId: string,
    requestedCount: number,
  ) => { test: TestRecord | null; error?: string };
  onResetUnit: (subjectId: SubjectId, unitId: string) => void;
  onDeleteTest: (testId: string) => void;
  onImportQuestions: (questions: Question[]) => {
    addedCount: number;
    duplicateCount: number;
  };
  onClearBank: () => void;
}

const PRESET_COUNTS = [5, 10, 15, 20];

export function ParentScreen({
  bank,
  tests,
  initialTab = 'create',
  getUnitSummaries,
  onCreateTest,
  onResetUnit,
  onDeleteTest,
  onImportQuestions,
  onClearBank,
}: ParentScreenProps) {
  const [activeTab, setActiveTab] = useState<ParentTab>(initialTab);
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>('math');
  const [selectedUnitId, setSelectedUnitId] = useState<string>('');
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [customCountText, setCustomCountText] = useState<string>('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [createdTest, setCreatedTest] = useState<TestRecord | null>(null);
  const [copiedField, setCopiedField] = useState<'code' | 'link' | 'wa' | null>(null);
  const [resetTarget, setResetTarget] = useState<UnitSummary | null>(null);
  const [detailTestId, setDetailTestId] = useState<string | null>(null);

  const units = useMemo(
    () => getUnitSummaries(selectedSubject),
    [getUnitSummaries, selectedSubject],
  );

  const activeUnit = useMemo(() => {
    if (units.length === 0) return null;
    return units.find((u) => u.unitId === selectedUnitId) || units[0];
  }, [units, selectedUnitId]);

  const effectiveRequestedCount = useMemo(() => {
    if (customCountText.trim() !== '') {
      const parsed = Number.parseInt(customCountText, 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    }
    return questionCount;
  }, [customCountText, questionCount]);

  const createdShareUrl = useMemo(
    () => (createdTest ? buildShareableTestUrl(createdTest) : ''),
    [createdTest],
  );
  const createdWaMessage = useMemo(
    () =>
      createdTest
        ? buildParentWhatsAppMessage(createdTest, createdShareUrl)
        : '',
    [createdTest, createdShareUrl],
  );

  const selectedDetailTest = useMemo(
    () => (detailTestId ? tests.find((t) => t.id === detailTestId) || null : null),
    [detailTestId, tests],
  );

  async function handleCopy(field: 'code' | 'link' | 'wa', text: string) {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedField(field);
      setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 2000);
    }
  }

  function handleCreateClick() {
    setCreateError(null);
    if (!activeUnit) {
      setCreateError('الرجاء استيراد ملفات بنك الأسئلة واختيار وحدة أولاً.');
      return;
    }
    if (effectiveRequestedCount <= 0) {
      setCreateError('أدخل عدداً صحيحاً للأسئلة (1 على الأقل).');
      return;
    }

    const res = onCreateTest(
      selectedSubject,
      activeUnit.unitId,
      effectiveRequestedCount,
    );
    if (res.error || !res.test) {
      setCreateError(res.error || 'تعذر إنشاء الاختبار.');
      return;
    }

    setCreatedTest(res.test);
    setCopiedField(null);
  }

  const mathCount = bank.filter((q) => q.subjectId === 'math').length;
  const kafaayatCount = bank.filter((q) => q.subjectId === 'kafaayat').length;

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-soft-enter">
      {/* Page title + segmented tabs */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-sm text-[#0E5A8A] font-semibold mb-1">لوحة ولي الأمر</p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#14202E]">
            إدارة اختبارات المراجعة
          </h1>
        </div>

        <nav
          aria-label="أقسام ولي الأمر"
          className="grid grid-cols-3 gap-1 p-1 bg-[#E6EDF4] rounded-xl shrink-0"
        >
          <button
            type="button"
            onClick={() => {
              setActiveTab('create');
              setDetailTestId(null);
            }}
            className={`min-h-[42px] px-3 sm:px-4 rounded-lg text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
              activeTab === 'create'
                ? 'bg-[#FFFFFF] text-[#14202E] shadow-xs'
                : 'text-[#4D6073] hover:text-[#14202E]'
            }`}
          >
            إنشاء اختبار
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('tests');
              setDetailTestId(null);
            }}
            className={`min-h-[42px] px-3 sm:px-4 rounded-lg text-sm font-semibold whitespace-nowrap transition cursor-pointer tabular-nums ${
              activeTab === 'tests'
                ? 'bg-[#FFFFFF] text-[#14202E] shadow-xs'
                : 'text-[#4D6073] hover:text-[#14202E]'
            }`}
          >
            اختباراتي ({tests.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('bank');
              setDetailTestId(null);
            }}
            className={`min-h-[42px] px-3 sm:px-4 rounded-lg text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
              activeTab === 'bank'
                ? 'bg-[#FFFFFF] text-[#14202E] shadow-xs'
                : 'text-[#4D6073] hover:text-[#14202E]'
            }`}
          >
            بنك الأسئلة
          </button>
        </nav>
      </div>

      {/* CREATE TAB */}
      {activeTab === 'create' && (
        <div className="space-y-6">
          {/* Created test share card */}
          {createdTest && (
            <section className="bg-[#FFFFFF] rounded-2xl border-2 border-[#16795A]/40 p-6 sm:p-7 animate-soft-enter">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#ECF1F6]">
                <div>
                  <p className="text-sm font-semibold text-[#16795A] flex items-center gap-1.5 mb-1">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تم إنشاء الاختبار بنجاح</span>
                  </p>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#14202E]">
                    {createdTest.name}
                  </h2>
                  <p className="text-sm text-[#4D6073] mt-1 tabular-nums">
                    {createdTest.questions.length} سؤال
                    <span className="mx-2 text-[#C3D0DC]" aria-hidden="true">·</span>
                    دون تكرار من الوحدة المحددة
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopy('code', createdTest.code)}
                  className="shrink-0 bg-[#E8F4F0] hover:bg-[#D9EDE6] rounded-2xl px-6 py-3.5 text-center transition cursor-pointer"
                >
                  <span className="block text-xs text-[#16795A] font-medium mb-0.5">
                    رمز الاختبار
                  </span>
                  <span className="font-mono text-3xl font-semibold text-[#16795A] tracking-widest tabular-nums block">
                    {createdTest.code}
                  </span>
                  <span className="text-xs text-[#4D6073] block mt-0.5">
                    {copiedField === 'code' ? 'تم النسخ' : 'اضغط لنسخ الرمز'}
                  </span>
                </button>
              </div>

              {createdTest.noteFromLimit && (
                <div className="mt-4 rounded-xl bg-[#FEF5E6] text-[#9A5B06] px-4 py-3 text-sm font-medium flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>{createdTest.noteFromLimit}</span>
                </div>
              )}

              <div className="mt-5">
                <p className="text-xs font-semibold text-[#4D6073] mb-2">
                  رابط المشاركة (يحتوي على أسئلة الاختبار ليفتح على جوال الابن مباشرة)
                </p>
                <div className="rounded-xl bg-[#F4F7FA] px-3.5 py-2.5 text-xs text-[#4D6073] font-mono break-all line-clamp-2 mb-4" dir="ltr">
                  {createdShareUrl}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleCopy('link', createdShareUrl)}
                    className="min-h-[50px] px-4 rounded-xl bg-[#0E5A8A] hover:bg-[#0B4970] text-white text-sm sm:text-base font-semibold flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer whitespace-nowrap"
                  >
                    {copiedField === 'link' ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <Link2 className="w-4 h-4" />
                    )}
                    <span>{copiedField === 'link' ? 'تم نسخ الرابط' : 'نسخ الرابط'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopy('wa', createdWaMessage)}
                    className="min-h-[50px] px-4 rounded-xl bg-[#ECF1F6] hover:bg-[#DFE7EF] text-[#14202E] text-sm sm:text-base font-semibold flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer whitespace-nowrap"
                  >
                    {copiedField === 'wa' ? (
                      <Check className="w-4 h-4 text-[#16795A]" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    <span>
                      {copiedField === 'wa' ? 'تم نسخ الرسالة' : 'نسخ رسالة واتساب'}
                    </span>
                  </button>

                  <a
                    href={getWhatsAppUrl(createdWaMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[50px] px-4 rounded-xl bg-[#16795A] hover:bg-[#126249] text-white text-sm sm:text-base font-semibold flex items-center justify-center gap-2 transition active:scale-[0.98] whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>إرسال عبر واتساب</span>
                  </a>
                </div>
              </div>
            </section>
          )}

          {/* Empty state if no bank files imported yet */}
          {bank.length === 0 ? (
            <div className="space-y-5">
              <div className="rounded-2xl bg-[#FEF5E6] text-[#8A5005] px-5 py-4 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <p className="text-sm sm:text-base leading-relaxed">
                  لم يتم إرفاق ملفات بنك الأسئلة داخل الطلب، لذلك لم يتم اختلاق أي أسئلة. ارفع ملفات الرياضيات والكفايات اللغوية بالأسفل ليتم تحليلها فوراً وتخزينها على جهازك.
                </p>
              </div>
              <QuestionBankImporter
                defaultSubject={selectedSubject}
                onImportQuestions={onImportQuestions}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left (Main on RTL right): Subject & Units */}
              <div className="lg:col-span-7 space-y-6">
                {/* 1. Subject selection */}
                <section className="bg-[#FFFFFF] rounded-2xl border border-[#DCE4EC] p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <h2 className="font-display text-lg font-bold text-[#14202E]">
                      1. اختر المادة
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('bank')}
                      className="text-sm font-semibold text-[#0E5A8A] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>تصفح بنك الأسئلة</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {SUBJECTS.map((subj) => {
                      const count = subj.id === 'math' ? mathCount : kafaayatCount;
                      const active = selectedSubject === subj.id;
                      return (
                        <button
                          key={subj.id}
                          type="button"
                          onClick={() => {
                            setSelectedSubject(subj.id);
                            setSelectedUnitId('');
                            setCreateError(null);
                          }}
                          className={`min-h-[68px] p-4 rounded-2xl border text-right transition active:scale-[0.99] cursor-pointer ${
                            active
                              ? 'bg-[#E9F2F8] border-[#0E5A8A] text-[#0E5A8A]'
                              : 'bg-[#FFFFFF] border-[#DCE4EC] text-[#14202E] hover:border-[#C3D0DC]'
                          }`}
                        >
                          <span className="block font-display text-base sm:text-lg font-bold">
                            {subj.name}
                          </span>
                          <span
                            className={`block text-xs sm:text-sm mt-0.5 tabular-nums ${
                              active ? 'text-[#0E5A8A]/85' : 'text-[#66788A]'
                            }`}
                          >
                            {count} سؤال متاح
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* 2. Unit selection */}
                <section className="bg-[#FFFFFF] rounded-2xl border border-[#DCE4EC] p-5 sm:p-6">
                  <h2 className="font-display text-lg font-bold text-[#14202E] mb-4">
                    2. اختر الوحدة
                  </h2>

                  {units.length === 0 ? (
                    <div className="py-8 text-center">
                      <p className="text-sm text-[#4D6073] mb-4">
                        لا توجد أسئلة مضافة لهذه المادة بعد.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('bank')}
                        className="min-h-[44px] px-5 rounded-xl bg-[#0E5A8A] text-white text-sm font-semibold cursor-pointer"
                      >
                        استيراد ملف المادة
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#ECF1F6] -mx-5 sm:-mx-6">
                      {units.map((unit) => {
                        const isSelected = activeUnit?.unitId === unit.unitId;
                        const pct =
                          unit.totalQuestions > 0
                            ? Math.round(
                                (unit.usedQuestions / unit.totalQuestions) * 100,
                              )
                            : 0;

                        return (
                          <div
                            key={unit.unitKey}
                            className={`px-5 sm:px-6 py-4 transition ${
                              isSelected ? 'bg-[#F0F6FB]' : 'hover:bg-[#F8FAFC]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedUnitId(unit.unitId);
                                setCreateError(null);
                              }}
                              className="w-full text-right cursor-pointer focus-visible:outline-none"
                            >
                              <div className="flex items-start justify-between gap-3 mb-2">
                                <div>
                                  <span
                                    className={`font-display text-base sm:text-lg font-bold block ${
                                      isSelected ? 'text-[#0E5A8A]' : 'text-[#14202E]'
                                    }`}
                                  >
                                    {unit.unitName}
                                  </span>
                                  <span className="text-xs sm:text-sm text-[#4D6073] tabular-nums">
                                    {unit.lessonCount} درس
                                    <span className="mx-1.5 text-[#C3D0DC]" aria-hidden="true">·</span>
                                    الإجمالي {unit.totalQuestions}
                                    <span className="mx-1.5 text-[#C3D0DC]" aria-hidden="true">·</span>
                                    المستخدم {unit.usedQuestions}
                                    <span className="mx-1.5 text-[#C3D0DC]" aria-hidden="true">·</span>
                                    <strong
                                      className={
                                        unit.remainingQuestions === 0
                                          ? 'text-[#B42318]'
                                          : 'text-[#16795A]'
                                      }
                                    >
                                      المتبقي {unit.remainingQuestions}
                                    </strong>
                                  </span>
                                </div>

                                <span
                                  className={`text-xs font-semibold tabular-nums shrink-0 mt-1 ${
                                    isSelected ? 'text-[#0E5A8A]' : 'text-[#66788A]'
                                  }`}
                                >
                                  {pct}%
                                </span>
                              </div>

                              {/* Coverage progress bar */}
                              <div className="h-2 rounded-full bg-[#E3EAF2] overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${
                                    pct >= 100 ? 'bg-[#16795A]' : 'bg-[#0E5A8A]'
                                  }`}
                                  style={{ width: `${Math.min(pct, 100)}%` }}
                                />
                              </div>
                            </button>

                            {unit.usedQuestions > 0 && (
                              <div className="mt-2.5 flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => setResetTarget(unit)}
                                  className="min-h-[36px] px-3 rounded-lg text-xs font-semibold text-[#4D6073] hover:text-[#B42318] hover:bg-[#FDEEEC] flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>إعادة تعيين الوحدة / بدء دورة جديدة</span>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>

              {/* Right (Sticky summary on desktop): Question Count & Create Button */}
              <div className="lg:col-span-5 lg:sticky lg:top-20">
                <section className="bg-[#FFFFFF] rounded-2xl border border-[#DCE4EC] p-5 sm:p-6 space-y-5">
                  <h2 className="font-display text-lg font-bold text-[#14202E]">
                    3. عدد الأسئلة
                  </h2>

                  <div className="grid grid-cols-4 gap-2.5">
                    {PRESET_COUNTS.map((num) => {
                      const active = customCountText === '' && questionCount === num;
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() => {
                            setQuestionCount(num);
                            setCustomCountText('');
                            setCreateError(null);
                          }}
                          className={`min-h-[52px] rounded-xl border text-lg font-bold tabular-nums transition active:scale-[0.97] cursor-pointer ${
                            active
                              ? 'bg-[#0E5A8A] border-[#0E5A8A] text-white'
                              : 'bg-[#FFFFFF] border-[#DCE4EC] text-[#14202E] hover:border-[#0E5A8A]/50'
                          }`}
                        >
                          {num}
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <label
                      htmlFor="custom-count-input"
                      className="block text-sm font-medium text-[#4D6073] mb-1.5"
                    >
                      أو أدخل عدداً مخصصاً
                    </label>
                    <input
                      id="custom-count-input"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={activeUnit?.totalQuestions || 200}
                      value={customCountText}
                      onChange={(e) => {
                        setCustomCountText(e.target.value);
                        setCreateError(null);
                      }}
                      placeholder="مثال: 12"
                      className="w-full min-h-[48px] px-4 rounded-xl border border-[#C3D0DC] bg-[#FFFFFF] text-[#14202E] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0E5A8A]"
                    />
                  </div>

                  {/* Active unit remaining note */}
                  {activeUnit && (
                    <div className="pt-4 border-t border-[#ECF1F6] space-y-1 text-sm">
                      <p className="text-[#4D6073]">
                        الوحدة المختارة:{' '}
                        <strong className="text-[#14202E]">
                          {activeUnit.unitName}
                        </strong>
                      </p>
                      <p className="text-[#4D6073] tabular-nums">
                        الأسئلة المتبقية دون تكرار:{' '}
                        <strong
                          className={
                            activeUnit.remainingQuestions === 0
                              ? 'text-[#B42318]'
                              : 'text-[#16795A]'
                          }
                        >
                          {activeUnit.remainingQuestions} من {activeUnit.totalQuestions}
                        </strong>
                      </p>
                      {activeUnit.remainingQuestions > 0 &&
                        effectiveRequestedCount > activeUnit.remainingQuestions && (
                          <p className="text-xs text-[#9A5B06] pt-1 leading-relaxed tabular-nums">
                            المتبقي في هذه الوحدة ({activeUnit.remainingQuestions}) أقل من المطلوب ({effectiveRequestedCount})، سيتم استخدام المتبقي فقط.
                          </p>
                        )}
                    </div>
                  )}

                  {createError && (
                    <div className="rounded-xl bg-[#FDEEEC] text-[#B42318] px-4 py-3 text-sm font-medium flex items-start gap-2.5">
                      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                      <div className="space-y-2">
                        <p className="leading-relaxed">{createError}</p>
                        {activeUnit && activeUnit.remainingQuestions === 0 && (
                          <button
                            type="button"
                            onClick={() => setResetTarget(activeUnit)}
                            className="underline font-bold cursor-pointer"
                          >
                            إعادة تعيين الوحدة الآن
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleCreateClick}
                    className="w-full min-h-[54px] px-6 rounded-2xl bg-[#0E5A8A] hover:bg-[#0B4970] text-white font-display text-lg font-bold flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
                  >
                    <Plus className="w-5 h-5" />
                    <span>إنشاء اختبار جديد</span>
                  </button>
                </section>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MY TESTS TAB */}
      {activeTab === 'tests' && (
        selectedDetailTest ? (
          <ParentTestDetail
            test={selectedDetailTest}
            onBack={() => setDetailTestId(null)}
            onDelete={(id) => {
              onDeleteTest(id);
              setDetailTestId(null);
            }}
          />
        ) : (
          <section className="bg-[#FFFFFF] rounded-2xl border border-[#DCE4EC] overflow-hidden animate-soft-enter">
            <div className="px-5 sm:px-6 py-4 border-b border-[#DCE4EC] flex items-center justify-between gap-3">
              <h2 className="font-display text-xl font-bold text-[#14202E]">
                اختباراتي
              </h2>
              <span className="text-sm text-[#66788A] tabular-nums">
                {tests.length} اختبار
              </span>
            </div>

            {tests.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-base text-[#4D6073] mb-4">
                  لم تقم بإنشاء أي اختبارات بعد.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('create')}
                  className="min-h-[48px] px-6 rounded-xl bg-[#0E5A8A] hover:bg-[#0B4970] text-white font-semibold cursor-pointer"
                >
                  إنشاء أول اختبار
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#ECF1F6]">
                {tests.map((test) => {
                  const isSolved = test.status === 'solved';
                  return (
                    <button
                      key={test.id}
                      type="button"
                      onClick={() => setDetailTestId(test.id)}
                      className="w-full px-5 sm:px-6 py-4 sm:py-5 text-right hover:bg-[#F8FAFC] transition flex items-center justify-between gap-4 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="font-display text-base sm:text-lg font-bold text-[#14202E] truncate">
                          {test.subjectName} — {test.unitName}
                        </p>
                        <p className="text-xs sm:text-sm text-[#4D6073] mt-1 tabular-nums">
                          {test.questions.length} سؤال
                          <span className="mx-1.5 text-[#C3D0DC]" aria-hidden="true">·</span>
                          الرمز <span className="font-mono font-semibold text-[#14202E]">{test.code}</span>
                          <span className="mx-1.5 text-[#C3D0DC]" aria-hidden="true">·</span>
                          {test.dateLabel}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-left">
                          {isSolved ? (
                            <>
                              <p className="text-sm font-bold text-[#16795A] flex items-center justify-end gap-1">
                                <CheckCircle2 className="w-4 h-4" />
                                <span>تم الحل</span>
                              </p>
                              <p className="text-xs sm:text-sm text-[#14202E] font-semibold tabular-nums mt-0.5">
                                {test.score ?? 0}/{test.questions.length} ({test.percentage ?? 0}%)
                              </p>
                            </>
                          ) : (
                            <p className="text-sm font-semibold text-[#9A5B06] flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              <span>بانتظار الحل</span>
                            </p>
                          )}
                        </div>
                        <ChevronLeft className="w-5 h-5 text-[#9AAABA]" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )
      )}

      {/* BANK TAB */}
      {activeTab === 'bank' && (
        <QuestionBankBrowser
          bank={bank}
          getUnitSummaries={getUnitSummaries}
          initialSubject={selectedSubject}
          onImportQuestions={onImportQuestions}
          onClearBank={onClearBank}
        />
      )}

      {/* Mandatory bottom note on Parent screen */}
      <footer className="mt-10 pt-5 border-t border-[#DCE4EC] text-center">
        <p className="text-sm text-[#4D6073]">
          لا تتكرر الأسئلة حتى تنتهي جميع أسئلة الوحدة، ثم يمكنك إعادة تعيين الوحدة.
        </p>
      </footer>

      <ConfirmDialog
        open={resetTarget !== null}
        title="إعادة تعيين الوحدة؟"
        description={
          resetTarget
            ? `سيتم مسح سجل الأسئلة المستخدمة لوحدة «${resetTarget.unitName}» فقط لتبدأ دورة جديدة بكامل أسئلتها (${resetTarget.totalQuestions} سؤال). لن تتأثر باقي الوحدات.`
            : ''
        }
        confirmLabel="نعم، بدء دورة جديدة"
        destructive
        onConfirm={() => {
          if (resetTarget) {
            onResetUnit(resetTarget.subjectId, resetTarget.unitId);
            setResetTarget(null);
            setCreateError(null);
          }
        }}
        onCancel={() => setResetTarget(null)}
      />
    </main>
  );
}
