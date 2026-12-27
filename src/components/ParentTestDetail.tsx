import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Link2,
  MessageCircle,
  Trash2,
  XCircle,
} from 'lucide-react';
import { TestRecord } from '../types';
import {
  buildParentWhatsAppMessage,
  buildShareableTestUrl,
  getWhatsAppUrl,
} from '../utils/shareCodec';
import { copyTextToClipboard, formatAnswerLabel } from '../utils/storage';
import { ConfirmDialog } from './ConfirmDialog';

interface ParentTestDetailProps {
  test: TestRecord;
  onBack: () => void;
  onDelete: (testId: string) => void;
}

export function ParentTestDetail({
  test,
  onBack,
  onDelete,
}: ParentTestDetailProps) {
  const [copiedField, setCopiedField] = useState<'code' | 'link' | 'wa' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const shareUrl = useMemo(() => buildShareableTestUrl(test), [test]);
  const waMessage = useMemo(
    () => buildParentWhatsAppMessage(test, shareUrl),
    [test, shareUrl],
  );

  async function handleCopy(field: 'code' | 'link' | 'wa', text: string) {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedField(field);
      setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 2000);
    }
  }

  return (
    <div className="space-y-6 animate-soft-enter">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-3 -mr-3 rounded-xl text-[#0E5A8A] hover:bg-[#E9F2F8] font-semibold text-sm sm:text-base flex items-center gap-1.5 transition cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة إلى اختباراتي</span>
        </button>

        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="min-h-[44px] px-3.5 rounded-xl text-[#B42318] hover:bg-[#FDEEEC] text-sm font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
        >
          <Trash2 className="w-4 h-4" />
          <span>حذف الاختبار</span>
        </button>
      </div>

      {/* Share & Summary Card */}
      <section className="bg-[#FFFFFF] rounded-2xl border border-[#DCE4EC] p-6 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#ECF1F6]">
          <div>
            <p className="text-xs sm:text-sm text-[#4D6073] mb-1">
              {test.subjectName}
              <span className="mx-2 text-[#C3D0DC]" aria-hidden="true">·</span>
              {test.unitName}
              <span className="mx-2 text-[#C3D0DC]" aria-hidden="true">·</span>
              {test.dateLabel}
            </p>
            <h2 className="font-display text-2xl font-bold text-[#14202E]">
              {test.name}
            </h2>
            <p className="text-sm text-[#4D6073] mt-1 tabular-nums">
              {test.questions.length} سؤال
              <span className="mx-2 text-[#C3D0DC]" aria-hidden="true">·</span>
              {test.status === 'solved' ? (
                <span className="text-[#16795A] font-semibold">
                  تم الحل ({test.studentName || 'الابن'})
                </span>
              ) : (
                <span className="text-[#9A5B06] font-semibold">بانتظار الحل</span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleCopy('code', test.code)}
            className="shrink-0 bg-[#E9F2F8] hover:bg-[#DCEAF5] rounded-2xl px-5 py-3 text-center transition cursor-pointer"
          >
            <span className="block text-xs text-[#0E5A8A] font-medium mb-0.5">
              رمز الاختبار
            </span>
            <span className="font-mono text-2xl font-semibold text-[#0E5A8A] tracking-widest tabular-nums block">
              {test.code}
            </span>
            <span className="text-xs text-[#4D6073] mt-0.5 block">
              {copiedField === 'code' ? 'تم نسخ الرمز' : 'اضغط للنسخ'}
            </span>
          </button>
        </div>

        {/* Score highlight if solved */}
        {test.status === 'solved' && (
          <div className="py-5 border-b border-[#ECF1F6] flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm text-[#4D6073] mb-0.5">نتيجة الابن</p>
              <p className="font-display text-3xl font-extrabold text-[#14202E] tabular-nums">
                {test.score ?? 0} من {test.questions.length}
                <span className="mr-3 text-xl font-bold text-[#16795A]">
                  ({test.percentage ?? 0}%)
                </span>
              </p>
            </div>
            {test.studentName && (
              <p className="text-sm text-[#4D6073]">
                اسم الطالب:{' '}
                <strong className="text-[#14202E]">{test.studentName}</strong>
              </p>
            )}
          </div>
        )}

        {/* Share controls */}
        <div className="pt-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopy('link', shareUrl)}
              className="min-h-[48px] px-4 rounded-xl bg-[#0E5A8A] hover:bg-[#0B4970] text-white text-sm font-semibold flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer whitespace-nowrap"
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
              onClick={() => void handleCopy('wa', waMessage)}
              className="min-h-[48px] px-4 rounded-xl bg-[#ECF1F6] hover:bg-[#DFE7EF] text-[#14202E] text-sm font-semibold flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer whitespace-nowrap"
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
              href={getWhatsAppUrl(waMessage)}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[48px] px-4 rounded-xl bg-[#16795A] hover:bg-[#126249] text-white text-sm font-semibold flex items-center justify-center gap-2 transition active:scale-[0.98] whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              <span>إرسال عبر واتساب</span>
            </a>
          </div>
        </div>
      </section>

      {/* Per-question detailed review */}
      <section className="bg-[#FFFFFF] rounded-2xl border border-[#DCE4EC] overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#DCE4EC] bg-[#F8FAFC]">
          <h3 className="font-display text-lg font-bold text-[#14202E]">
            {test.status === 'solved'
              ? 'تفاصيل إجابات الابن لكل سؤال'
              : 'أسئلة هذا الاختبار'}
          </h3>
        </div>

        <div className="divide-y divide-[#ECF1F6]">
          {test.questions.map((q, idx) => {
            const sonAnswer = test.answers?.[q.id];
            const isSolved = test.status === 'solved';
            const isCorrect = isSolved && sonAnswer === q.correctAnswer;

            return (
              <div key={q.id} className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="text-xs text-[#66788A] tabular-nums">
                    سؤال {idx + 1} من {test.questions.length}
                    <span className="mx-2 text-[#C3D0DC]" aria-hidden="true">·</span>
                    {q.lessonName}
                  </span>

                  {isSolved && (
                    <span
                      className={`text-xs font-semibold flex items-center gap-1 ${
                        isCorrect ? 'text-[#16795A]' : 'text-[#B42318]'
                      }`}
                    >
                      {isCorrect ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>إجابة صحيحة</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4" />
                          <span>إجابة غير صحيحة</span>
                        </>
                      )}
                    </span>
                  )}
                </div>

                <p className="text-base font-semibold text-[#14202E] leading-relaxed mb-3">
                  {q.text}
                </p>

                {isSolved ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
                    <div
                      className={`rounded-xl px-4 py-3 ${
                        isCorrect
                          ? 'bg-[#E8F4F0] text-[#125B44]'
                          : 'bg-[#FDEEEC] text-[#8F1D14]'
                      }`}
                    >
                      <span className="block text-xs opacity-80 mb-0.5">
                        إجابة الابن
                      </span>
                      <span className="font-semibold">
                        {formatAnswerLabel(q, sonAnswer)}
                      </span>
                    </div>
                    <div className="rounded-xl px-4 py-3 bg-[#F4F7FA] text-[#14202E]">
                      <span className="block text-xs text-[#66788A] mb-0.5">
                        الإجابة الصحيحة
                      </span>
                      <span className="font-semibold">
                        {formatAnswerLabel(q, q.correctAnswer)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-[#4D6073]">
                    الإجابة الصحيحة:{' '}
                    <strong className="text-[#16795A]">
                      {formatAnswerLabel(q, q.correctAnswer)}
                    </strong>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <ConfirmDialog
        open={confirmDelete}
        title="حذف هذا الاختبار؟"
        description="سيتم حذف سجل الاختبار من قائمة اختباراتي فقط، ولن تتغير الأسئلة المسجلة كمستخدمة في الوحدة."
        confirmLabel="نعم، حذف الاختبار"
        destructive
        onConfirm={() => {
          onDelete(test.id);
          setConfirmDelete(false);
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
