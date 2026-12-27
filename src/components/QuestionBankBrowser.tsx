import { useMemo, useState } from 'react';
import { CheckCircle2, Search } from 'lucide-react';
import { Question, SUBJECTS, SubjectId, UnitSummary } from '../types';

interface QuestionBankBrowserProps {
  bank: Question[];
  getUnitSummaries: (subjectId: SubjectId) => UnitSummary[];
  initialSubject: SubjectId;
}

function formatOneLineQuestion(q: Question): string {
  const typeText = q.type === 'mcq' ? 'اختيار من متعدد' : 'صح وخطأ';
  if (q.type === 'tf') {
    return `${q.numberLabel} [${typeText}] ${q.text} | الإجابة: ${q.correctAnswer}`;
  }
  const opts = q.options.map((o) => `${o.letter}) ${o.text}`).join(' | ');
  return `${q.numberLabel} [${typeText}] ${q.text} | ${opts} | الإجابة: ${q.correctAnswer}`;
}

export function QuestionBankBrowser({
  bank,
  getUnitSummaries,
  initialSubject,
}: QuestionBankBrowserProps) {
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>(initialSubject);
  const [selectedUnitId, setSelectedUnitId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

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
                    q.numberLabel.toLowerCase().includes(query) ||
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
      <div>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#14202E]">
          بنك الأسئلة الكامل
        </h2>
        <p className="text-sm text-[#4D6073] tabular-nums mt-0.5">
          إجمالي الأسئلة المعتمدة: {bank.length} سؤال
          <span className="mx-2 text-[#C3D0DC]" aria-hidden="true">·</span>
          مرتبة حسب المادة ثم الوحدة ثم الدرس
        </p>
      </div>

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
              تصفية حسب الوحدة / الفصل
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
                placeholder="ابحث بكلمة أو رقم سؤال أو درس..."
                className="w-full min-h-[48px] pr-10 pl-4 rounded-xl border border-[#C3D0DC] bg-[#FFFFFF] text-[#14202E] focus:outline-none focus:ring-2 focus:ring-[#0E5A8A]"
              />
            </div>
          </div>
        </div>
      </div>

      {visibleUnits.length === 0 ? (
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#DCE4EC] p-10 text-center text-[#4D6073]">
          لا توجد أسئلة مطابقة لعبارة البحث.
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
                    <h4 className="text-sm font-bold text-[#0E5A8A] mb-3">
                      {lesson.name}
                      <span className="mr-2 font-normal text-[#66788A] tabular-nums">
                        ({lesson.questions.length} سؤال)
                      </span>
                    </h4>

                    <ul className="space-y-2">
                      {lesson.questions.map((q) => (
                        <li
                          key={q.id}
                          className="rounded-xl bg-[#F8FAFC] border border-[#ECF1F6] px-4 py-3 text-sm sm:text-[15px] text-[#14202E] leading-relaxed flex items-start gap-2.5"
                        >
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-1 text-[#16795A]" />
                          <span className="break-words min-w-0 flex-1">
                            {formatOneLineQuestion(q)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
