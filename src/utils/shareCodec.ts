import {
  OptionLetter,
  Question,
  SUBJECT_MAP,
  SubjectId,
  TestRecord,
} from '../types';

interface CompactQuestion {
  /** id */
  i: string;
  /** numberLabel */
  n: string;
  /** type: m = mcq, t = tf */
  y: 'm' | 't';
  /** question text */
  q: string;
  /** options array (for mcq) */
  o?: [string, string][];
  /** correct answer */
  a: string;
  /** lesson name */
  l: string;
}

interface CompactTestPayload {
  v: 1;
  /** code */
  c: string;
  /** test name */
  t: string;
  /** subject id */
  s: SubjectId;
  /** unit id */
  u: string;
  /** unit name */
  un: string;
  /** date label */
  d: string;
  /** created iso */
  ca: string;
  /** questions */
  q: CompactQuestion[];
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(base64url: string): Uint8Array {
  const padded = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function encodeTestToParam(test: TestRecord): string {
  const payload: CompactTestPayload = {
    v: 1,
    c: test.code,
    t: test.name,
    s: test.subjectId,
    u: test.unitId,
    un: test.unitName,
    d: test.dateLabel,
    ca: test.createdAt,
    q: test.questions.map((item) => ({
      i: item.id,
      n: item.numberLabel,
      y: item.type === 'mcq' ? 'm' : 't',
      q: item.text,
      ...(item.type === 'mcq'
        ? { o: item.options.map((opt) => [opt.letter, opt.text]) }
        : {}),
      a: item.correctAnswer,
      l: item.lessonName,
    })),
  };

  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

export function decodeTestFromParam(param: string): TestRecord | null {
  try {
    const clean = decodeURIComponent(param.trim());
    const bytes = base64UrlToBytes(clean);
    const json = new TextDecoder().decode(bytes);
    const payload = JSON.parse(json) as Partial<CompactTestPayload>;

    if (
      !payload ||
      payload.v !== 1 ||
      typeof payload.c !== 'string' ||
      !Array.isArray(payload.q) ||
      payload.q.length === 0
    ) {
      return null;
    }

    const subjectId: SubjectId =
      payload.s === 'kafaayat' ? 'kafaayat' : 'math';
    const subjectName = SUBJECT_MAP[subjectId].name;
    const unitId = typeof payload.u === 'string' ? payload.u : 'shared_unit';
    const unitName = typeof payload.un === 'string' ? payload.un : 'الوحدة';

    const questions: Question[] = payload.q
      .filter((item) => item && typeof item.q === 'string' && typeof item.a === 'string')
      .map((item, idx) => ({
        id: item.i || `shared_${payload.c}_${idx}`,
        subjectId,
        subjectName,
        unitId,
        unitName,
        lessonName: item.l || 'عام',
        numberLabel: item.n || `س${idx + 1}`,
        type: item.y === 'm' ? 'mcq' : 'tf',
        text: item.q,
        options:
          item.y === 'm' && Array.isArray(item.o)
            ? item.o.map(([letter, text]) => ({
                letter: letter as OptionLetter,
                text,
              }))
            : [],
        correctAnswer: item.a,
      }));

    if (questions.length === 0) return null;

    return {
      id: `shared_${payload.c}_${payload.ca || Date.now()}`,
      code: payload.c,
      name: payload.t || `${subjectName} - ${unitName}`,
      subjectId,
      subjectName,
      unitId,
      unitName,
      createdAt: payload.ca || new Date().toISOString(),
      dateLabel: payload.d || '',
      questions,
      status: 'waiting',
    };
  } catch {
    return null;
  }
}

export function buildShareableTestUrl(test: TestRecord): string {
  const encoded = encodeTestToParam(test);
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('test', encoded);
  return url.toString();
}

export function getTestParamFromLocation(): string | null {
  try {
    const url = new URL(window.location.href);
    const qParam = url.searchParams.get('test');
    if (qParam) return qParam;
    if (url.hash.includes('test=')) {
      const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
      return hashParams.get('test');
    }
    return null;
  } catch {
    return null;
  }
}

export function clearTestParamFromLocation(): void {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('test') || url.hash.includes('test=')) {
      url.searchParams.delete('test');
      if (url.hash.includes('test=')) url.hash = '';
      window.history.replaceState({}, document.title, url.toString());
    }
  } catch {
    // Ignore history API errors in restricted frames
  }
}

export function buildParentWhatsAppMessage(test: TestRecord, url: string): string {
  return [
    `السلام عليكم يا بطل، هذا اختبار مراجعة جديد:`,
    `• الاختبار: ${test.name}`,
    `• عدد الأسئلة: ${test.questions.length}`,
    `• رمز الاختبار: ${test.code}`,
    ``,
    `افتح الرابط التالي للبدء مباشرة:`,
    url,
    ``,
    `بالتوفيق!`,
  ].join('\n');
}

export function buildSonResultMessage(test: TestRecord): string {
  const studentName = test.studentName?.trim() || 'الابن';
  const score = test.score ?? 0;
  const total = test.questions.length;
  const pct = test.percentage ?? Math.round((score / Math.max(total, 1)) * 100);

  return [
    `السلام عليكم يا أبي، أنهيت اختبار المراجعة:`,
    `• الاسم: ${studentName}`,
    `• المادة: ${test.subjectName}`,
    `• الوحدة: ${test.unitName}`,
    `• الدرجة: ${score} من ${total}`,
    `• النسبة المئوية: ${pct}%`,
    `• رمز الاختبار: ${test.code}`,
  ].join('\n');
}

export function getWhatsAppUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
