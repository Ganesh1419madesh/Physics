import { useState, type FormEvent } from 'react';
import { CheckCircle2, FileUp, Save, Send } from 'lucide-react';
import { apiRequest } from '../api/client';
import { CHALLENGE_CATEGORY_LABELS } from '../shared/physicsRules';
import type {
  AcademicYear,
  AuthUser,
  ChallengeCategory,
  Difficulty,
  ParsedDocumentQuestion,
  PhysicsUnit,
} from '../shared/types';

interface DocumentUploadPanelProps {
  user: AuthUser;
  years: AcademicYear[];
  units: PhysicsUnit[];
  onCommitted?: () => void;
}

const SAMPLE_DOC_TEXT = `1. State the SI unit of magnetic flux density.
A) Weber
B) Tesla
C) Henry
D) Farad
Answer: B
Formula: B = \\Phi / A
Explanation: Magnetic flux density (B) is measured in Tesla (Wb/m^2).

2. What is the escape velocity from Earth's surface?
A) 7.9 km/s
B) 11.2 km/s
C) 9.8 km/s
D) 15.4 km/s
Answer: B
Formula: v_e = \\sqrt{2gR}
Explanation: Escape velocity v_e = \\sqrt{2GM/R} evaluates to 11.2 km/s for Earth.`;

