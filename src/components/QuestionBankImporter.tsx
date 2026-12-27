import { ChangeEvent, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileText, Upload } from 'lucide-react';
import { ParseResult, Question, SUBJECTS, SubjectId } from '../types';
import { detectSubjectFromText, parseQuestionBankText } from '../utils/questionParser';

interface QuestionBankImporterProps {
  onImportQuestions: (questions: Question[]) => {
    addedCount: number;
    duplicateCount: number;
  };
  defaultSubject?: SubjectId;
  compact?: boolean;
}

interface PendingImport {
  questions: Question[];
  skippedLines: string[];
  fileNames: string[];
  mathCount: number;
  kafaayatCount: number;
  unitsCount: number;
  lessonsCount: number;
}

export function QuestionBankImporter({
  onImportQuestions,
  defaultSubject = 'math',
  compact = false,
}: QuestionBankImporterProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fallbackSubject, setFallbackSubject] = useState<SubjectId>(defaultSubject);
  const [pasteText, setPasteText] = useState('');
  const [showPaste, setShowPaste] = useState(false);
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  function combineResults(results: ParseResult[], fileNames: string[]): PendingImport {
    const map = new Map<string, Question>();
    const skipped: string[] = [];
    const unitKeys = new Set<string>();
    const lessonKeys = new Set<string>();

    for (const r of results) {
      skipped.push(...r.skippedLines);
      for (const q of r.questions) {
        if (!map.has(q.id)) {
          map.set(q.id, q);
          unitKeys.add(`${q.subjectId}::${q.unitId}`);
          lessonKeys.add(`${q.subjectId}::${q.unitId}::${q.lessonName}`);
        }
      }
    }

    const questions = Array.from(map.values());
    const mathCount = questions.filter((q) => q.subjectId === 'math').length;
    const kafaayatCount = questions.filter((q) => q.subjectId === 'kafaayat').length;

    return {
      questions,
      skippedLines: skipped,
      fileNames,
      mathCount,
      kafaayatCount,
      unitsCount: unitKeys.size,
      lessonsCount: lessonKeys.size,
    };
  }

  async function processFiles(fileList: FileList | File[]) {
    setFeedback(null);
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const results: ParseResult[] = [];
    const names: string[] = [];

    for (const file of files) {
      try {
        const text = await file.text();
        const inferred = detectSubjectFromText(file.name) || fallbackSubject;
        const parsed = parseQuestionBankText(text, {
          fallbackSubject: inferred,
          fileName: file.name,
        });
        results.push(parsed);
        names.push(file.name);
      } catch {
        setFeedback({
          type: 'error',
          message: `تعذر قراءة الملف: ${file.name}. تأكد أنه ملف نصي بترميز UTF-8.`,
        });
        return;
      }
    }

    const combined = combineResults(results, names);
    if (combined.questions.length === 0) {
      setPending(null);
      setFeedback({
        type: 'error',
        message:
          'لم يتم العثور على أسئلة مطابقة للصيغة المطلوبة داخل الملف. تأكد من استخدام الفاصل | وعبارة «الإجابة:» في نهاية كل سؤال.',
      });
      return;
    }

    setPending(combined);
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files) {
      void processFiles(e.target.files);
      e.target.value = '';
    }
  }

  function handleParsePaste() {
    setFeedback(null);
    if (!pasteText.trim()) {
      setFeedback({
        type: 'error',
        message: 'الصق نص الأسئلة أولاً ثم اضغط على تحليل النص.',
      });
      return;
    }

    const parsed = parseQuestionBankText(pasteText, {
      fallbackSubject,
    });
    const combined = combineResults([parsed], ['نص ملصق']);
    if (combined.questions.length === 0) {
      setPending(null);
      setFeedback({
        type: 'error',
        message:
          'تعذر استخراج أسئلة من النص الملصق. تأكد أن كل سؤال في سطر مستقل ويحتوي على | و «الإجابة:».',
      });
      return;
    }
    setPending(combined);
  }

  function handleConfirmImport() {
    if (!pending) return;
    const { addedCount, duplicateCount } = onImportQuestions(pending.questions);
    const dupNote =
      duplicateCount > 0 ? ` (تم تجاهل ${duplicateCount} سؤال مكرر)` : '';
    setFeedback({
      type: 'success',
      message: `تم حفظ ${addedCount} سؤال جديد في بنك الأسئلة بنجاح${dupNote}.`,
    });
    setPending(null);
    setPasteText('');
    setShowPaste(false);
  }

  return (
    <section
      className={`bg-[#FFFFFF] rounded-2xl border border-[#DCE4EC] ${
        compact ? 'p-5' : 'p-6 sm:p-7'
      }`}
    >
      <div className="mb-5">
        <h3 className="font-display text-lg sm:text-xl font-bold text-[#14202E] mb-1.5">
          استيراد ملفات بنك الأسئلة
        </h3>
        <p className="text-sm text-[#4D6073] leading-relaxed">
          ارفع ملفات الأسئلة النصية (txt / md) كما هي وسيتم فرزها تلقائياً حسب المادة ثم الوحدة ثم الدرس دون اختلاق أي أسئلة جديدة.
        </p>
      </div>

      {/* Default subject fallback selector */}
      <div className="mb-5">
        <p className="text-sm font-semibold text-[#14202E] mb-2">
          المادة الافتراضية (إذا لم يذكر اسمها داخل الملف)
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          {SUBJECTS.map((subj) => {
            const active = fallbackSubject === subj.id;
            return (
              <button
                key={subj.id}
                type="button"
                onClick={() => setFallbackSubject(subj.id)}
                className={`min-h-[48px] px-4 rounded-xl border text-sm sm:text-base font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-[#E9F2F8] border-[#0E5A8A] text-[#0E5A8A]'
                    : 'bg-[#FFFFFF] border-[#DCE4EC] text-[#4D6073] hover:border-[#C3D0DC] hover:text-[#14202E]'
                }`}
              >
                {subj.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files) {
            void processFiles(e.dataTransfer.files);
          }
        }}
        className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition ${
          isDragging
            ? 'border-[#0E5A8A] bg-[#E9F2F8]/60'
            : 'border-[#C3D0DC] bg-[#F8FAFC]'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.md,.csv,text/plain"
          multiple
          onChange={handleFileChange}
          className="hidden"
        />
        <div className="w-12 h-12 rounded-2xl bg-[#E9F2F8] text-[#0E5A8A] flex items-center justify-center mx-auto mb-3">
          <Upload className="w-6 h-6" />
        </div>
        <p className="text-base font-semibold text-[#14202E] mb-1">
          اختر ملفاً أو أكثر لبنك الأسئلة
        </p>
        <p className="text-xs sm:text-sm text-[#66788A] mb-5">
          الصيغة المدعومة: س1 [اختيار من متعدد] السؤال | أ) ... | ب) ... | الإجابة: ج
        </p>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[48px] px-6 rounded-xl bg-[#0E5A8A] hover:bg-[#0B4970] text-white font-semibold text-sm sm:text-base flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            <span>اختيار الملفات من الجهاز</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPaste((v) => !v)}
            className="min-h-[48px] px-5 rounded-xl bg-[#ECF1F6] hover:bg-[#DFE7EF] text-[#14202E] font-semibold text-sm sm:text-base flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-4 h-4" />
            <span>{showPaste ? 'إخفاء اللصق اليدوي' : 'أو لصق نص الأسئلة'}</span>
          </button>
        </div>
      </div>

      {/* Paste textarea */}
      {showPaste && (
        <div className="mt-5 pt-5 border-t border-[#ECF1F6]">
          <label
            htmlFor="paste-bank-textarea"
            className="block text-sm font-semibold text-[#14202E] mb-2"
          >
            الصق محتوى ملف بنك الأسئلة هنا
          </label>
          <textarea
            id="paste-bank-textarea"
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            rows={7}
            placeholder={
              'الوحدة الأولى: ...\nالدرس الأول: ...\nس1 [اختيار من متعدد] نص السؤال | أ) خيار 1 | ب) خيار 2 | ج) خيار 3 | د) خيار 4 | الإجابة: ج\nس2 [صح وخطأ] نص العبارة | الإجابة: صح'
            }
            className="w-full rounded-xl border border-[#C3D0DC] bg-[#FFFFFF] px-4 py-3 text-sm sm:text-base text-[#14202E] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0E5A8A] focus:border-[#0E5A8A]"
          />
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={handleParsePaste}
              className="min-h-[48px] px-6 rounded-xl bg-[#0E5A8A] hover:bg-[#0B4970] text-white font-semibold text-sm sm:text-base transition active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              تحليل النص ومعاينة الأسئلة
            </button>
          </div>
        </div>
      )}

      {/* Pending preview before saving */}
      {pending && (
        <div className="mt-5 pt-5 border-t border-[#DCE4EC] animate-soft-enter">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#E9F2F8]/60 rounded-2xl p-5">
            <div>
              <p className="font-display text-lg font-bold text-[#14202E] mb-1">
                تم قراءة {pending.questions.length} سؤال جاهز للاستيراد
              </p>
              <p className="text-sm text-[#4D6073] tabular-nums">
                {pending.mathCount > 0 && `الرياضيات: ${pending.mathCount}`}
                {pending.mathCount > 0 && pending.kafaayatCount > 0 && ' · '}
                {pending.kafaayatCount > 0 && `الكفايات اللغوية: ${pending.kafaayatCount}`}
                {' · '}
                {pending.unitsCount} وحدة
                {' · '}
                {pending.lessonsCount} درس
              </p>
              {pending.skippedLines.length > 0 && (
                <p className="text-xs text-[#9A5B06] mt-1.5 tabular-nums">
                  تم تخطي {pending.skippedLines.length} سطر غير مكتمل أو لا يطابق صيغة السؤال.
                </p>
              )}
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setPending(null)}
                className="min-h-[44px] px-4 rounded-xl bg-[#FFFFFF] border border-[#DCE4EC] text-[#4D6073] hover:text-[#14202E] text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                className="min-h-[44px] px-5 rounded-xl bg-[#16795A] hover:bg-[#126249] text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                اعتماد وحفظ الأسئلة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Feedback message */}
      {feedback && (
        <div
          className={`mt-4 rounded-xl p-4 flex items-start gap-3 text-sm font-medium ${
            feedback.type === 'success'
              ? 'bg-[#E8F4F0] text-[#16795A]'
              : 'bg-[#FDEEEC] text-[#B42318]'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          )}
          <span className="leading-relaxed">{feedback.message}</span>
        </div>
      )}
    </section>
  );
}
