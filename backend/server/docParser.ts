import path from 'node:path';
import mammoth from 'mammoth';
import * as XLSX from '@e965/xlsx';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  normalizeSpreadsheetRows,
  parseDocumentTextToQuestions,
} from '../../frontend/src/shared/physicsRules.ts';
import type { ChallengeCategory, Difficulty, ParsedDocumentQuestion } from '../../frontend/src/shared/types.ts';

const ALLOWED_EXTENSIONS = new Set(['.docx', '.pdf', '.xlsx', '.xls', '.csv', '.txt']);

export function validateUploadFile(filename: string, sizeBytes: number): { ok: boolean; ext: string; error?: string } {
  const safeName = path.basename(filename || '').trim();
  const ext = path.extname(safeName).toLowerCase();
  if (!safeName || !ALLOWED_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      ext,
      error: 'Unsupported file format. Please upload .docx, .pdf, .xlsx, .csv, or .txt files.',
    };
  }
  if (sizeBytes <= 0 || sizeBytes > 5 * 1024 * 1024) {
    return {
      ok: false,
      ext,
      error: 'File size must be between 1 byte and 5 MB.',
    };
  }
  return { ok: true, ext };
}

export async function extractQuestionsFromBuffer(params: {
  buffer: Buffer;
  filename: string;
  category: ChallengeCategory;
  difficulty: Exclude<Difficulty, 'mixed'>;
}): Promise<{ extractedText: string; questions: ParsedDocumentQuestion[]; ocrNote?: string }> {
  const ext = path.extname(params.filename).toLowerCase();
  const defaults = { category: params.category, difficulty: params.difficulty };

  if (ext === '.xlsx' || ext === '.xls' || ext === '.csv') {
    const workbook = XLSX.read(params.buffer, { type: 'buffer' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return { extractedText: '', questions: [] };
    }
    const sheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    const questions = normalizeSpreadsheetRows(rows, defaults);
    return {
      extractedText: JSON.stringify(rows.slice(0, 5), null, 2),
      questions,
    };
  }

  if (ext === '.docx') {
    const result = await mammoth.extractRawText({ buffer: params.buffer });
    const text = result.value || '';
    const questions = parseDocumentTextToQuestions(text, defaults);
    return { extractedText: text, questions };
  }

  if (ext === '.pdf') {
    const uint8 = new Uint8Array(params.buffer);
    const loadingTask = pdfjsLib.getDocument({ data: uint8, useSystemFonts: true });
    const pdfDoc = await loadingTask.promise;
    const pageTexts: string[] = [];
    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum += 1) {
      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const strings = textContent.items
        .map((item) => ('str' in item ? item.str : ''))
        .filter(Boolean);
      pageTexts.push(strings.join(' '));
    }
    const combinedText = pageTexts.join('\n').trim();
    if (!combinedText) {
      return {
        extractedText: '',
        questions: [],
        ocrNote:
          'Scanned image-only PDF detected without embedded text layer. Paste OCR text or upload a searchable PDF / Word / Excel template for verification.',
      };
    }
    const questions = parseDocumentTextToQuestions(combinedText, defaults);
    return { extractedText: combinedText, questions };
  }

  // .txt fallback
  const text = params.buffer.toString('utf8');
  const questions = parseDocumentTextToQuestions(text, defaults);
  return { extractedText: text, questions };
}
