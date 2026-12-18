import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { FileText, Pencil, Save, Trash2, Upload } from 'lucide-react';
import { apiRequest } from '../api/client';
import type { AcademicYear, PhysicsUnit, StudyMaterial } from '../shared/types';

interface StudyMaterialsPanelProps {
  years: AcademicYear[];
  units: PhysicsUnit[];
}

const fieldClass =
  'w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900';

export function StudyMaterialsPanel({ years, units }: StudyMaterialsPanelProps) {
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [yearId, setYearId] = useState<number>(
    years.find((year) => year.code === 'UG1')?.id ?? years[0]?.id ?? 1
  );
  const [unitId, setUnitId] = useState('');
  const [semester, setSemester] = useState('');
  const [topic, setTopic] = useState('');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const yearUnits = useMemo(() => units.filter((unit) => unit.academicYearId === yearId), [units, yearId]);

  const loadMaterials = async () => {
    const response = await apiRequest<{ materials: StudyMaterial[] }>('/api/admin/study-materials');
    setMaterials(response.materials);
  };

  useEffect(() => {
    loadMaterials().catch((loadError: unknown) => {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load study materials.');
    });
  }, []);

  const resetForm = () => {
    setUnitId('');
    setSemester('');
    setTopic('');
    setTitle('');
    setSummary('');
    setFile(null);
  };

  const uploadMaterial = async (event: FormEvent) => {
    event.preventDefault();
    if (!file) {
      setError('Choose a file to upload.');
      return;
    }
    setError('');
    setStatusMessage('');
    setBusy(true);
    try {
      const body = new FormData();
      body.append('file', file);
      body.append('academicYearId', String(yearId));
      body.append('unitId', unitId);
      body.append('semester', semester);
      body.append('topic', topic);
      body.append('title', title);
      body.append('summary', summary);
      await apiRequest<{ material: StudyMaterial }>('/api/admin/study-materials/upload', {
        method: 'POST',
        body,
      });
      resetForm();
      await loadMaterials();
      setStatusMessage('Material extracted and saved as a draft for review.');
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Unable to upload study material.');
    } finally {
      setBusy(false);
    }
  };

  const saveMaterial = async (material: StudyMaterial) => {
    setError('');
    setStatusMessage('');
    setBusy(true);
    try {
      const body = {
        academicYearId: material.academicYearId,
        unitId: material.unitId,
        semester: material.semester,
        topic: material.topic,
        title: material.title,
        summary: material.summary,
        content: material.content,
      };
      await apiRequest(`/api/admin/study-materials/${material.id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      });
      setEditingId(null);
      await loadMaterials();
      setStatusMessage('Material saved as a draft. Publish it after review.');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save material.');
    } finally {
      setBusy(false);
    }
  };

  const publishMaterial = async (material: StudyMaterial) => {
    setError('');
    setStatusMessage('');
    setBusy(true);
    try {
      await apiRequest(`/api/admin/study-materials/${material.id}/publish`, { method: 'POST' });
      await loadMaterials();
      setStatusMessage('Study material published to its academic year.');
    } catch (publishError) {
      setError(publishError instanceof Error ? publishError.message : 'Unable to publish material.');
    } finally {
      setBusy(false);
    }
  };

  const deleteMaterial = async (material: StudyMaterial) => {
    if (!window.confirm(`Remove "${material.title}"? This will not affect student records or question results.`)) return;
    setError('');
    setStatusMessage('');
    setBusy(true);
    try {
      await apiRequest(`/api/admin/study-materials/${material.id}`, { method: 'DELETE' });
      setMaterials((current) => current.filter((entry) => entry.id !== material.id));
      setStatusMessage('Study material removed.');
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Unable to remove material.');
    } finally {
      setBusy(false);
    }
  };

  const updateMaterial = (id: number, patch: Partial<StudyMaterial>) => {
    setMaterials((current) => current.map((material) => (material.id === id ? { ...material, ...patch } : material)));
  };

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-2xl font-bold">Study Materials</h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Upload and review extracted PDF, DOCX, spreadsheet, CSV, or text content. Unit and semester stay unassigned unless confirmed.
        </p>
      </header>

      {statusMessage && (
        <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
          {statusMessage}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <form
        onSubmit={uploadMaterial}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0D1528]"
      >
        <div className="flex items-center gap-2 font-semibold">
          <Upload className="h-4 w-4 text-cyan-500" />
          Upload additional notes
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <label className="text-xs">
            Academic year
            <select className={fieldClass} value={yearId} onChange={(event) => setYearId(Number(event.target.value))}>
              {years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
            </select>
          </label>
          <label className="text-xs">
            Topic
            <input className={fieldClass} required maxLength={120} value={topic} onChange={(event) => setTopic(event.target.value)} />
          </label>
          <label className="text-xs">
            Material title
            <input className={fieldClass} required maxLength={180} value={title} onChange={(event) => setTitle(event.target.value)} />
          </label>
          <label className="text-xs">
            Unit (optional)
            <select className={fieldClass} value={unitId} onChange={(event) => setUnitId(event.target.value)}>
              <option value="">Unassigned</option>
              {yearUnits.map((unit) => (
                <option key={unit.id} value={unit.id}>Unit {unit.unitNumber}: {unit.name}</option>
              ))}
            </select>
          </label>
          <label className="text-xs">
            Semester (optional)
            <input className={fieldClass} maxLength={80} value={semester} onChange={(event) => setSemester(event.target.value)} placeholder="Leave unassigned until confirmed" />
          </label>
          <label className="text-xs">
            Source file (max 5 MB)
            <input className={fieldClass} type="file" accept=".pdf,.docx,.xlsx,.xls,.csv,.txt" required onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          </label>
          <label className="text-xs md:col-span-2">
            Summary (optional)
            <textarea className={fieldClass} rows={2} maxLength={500} value={summary} onChange={(event) => setSummary(event.target.value)} />
          </label>
        </div>
        <button disabled={busy} className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
          {busy ? 'Uploading…' : 'Upload as Draft'}
        </button>
      </form>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">Material review</h2>
        {materials.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700">
            No study materials have been uploaded.
          </div>
        ) : materials.map((material) => {
          const editing = editingId === material.id;
          const editingUnits = units.filter((unit) => unit.academicYearId === material.academicYearId);
          return (
            <article key={material.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0D1528]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <FileText className="h-4 w-4 text-cyan-500" />
                    {material.title}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {material.academicYearName} · {material.topic} · {material.unitName ?? 'Unit unassigned'} · {material.semester ?? 'Semester unassigned'} · {material.sourceFilename}
                  </p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${material.status === 'published' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600'}`}>
                  {material.status}
                </span>
              </div>

              {editing ? (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <label className="text-xs">Academic year
                    <select className={fieldClass} value={material.academicYearId} onChange={(event) => updateMaterial(material.id, { academicYearId: Number(event.target.value), unitId: null, unitName: null })}>
                      {years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
                    </select>
                  </label>
                  <label className="text-xs">Topic
                    <input className={fieldClass} value={material.topic} onChange={(event) => updateMaterial(material.id, { topic: event.target.value })} />
                  </label>
                  <label className="text-xs">Title
                    <input className={fieldClass} value={material.title} onChange={(event) => updateMaterial(material.id, { title: event.target.value })} />
                  </label>
                  <label className="text-xs">Unit
                    <select className={fieldClass} value={material.unitId ?? ''} onChange={(event) => {
                      const unit = editingUnits.find((entry) => entry.id === Number(event.target.value));
                      updateMaterial(material.id, { unitId: unit?.id ?? null, unitName: unit?.name ?? null });
                    }}>
                      <option value="">Unassigned</option>
                      {editingUnits.map((unit) => <option key={unit.id} value={unit.id}>Unit {unit.unitNumber}: {unit.name}</option>)}
                    </select>
                  </label>
                  <label className="text-xs">Semester
                    <input className={fieldClass} value={material.semester ?? ''} onChange={(event) => updateMaterial(material.id, { semester: event.target.value || null })} />
                  </label>
                  <label className="text-xs">Summary
                    <input className={fieldClass} value={material.summary} onChange={(event) => updateMaterial(material.id, { summary: event.target.value })} />
                  </label>
                  <label className="text-xs md:col-span-2">Extracted content
                    <textarea className={`${fieldClass} font-mono`} rows={10} value={material.content} onChange={(event) => updateMaterial(material.id, { content: event.target.value })} />
                  </label>
                  <button disabled={busy} type="button" onClick={() => saveMaterial(material)} className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
                    <Save className="h-3.5 w-3.5" /> Save as Draft
                  </button>
                </div>
              ) : (
                <>
                  {material.summary && <p className="text-xs text-slate-500">{material.summary}</p>}
                  <details className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
                    <summary className="cursor-pointer text-xs font-semibold">Preview extracted content</summary>
                    <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-words text-xs">{material.content}</pre>
                  </details>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setEditingId(material.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold dark:border-slate-700">
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                    {material.status !== 'published' && (
                      <button disabled={busy} type="button" onClick={() => publishMaterial(material)} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                        Approve & Publish
                      </button>
                    )}
                    <button disabled={busy} type="button" onClick={() => deleteMaterial(material)} className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-600 disabled:opacity-50 dark:border-red-900">
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>
                </>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
}
