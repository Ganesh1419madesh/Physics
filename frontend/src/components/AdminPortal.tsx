import { useEffect, useState, type FormEvent } from 'react';
import {
  BarChart3,
  Bot,
  BookOpen,
  Calendar,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  FileUp,
  FunctionSquare,
  GraduationCap,
  HelpCircle,
  Layers,
  LayoutDashboard,
  Megaphone,
  Moon,
  Settings,
  Sun,
  Trophy,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import { apiRequest, downloadAuthenticatedFile } from '../api/client';
import { DocumentUploadPanel } from './DocumentUploadPanel';
import { AiCenter } from './AiCenter';
import { LeaderboardView } from './LeaderboardView';
import { QuestionBankPanel } from './QuestionBankPanel';
import { StudyMaterialsPanel } from './StudyMaterialsPanel';
import { ReportsPortal } from './ReportsPortal';
import type { AcademicYear, AuthUser, LeaderboardEntry, PhysicsUnit } from '../shared/types';

type AdminModuleId =
  | 'dashboard'
  | 'students'
  | 'years'
  | 'units'
  | 'study_materials'
  | 'question_bank'
  | 'ai_center'
  | 'document_upload'
  | 'quiz_mgmt'
  | 'equation_mgmt'
  | 'numerical_mgmt'
  | 'true_false_mgmt'
  | 'match_mgmt'
  | 'abbreviation_mgmt'
  | 'videos'
  | 'daily_challenge'
  | 'leaderboard'
  | 'student_reports'
  | 'export_reports'
  | 'faculty'
  | 'announcements'
  | 'settings';

const SIDEBAR_MODULES: Array<{ id: AdminModuleId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'students', label: 'Student Management', icon: Users },
  { id: 'years', label: 'Academic Years', icon: GraduationCap },
  { id: 'units', label: 'Unit Management', icon: Layers },
  { id: 'study_materials', label: 'Study Materials', icon: BookOpen },
  { id: 'question_bank', label: 'Question Bank', icon: BookOpen },
  { id: 'ai_center', label: 'AI Center', icon: Bot },
  { id: 'document_upload', label: 'Document Upload', icon: FileUp },
  { id: 'quiz_mgmt', label: 'Quiz Management', icon: HelpCircle },
  { id: 'equation_mgmt', label: 'Equation Management', icon: FunctionSquare },
  { id: 'numerical_mgmt', label: 'Numerical Questions', icon: BarChart3 },
  { id: 'true_false_mgmt', label: 'True or False', icon: CheckCircle2 },
  { id: 'match_mgmt', label: 'Formula Matching', icon: Layers },
  { id: 'abbreviation_mgmt', label: 'Abbreviation Mgmt', icon: FileText },
  { id: 'videos', label: 'Video Management', icon: Video },
  { id: 'daily_challenge', label: 'Daily Challenge', icon: Calendar },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { id: 'student_reports', label: 'Student Reports', icon: BarChart3 },
  { id: 'export_reports', label: 'Export Reports', icon: Download },
  { id: 'faculty', label: 'Faculty Management', icon: UserPlus },
  { id: 'announcements', label: 'Announcements', icon: Megaphone },
  { id: 'settings', label: 'System Settings', icon: Settings },
];

interface AdminPortalProps {
  user: AuthUser;
  years: AcademicYear[];
  units: PhysicsUnit[];
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onRefreshAcademics: () => void;
}

