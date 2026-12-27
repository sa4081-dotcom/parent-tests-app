import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  AppLogicError,
  createTestForParent,
  getOrCreateParent,
  getParentDashboardData,
  getPublicTestByCode,
  submitSonTestByCode,
} from './src/db/repository.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

function isValidSubjectId(value: unknown): value is 'math' | 'kafaayat' {
  return value === 'math' || value === 'kafaayat';
}

function isValidCode(code: string): boolean {
  return /^[0-9]{4}$/.test(code);
}

// =========================================================
// Authenticated Parent APIs (STRICT user_id = req.user.uid)
// Question bank is strictly read-only from the 2 attached files (240 questions).
// No DELETE endpoints exist anywhere.
// =========================================================

app.get('/api/parent/data', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    await getOrCreateParent(uid, email);
    const data = await getParentDashboardData(uid);
    res.json({
      parentEmail: email,
      ...data,
    });
  } catch (error) {
    console.error('GET /api/parent/data failed:', error);
    res.status(500).json({ error: 'تعذر تحميل بيانات الحساب.' });
  }
});

app.post('/api/parent/tests', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    await getOrCreateParent(uid, email);

    const subjectId = req.body?.subjectId;
    const unitId = req.body?.unitId;
    const requestedCount = Number(req.body?.requestedCount);

    if (!isValidSubjectId(subjectId)) {
      res.status(400).json({ error: 'المادة المختارة غير صالحة.' });
      return;
    }
    if (typeof unitId !== 'string' || !unitId.trim() || unitId.length > 100) {
      res.status(400).json({ error: 'الوحدة المختارة غير صالحة.' });
      return;
    }
    if (
      !Number.isInteger(requestedCount) ||
      requestedCount < 1 ||
      requestedCount > 200
    ) {
      res.status(400).json({ error: 'أدخل عدداً صحيحاً للأسئلة (بين 1 و 200).' });
      return;
    }

    const test = await createTestForParent(
      uid,
      subjectId,
      unitId.trim(),
      requestedCount,
    );
    res.status(201).json({ test });
  } catch (error) {
    if (error instanceof AppLogicError) {
      res.status(error.status).json({ error: error.message });
      return;
    }
    console.error('POST /api/parent/tests failed:', error);
    res.status(500).json({ error: 'تعذر إنشاء الاختبار.' });
  }
});

// =========================================================
// Public Son APIs (No account required, scoped by 4-digit code)
// =========================================================

app.get('/api/tests/by-code/:code', async (req, res) => {
  try {
    const code = String(req.params.code || '').trim();
    if (!isValidCode(code)) {
      res.status(400).json({ error: 'رمز الاختبار يجب أن يتكون من 4 أرقام.' });
      return;
    }

    const test = await getPublicTestByCode(code);
    if (!test) {
      res.status(404).json({
        error: 'رمز الاختبار غير صحيح أو غير موجود. تأكد من الأرقام مع والدك.',
      });
      return;
    }

    res.json({ test });
  } catch (error) {
    console.error('GET /api/tests/by-code failed:', error);
    res.status(500).json({ error: 'تعذر تحميل الاختبار حالياً.' });
  }
});

app.post('/api/tests/by-code/:code/submit', async (req, res) => {
  try {
    const code = String(req.params.code || '').trim();
    if (!isValidCode(code)) {
      res.status(400).json({ error: 'رمز الاختبار يجب أن يتكون من 4 أرقام.' });
      return;
    }

    const studentName = String(req.body?.studentName || '').trim();
    const answers = req.body?.answers;

    if (!studentName || studentName.length > 80) {
      res.status(400).json({ error: 'الرجاء كتابة اسمك بشكل صحيح.' });
      return;
    }
    if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
      res.status(400).json({ error: 'بيانات الإجابات غير صالحة.' });
      return;
    }

    const completedTest = await submitSonTestByCode(
      code,
      studentName,
      answers as Record<string, string>,
    );
    res.json({ test: completedTest });
  } catch (error) {
    if (error instanceof AppLogicError) {
      res.status(error.status).json({ error: error.message });
      return;
    }
    console.error('POST /api/tests/by-code/submit failed:', error);
    res.status(500).json({ error: 'تعذر حفظ نتيجة الاختبار.' });
  }
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'المسار غير موجود.' });
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use('/parent-tests-app', express.static(distPath));
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
