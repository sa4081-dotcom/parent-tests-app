import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Lock,
  Mail,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  sendParentPasswordReset,
  signInParentWithEmail,
  signInParentWithGoogle,
  signUpParentWithEmail,
} from '../lib/firebase';

type AuthMode = 'signin' | 'signup' | 'reset';

const FIREBASE_PROVIDERS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

function mapAuthError(code: string): string {
  switch (code) {
    case 'auth/invalid-email':
      return 'صيغة البريد الإلكتروني غير صحيحة.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    case 'auth/email-already-in-use':
      return 'هذا البريد الإلكتروني مسجل مسبقاً. انتقل إلى تبويب «تسجيل الدخول» وأدخل كلمة المرور الحالية أو استخدم الدخول بحساب Google.';
    case 'auth/account-exists-with-different-credential':
      return 'هذا البريد مرتبط بطريقة دخول أخرى. استخدم الطريقة السابقة لتسجيل الدخول.';
    case 'auth/weak-password':
      return 'كلمة المرور ضعيفة. يجب أن تتكون من 6 أحرف على الأقل.';
    case 'auth/too-many-requests':
      return 'محاولات متكررة كثيرة. انتظر قليلاً ثم حاول مرة أخرى.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'تم إغلاق نافذة تسجيل الدخول بحساب Google قبل إكمال العملية.';
    case 'auth/popup-blocked':
      return 'حظر المتصفح نافذة تسجيل الدخول المنبثقة. اسمح بالنوافذ المنبثقة ثم حاول مرة أخرى.';
    case 'auth/operation-not-allowed':
      return 'يجب تفعيل مزوّد البريد الإلكتروني وكلمة المرور (Email/Password) مرة واحدة من لوحة Firebase Authentication ثم الضغط على حفظ. يمكنك الدخول الآن عبر حساب Google مباشرة.';
    case 'auth/network-request-failed':
      return 'تعذر الاتصال بالشبكة. تحقق من اتصال الإنترنت وحاول مجدداً.';
    default:
      return 'تعذر إتمام العملية. تأكد من البيانات وحاول مرة أخرى.';
  }
}