export function DocumentUploadPanel({
  user,
  years,
  units,
  onCommitted,
}: DocumentUploadPanelProps) {
  const [yearId, setYearId] = useState<number>(years[0]?.id ?? 1);
  const yearUnits = units.filter((u) => u.academicYearId === yearId);
  const [unitId, setUnitId] = useState<number>(yearUnits[0]?.id ?? units[0]?.id ?? 1);
  const [category, setCategory] = useState<ChallengeCategory>('physics_quiz');
  const [difficulty, setDifficulty] = useState<Exclude<Difficulty, 'mixed'>>('medium');
  const [file, setFile] = useState<File | null>(null);
  const [rawTextOverride, setRawTextOverride] = useState('');

  const [importId, setImportId] = useState<number | null>(null);
  const [previewQuestions, setPreviewQuestions] = useState<ParsedDocumentQuestion[]>([]);
  const [ocrNote, setOcrNote] = useState('');
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const handleParseDocument = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    setOcrNote('');

    if (!file && !rawTextOverride.trim()) {
      setError('Upload a .docx, .pdf, .xlsx, .csv, or .txt file, or paste structured question text.');
      return;
    }

    setParsing(true);
    try {
      const formData = new FormData();
      formData.append('academicYearId', String(yearId));
      formData.append('unitId', String(unitId));
      formData.append('category', category);
      formData.append('difficulty', difficulty);
      if (file) formData.append('file', file);
      if (rawTextOverride.trim()) formData.append('rawTextOverride', rawTextOverride.trim());

      const res = await apiRequest<{
        importId: number;
        filename: string;
        ocrNote?: string;
        questions: ParsedDocumentQuestion[];
      }>('/api/documents/upload', {
        method: 'POST',
        body: formData,
      });

      setImportId(res.importId);
      setPreviewQuestions(res.questions);
      if (res.ocrNote) setOcrNote(res.ocrNote);
      setStatusMsg(
        `Extracted ${res.questions.length} question(s) from ${res.filename}. Review and edit below before saving.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document parsing failed');
    } finally {
      setParsing(false);
    }
  };

  const updatePreviewField = (
    idx: number,
    patch: Partial<ParsedDocumentQuestion>
  ) => {
    setPreviewQuestions((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, ...patch } : q))
    );
  };

  const commitQuestions = async (targetStatus: 'draft' | 'pending_approval' | 'published') => {
    if (!importId || previewQuestions.length === 0) return;
    setError('');
    setSaving(true);
    try {
      const res = await apiRequest<{ ok: boolean; inserted: number; status: string }>(
        `/api/documents/${importId}/commit`,
        {
          method: 'POST',
          body: JSON.stringify({
            questions: previewQuestions,
            targetStatus,
          }),
        }
      );
      setStatusMsg(`Saved ${res.inserted} verified questions with status: ${res.status}.`);
      setPreviewQuestions([]);
      setImportId(null);
      setFile(null);
      setRawTextOverride('');
      onCommitted?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to commit questions');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 space-y-5">
        <div>
          <h2 className="font-display text-xl font-bold">Question Document Upload & Extraction</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Upload Word (.docx), PDF (.pdf), Excel (.xlsx), or text files. Extracted questions always enter an editable preview before draft or publication.
          </p>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-500">
            {error}
          </div>
        )}
        {ocrNote && (
          <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-600 dark:text-amber-300">
            {ocrNote}
          </div>
        )}
        {statusMsg && (
          <div role="status" className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-600 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        <form onSubmit={handleParseDocument} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label htmlFor="doc-year" className="block mb-1 font-medium">1. Academic Year</label>
              <select
                id="doc-year"
                value={yearId}
                onChange={(e) => {
                  const nextY = Number(e.target.value);
                  setYearId(nextY);
                  const firstU = units.find((u) => u.academicYearId === nextY);
                  if (firstU) setUnitId(firstU.id);
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                {years.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="doc-unit" className="block mb-1 font-medium">2. Physics Unit</label>
              <select
                id="doc-unit"
                value={unitId}
                onChange={(e) => setUnitId(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                {yearUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    Unit {u.unitNumber}: {u.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="doc-cat" className="block mb-1 font-medium">3. Challenge Category</label>
              <select
                id="doc-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as ChallengeCategory)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                {(Object.keys(CHALLENGE_CATEGORY_LABELS) as ChallengeCategory[]).map((c) => (
                  <option key={c} value={c}>
                    {CHALLENGE_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="doc-diff" className="block mb-1 font-medium">4. Difficulty</label>
              <select
                id="doc-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as Exclude<Difficulty, 'mixed'>)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="difficult">Difficult</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#060B18] space-y-2">
              <label htmlFor="doc-file" className="block text-xs font-semibold">
                5. Upload Document (.docx, .pdf, .xlsx, .csv, .txt · Max 5 MB)
              </label>
              <input
                id="doc-file"
                type="file"
                accept=".docx,.pdf,.xlsx,.xls,.csv,.txt"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white file:text-xs file:font-semibold"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="doc-paste" className="font-semibold">
                  Or Paste Question Text / OCR Output
                </label>
                <button
                  type="button"
                  onClick={() => setRawTextOverride(SAMPLE_DOC_TEXT)}
                  className="text-cyan-600 dark:text-cyan-400 hover:underline"
                >
                  Load Sample Questions
                </button>
              </div>
              <textarea
                id="doc-paste"
                rows={4}
                value={rawTextOverride}
                onChange={(e) => setRawTextOverride(e.target.value)}
                placeholder="1. Question text&#10;A) Option 1&#10;B) Option 2&#10;Answer: A"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={parsing}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold disabled:opacity-60"
          >
            <FileUp className="w-4 h-4" />
            <span>{parsing ? 'Extracting Questions...' : 'Extract & Preview Questions'}</span>
          </button>
        </form>
      </div>

      {/* Editable Preview Table */}
      {previewQuestions.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold">
                Editable Extraction Preview ({previewQuestions.length})
              </h3>
              <p className="text-xs text-slate-500">
                Verify prompts, options, formulas, and answer keys. Questions are never published automatically.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => commitQuestions('draft')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save as Draft</span>
              </button>
              {user.role === 'faculty' && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => commitQuestions('pending_approval')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Submit for Admin Approval</span>
                </button>
              )}
              {user.role === 'admin' && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => commitQuestions('published')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Approve & Publish</span>
                </button>
              )}
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {previewQuestions.map((q, idx) => (
              <div
                key={q.tempId}
                className="py-4 first:pt-2 last:pb-0 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-cyan-600 dark:text-cyan-400">
                    Item #{idx + 1}
                  </span>
                  <span className={q.valid ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-500'}>
                    {q.valid ? 'Validated' : q.validationNote || 'Needs review'}
                  </span>
                </div>
                <div>
                  <label className="block mb-1 text-slate-500">Question Prompt</label>
                  <input
                    type="text"
                    value={q.prompt}
                    onChange={(e) => updatePreviewField(idx, { prompt: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block mb-1 text-slate-500">Correct Answer</label>
                    <input
                      type="text"
                      value={q.correctAnswer}
                      onChange={(e) => updatePreviewField(idx, { correctAnswer: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-slate-500">Formula (LaTeX)</label>
                    <input
                      type="text"
                      value={q.formulaLatex}
                      onChange={(e) => updatePreviewField(idx, { formulaLatex: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-slate-500">Options (comma-separated)</label>
                    <input
                      type="text"
                      value={q.options.join(', ')}
                      onChange={(e) =>
                        updatePreviewField(idx, {
                          options: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                </div>
                <div>
                  <label className="block mb-1 text-slate-500">Explanation</label>
                  <input
                    type="text"
                    value={q.explanation}
                    onChange={(e) => updatePreviewField(idx, { explanation: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
