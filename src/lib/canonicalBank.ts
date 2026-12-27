import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { Question, SubjectId } from '../types.ts';
import { parseQuestionBankText } from '../utils/questionParser.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

const BANK_FILES: { relativeName: string; subjectId: SubjectId }[] = [
  {
    relativeName: 'assets/aistudio/math_2th_f1_1448_arabic_1e493c93.txt',
    subjectId: 'math',
  },
  {
    relativeName: 'assets/aistudio/kafaayat_2th_f1_1448_arabic_c1d83d7b.txt',
    subjectId: 'kafaayat',
  },
];

let cachedQuestions: Question[] | null = null;

function resolveBankFilePath(relativeName: string): string {
  const publicCandidate = path.resolve(ROOT_DIR, 'public', relativeName);
  if (fs.existsSync(publicCandidate)) {
    return publicCandidate;
  }
  const distCandidate = path.resolve(ROOT_DIR, 'dist', relativeName);
  if (fs.existsSync(distCandidate)) {
    return distCandidate;
  }
  throw new Error(`Question bank file not found: ${relativeName}`);
}

/**
 * Loads ONLY the two exact attached question bank files:
 *   - math_2th_f1_1448_arabic_1e493c93.txt (130 questions, 26 lessons)
 *   - kafaayat_2th_f1_1448_arabic_c1d83d7b.txt (110 questions, 22 lessons)
 * Total: 240 questions. Zero invented questions.
 */
export function getCanonicalQuestionBank(): Question[] {
  if (cachedQuestions) return cachedQuestions;

  const all: Question[] = [];
  for (const file of BANK_FILES) {
    const filePath = resolveBankFilePath(file.relativeName);
    const content = fs.readFileSync(filePath, 'utf-8');
    const parsed = parseQuestionBankText(content, {
      fallbackSubject: file.subjectId,
      fileName: file.relativeName,
    });
    if (parsed.skippedLines.length > 0) {
      console.warn(
        `Warning: ${parsed.skippedLines.length} lines skipped in ${file.relativeName}`,
      );
    }
    all.push(...parsed.questions);
  }

  cachedQuestions = all;
  return all;
}
