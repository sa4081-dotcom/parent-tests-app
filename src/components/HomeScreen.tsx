import { ArrowLeft, GraduationCap, ShieldCheck } from 'lucide-react';

interface HomeScreenProps {
  onSelectParent: () => void;
  onSelectSon: () => void;
}

export function HomeScreen({ onSelectParent, onSelectSon }: HomeScreenProps) {
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-14 animate-soft-enter">
      <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12">
        <p className="text-sm text-[#4D6073] font-medium mb-3">
          الصف الثاني الثانوي
          <span className="mx-2 text-[#C3D0DC]" aria-hidden="true">
            ·
          </span>
          المسار العلمي
          <span className="mx-2 text-[#C3D0DC]" aria-hidden="true">
            ·
          </span>
          الفصل الدراسي الأول
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#14202E] leading-tight [text-wrap:balance] mb-3">
          اختبارات مراجعة هادئة دون تكرار الأسئلة
        </h1>
        <p className="text-base sm:text-lg text-[#4D6073] leading-relaxed">
          ولي الأمر يتابع اختباراته بحساب خاص ومعزول، والابن يدخل مباشرة برمز الاختبار.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 items-stretch">
        <button
          type="button"
          onClick={onSelectParent}
          className="group text-right bg-[#FFFFFF] hover:bg-[#F9FCFF] rounded-3xl border border-[#DCE4EC] hover:border-[#0E5A8A]/45 p-7 sm:p-8 flex flex-col justify-between transition active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5A8A]"
        >
          <div>
            <div className="w-14 h-14 rounded-2xl bg-[#E9F2F8] text-[#0E5A8A] flex items-center justify-center mb-6">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <h2 className="font-display text-2xl sm:text-[26px] font-bold text-[#14202E] mb-2">
              أنا ولي الأمر
            </h2>
            <p className="text-base text-[#4D6073] leading-relaxed mb-8">
              سجّل دخولك بالبريد وكلمة المرور لإنشاء اختبارات دون تكرار ومتابعة النتائج.
            </p>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-[#ECF1F6] text-[#0E5A8A] font-semibold text-base">
            <span>دخول ولي الأمر</span>
            <ArrowLeft className="w-5 h-5 transition-transform group-hover:-translate-x-1" />
          </div>
        </button>

        <button
          type="button"
          onClick={onSelectSon}
          className="group text-right bg-[#FFFFFF] hover:bg-[#F7FCF9] rounded-3xl border border-[#DCE4EC] hover:border-[#16795A]/45 p-7 sm:p-8 flex flex-col justify-between transition active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16795A]"
        >
          <div>
            <div className="w-14 h-14 rounded-2xl bg-[#E8F4F0] text-[#16795A] flex items-center justify-center mb-6">
              <GraduationCap className="w-7 h-7" />
            </div>
            <h2 className="font-display text-2xl sm:text-[26px] font-bold text-[#14202E] mb-2">
              أنا الابن
            </h2>
            <p className="text-base text-[#4D6073] leading-relaxed mb-8">
              أدخل رمز الاختبار المكون من 4 أرقام أو افتح الرابط وحل الأسئلة مباشرة.
            </p>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-[#ECF1F6] text-[#16795A] font-semibold text-base">
            <span>دخول الابن</span>
            <ArrowLeft className="w-5 h-5 transition-transform group-hover:-translate-x-1" />
          </div>
        </button>
      </div>
    </main>
  );
}
