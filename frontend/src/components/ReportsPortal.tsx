import { useEffect, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { apiRequest, downloadAuthenticatedFile } from '../api/client';
import { ReportSkeleton } from './skeletons';
import { CHALLENGE_CATEGORY_LABELS } from '../shared/physicsRules';
import type {
  AcademicYear,
  AuthUser,
  ChallengeCategory,
  PhysicsUnit,
  StudentReportRow,
} from '../shared/types';

Chart.defaults.font.family = "'Plus Jakarta Sans', sans-serif";
Chart.defaults.font.size = 12;

interface ReportsPortalProps {
  user: AuthUser;
  years: AcademicYear[];
  units: PhysicsUnit[];
}

interface ReportCharts {
  categoryLabels: string[];
  categoryPoints: number[];
  dateLabels: string[];
  datePoints: number[];
  unitLabels: string[];
  unitAccuracy: number[];
}

export function ReportsPortal({ user, years, units }: ReportsPortalProps) {
  const [reportType, setReportType] = useState<'individual' | 'class' | 'year' | 'unit' | 'daily' | 'weekly' | 'monthly'>('individual');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [userCodeFilter, setUserCodeFilter] = useState('');
  const [regNoFilter, setRegNoFilter] = useState('');
  const [yearId, setYearId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [category, setCategory] = useState('');
  const [difficulty, setDifficulty] = useState('all');

  const [rows, setRows] = useState<StudentReportRow[]>([]);
  const [charts, setCharts] = useState<ReportCharts | null>(null);
  const [loading, setLoading] = useState(true);
  const [exportError, setExportError] = useState('');

  const unitCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const trendCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const unitChartRef = useRef<Chart | null>(null);
  const trendChartRef = useRef<Chart | null>(null);

  const buildQueryString = () => {
    const params = new URLSearchParams();
    params.set('reportType', reportType);
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);
    if (userCodeFilter) params.set('userCode', userCodeFilter);
    if (regNoFilter) params.set('registerNumber', regNoFilter);
    if (yearId) params.set('academicYearId', yearId);
    if (unitId) params.set('unitId', unitId);
    if (category) params.set('category', category);
    if (difficulty !== 'all') params.set('difficulty', difficulty);
    return params.toString();
  };

  useEffect(() => {
    setLoading(true);
    const qs = buildQueryString();
    apiRequest<{ rows: StudentReportRow[]; charts: ReportCharts }>(`/api/reports/data?${qs}`)
      .then((res) => {
        setRows(res.rows);
        setCharts(res.charts);
      })
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [reportType, dateFrom, dateTo, userCodeFilter, regNoFilter, yearId, unitId, category, difficulty]);

  useEffect(() => {
    if (!charts) return;

    if (unitChartRef.current) unitChartRef.current.destroy();
    if (trendChartRef.current) trendChartRef.current.destroy();

    if (unitCanvasRef.current && charts.unitLabels.length > 0) {
      unitChartRef.current = new Chart(unitCanvasRef.current, {
        type: 'bar',
        data: {
          labels: charts.unitLabels,
          datasets: [
            {
              label: 'Average Accuracy (%)',
              data: charts.unitAccuracy,
              backgroundColor: 'rgba(6, 182, 212, 0.7)',
              borderColor: '#06B6D4',
              borderWidth: 1,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: { beginAtZero: true, max: 100 },
          },
        },
      });
    }

    if (trendCanvasRef.current && charts.dateLabels.length > 0) {
      trendChartRef.current = new Chart(trendCanvasRef.current, {
        type: 'line',
        data: {
          labels: charts.dateLabels,
          datasets: [
            {
              label: 'Points Earned',
              data: charts.datePoints,
              borderColor: '#2563EB',
              backgroundColor: 'rgba(37, 99, 235, 0.15)',
              fill: true,
              tension: 0.3,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
        },
      });
    }

    return () => {
      unitChartRef.current?.destroy();
      trendChartRef.current?.destroy();
    };
  }, [charts]);

  const triggerExport = async (format: 'csv' | 'xlsx' | 'pdf') => {
    setExportError('');
    try {
      const qs = buildQueryString();
      await downloadAuthenticatedFile(
        `/api/reports/export?format=${format}&${qs}`,
        `physics_arena_report.${format}`
      );
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            Student Performance Reports
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Filter challenge records, inspect Chart.js analytics, and export official PDF, Excel, or CSV reports.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => triggerExport('pdf')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={() => triggerExport('xlsx')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1528] text-xs font-semibold hover:border-cyan-500"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={() => triggerExport('csv')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1528] text-xs font-semibold hover:border-cyan-500"
          >
            <Download className="w-3.5 h-3.5 text-cyan-500" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {exportError && (
        <div role="alert" className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-500">
          {exportError}
        </div>
      )}

      {/* Report Type Selector & Filter Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['individual', 'Individual'],
              ['class', 'Class'],
              ['year', 'Year-Wise'],
              ['unit', 'Unit-Wise'],
              ['daily', 'Daily'],
              ['weekly', 'Weekly'],
              ['monthly', 'Monthly'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setReportType(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                reportType === id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label htmlFor="rep-from" className="block mb-1 text-slate-500">From Date</label>
            <input
              id="rep-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>
          <div>
            <label htmlFor="rep-to" className="block mb-1 text-slate-500">To Date</label>
            <input
              id="rep-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>
          {user.role !== 'student' && (
            <>
              <div>
                <label htmlFor="rep-code" className="block mb-1 text-slate-500">College User ID</label>
                <input
                  id="rep-code"
                  type="text"
                  value={userCodeFilter}
                  onChange={(e) => setUserCodeFilter(e.target.value)}
                  placeholder="e.g. BU24PHY001"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label htmlFor="rep-reg" className="block mb-1 text-slate-500">Register Number</label>
                <input
                  id="rep-reg"
                  type="text"
                  value={regNoFilter}
                  onChange={(e) => setRegNoFilter(e.target.value)}
                  placeholder="e.g. 24BSC101"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                />
              </div>
            </>
          )}
          <div>
            <label htmlFor="rep-year" className="block mb-1 text-slate-500">Academic Year</label>
            <select
              id="rep-year"
              value={yearId}
              onChange={(e) => setYearId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            >
              <option value="">All Academic Years</option>
              {years.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rep-unit" className="block mb-1 text-slate-500">Physics Unit</label>
            <select
              id="rep-unit"
              value={unitId}
              onChange={(e) => setUnitId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            >
              <option value="">All Units</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  Unit {u.unitNumber}: {u.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rep-cat" className="block mb-1 text-slate-500">Category</label>
            <select
              id="rep-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            >
              <option value="">All Categories</option>
              {(Object.keys(CHALLENGE_CATEGORY_LABELS) as ChallengeCategory[]).map((c) => (
                <option key={c} value={c}>
                  {CHALLENGE_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rep-diff" className="block mb-1 text-slate-500">Difficulty</label>
            <select
              id="rep-diff"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            >
              <option value="all">All Difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="difficult">Difficult</option>
              <option value="mixed">Mixed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Interactive Chart.js Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 space-y-3">
          <h2 className="font-display text-base font-bold">Unit-Wise Average Accuracy (%)</h2>
          <div className="h-64">
            <canvas ref={unitCanvasRef} />
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 space-y-3">
          <h2 className="font-display text-base font-bold">Points Earned Over Time</h2>
          <div className="h-64">
            <canvas ref={trendCanvasRef} />
          </div>
        </div>
      </div>

      {/* Detailed Report Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] overflow-hidden">
        {loading ? (
          <div className="p-4">
            <ReportSkeleton />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No challenge records match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-3 text-left font-medium">Student</th>
                  <th className="py-3 px-3 text-left font-medium">Reg No / ID</th>
                  <th className="py-3 px-3 text-left font-medium">Year & Unit</th>
                  <th className="py-3 px-3 text-left font-medium">Category</th>
                  <th className="py-3 px-3 text-left font-medium">Date</th>
                  <th className="py-3 px-3 text-right font-medium">Time</th>
                  <th className="py-3 px-3 text-right font-medium">C / W / U</th>
                  <th className="py-3 px-3 text-right font-medium">Marks</th>
                  <th className="py-3 px-3 text-right font-medium">Points</th>
                  <th className="py-3 px-3 text-right font-medium">Accuracy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {rows.map((r) => (
                  <tr key={r.sessionId} className="hover:bg-slate-50 dark:hover:bg-slate-900/40">
                    <td className="py-2.5 px-3 font-medium">{r.studentName}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-500">
                      {r.registerNumber} · {r.userCode}
                    </td>
                    <td className="py-2.5 px-3">
                      {r.academicYearName} · {r.unitName}
                    </td>
                    <td className="py-2.5 px-3">
                      {CHALLENGE_CATEGORY_LABELS[r.category]} ({r.difficulty})
                    </td>
                    <td className="py-2.5 px-3 font-mono">{r.challengeDate}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {r.timeTakenSeconds}s
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {r.correctCount}/{r.wrongCount}/{r.unansweredCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {r.academicMarks}/{r.maxAcademicMarks}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-cyan-600 dark:text-cyan-400 tabular-nums">
                      +{r.pointsAwarded}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {r.accuracyPct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
