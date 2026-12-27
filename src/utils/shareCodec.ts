import { TestRecord } from '../types';

export function buildShareableTestUrl(testCode: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('code', testCode);
  return url.toString();
}

export function getTestCodeFromLocation(): string | null {
  try {
    const url = new URL(window.location.href);
    const codeParam = url.searchParams.get('code');
    if (codeParam && /^[0-9]{4}$/.test(codeParam.trim())) {
      return codeParam.trim();
    }
    if (url.hash.includes('code=')) {
      const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
      const hashCode = hashParams.get('code');
      if (hashCode && /^[0-9]{4}$/.test(hashCode.trim())) {
        return hashCode.trim();
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function clearTestCodeFromLocation(): void {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('code') || url.hash.includes('code=')) {
      url.searchParams.delete('code');
      if (url.hash.includes('code=')) url.hash = '';
      window.history.replaceState({}, document.title, url.toString());
    }
  } catch {
    // Ignore history API restrictions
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
