interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'إلغاء',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#14202E]/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md bg-[#FFFFFF] rounded-2xl border border-[#DCE4EC] p-6 animate-soft-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <h3
          id="confirm-dialog-title"
          className="font-display text-xl font-bold text-[#14202E] mb-2"
        >
          {title}
        </h3>
        <p className="text-sm sm:text-base text-[#4D6073] leading-relaxed mb-6">
          {description}
        </p>

        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[48px] px-5 rounded-xl bg-[#ECF1F6] hover:bg-[#E0E8F0] text-[#14202E] font-semibold text-sm sm:text-base transition active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[48px] px-5 rounded-xl font-semibold text-sm sm:text-base text-white transition active:scale-[0.98] cursor-pointer whitespace-nowrap ${
              destructive
                ? 'bg-[#B42318] hover:bg-[#961D14]'
                : 'bg-[#0E5A8A] hover:bg-[#0B4970]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
