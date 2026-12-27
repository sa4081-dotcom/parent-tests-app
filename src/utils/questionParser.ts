import {
  OptionLetter,
  ParseResult,
  Question,
  QuestionOption,
  SUBJECT_MAP,
  SubjectId,
} from '../types.ts';

const OPTION_LETTERS: OptionLetter[] = ['أ', 'ب', 'ج', 'د'];

const ARABIC_DIGIT_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
};

function toEnglishDigits(input: string): string {
  return input.replace(/[٠-٩]/g, (d) => ARABIC_DIGIT_MAP[d] ?? d);
}

function stableHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36);
}

function cleanLine(raw: string): string {
  return raw
    .replace(/^\uFEFF/, '')
    .replace(/\u200F|\u200E|\u00A0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectSubjectFromText(text: string): SubjectId | null {
  const normalized = text.toLowerCase();
  if (/رياضيات|الرياضيات|math|mathematics/.test(normalized)) {
    return 'math';
  }
  if (/كفايات|الكفايات|لغوية|اللغوية|kafaayat|lugawiya/.test(normalized)) {
    return 'kafaayat';
  }
  return null;
}

function normalizeLetter(raw: string): OptionLetter | null {
  const s = raw.trim().replace(/[().:\-\s]/g, '');
  if (s === 'أ' || s === 'ا' || s === 'إ' || s === 'آ' || s.toUpperCase() === 'A') {
    return 'أ';
  }
  if (s === 'ب' || s.toUpperCase() === 'B') return 'ب';
  if (s === 'ج' || s.toUpperCase() === 'C') return 'ج';
  if (s === 'د' || s.toUpperCase() === 'D') return 'د';
  return null;
}

function normalizeTrueFalse(raw: string): 'صح' | 'خطأ' | null {
  const s = raw
    .trim()
    .replace(/[.،,:()\[\]]/g, '')
    .toLowerCase();
  if (/^(صح|صحيح|صحيحة|صواب|true|t|1|✓)$/.test(s)) return 'صح';
  if (/^(خطأ|خطا|خاطئ|خاطئة|غلط|false|f|0|✗|×)$/.test(s)) return 'خطأ';
  return null;
}

function slugUnitId(subjectId: SubjectId, unitName: string): string {
  const normalized = unitName.trim().toLowerCase().replace(/\s+/g, ' ');
  return `${subjectId}_${stableHash(normalized).slice(0, 8)}`;
}

/**
 * Parses the exact attached section header format:
 *   === الدرس 1: رياضيات | الفصل 1: الدوال والمتباينات | 1-1 خصائص الأعداد الحقيقية ===
 *   === الدرس 1: كفايات لغوية | الوحدة 1: الكفاية النحوية | 1-1 العطف ===
 */
function parseSectionHeader(
  line: string,
): { subjectId: SubjectId | null; unitName: string; lessonName: string } | null {
  const m = line.match(/^={2,}\s*(.+?)\s*={2,}$/);
  if (!m) return null;

  const segments = m[1]
    .split(/\s*\|\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length >= 3) {
    const subjectId = detectSubjectFromText(segments[0]);
    const unitName = segments[1];
    const lessonName = segments.slice(2).join(' | ');
    return { subjectId, unitName, lessonName };
  }

  if (segments.length === 2) {
    return {
      subjectId: detectSubjectFromText(segments[0]),
      unitName: segments[0],
      lessonName: segments[1],
    };
  }

  return null;
}

export interface ParseOptions {
  fallbackSubject?: SubjectId;
  fileName?: string;
}

/**
 * Parses the exact attached one-line question bank format WITHOUT splitting
 * math absolute-value pipes like |x| or |x|<3 inside question stems:
 *   س1 [اختيار من متعدد] Question | أ) ... | ب) ... | ج) ... | د) ... | الإجابة: ج
 *   س4 [صح وخطأ] Statement | الإجابة: صح
 */
export function parseQuestionBankText(
  rawText: string,
  options: ParseOptions = {},
): ParseResult {
  const lines = rawText.split(/\r?\n/);

  let currentSubject: SubjectId =
    options.fallbackSubject ||
    (options.fileName ? detectSubjectFromText(options.fileName) : null) ||
    'math';

  let currentUnit = 'الوحدة العامة';
  let currentLesson = 'عام';

  const questions: Question[] = [];
  const skippedLines: string[] = [];
  const seenIds = new Set<string>();
  const detectedSubjects = new Set<SubjectId>();
  const unitSet = new Set<string>();
  const lessonSet = new Set<string>();

  for (const rawLine of lines) {
    const line = cleanLine(rawLine);
    if (!line) continue;

    // 1. Check exact === الدرس N: Subject | Unit | Lesson === header
    const section = parseSectionHeader(line);
    if (section) {
      if (section.subjectId) currentSubject = section.subjectId;
      currentUnit = section.unitName;
      currentLesson = section.lessonName;
      continue;
    }

    // Skip top summary lines (e.g. "رياضيات - الصف الثاني الثانوي..." / "الدروس: 26 - الأسئلة: 130")
    if (!/^س\s*[0-9٠-٩]+/.test(line)) {
      continue;
    }

    // 2. Extract leading question number and [type]
    const headMatch = line.match(
      /^(س\s*[0-9٠-٩]+)\s*(?:\[([^\]]+)\])?\s*(.+)$/,
    );
    if (!headMatch) {
      skippedLines.push(line);
      continue;
    }

    const numberLabel = `س${toEnglishDigits(headMatch[1].replace(/\s+/g, '').slice(1))}`;
    const typeLabel = (headMatch[2] || '').trim();
    const bodyWithAnswer = headMatch[3].trim();

    // 3. Extract trailing " | الإجابة: ..."
    const ansMatch = bodyWithAnswer.match(
      /^(.*?)\s*\|\s*(?:الإجابة|الاجابة|الجواب)\s*[:：\-]?\s*([^|]+?)\s*$/,
    );
    if (!ansMatch) {
      skippedLines.push(line);
      continue;
    }

    const contentBeforeAnswer = ansMatch[1].trim();
    const rawAnswer = ansMatch[2].trim();

    // Determine question type
    const isTrueFalse =
      /صح|خطأ|خطا|صواب/.test(typeLabel) ||
      (!/اختيار|متعدد/.test(typeLabel) &&
        !/\s*\|\s*[أابإآجد]\)\s*/.test(contentBeforeAnswer));

    let questionText = contentBeforeAnswer;
    let finalOptions: QuestionOption[] = [];
    let correctAnswer: string | null = null;

    if (isTrueFalse) {
      const tfAns = normalizeTrueFalse(rawAnswer);
      if (!tfAns || !questionText) {
        skippedLines.push(line);
        continue;
      }
      correctAnswer = tfAns;
    } else {
      // Split ONLY on " | " followed by an option label أ) / ب) / ج) / د)
      // This safely preserves |x|, |x|<3, |x|≥5 inside the math question stem!
      const mcqParts = contentBeforeAnswer.split(/\s*\|\s*(?=[أابإآجدABCDabcd]\)\s*)/);
      if (mcqParts.length < 3) {
        skippedLines.push(line);
        continue;
      }

      questionText = mcqParts[0].trim();
      const parsedOptions: QuestionOption[] = [];
      for (const optPart of mcqParts.slice(1)) {
        const om = optPart.trim().match(/^([أابإآجدABCDabcd])\)\s*(.+)$/);
        if (om) {
          const letter = normalizeLetter(om[1]);
          const text = om[2].trim();
          if (letter && text) {
            parsedOptions.push({ letter, text });
          }
        }
      }

      if (!questionText || parsedOptions.length < 2) {
        skippedLines.push(line);
        continue;
      }

      finalOptions = [...parsedOptions].sort(
        (a, b) =>
          OPTION_LETTERS.indexOf(a.letter) - OPTION_LETTERS.indexOf(b.letter),
      );

      let letterAns = normalizeLetter(rawAnswer);
      if (!letterAns) {
        const matched = finalOptions.find(
          (o) => o.text.trim() === rawAnswer.trim(),
        );
        if (matched) letterAns = matched.letter;
      }
      if (!letterAns || !finalOptions.some((o) => o.letter === letterAns)) {
        skippedLines.push(line);
        continue;
      }
      correctAnswer = letterAns;
    }

    const unitId = slugUnitId(currentSubject, currentUnit);
    const id = `${currentSubject}_${numberLabel}_${stableHash(
      `${currentSubject}|${currentUnit}|${currentLesson}|${questionText}`,
    )}`;

    if (seenIds.has(id)) {
      continue;
    }
    seenIds.add(id);

    detectedSubjects.add(currentSubject);
    unitSet.add(`${currentSubject}::${unitId}`);
    lessonSet.add(`${currentSubject}::${unitId}::${currentLesson}`);

    questions.push({
      id,
      subjectId: currentSubject,
      subjectName: SUBJECT_MAP[currentSubject].name,
      unitId,
      unitName: currentUnit,
      lessonName: currentLesson,
      numberLabel,
      type: isTrueFalse ? 'tf' : 'mcq',
      text: questionText,
      options: finalOptions,
      correctAnswer,
    });
  }

  return {
    questions,
    skippedLines,
    detectedSubjects: Array.from(detectedSubjects),
    unitsCount: unitSet.size,
    lessonsCount: lessonSet.size,
  };
}
