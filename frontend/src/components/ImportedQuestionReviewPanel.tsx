import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import type { PhysicsUnit, QuestionImportDraft } from '../shared/types';

interface ImportedQuestionReviewPanelProps {
  units: PhysicsUnit[];
}

const fieldClass =
  'w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900';

export function ImportedQuestionReviewPanel({ units }: ImportedQuestionReviewPanelProps) {
  const [drafts, setDrafts] = useState<QuestionImportDraft[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadDrafts = async () => {
    const response = await apiRequest<{ drafts: QuestionImportDraft[] }>('/api/admin/question-import-drafts');
    setDrafts(response.drafts);
  };

  useEffect(() => {
    loadDrafts().catch((loadError: unknown) => {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load imported question drafts.');
    });
  }, []);

  const updateDraft = (id: number, patch: Partial<QuestionImportDraft>) => {
    setDrafts((current) => current.map((draft) => (draft.id === id ? { ...draft, ...patch } : draft)));
  };

  const persistDraft = async (draft: QuestionImportDraft) => {
    await apiRequest(`/api/admin/question-import-drafts/${draft.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        topic: draft.topic,
        semester: draft.semester,
        prompt: draft.prompt,
        options: draft.options,
        unitId: draft.unitId,
        difficulty: draft.difficulty,
        correctAnswer: draft.correctAnswer,
        explanation: draft.explanation,
      }),
    });
  };

  const saveDraft = async (draft: QuestionImportDraft) => {
    setError('');
    setMessage('');
    setBusyId(draft.id);
    try {
      await persistDraft(draft);
      setMessage('Draft review saved. It remains unavailable to students until published.');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save draft.');
    } finally {
      setBusyId(null);
    }
  };

  const publishDraft = async (draft: QuestionImportDraft) => {
    setError('');
    setMessage('');
    setBusyId(draft.id);
    try {
      await persistDraft(draft);
      await apiRequest(`/api/admin/question-import-drafts/${draft.id}/publish`, { method: 'POST' });
      setDrafts((current) => current.filter((entry) => entry.id !== draft.id));
      setMessage('Verified question published to the question bank.');
    } catch (publishError) {
      setError(publishError instanceof Error ? publishError.message : 'Unable to publish imported question.');
    } finally {
      setBusyId(null);
    }
  };

  const rejectDraft = async (draft: QuestionImportDraft) => {
    setError('');
    setMessage('');
    setBusyId(draft.id);
    try {
      await apiRequest(`/api/admin/question-import-drafts/${draft.id}/reject`, { method: 'POST' });
      setDrafts((current) => current.filter((entry) => entry.id !== draft.id));
      setMessage('Question draft rejected. No question-bank record was created.');
    } catch (rejectError) {
      setError(rejectError instanceof Error ? rejectError.message : 'Unable to reject draft.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-4 rounded-2xl border border-amber-500/30 bg-amber-500/[0.03] p-5">
      <div>
        <h3 className="font-display text-lg font-bold">Imported questions awaiting verification</h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Sound.docx contains no answer key. Confirm the answer from a trusted source, add an explanation, and assign a unit and difficulty before publishing. Semester remains optional.
        </p>
      </div>
      {message && <div role="status" className="rounded-lg bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">{message}</div>}
      {error && <div role="alert" className="rounded-lg bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">{error}</div>}
      {drafts.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 dark:border-slate-700">
          No question import drafts are awaiting review.
        </p>
      ) : drafts.map((draft) => {
        const draftUnits = units.filter((unit) => unit.academicYearId === draft.academicYearId);
        const busy = busyId === draft.id;
        const readyToPublish = Boolean(
          draft.unitId &&
          draft.difficulty &&
          draft.correctAnswer &&
          draft.options.includes(draft.correctAnswer) &&
          draft.explanation?.trim()
        );
        return (
          <article key={draft.id} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0D1528]">
            <div className="flex flex-wrap justify-between gap-2 text-[11px] text-slate-500">
              <span>{draft.academicYearName} · {draft.topic} · {draft.category === 'true_false' ? 'True/False' : 'Multiple choice'} · {draft.sourceFilename}</span>
              <span className="rounded-full bg-amber-500/10 px-2 py-1 font-bold uppercase text-amber-600">{draft.status}</span>
            </div>
            <label className="block text-xs font-medium">Topic
              <input className={fieldClass} value={draft.topic} onChange={(event) => updateDraft(draft.id, { topic: event.target.value })} />
            </label>
            <label className="block text-xs font-medium">Original question wording
              <textarea className={fieldClass} rows={2} value={draft.prompt} onChange={(event) => updateDraft(draft.id, { prompt: event.target.value })} />
            </label>
            <label className="block text-xs font-medium">Answer options (one per line)
              <textarea className={fieldClass} rows={draft.options.length} value={draft.options.join('\n')} onChange={(event) => updateDraft(draft.id, { options: event.target.value.split('\n') })} />
            </label>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <label className="text-xs font-medium">Unit (required to publish)
                <select className={fieldClass} value={draft.unitId ?? ''} onChange={(event) => updateDraft(draft.id, { unitId: event.target.value ? Number(event.target.value) : null, unitName: null })}>
                  <option value="">Unassigned</option>
                  {draftUnits.map((unit) => <option key={unit.id} value={unit.id}>Unit {unit.unitNumber}: {unit.name}</option>)}
                </select>
              </label>
              <label className="text-xs font-medium">Semester (optional)
                <input className={fieldClass} value={draft.semester ?? ''} onChange={(event) => updateDraft(draft.id, { semester: event.target.value || null })} />
              </label>
              <label className="text-xs font-medium">Difficulty (required to publish)
                <select className={fieldClass} value={draft.difficulty ?? ''} onChange={(event) => updateDraft(draft.id, { difficulty: (event.target.value || null) as QuestionImportDraft['difficulty'] })}>
                  <option value="">Unassigned</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="difficult">Difficult</option>
                </select>
              </label>
              <label className="text-xs font-medium md:col-span-3">Verified correct answer
                <select className={fieldClass} value={draft.correctAnswer ?? ''} onChange={(event) => updateDraft(draft.id, { correctAnswer: event.target.value || null })}>
                  <option value="">Not verified</option>
                  {draft.options.map((option, index) => <option key={`${draft.id}-${index}`} value={option}>{option || `Option ${index + 1}`}</option>)}
                </select>
              </label>
              <label className="text-xs font-medium md:col-span-3">Explanation (required to publish)
                <textarea className={fieldClass} rows={3} value={draft.explanation ?? ''} onChange={(event) => updateDraft(draft.id, { explanation: event.target.value || null })} />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => saveDraft(draft)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold disabled:opacity-50 dark:border-slate-700">
                Save Review
              </button>
              <button type="button" disabled={busy || !readyToPublish} onClick={() => publishDraft(draft)} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
                <Check className="h-3.5 w-3.5" /> Verify & Publish
              </button>
              <button type="button" disabled={busy} onClick={() => rejectDraft(draft)} className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 px-3 py-2 text-xs font-semibold text-red-600 disabled:opacity-50 dark:border-red-900">
                <X className="h-3.5 w-3.5" /> Reject
              </button>
            </div>
          </article>
        );
      })}
    </section>
  );
}
