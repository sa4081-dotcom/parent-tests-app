import { useMemo, useState } from 'react';
import { CheckCircle2, Search, Trash2 } from 'lucide-react';
import { Question, SUBJECTS, SubjectId, UnitSummary } from '../types';
import { QuestionBankImporter } from './QuestionBankImporter';
import { ConfirmDialog } from './ConfirmDialog';

interface QuestionBankBrowserProps {
  bank: Question[];
  getUnitSummaries: (subjectId: SubjectId) => UnitSummary[];
  initialSubject: SubjectId;
  onImportQuestions: (questions: Question[]) => {
    addedCount: number;
    duplicateCount: number;
  };
  onClearBank: () => void;
}

export function QuestionBankBrowser({
  bank,
  getUnitSummaries,
  initialSubject,
  onImportQuestions,
  onClearBank,
}: QuestionBankBrowserProps) {
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>(initialSubject);
  const [selectedUnitId, setSelectedUnitId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showImporter, setShowImporter] = useState(bank.length === 0);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const units = useMemo(
    () => getUnitSummaries(selectedSubject),
    [getUnitSummaries, selectedSubject],
  );

  const effectiveUnitId =
    selectedUnitId === 'all' || units.some((u) => u.unitId === selectedUnitId)
      ? selectedUnitId
      : 'all';

  const visibleUnits = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return units
      .filter((u) => effectiveUnitId === 'all' || u.unitId === effectiveUnitId)
      .map((u) => ({
        ...u,
        lessons: u.lessons
          .map((lesson) => ({
            ...lesson,
            questions: query
              ? lesson.questions.filter(
                  (q) =>
                    q.text.toLowerCase().includes(query) ||
                    q.lessonName.toLowerCase().includes(query) ||
                    q.options.some((o) => o.text.toLowerCase().includes(query)),
                )
              : lesson.questions,
          }))
          .filter((l) => l.questions.length > 0),
      }))
      .filter((u) => u.lessons.length > 0);
  }, [units, effectiveUnitId, searchQuery]);

  const totalVisibleQuestions = visibleUnits.reduce(
    (sum, u) => sum + u.lessons.reduce((ls, l) => ls + l.questions.length, 0),
    0,
  );

  return (
    <div className="space-y-6 animate-soft-enter">
      {/* Header action bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#14202E]">
            تصفح بنك الأسئلة
          </h2>
          <p className="text-sm text-[#4D6073] tabular-nums mt-0.5">
            إجمالي الأسئلة المحفوظة: {bank.length} سؤال
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setShowImporter((v) => !v)}
            className="min-h-[44px] px-4 rounded-xl bg-[#0E5A8A] hover:bg-[#0B4970] text-white text-sm font-semibold transition cursor-pointer whitespace-nowrap"
          >
            {showImporter ? 'إخفاء نافذة الاستيراد' : 'استيراد ملفات جديدة'}
          </button>

          {bank.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="min-h-[44px] px-4 rounded-xl bg-[#FFFFFF] border border-[#DCE4EC] hover:border-[#B42318]/40 text-[#B42318] text-sm font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" />
              <span>مسح البنك</span>
            </button>
          )}
        </div>
      </div>

      {/* Importer panel */}
      {(showImporter || bank.length === 0) && (
        <QuestionBankImporter
          defaultSubject={selectedSubject}
          onImportQuestions={(qs) => {
            const res = onImportQuestions(qs);
            if (res.addedCount > 0) {
              setShowImporter(false);
            }
            return res;
          }}
        />
      )}

      {bank.length > 0 && (
        <>
          {/* Filters */}
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#DCE4EC] p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              {SUBJECTS.map((subj) => {
                const count = bank.filter((q) => q.subjectId === subj.id).length;
                const active = selectedSubject === subj.id;
                return (
                  <button
                    key={subj.id}
                    type="button"
                    onClick={() => {
                      setSelectedSubject(subj.id);
                      setSelectedUnitId('all');
                    }}
                    className={`min-h-[48px] px-4 rounded-xl border text-sm sm:text-base font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-[#E9F2F8] border-[#0E5A8A] text-[#0E5A8A]'
                        : 'bg-[#FFFFFF] border-[#DCE4EC] text-[#4D6073] hover:text-[#14202E]'
                    }`}
                  >
                    {subj.name}
                    <span className="mr-1.5 text-xs opacity-80 tabular-nums">
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="browse-unit-select"
                  className="block text-xs font-semibold text-[#4D6073] mb-1.5"
                >
                  تصفية حسب الوحدة
                </label>
                <select
                  id="browse-unit-select"
                  value={effectiveUnitId}
                  onChange={(e) => setSelectedUnitId(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#C3D0DC] bg-[#FFFFFF] text-[#14202E] text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#0E5A8A]"
                >
                  <option value="all">جميع الوحدات ({units.length})</option>
                  {units.map((u) => (
                    <option key={u.unitId} value={u.unitId}>
                      {u.unitName} ({u.totalQuestions} سؤال)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="browse-search-input"
                  className="block text-xs font-semibold text-[#4D6073] mb-1.5"
                >
                  بحث داخل الأسئلة
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-[#66788A] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="browse-search-input"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث بكلمة أو اسم درس..."
                    className="w-full min-h-[48px] pr-10 pl-4 rounded-xl border border-[#C3D0DC] bg-[#FFFFFF] text-[#14202E] focus:outline-none focus:ring-2 focus:ring-[#0E5A8A]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Results */}
          {visibleUnits.length === 0 ? (
            <div className="bg-[#FFFFFF] rounded-2xl border border-[#DCE4EC] p-10 text-center text-[#4D6073]">
              {units.length === 0
                ? 'لا توجد أسئلة مضافة لهذه المادة بعد.'
                : 'لا توجد أسئلة مطابقة لعبارة البحث.'}
            </div>
          ) : (
            <div className="space-y-6">
              <p className="text-sm text-[#4D6073] tabular-nums">
                عرض {totalVisibleQuestions} سؤال
              </p>

              {visibleUnits.map((unit) => (
                <section
                  key={unit.unitKey}
                  className="bg-[#FFFFFF] rounded-2xl border border-[#DCE4EC] overflow-hidden"
                >
                  <div className="px-5 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#DCE4EC] flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-[#14202E]">
                      {unit.unitName}
                    </h3>
                    <span className="text-xs sm:text-sm text-[#4D6073] tabular-nums">
                      {unit.lessonCount} درس · {unit.totalQuestions} سؤال
                    </span>
                  </div>

                  <div className="divide-y divide-[#ECF1F6]">
                    {unit.lessons.map((lesson) => (
                      <div key={lesson.name} className="p-5 sm:p-6">
                        <h4 className="text-sm font-bold text-[#0E5A8A] mb-4">
                          {lesson.name}
                          <span className="mr-2 font-normal text-[#66788A] tabular-nums">
                            ({lesson.questions.length} سؤال)
                          </span>
                        </h4>

                        <div className="space-y-5">
                          {lesson.questions.map((q) => (
                            <div
                              key={q.id}
                              className="pb-5 last:pb-0 border-b border-[#ECF1F6] last:border-b-0"
                            >
                              <div className="flex flex-wrap items-baseline gap-2 mb-1.5 text-xs text-[#66788A]">
                                <span className="font-semibold text-[#14202E]">
                                  {q.numberLabel}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {q.type === 'mcq' ? 'اختيار من متعدد' : 'صح وخطأ'}
                                </span>
                              </div>

                              <p className="text-base font-medium text-[#14202E] leading-relaxed mb-3">
                                {q.text}
                              </p>

                              {q.type === 'mcq' ? (
                                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {q.options.map((opt) => {
                                    const isCorrect = opt.letter === q.correctAnswer;
                                    return (
                                      <li
                                        key={opt.letter}
                                        className={`px-3.5 py-2.5 rounded-xl text-sm flex items-start gap-2 ${
                                          isCorrect
                                            ? 'bg-[#E8F4F0] text-[#125B44] font-semibold'
                                            : 'bg-[#F8FAFC] text-[#4D6073]'
                                        }`}
                                      >
                                        <span className="shrink-0">{opt.letter})</span>
                                        <span className="flex-1 leading-relaxed">
                                          {opt.text}
                                        </span>
                                        {isCorrect && (
                                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#16795A]" />
                                        )}
                                      </li>
                                    );
                                  })}
                                </ul>
                              ) : (
                                <p className="text-sm font-semibold text-[#16795A] flex items-center gap-1.5">
                                  <CheckCircle2 className="w-4 h-4" />
                                  <span>الإجابة الصحيحة: {q.correctAnswer}</span>
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={confirmClearOpen}
        title="مسح بنك الأسئلة بالكامل؟"
        description="سيؤدي هذا إلى حذف جميع الأسئلة المستوردة على هذا الجهاز وسجل الأسئلة المستخدمة. لن تتأثر الاختبارات المنشأة مسبقاً."
        confirmLabel="نعم، مسح البنك"
        destructive
        onConfirm={() => {
          onClearBank();
          setConfirmClearOpen(false);
          setShowImporter(true);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