export function AdminPortal({
  user,
  years,
  units,
  theme,
  onToggleTheme,
  onRefreshAcademics,
}: AdminPortalProps) {
  const [activeMod, setActiveMod] = useState<AdminModuleId>('dashboard');
  const [statusNotice, setStatusNotice] = useState('');

  // Overview state
  const [overview, setOverview] = useState<{
    stats: {
      totalStudents: number;
      activeToday: number;
      totalChallenges: number;
      totalQuestions: number;
      pendingApprovals: number;
      averageAccuracyPct: number;
      totalPointsAwarded: number;
    };
    topStudents: LeaderboardEntry[];
    unitPerformance: Array<{ unit_name: string; year_code: string; attempts: number; avg_accuracy: number }>;
    dailyParticipation: Array<{ kolkata_date: string; active_students: number; total_points: number }>;
  } | null>(null);

  // Students
  const [students, setStudents] = useState<Array<Record<string, unknown>>>([]);
  const [newStuCode, setNewStuCode] = useState('');
  const [newStuName, setNewStuName] = useState('');
  const [newStuEmail, setNewStuEmail] = useState('');
  const [newStuReg, setNewStuReg] = useState('');
  const [newStuYear, setNewStuYear] = useState<number>(years[0]?.id ?? 1);
  const [newStuDob, setNewStuDob] = useState('');
  const [newStuForceChange, setNewStuForceChange] = useState(true);

  // Unit & Year editors
  const [creatingYearCode, setCreatingYearCode] = useState('');
  const [creatingYearName, setCreatingYearName] = useState('');
  const [creatingYearDescription, setCreatingYearDescription] = useState('');
  const [editingYear, setEditingYear] = useState<AcademicYear | null>(null);
  const [editingYearName, setEditingYearName] = useState('');
  const [editingYearDescription, setEditingYearDescription] = useState('');
  const [newUnitYearId, setNewUnitYearId] = useState<number>(years[0]?.id ?? 0);
  const [newUnitNumber, setNewUnitNumber] = useState(1);
  const [newUnitName, setNewUnitName] = useState('');
  const [newUnitDescription, setNewUnitDescription] = useState('');
  const [newUnitSyllabus, setNewUnitSyllabus] = useState('');
  const [editingUnit, setEditingUnit] = useState<PhysicsUnit | null>(null);
  const [unitNameInput, setUnitNameInput] = useState('');
  const [unitDescInput, setUnitDescInput] = useState('');
  const [unitSylInput, setUnitSylInput] = useState('');
  const availableUnitNumbers = [1, 2, 3, 4, 5].filter(
    (number) =>
      !units.some((unit) => unit.academicYearId === newUnitYearId && unit.unitNumber === number)
  );

  // Videos
  const [videos, setVideos] = useState<Array<Record<string, unknown>>>([]);
  const [vidTitle, setVidTitle] = useState('');
  const [vidUrl, setVidUrl] = useState('');
  const [vidDesc, setVidDesc] = useState('');
  const [vidUnitId, setVidUnitId] = useState<number>(units[0]?.id ?? 1);

  // Announcements
  const [announcements, setAnnouncements] = useState<Array<Record<string, unknown>>>([]);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annPriority, setAnnPriority] = useState<'normal' | 'important'>('normal');

  // Faculty
  const [facultyList, setFacultyList] = useState<Array<Record<string, unknown>>>([]);
  const [facCode, setFacCode] = useState('FAC002');
  const [facName, setFacName] = useState('');
  const [facEmail, setFacEmail] = useState('');
  const [facPass, setFacPass] = useState('Faculty@2026');

  // Daily Challenges
  const [dailyRows, setDailyRows] = useState<Array<Record<string, unknown>>>([]);

  // Settings & Audit logs
  const [settingsData, setSettingsData] = useState<{
    minTimerSeconds: number;
    maxTimerSeconds: number;
    defaultTimerSeconds: number;
    warningSeconds: number;
    maxScore: number;
    baseMaxScore: number;
    finalSecondBonus: number;
  }>({
    minTimerSeconds: 10,
    maxTimerSeconds: 50,
    defaultTimerSeconds: 15,
    warningSeconds: 5,
    maxScore: 1000,
    baseMaxScore: 950,
    finalSecondBonus: 50,
  });
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);

  const loadModuleData = (mod: AdminModuleId, preserveNotice = false) => {
    if (!preserveNotice) {
      setStatusNotice('');
    }
    if (mod === 'dashboard') {
      apiRequest<typeof overview>('/api/admin/overview').then(setOverview).catch(() => {});
    } else if (mod === 'students') {
      apiRequest<{ students: Array<Record<string, unknown>> }>('/api/admin/students')
        .then((r) => setStudents(r.students))
        .catch(() => {});
    } else if (mod === 'videos') {
      apiRequest<{ videos: Array<Record<string, unknown>> }>('/api/admin/videos')
        .then((r) => setVideos(r.videos))
        .catch(() => {});
    } else if (mod === 'announcements') {
      apiRequest<{ announcements: Array<Record<string, unknown>> }>('/api/admin/announcements')
        .then((r) => setAnnouncements(r.announcements))
        .catch(() => {});
    } else if (mod === 'faculty') {
      apiRequest<{ faculty: Array<Record<string, unknown>> }>('/api/admin/faculty')
        .then((r) => setFacultyList(r.faculty))
        .catch(() => {});
    } else if (mod === 'daily_challenge') {
      apiRequest<{ dailyChallenges: Array<Record<string, unknown>> }>('/api/admin/daily-challenges')
        .then((r) => setDailyRows(r.dailyChallenges))
        .catch(() => {});
    } else if (mod === 'settings') {
      apiRequest<{ settings: typeof settingsData; auditLogs: Array<Record<string, unknown>> }>(
        '/api/admin/settings'
      )
        .then((r) => {
          setSettingsData(r.settings);
          setAuditLogs(r.auditLogs);
        })
        .catch(() => {});
    }
  };

  useEffect(() => {
    loadModuleData(activeMod);
  }, [activeMod]);

  const handleCreateStudent = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const createdCode = newStuCode.trim().toUpperCase();
      await apiRequest('/api/admin/students', {
        method: 'POST',
        body: JSON.stringify({
          userCode: createdCode,
          password: newStuDob,
          academicYearId: newStuYear,
          name: newStuName,
          email: newStuEmail,
          registerNumber: newStuReg,
          mustChangePassword: newStuForceChange,
        }),
      });
      const yearLabel = years.find((y) => y.id === newStuYear)?.name ?? 'Selected Year';
      setNewStuCode('');
      setNewStuDob('');
      setNewStuName('');
      setNewStuEmail('');
      setNewStuReg('');
      setStatusNotice(`Account ${createdCode} created for ${yearLabel}.`);
      loadModuleData('students', true);
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Unable to create student');
    }
  };

  const handleImportStudentsFile = async (file: File | null) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiRequest<{ imported: number; skipped: number }>(
        '/api/admin/students/import',
        { method: 'POST', body: fd }
      );
      setStatusNotice(`Imported ${res.imported} student(s), skipped ${res.skipped}.`);
      loadModuleData('students', true);
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Student import failed');
    }
  };

  const handleSaveUnit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingUnit) return;
    try {
      await apiRequest(`/api/admin/units/${editingUnit.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: unitNameInput,
          description: unitDescInput,
          syllabus: unitSylInput,
        }),
      });
      setEditingUnit(null);
      setStatusNotice(`Updated Unit ${editingUnit.unitNumber}: ${unitNameInput}`);
      await onRefreshAcademics();
    } catch (error) {
      setStatusNotice(error instanceof Error ? error.message : 'Unable to update physics unit.');
    }
  };

  const handleCreateYear = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/years', {
        method: 'POST',
        body: JSON.stringify({
          code: creatingYearCode,
          name: creatingYearName,
          description: creatingYearDescription,
        }),
      });
      setCreatingYearCode('');
      setCreatingYearName('');
      setCreatingYearDescription('');
      setStatusNotice(`Academic year ${creatingYearName} created.`);
      await onRefreshAcademics();
    } catch (error) {
      setStatusNotice(error instanceof Error ? error.message : 'Unable to create academic year.');
    }
  };

  const handleSaveYear = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingYear) return;
    try {
      await apiRequest(`/api/admin/years/${editingYear.id}`, {
        method: 'PUT',
        body: JSON.stringify({ name: editingYearName, description: editingYearDescription }),
      });
      setStatusNotice(`Updated academic year ${editingYear.code}.`);
      setEditingYear(null);
      await onRefreshAcademics();
    } catch (error) {
      setStatusNotice(error instanceof Error ? error.message : 'Unable to update academic year.');
    }
  };

  const handleCreateUnit = async (e: FormEvent) => {
    e.preventDefault();
    if (availableUnitNumbers.length === 0) {
      setStatusNotice('This academic year already has all five physics units.');
      return;
    }
    try {
      await apiRequest('/api/admin/units', {
        method: 'POST',
        body: JSON.stringify({
          academicYearId: newUnitYearId,
          unitNumber: newUnitNumber,
          name: newUnitName,
          description: newUnitDescription,
          syllabus: newUnitSyllabus,
        }),
      });
      setStatusNotice(`Created Unit ${newUnitNumber}: ${newUnitName}`);
      const nextUnitNumber = availableUnitNumbers.find((number) => number !== newUnitNumber);
      if (nextUnitNumber) setNewUnitNumber(nextUnitNumber);
      setNewUnitName('');
      setNewUnitDescription('');
      setNewUnitSyllabus('');
      await onRefreshAcademics();
    } catch (error) {
      setStatusNotice(error instanceof Error ? error.message : 'Unable to create physics unit.');
    }
  };

  return (
    <div className="arena-admin max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* 20-Module Admin Sidebar */}
      <aside className="lg:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-3 space-y-1">
        <div className="px-3 py-2 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 mb-2">
          <div>
            <div className="text-xs font-bold">Admin Console</div>
            <div className="text-[11px] text-slate-500">{user.userCode}</div>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle color theme"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-cyan-400" /> : <Moon className="w-3.5 h-3.5 text-blue-600" />}
          </button>
        </div>

        <nav aria-label="Admin Modules" className="grid grid-cols-2 lg:grid-cols-1 gap-1">
          {SIDEBAR_MODULES.map((m) => {
            const Icon = m.icon;
            const active = activeMod === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setActiveMod(m.id)}
                className={`w-full px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 text-left transition-colors ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{m.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="lg:col-span-9 space-y-6">
        {statusNotice && (
          <div role="status" className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-xs text-cyan-700 dark:text-cyan-300">
            {statusNotice}
          </div>
        )}

        {/* 1. Dashboard Overview */}
        {activeMod === 'dashboard' && overview && (
          <div className="space-y-6">
            <h1 className="font-display text-2xl font-bold">Department Administration Overview</h1>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                ['Registered Students', overview.stats.totalStudents],
                ['Active Today', overview.stats.activeToday],
                ['Challenges Attempted', overview.stats.totalChallenges],
                ['Published Questions', overview.stats.totalQuestions],
                ['Pending Approvals', overview.stats.pendingApprovals],
                ['Average Accuracy', `${overview.stats.averageAccuracyPct}%`],
                ['Total Points Awarded', overview.stats.totalPointsAwarded.toLocaleString()],
              ].map(([label, val]) => (
                <div
                  key={String(label)}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-4"
                >
                  <div className="text-xs text-slate-500">{label}</div>
                  <div className="font-mono text-xl font-bold tabular-nums mt-1">{val}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 space-y-3">
                <h2 className="font-display text-base font-bold">Top-Performing Students</h2>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {overview.topStudents.map((s) => (
                    <div key={s.userId} className="py-2.5 flex justify-between">
                      <span>
                        #{s.rank} {s.studentName} ({s.academicYearName})
                      </span>
                      <span className="font-mono font-bold text-cyan-500">{s.totalPoints} pts</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 space-y-3">
                <h2 className="font-display text-base font-bold">Unit-Wise Performance</h2>
                <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {overview.unitPerformance.map((u, idx) => (
                    <div key={idx} className="py-2 flex justify-between gap-2">
                      <span className="truncate">
                        {u.year_code} · {u.unit_name}
                      </span>
                      <span className="font-mono shrink-0">
                        {u.attempts} runs · {u.avg_accuracy}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. Student Management */}
        {activeMod === 'students' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="font-display text-2xl font-bold">Student Management</h1>
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer hover:border-cyan-500">
                <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
                <span>Bulk Import CSV / Excel</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => handleImportStudentsFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>

            <form
              onSubmit={handleCreateStudent}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 space-y-4 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    User ID *
                  </label>
                  <input
                    type="text"
                    required
                    value={newStuCode}
                    onChange={(e) => setNewStuCode(e.target.value.toUpperCase())}
                    placeholder="e.g., BU240508"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    Initial Password / DOB *
                  </label>
                  <input
                    type="text"
                    required
                    value={newStuDob}
                    onChange={(e) => setNewStuDob(e.target.value)}
                    placeholder="DD/MM/YYYY or Password (6+ chars)"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block font-semibold text-slate-700 dark:text-slate-300">
                  Academic Year Choice *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {years.map((y) => {
                    const selected = newStuYear === y.id;
                    return (
                      <button
                        key={y.id}
                        type="button"
                        onClick={() => setNewStuYear(y.id)}
                        className={`px-3 py-2.5 rounded-lg border font-semibold text-left transition-colors ${
                          selected
                            ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                            : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-cyan-500/50'
                        }`}
                      >
                        {y.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={newStuName}
                  onChange={(e) => setNewStuName(e.target.value)}
                  placeholder="Student Name (optional)"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
                <input
                  type="text"
                  value={newStuReg}
                  onChange={(e) => setNewStuReg(e.target.value.toUpperCase())}
                  placeholder="Register No (optional)"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                />
                <input
                  type="email"
                  value={newStuEmail}
                  onChange={(e) => setNewStuEmail(e.target.value)}
                  placeholder="College Email (optional)"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newStuForceChange}
                  onChange={(e) => setNewStuForceChange(e.target.checked)}
                  className="rounded border-slate-400 accent-cyan-500"
                />
                <span>Require student to set a new personal password on first login</span>
              </label>

              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
              >
                Add User ID & Password to Selected Academic Year
              </button>
            </form>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="p-3 text-left">User ID</th>
                    <th className="p-3 text-left">Name</th>
                    <th className="p-3 text-left">Reg No</th>
                    <th className="p-3 text-left">Academic Year</th>
                    <th className="p-3 text-right">Points</th>
                    <th className="p-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {students.map((s) => (
                    <tr key={Number(s.id)}>
                      <td className="p-3 font-mono">{String(s.user_code)}</td>
                      <td className="p-3 font-medium">{String(s.name)}</td>
                      <td className="p-3 font-mono">{String(s.register_number)}</td>
                      <td className="p-3">
                        <select
                          aria-label={`Academic year for ${String(s.user_code)}`}
                          value={Number(s.academic_year_id)}
                          onChange={async (e) => {
                            const nextYearId = Number(e.target.value);
                            await apiRequest(`/api/admin/students/${s.id}/year`, {
                              method: 'PUT',
                              body: JSON.stringify({ academicYearId: nextYearId }),
                            });
                            setStatusNotice(
                              `Updated ${String(s.user_code)} to ${
                                years.find((y) => y.id === nextYearId)?.name ?? 'new year'
                              }.`
                            );
                            loadModuleData('students', true);
                          }}
                          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                        >
                          {years.map((y) => (
                            <option key={y.id} value={y.id}>
                              {y.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3 text-right font-mono">{Number(s.total_points)}</td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            await apiRequest(`/api/admin/students/${s.id}/toggle-active`, {
                              method: 'PUT',
                            });
                            loadModuleData('students');
                          }}
                          className="text-cyan-600 dark:text-cyan-400 hover:underline"
                        >
                          {s.is_active ? 'Active' : 'Disabled'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. Academic Year Management */}
        {activeMod === 'years' && (
          <div className="space-y-4">
            <h1 className="font-display text-2xl font-bold">Academic Year Management</h1>
            <form
              onSubmit={handleCreateYear}
              className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0D1528] sm:grid-cols-3"
            >
              <input
                required
                maxLength={12}
                value={creatingYearCode}
                onChange={(event) => setCreatingYearCode(event.target.value.toUpperCase())}
                placeholder="Year code (e.g. UG2)"
                aria-label="New academic year code"
                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                required
                maxLength={120}
                value={creatingYearName}
                onChange={(event) => setCreatingYearName(event.target.value)}
                placeholder="Academic year name"
                aria-label="New academic year name"
                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                maxLength={500}
                value={creatingYearDescription}
                onChange={(event) => setCreatingYearDescription(event.target.value)}
                placeholder="Description (optional)"
                aria-label="New academic year description"
                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white sm:col-span-3">
                Add Academic Year
              </button>
            </form>
            {editingYear && (
              <form
                onSubmit={handleSaveYear}
                className="grid grid-cols-1 gap-3 rounded-2xl border border-cyan-500/40 bg-white p-5 dark:bg-[#0D1528] sm:grid-cols-2"
              >
                <h2 className="font-semibold sm:col-span-2">Edit {editingYear.code}</h2>
                <input
                  required
                  maxLength={120}
                  value={editingYearName}
                  onChange={(event) => setEditingYearName(event.target.value)}
                  aria-label="Academic year name"
                  className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  maxLength={500}
                  value={editingYearDescription}
                  onChange={(event) => setEditingYearDescription(event.target.value)}
                  aria-label="Academic year description"
                  className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <div className="flex gap-2 sm:col-span-2">
                  <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white">Save Academic Year</button>
                  <button type="button" onClick={() => setEditingYear(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs dark:border-slate-700">Cancel</button>
                </div>
              </form>
            )}
            {years.map((y) => (
              <div
                key={y.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="text-xs font-mono text-cyan-500">{y.code}</div>
                  <div className="font-display text-lg font-bold">{y.name}</div>
                  <div className="text-xs text-slate-500">{y.description}</div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-xs font-mono text-slate-400">
                    {units.filter((u) => u.academicYearId === y.id).length} Physics Units
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingYear(y);
                      setEditingYearName(y.name);
                      setEditingYearDescription(y.description);
                    }}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold dark:border-slate-700"
                  >
                    Edit
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 4. Unit Management */}
        {activeMod === 'units' && (
          <div className="space-y-5">
            <h1 className="font-display text-2xl font-bold">Configurable Physics Units (5 per Year)</h1>

            <form
              onSubmit={handleCreateUnit}
              className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0D1528] sm:grid-cols-2"
            >
              <label className="space-y-1 text-xs">
                <span>Academic year</span>
                <select
                  required
                  value={newUnitYearId}
                  onChange={(event) => {
                    setNewUnitYearId(Number(event.target.value));
                    const selectedYearId = Number(event.target.value);
                    const nextAvailable = [1, 2, 3, 4, 5].find(
                      (number) => !units.some((unit) => unit.academicYearId === selectedYearId && unit.unitNumber === number)
                    );
                    if (nextAvailable) setNewUnitNumber(nextAvailable);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                >
                  {years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span>Unit number</span>
                <select
                  required
                  value={newUnitNumber}
                  onChange={(event) => setNewUnitNumber(Number(event.target.value))}
                  disabled={availableUnitNumbers.length === 0}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                >
                  {availableUnitNumbers.map((number) => <option key={number} value={number}>Unit {number}</option>)}
                </select>
                {availableUnitNumbers.length === 0 && <span className="text-amber-600">All five units are configured.</span>}
              </label>
              <input
                required
                maxLength={120}
                value={newUnitName}
                onChange={(event) => setNewUnitName(event.target.value)}
                placeholder="Unit name"
                aria-label="New unit name"
                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                maxLength={500}
                value={newUnitDescription}
                onChange={(event) => setNewUnitDescription(event.target.value)}
                placeholder="Description (optional)"
                aria-label="New unit description"
                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <textarea
                rows={3}
                maxLength={4000}
                value={newUnitSyllabus}
                onChange={(event) => setNewUnitSyllabus(event.target.value)}
                placeholder="Syllabus (optional)"
                aria-label="New unit syllabus"
                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 sm:col-span-2"
              />
              <button
                type="submit"
                disabled={years.length === 0 || availableUnitNumbers.length === 0}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 sm:col-span-2"
              >
                Add Physics Unit
              </button>
            </form>

            {editingUnit && (
              <form
                onSubmit={handleSaveUnit}
                className="rounded-2xl border border-cyan-500/40 bg-white dark:bg-[#0D1528] p-5 space-y-3 text-xs"
              >
                <div className="font-bold">
                  Editing Unit {editingUnit.unitNumber}
                </div>
                <input
                  type="text"
                  required
                  value={unitNameInput}
                  onChange={(e) => setUnitNameInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
                <input
                  type="text"
                  required
                  value={unitDescInput}
                  onChange={(e) => setUnitDescInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
                <textarea
                  rows={2}
                  required
                  value={unitSylInput}
                  onChange={(e) => setUnitSylInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
                <div className="flex gap-2">
                  <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">
                    Save Unit Configuration
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingUnit(null)}
                    className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {units.map((u) => {
                const yr = years.find((y) => y.id === u.academicYearId);
                return (
                  <div
                    key={u.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs text-cyan-600 dark:text-cyan-400">
                        {yr?.name} · Unit {u.unitNumber} · {u.questionCount ?? 0} questions
                      </div>
                      <div className="font-semibold text-sm">{u.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{u.syllabus}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingUnit(u);
                        setUnitNameInput(u.name);
                        setUnitDescInput(u.description);
                        setUnitSylInput(u.syllabus);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold shrink-0"
                    >
                      Configure Unit
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 5-12. Question Bank & Category Managers */}
        {activeMod === 'question_bank' && (
          <QuestionBankPanel user={user} years={years} units={units} title="Master Question Bank" />
        )}
        {activeMod === 'study_materials' && <StudyMaterialsPanel years={years} units={units} />}
        {activeMod === 'ai_center' && <AiCenter years={years} units={units} />}
        {activeMod === 'document_upload' && (
          <DocumentUploadPanel user={user} years={years} units={units} onCommitted={onRefreshAcademics} />
        )}
        {activeMod === 'quiz_mgmt' && (
          <QuestionBankPanel user={user} years={years} units={units} lockedCategory="physics_quiz" title="Physics Quiz Management" />
        )}
        {activeMod === 'equation_mgmt' && (
          <QuestionBankPanel user={user} years={years} units={units} lockedCategory="equation_challenge" title="Equation Challenge Management" />
        )}
        {activeMod === 'numerical_mgmt' && (
          <QuestionBankPanel user={user} years={years} units={units} lockedCategory="numerical_challenge" title="Numerical Questions Management" />
        )}
        {activeMod === 'true_false_mgmt' && (
          <QuestionBankPanel user={user} years={years} units={units} lockedCategory="true_false" title="True or False Management" />
        )}
        {activeMod === 'match_mgmt' && (
          <QuestionBankPanel user={user} years={years} units={units} lockedCategory="match_formula" title="Formula Matching Management" />
        )}
        {activeMod === 'abbreviation_mgmt' && (
          <QuestionBankPanel user={user} years={years} units={units} lockedCategory="abbreviation" title="Abbreviation & Full Form Management" />
        )}

        {/* 13. Video Management */}
        {activeMod === 'videos' && (
          <div className="space-y-5">
            <h1 className="font-display text-2xl font-bold">Video Management</h1>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const unitObj = units.find((u) => u.id === vidUnitId) ?? units[0];
                await apiRequest('/api/admin/videos', {
                  method: 'POST',
                  body: JSON.stringify({
                    academicYearId: unitObj.academicYearId,
                    unitId: vidUnitId,
                    title: vidTitle,
                    description: vidDesc,
                    videoUrl: vidUrl,
                    topicTag: unitObj.name,
                  }),
                });
                setVidTitle('');
                setVidUrl('');
                setVidDesc('');
                loadModuleData('videos');
              }}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs"
            >
              <input
                type="text"
                required
                value={vidTitle}
                onChange={(e) => setVidTitle(e.target.value)}
                placeholder="Video Lecture Title"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <select
                value={vidUnitId}
                onChange={(e) => setVidUnitId(Number(e.target.value))}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    Unit {u.unitNumber}: {u.name}
                  </option>
                ))}
              </select>
              <input
                type="url"
                required
                value={vidUrl}
                onChange={(e) => setVidUrl(e.target.value)}
                placeholder="Embed URL (https://www.youtube.com/embed/...)"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <input
                type="text"
                value={vidDesc}
                onChange={(e) => setVidDesc(e.target.value)}
                placeholder="Brief topic summary"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <button type="submit" className="sm:col-span-2 py-2 rounded-lg bg-blue-600 text-white font-semibold">
                Add Learning Video
              </button>
            </form>

            <div className="space-y-2">
              {videos.map((v) => (
                <div
                  key={Number(v.id)}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-4 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-semibold">{String(v.title)}</div>
                    <div className="text-slate-500">
                      {String(v.year_name)} · {String(v.unit_name)}
                    </div>
                    <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${v.status === 'published' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600'}`}>
                      {String(v.status ?? 'draft')}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={async () => {
                        const nextStatus = v.status === 'published' ? 'draft' : 'published';
                        try {
                          await apiRequest(`/api/admin/videos/${v.id}/status`, {
                            method: 'POST',
                            body: JSON.stringify({ status: nextStatus }),
                          });
                          loadModuleData('videos');
                        } catch (error) {
                          window.alert(error instanceof Error ? error.message : 'Unable to update video status.');
                        }
                      }}
                      className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
                    >
                      {v.status === 'published' ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`Permanently remove "${String(v.title)}"?`)) return;
                        try {
                          await apiRequest(`/api/admin/videos/${v.id}`, { method: 'DELETE' });
                          loadModuleData('videos');
                        } catch (error) {
                          window.alert(error instanceof Error ? error.message : 'Unable to remove video.');
                        }
                      }}
                      className="text-red-500 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 14. Daily Challenge */}
        {activeMod === 'daily_challenge' && (
          <div className="space-y-4">
            <h1 className="font-display text-2xl font-bold">Daily Challenge Schedule (Asia/Kolkata)</h1>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] divide-y divide-slate-100 dark:divide-slate-800">
              {dailyRows.map((d) => (
                <div key={Number(d.id)} className="p-4 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-mono text-cyan-500">
                      {String(d.kolkata_date)} · {String(d.daily_type)}
                    </div>
                    <div className="font-semibold text-sm mt-0.5">{String(d.title)}</div>
                  </div>
                  <div className="font-mono font-bold">+{Number(d.reward_bonus)} bonus pts</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 15, 16, 17. Leaderboard, Student Reports & Export Reports */}
        {activeMod === 'leaderboard' && <LeaderboardView years={years} units={units} />}
        {(activeMod === 'student_reports' || activeMod === 'export_reports') && (
          <ReportsPortal user={user} years={years} units={units} />
        )}

        {/* 18. Faculty Management */}
        {activeMod === 'faculty' && (
          <div className="space-y-5">
            <h1 className="font-display text-2xl font-bold">Faculty Management</h1>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiRequest('/api/admin/faculty', {
                  method: 'POST',
                  body: JSON.stringify({
                    userCode: facCode,
                    name: facName,
                    email: facEmail,
                    password: facPass,
                    designation: 'Assistant Professor',
                    assignedYearIds: years.map((y) => y.id),
                    assignedUnitIds: units.map((u) => u.id),
                  }),
                });
                setFacName('');
                setFacEmail('');
                loadModuleData('faculty');
              }}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs"
            >
              <input
                type="text"
                required
                value={facCode}
                onChange={(e) => setFacCode(e.target.value.toUpperCase())}
                placeholder="Faculty ID (FAC002)"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
              />
              <input
                type="text"
                required
                value={facName}
                onChange={(e) => setFacName(e.target.value)}
                placeholder="Faculty Name"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <input
                type="email"
                required
                value={facEmail}
                onChange={(e) => setFacEmail(e.target.value)}
                placeholder="Faculty Email"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <input
                type="password"
                required
                value={facPass}
                onChange={(e) => setFacPass(e.target.value)}
                placeholder="Initial Password (8+ chars)"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <button type="submit" className="sm:col-span-2 py-2 rounded-lg bg-blue-600 text-white font-semibold">
                Create Faculty Account
              </button>
            </form>

            <div className="space-y-2">
              {facultyList.map((f) => (
                <div
                  key={Number(f.id)}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-4 flex justify-between text-xs"
                >
                  <div>
                    <div className="font-mono text-cyan-500">{String(f.user_code)}</div>
                    <div className="font-semibold text-sm">{String(f.name)}</div>
                    <div className="text-slate-500">
                      {String(f.designation)} · {String(f.email)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 19. Announcements */}
        {activeMod === 'announcements' && (
          <div className="space-y-5">
            <h1 className="font-display text-2xl font-bold">Department Announcements</h1>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiRequest('/api/admin/announcements', {
                  method: 'POST',
                  body: JSON.stringify({
                    title: annTitle,
                    body: annBody,
                    priority: annPriority,
                  }),
                });
                setAnnTitle('');
                setAnnBody('');
                loadModuleData('announcements');
              }}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 space-y-3 text-xs"
            >
              <input
                type="text"
                required
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Announcement Title"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <textarea
                rows={2}
                required
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="Announcement details..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <div className="flex items-center justify-between">
                <select
                  value={annPriority}
                  onChange={(e) => setAnnPriority(e.target.value as 'normal' | 'important')}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                >
                  <option value="normal">Normal Notice</option>
                  <option value="important">Important Priority</option>
                </select>
                <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">
                  Publish Announcement
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {announcements.map((a) => (
                <div
                  key={Number(a.id)}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-4 flex justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-sm">{String(a.title)}</div>
                    <p className="text-slate-500 mt-1">{String(a.body)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiRequest(`/api/admin/announcements/${a.id}`, { method: 'DELETE' });
                      loadModuleData('announcements');
                    }}
                    className="text-red-500 hover:underline shrink-0"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 20. System Settings & Audit Logs */}
        {activeMod === 'settings' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="font-display text-2xl font-bold">System Settings & Security Backup</h1>
              <button
                type="button"
                onClick={() =>
                  downloadAuthenticatedFile('/api/admin/backup', 'physics_arena_backup.json')
                }
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
              >
                <Database className="w-4 h-4" />
                <span>Download Database Backup (JSON)</span>
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiRequest('/api/admin/settings', {
                  method: 'PUT',
                  body: JSON.stringify({
                    ...settingsData,
                    allowedCounts: [10, 15, 20, 25, 50],
                    correctPoints: 1000,
                    wrongPoints: 0,
                    unansweredPoints: 0,
                    timezone: 'Asia/Kolkata',
                  }),
                });
                setStatusNotice('Challenge timer settings saved.');
              }}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs"
            >
              <div>
                <label className="block mb-1 font-medium">Min Timer (sec)</label>
                <input
                  type="number"
                  min={5}
                  max={30}
                  value={settingsData.minTimerSeconds}
                  onChange={(e) =>
                    setSettingsData((s) => ({ ...s, minTimerSeconds: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Default Timer (sec)</label>
                <input
                  type="number"
                  min={10}
                  max={50}
                  value={settingsData.defaultTimerSeconds}
                  onChange={(e) =>
                    setSettingsData((s) => ({ ...s, defaultTimerSeconds: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Max Timer (sec)</label>
                <input
                  type="number"
                  min={20}
                  max={120}
                  value={settingsData.maxTimerSeconds}
                  onChange={(e) =>
                    setSettingsData((s) => ({ ...s, maxTimerSeconds: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Warning Time (sec)</label>
                <input type="number" min={1} max={30} value={settingsData.warningSeconds}
                  onChange={(e) => setSettingsData((s) => ({ ...s, warningSeconds: Number(e.target.value) }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
              </div>
              <div>
                <label className="block mb-1 font-medium">Maximum Score</label>
                <input type="number" min={1} value={settingsData.maxScore}
                  onChange={(e) => setSettingsData((s) => ({ ...s, maxScore: Number(e.target.value) }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
              </div>
              <div>
                <label className="block mb-1 font-medium">Base Maximum (950 default)</label>
                <input type="number" min={0} value={settingsData.baseMaxScore}
                  onChange={(e) => setSettingsData((s) => ({ ...s, baseMaxScore: Number(e.target.value) }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
              </div>
              <div>
                <label className="block mb-1 font-medium">Final-Second Bonus</label>
                <input type="number" min={0} value={settingsData.finalSecondBonus}
                  onChange={(e) => setSettingsData((s) => ({ ...s, finalSecondBonus: Number(e.target.value) }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
              </div>
              <button
                type="submit"
                className="sm:col-span-3 py-2 rounded-lg bg-blue-600 text-white font-semibold"
              >
                Save System Challenge Defaults
              </button>
            </form>

            <div className="rounded-2xl border border-red-300/60 dark:border-red-900/70 bg-red-50/60 dark:bg-red-950/20 p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-base font-bold">Challenge Security Violations</h2>
                <span className="rounded-full bg-red-600 px-2.5 py-1 text-xs font-bold text-white">
                  {auditLogs.filter((log) => String(log.action).startsWith('CHALLENGE_')).length}
                </span>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-red-100 dark:divide-red-900/50 text-xs">
                {auditLogs
                  .filter((log) => String(log.action).startsWith('CHALLENGE_'))
                  .map((log) => (
                    <div key={Number(log.id)} className="py-2 flex justify-between gap-3">
                      <div>
                        <span className="font-mono font-semibold text-red-600 dark:text-red-400">
                          {String(log.action)}
                        </span>{' '}
                        · {String(log.details)}
                      </div>
                      <div className="font-mono text-slate-500 dark:text-slate-400 shrink-0">
                        {String(log.user_code || 'SYSTEM')} · {String(log.created_at)}
                      </div>
                    </div>
                  ))}
                {auditLogs.filter((log) => String(log.action).startsWith('CHALLENGE_')).length === 0 && (
                  <p className="py-3 text-slate-500">No challenge security violations recorded.</p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 space-y-3">
              <h2 className="font-display text-base font-bold">Recent Security Audit Logs</h2>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {auditLogs.map((log) => (
                  <div key={Number(log.id)} className="py-2 flex justify-between gap-2">
                    <div>
                      <span className="font-mono font-semibold text-cyan-500">{String(log.action)}</span>{' '}
                      · {String(log.details)}
                    </div>
                    <div className="font-mono text-slate-400 shrink-0">
                      {String(log.user_code || 'SYSTEM')} · {String(log.created_at)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