function GoogleIcon() {
  return (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function ParentAuthScreen() {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [resetSentMessage, setResetSentMessage] = useState<string | null>(null);

  const isBusy = loading || googleLoading;

  async function handleGoogleLogin() {
    if (isBusy) return;
    setError(null);
    setErrorCode(null);
    setResetSentMessage(null);
    setGoogleLoading(true);
    try {
      await signInParentWithGoogle();
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      setErrorCode(code);
      setError(mapAuthError(code));
    } finally {
      setGoogleLoading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (isBusy) return;
    setError(null);
    setErrorCode(null);
    setResetSentMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('الرجاء إدخال بريد إلكتروني صحيح.');
      return;
    }

    if (mode === 'reset') {
      setLoading(true);
      try {
        await sendParentPasswordReset(trimmedEmail);
        setResetSentMessage(
          `تم إرسال رابط إعادة تعيين كلمة المرور إلى ${trimmedEmail}. تحقق من البريد الوارد أو الرسائل غير المرغوب فيها (Spam).`,
        );
      } catch (err: unknown) {
        const code =
          err && typeof err === 'object' && 'code' in err
            ? String((err as { code?: unknown }).code || '')
            : '';
        setErrorCode(code);
        setError(mapAuthError(code));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (password.length < 6) {
      setError('كلمة المرور يجب أن تتكون من 6 أحرف على الأقل.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signin') {
        await signInParentWithEmail(trimmedEmail, password);
      } else {
        await signUpParentWithEmail(trimmedEmail, password);
      }
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      setErrorCode(code);
      setError(mapAuthError(code));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="max-w-md mx-auto px-4 sm:px-6 py-10 sm:py-16 animate-soft-enter">
      <div className="text-center mb-7">
        <p className="text-sm font-semibold text-[#0E5A8A] mb-1">حساب ولي الأمر</p>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#14202E]">
          {mode === 'signin'
            ? 'تسجيل الدخول'
            : mode === 'signup'
              ? 'إنشاء حساب ولي أمر جديد'
              : 'إعادة تعيين كلمة المرور'}
        </h1>
        <p className="text-sm sm:text-base text-[#4D6073] mt-2 leading-relaxed">
          {mode === 'reset'
            ? 'أدخل بريدك الإلكتروني المسجل وسنرسل لك رابطاً لتعيين كلمة مرور جديدة.'
            : 'بيانات كل ولي أمر واختباراته ونتائج أبنائه معزولة تماماً عن باقي الحسابات.'}
        </p>
      </div>

      <section className="bg-[#FFFFFF] rounded-3xl border border-[#DCE4EC] p-6 sm:p-7">
        {/* Option 1: Login with Google */}
        {mode !== 'reset' && (
          <>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleGoogleLogin()}
              className="w-full min-h-[54px] px-5 rounded-2xl bg-[#FFFFFF] hover:bg-[#F8FAFC] border border-[#C3D0DC] hover:border-[#0E5A8A]/45 disabled:opacity-60 text-[#14202E] font-semibold text-base flex items-center justify-center gap-3 transition active:scale-[0.98] cursor-pointer"
            >
              <GoogleIcon />
              <span>
                {googleLoading
                  ? 'جاري الاتصال بحساب Google...'
                  : 'تسجيل الدخول بحساب Google'}
              </span>
            </button>

            <div className="flex items-center gap-3 my-5">
              <div className="h-px flex-1 bg-[#DCE4EC]" />
              <span className="text-xs font-medium text-[#66788A]">
                أو بالبريد الإلكتروني وكلمة المرور
              </span>
              <div className="h-px flex-1 bg-[#DCE4EC]" />
            </div>
          </>
        )}

        {/* Option 2: Login / Signup / Reset with Email & Password */}
        {mode !== 'reset' ? (
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#E6EDF4] rounded-xl mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError(null);
                setErrorCode(null);
                setResetSentMessage(null);
              }}
              className={`min-h-[42px] rounded-lg text-sm font-semibold transition cursor-pointer ${
                mode === 'signin'
                  ? 'bg-[#FFFFFF] text-[#14202E] shadow-xs'
                  : 'text-[#4D6073] hover:text-[#14202E]'
              }`}
            >
              تسجيل الدخول
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
                setErrorCode(null);
                setResetSentMessage(null);
              }}
              className={`min-h-[42px] rounded-lg text-sm font-semibold transition cursor-pointer ${
                mode === 'signup'
                  ? 'bg-[#FFFFFF] text-[#14202E] shadow-xs'
                  : 'text-[#4D6073] hover:text-[#14202E]'
              }`}
            >
              حساب جديد
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError(null);
              setErrorCode(null);
              setResetSentMessage(null);
            }}
            className="min-h-[40px] px-2 -mr-2 mb-5 rounded-xl text-[#0E5A8A] hover:bg-[#E9F2F8] text-sm font-semibold flex items-center gap-1.5 transition cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة لتسجيل الدخول</span>
          </button>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="parent-email"
              className="block text-sm font-semibold text-[#14202E] mb-1.5"
            >
              البريد الإلكتروني
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#66788A] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="parent-email"
                type="email"
                dir="ltr"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                  setErrorCode(null);
                }}
                placeholder="parent@example.com"
                className="w-full min-h-[52px] pr-10 pl-4 rounded-xl border border-[#C3D0DC] bg-[#FFFFFF] text-[#14202E] focus:outline-none focus:ring-2 focus:ring-[#0E5A8A] focus:border-[#0E5A8A]"
              />
            </div>
          </div>

          {mode !== 'reset' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="parent-password"
                  className="block text-sm font-semibold text-[#14202E]"
                >
                  كلمة المرور
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setError(null);
                      setErrorCode(null);
                      setResetSentMessage(null);
                    }}
                    className="text-xs sm:text-sm font-semibold text-[#0E5A8A] hover:underline cursor-pointer"
                  >
                    نسيت كلمة المرور؟
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#66788A] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="parent-password"
                  type="password"
                  dir="ltr"
                  required
                  minLength={6}
                  autoComplete={
                    mode === 'signin' ? 'current-password' : 'new-password'
                  }
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError(null);
                    setErrorCode(null);
                  }}
                  placeholder="••••••"
                  className="w-full min-h-[52px] pr-10 pl-4 rounded-xl border border-[#C3D0DC] bg-[#FFFFFF] text-[#14202E] focus:outline-none focus:ring-2 focus:ring-[#0E5A8A] focus:border-[#0E5A8A]"
                />
              </div>
            </div>
          )}

          {resetSentMessage && (
            <div className="rounded-xl bg-[#E8F4F0] text-[#125B44] px-4 py-3 text-sm font-medium flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-[#16795A]" />
              <span className="leading-relaxed">{resetSentMessage}</span>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-[#FDEEEC] text-[#B42318] px-4 py-3 text-sm font-medium space-y-2.5">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{error}</span>
              </div>
              {errorCode === 'auth/operation-not-allowed' && (
                <a
                  href={FIREBASE_PROVIDERS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#8F1D14] underline underline-offset-2 hover:text-[#6B130C]"
                >
                  <span>فتح صفحة تفعيل Email/Password في Firebase Console</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={isBusy}
            className="w-full min-h-[54px] px-6 rounded-2xl bg-[#0E5A8A] hover:bg-[#0B4970] disabled:opacity-60 text-white font-display text-lg font-bold transition active:scale-[0.98] cursor-pointer"
          >
            {loading
              ? 'جاري التنفيذ...'
              : mode === 'signin'
                ? 'دخول بالبريد وكلمة المرور'
                : mode === 'signup'
                  ? 'إنشاء الحساب والدخول'
                  : 'إرسال رابط إعادة تعيين كلمة المرور'}
          </button>
        </form>
      </section>
    </main>
  );
}
