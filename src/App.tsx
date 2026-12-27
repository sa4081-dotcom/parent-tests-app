import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Question, SubjectId, TestRecord } from './types';
import { auth, authFetch, logOutParent } from './lib/firebase';
import { TopBar } from './components/TopBar';
import { HomeScreen } from './components/HomeScreen';
import { ParentAuthScreen } from './components/ParentAuthScreen';
import { ParentScreen } from './components/ParentScreen';
import { SonScreen } from './components/SonScreen';
import {
  clearTestCodeFromLocation,
  getTestCodeFromLocation,
} from './utils/shareCodec';
import { buildUnitSummaries, UsedIdsMap } from './utils/storage';

type AppRoute = 'home' | 'parent' | 'son';

export default function App() {
  const [route, setRoute] = useState<AppRoute>('home');
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);

  const [bank, setBank] = useState<Question[]>([]);
  const [usedIds, setUsedIds] = useState<UsedIdsMap>({});
  const [tests, setTests] = useState<TestRecord[]>([]);
  const [dataLoading, setDataLoading] = useState<boolean>(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [urlCode, setUrlCode] = useState<string | null>(null);

  // Detect ?code=XXXX link on initial load
  useEffect(() => {
    const code = getTestCodeFromLocation();
    if (code) {
      setUrlCode(code);
      setRoute('son');
    }
  }, []);

  // Track real Firebase Auth session
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setBank([]);
        setUsedIds({});
        setTests([]);
        setDataError(null);
      }
    });
    return () => unsub();
  }, []);

  const loadParentData = useCallback(async () => {
    if (!auth.currentUser) return;
    setDataLoading(true);
    setDataError(null);
    try {
      const response = await authFetch('/api/parent/data');
      const payload = (await response.json()) as {
        questions?: Question[];
        usedIds?: UsedIdsMap;
        tests?: TestRecord[];
        error?: string;
      };

      if (!response.ok) {
        setDataError(payload.error || 'تعذر تحميل بيانات حسابك.');
        return;
      }

      setBank(Array.isArray(payload.questions) ? payload.questions : []);
      setUsedIds(payload.usedIds || {});
      setTests(Array.isArray(payload.tests) ? payload.tests : []);
    } catch {
      setDataError('تعذر الاتصال بالخادم لتحميل بياناتك.');
    } finally {
      setDataLoading(false);
    }
  }, []);

  // Load isolated parent data whenever authenticated parent opens Parent view
  useEffect(() => {
    if (authUser && route === 'parent') {
      void loadParentData();
    }
  }, [authUser, route, loadParentData]);

  const getUnitSummaries = useCallback(
    (subjectId: SubjectId) => buildUnitSummaries(bank, subjectId, usedIds),
    [bank, usedIds],
  );

  const handleGoHome = useCallback(() => {
    setRoute('home');
    setUrlCode(null);
    clearTestCodeFromLocation();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleLogout = useCallback(async () => {
    await logOutParent();
    setBank([]);
    setUsedIds({});
    setTests([]);
    setRoute('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleCreateTest = useCallback(
    async (
      subjectId: SubjectId,
      unitId: string,
      requestedCount: number,
    ): Promise<{ test: TestRecord | null; error?: string }> => {
      try {
        const response = await authFetch('/api/parent/tests', {
          method: 'POST',
          body: JSON.stringify({ subjectId, unitId, requestedCount }),
        });
        const payload = (await response.json()) as {
          test?: TestRecord;
          error?: string;
        };
        if (!response.ok || !payload.test) {
          return {
            test: null,
            error: payload.error || 'تعذر إنشاء الاختبار.',
          };
        }
        await loadParentData();
        return { test: payload.test };
      } catch {
        return {
          test: null,
          error: 'تعذر الاتصال بالخادم لإنشاء الاختبار.',
        };
      }
    },
    [loadParentData],
  );

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#14202E] pb-safe">
      <TopBar
        onGoHome={handleGoHome}
        showHomeButton={route !== 'home'}
        parentEmail={authUser?.email ?? null}
        onLogout={authUser ? () => void handleLogout() : undefined}
      />

      {route === 'home' && (
        <HomeScreen
          onSelectParent={() => {
            setRoute('parent');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onSelectSon={() => {
            setRoute('son');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}

      {route === 'parent' &&
        (!authReady ? (
          <main className="max-w-md mx-auto px-4 py-16 text-center text-[#4D6073]">
            جاري التحقق من الجلسة...
          </main>
        ) : !authUser ? (
          <ParentAuthScreen />
        ) : (
          <ParentScreen
            bank={bank}
            tests={tests}
            loading={dataLoading}
            loadError={dataError}
            onRetryLoad={() => void loadParentData()}
            getUnitSummaries={getUnitSummaries}
            onCreateTest={handleCreateTest}
          />
        ))}

      {route === 'son' && (
        <SonScreen
          initialCode={urlCode}
          onClearUrlCode={() => {
            setUrlCode(null);
            clearTestCodeFromLocation();
          }}
        />
      )}
    </div>
  );
}
