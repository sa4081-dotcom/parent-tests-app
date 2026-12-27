import {
  OptionLetter,
  ParseResult,
  Question,
  QuestionOption,
  SUBJECT_MAP,
  SubjectId,
} from '../types';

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

function stripMarkdownPrefix(line: string): string {
  return line
    .replace(/^#{1,6}\s*/, '')
    .replace(/^[*_=\-•·]+\s*/, '')
    .replace(/\*\*|__/g, '')
    .replace(/[:：]\s*$/, '')
    .trim();
}

export function detectSubjectFromText(text: string): SubjectId | null {
  const normalized = text.toLowerCase();
  if (
    /رياضيات|الرياضيات|جبر|دوال|مصفوفات|كثيرات الحدود|math|mathematics/.test(
      normalized,
    )
  ) {
    return 'math';
  }
  if (
    /كفايات|الكفايات|لغوية|اللغوية|نحو|إملاء|قراءة|بلاغة|اتصال|كتابة|kafaayat|lugawiya|arabic/.test(
      normalized,
    )
  ) {
    return 'kafaayat';
  }
  return null;
}

function isSubjectHeaderLine(line: string): SubjectId | null {
  const stripped = stripMarkdownPrefix(line);
  if (stripped.length > 90) return null;
  if (stripped.includes('|') || stripped.includes('الإجابة')) return null;

  const isExplicit =
    /^#{1,2}\s/.test(line) ||
    /^(المادة|مادة|المقرر|بنك أسئلة|بنك اسئلة)\s*[:：\-]?\s*/.test(stripped) ||
    /^(الرياضيات|رياضيات|الكفايات اللغوية|كفايات لغوية)(\s*[-–—:(].*)?$/.test(
      stripped,
    );

  if (!isExplicit) return null;
  return detectSubjectFromText(stripped);
}

function parseUnitHeaderLine(line: string): string | null {
  const stripped = stripMarkdownPrefix(line);
  if (stripped.length > 110 || stripped.length < 3) return null;
  if (stripped.includes('|') || stripped.includes('الإجابة')) return null;
  if (/^س\s*[0-9٠-٩]/.test(stripped)) return null;

  if (
    /^(?:الوحدة|وحدة|الفصل|فصل|الباب|باب|الكفاية|كفاية|Unit|Chapter)(?:$|[\s:：\-–—0-9٠-٩])/i.test(
      stripped,
    )
  ) {
    return stripped;
  }

  return null;
}

function parseLessonHeaderLine(line: string): string | null {
  const stripped = stripMarkdownPrefix(line);
  if (stripped.length > 110 || stripped.length < 3) return null;
  if (stripped.includes('|') || stripped.includes('الإجابة')) return null;
  if (/^س\s*[0-9٠-٩]/.test(stripped)) return null;

  if (
    /^(?:الدرس|درس|الموضوع|موضوع|Lesson)(?:$|[\s:：\-–—0-9٠-٩])/i.test(
      stripped,
    )
  ) {
    return stripped;
  }

  // Matches numbered lessons like "1-1 الدوال والمتباينات" or "2-3 ضرب المصفوفات"
  if (/^[0-9٠-٩]{1,2}\s*[-–.]\s*[0-9٠-٩]{1,2}\s+\S+/.test(stripped)) {
    return stripped;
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

function extractOptionFromPart(part: string): QuestionOption | null {
  const m = part.trim().match(/^([أابإآجدABCDabcd])\s*[).:\-–]\s*(.+)$/);
  if (!m) return null;
  const letter = normalizeLetter(m[1]);
  const text = m[2].trim();
  if (!letter || !text) return null;
  return { letter, text };
}

function slugUnitId(subjectId: SubjectId, unitName: string): string {
  const normalized = unitName
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  return `${subjectId}_${stableHash(normalized).slice(0, 8)}`;
}

export interface ParseOptions {
  fallbackSubject?: SubjectId;
  fileName?: string;
}

/**
 * Parses question bank text in the exact requested format:
 *   س1 [اختيار من متعدد] Question | أ) Option1 | ب) Option2 | ج) Option3 | د) Option4 | الإجابة: ج
 *   س4 [صح وخطأ] Statement | الإجابة: صح
 *
 * Groups strictly by Subject > Unit > Lesson without inventing any questions.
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

  const defaultUnitFromFile = options.fileName
    ? stripMarkdownPrefix(options.fileName.replace(/\.[^.]+$/, ''))
    : '';

  let currentUnit = 'الوحدة العامة';
  let currentLesson = 'عام';
  let explicitUnitSeen = false;

  const questions: Question[] = [];
  const skippedLines: string[] = [];
  const seenIds = new Set<string>();
  const detectedSubjects = new Set<SubjectId>();
  const unitSet = new Set<string>();
  const lessonSet = new Set<string>();

  for (const rawLine of lines) {
    const line = cleanLine(rawLine);
    if (!line) continue;
    if (/^[=\-_─━*]{3,}$/.test(line)) continue;

    // 1. Check question line first (contains answer marker or starts with سN)
    const looksLikeQuestion =
      /^س\s*[0-9٠-٩]+/.test(line) &&
      (line.includes('|') || /الإجابة|الاجابة/.test(line));

    if (!looksLikeQuestion) {
      const unitHeader = parseUnitHeaderLine(line);
      if (unitHeader) {
        currentUnit = unitHeader;
        currentLesson = 'عام';
        explicitUnitSeen = true;
        continue;
      }

      const lessonHeader = parseLessonHeaderLine(line);
      if (lessonHeader) {
        currentLesson = lessonHeader;
        continue;
      }

      const detectedSubj = isSubjectHeaderLine(line);
      if (detectedSubj) {
        if (detectedSubj !== currentSubject) {
          currentSubject = detectedSubj;
          currentUnit = 'الوحدة العامة';
          currentLesson = 'عام';
          explicitUnitSeen = false;
        }
        continue;
      }

      // Skip obvious non-question headers / metadata lines without cluttering skipped count
      if (
        /^#{1,6}\s/.test(line) ||
        /^(عدد الأسئلة|إجمالي|ملاحظة|الفصل الدراسي|المسار|الصف|التاريخ)/.test(
          stripMarkdownPrefix(line),
        )
      ) {
        continue;
      }

      if (line.includes('|') && /الإجابة|الاجابة/.test(line)) {
        // Handle question line missing leading س1 prefix gracefully
      } else {
        continue;
      }
    }

    const parts = line
      .split('|')
      .map((p) => p.trim())
      .filter(Boolean);

    if (parts.length < 2) {
      skippedLines.push(line);
      continue;
    }

    // Extract answer from the last matching part
    let answerIndex = -1;
    let rawAnswer = '';
    for (let i = parts.length - 1; i >= 1; i--) {
      const ansMatch = parts[i].match(
        /^(?:الإجابة|الاجابة|الجواب|الإجابه|الاجابه|الإجابة الصحيحة|الاجابة الصحيحة)\s*[:：\-]?\s*(.+)$/,
      );
      if (ansMatch) {
        answerIndex = i;
        rawAnswer = ansMatch[1].trim();
        break;
      }
    }

    if (answerIndex === -1 || !rawAnswer) {
      skippedLines.push(line);
      continue;
    }

    const firstPart = parts[0];
    let numberLabel = `س${questions.length + 1}`;
    let remainder = firstPart;

    const numMatch = remainder.match(/^(س\s*[0-9٠-٩]+)\s*(.*)$/);
    if (numMatch) {
      numberLabel = `س${toEnglishDigits(numMatch[1].replace(/\s+/g, '').slice(1))}`;
      remainder = numMatch[2].trim();
    }

    let explicitType: 'mcq' | 'tf' | null = null;
    const typeMatch = remainder.match(/^\[([^\]]+)\]\s*(.*)$/);
    if (typeMatch) {
      const typeLabel = typeMatch[1].trim();
      remainder = typeMatch[2].trim();
      if (/صح|خطأ|خطا|صواب/.test(typeLabel)) {
        explicitType = 'tf';
      } else if (/اختيار|متعدد|mcq/i.test(typeLabel)) {
        explicitType = 'mcq';
      }
    }

    const middleParts = parts.slice(1, answerIndex);
    const parsedOptions: QuestionOption[] = [];
    for (const part of middleParts) {
      const opt = extractOptionFromPart(part);
      if (opt) parsedOptions.push(opt);
    }

    const questionType: 'mcq' | 'tf' =
      explicitType ?? (parsedOptions.length >= 2 ? 'mcq' : 'tf');

    const questionText = remainder.replace(/[:：]\s*$/, '').trim();
    if (!questionText) {
      skippedLines.push(line);
      continue;
    }

    let correctAnswer: string | null = null;
    let finalOptions: QuestionOption[] = [];

    if (questionType === 'tf') {
      const tfAns = normalizeTrueFalse(rawAnswer);
      if (!tfAns) {
        skippedLines.push(line);
        continue;
      }
      correctAnswer = tfAns;
      finalOptions = [];
    } else {
      // Sort options in Arabic order أ ب ج د if all valid
      if (parsedOptions.length < 2) {
        skippedLines.push(line);
        continue;
      }
      finalOptions = [...parsedOptions].sort(
        (a, b) =>
          OPTION_LETTERS.indexOf(a.letter) - OPTION_LETTERS.indexOf(b.letter),
      );

      let letterAns = normalizeLetter(rawAnswer);
      if (!letterAns) {
        const leadingLetter = rawAnswer.match(/^([أابإآجدABCDabcd])\s*[).:\-–]/);
        if (leadingLetter) {
          letterAns = normalizeLetter(leadingLetter[1]);
        }
      }
      if (!letterAns) {
        // Fallback: match answer text against option text
        const matchedOpt = finalOptions.find(
          (o) => o.text.trim() === rawAnswer.trim(),
        );
        if (matchedOpt) letterAns = matchedOpt.letter;
      }

      if (!letterAns || !finalOptions.some((o) => o.letter === letterAns)) {
        skippedLines.push(line);
        continue;
      }
      correctAnswer = letterAns;
    }

    const resolvedUnit =
      explicitUnitSeen || !defaultUnitFromFile ? currentUnit : defaultUnitFromFile;
    const unitId = slugUnitId(currentSubject, resolvedUnit);
    const id = `${currentSubject}_${stableHash(
      `${currentSubject}|${resolvedUnit}|${currentLesson}|${questionText}|${correctAnswer}`,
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
      unitName: resolvedUnit,
      lessonName: currentLesson,
      numberLabel,
      type: questionType,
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
