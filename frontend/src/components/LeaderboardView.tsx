import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { apiRequest } from '../api/client';
import type { AcademicYear, LeaderboardEntry, PhysicsUnit } from '../shared/types';

interface LeaderboardViewProps {
  years: AcademicYear[];
  units: PhysicsUnit[];
}

type Scope = 'college' | 'year' | 'unit' | 'weekly' | 'monthly';

export function LeaderboardView({ years, units }: LeaderboardViewProps) {
  const [scope, setScope] = useState<Scope>('college');
  const [yearId, setYearId] = useState<number>(years[0]?.id ?? 1);
  const [unitId, setUnitId] = useState<number>(units[0]?.id ?? 1);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ scope });
    if (scope === 'year') params.set('academicYearId', String(yearId));
    if (scope === 'unit') params.set('unitId', String(unitId));

    apiRequest<{ entries: LeaderboardEntry[] }>(`/api/leaderboards?${params.toString()}`)
      .then((res) => setEntries(res.entries))
      .catch(() => setEntries([]))
      .finally(() => setLoading(false));
  }, [scope, yearId, unitId]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400 text-xs font-semibold">
            <Trophy className="w-4 h-4" />
            <span>Physics Department Standings</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Official Leaderboards
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Tie-breaking order: Total Points → Accuracy % → Fewer Attempts. Private student credentials remain protected.
          </p>
        </div>
      </div>

      {/* Scope Tabs & Secondary Selectors */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          {(
            [
              ['college', 'College-Wide'],
              ['year', 'Year-Wise'],
              ['unit', 'Unit-Wise'],
              ['weekly', 'Weekly'],
              ['monthly', 'Monthly'],
            ] as Array<[Scope, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setScope(id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                scope === id
                  ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {scope === 'year' && (
          <select
            aria-label="Filter by academic year"
            value={yearId}
            onChange={(e) => setYearId(Number(e.target.value))}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1528] text-xs font-medium"
          >
            {years.map((y) => (
              <option key={y.id} value={y.id}>
                {y.name}
              </option>
            ))}
          </select>
        )}

        {scope === 'unit' && (
          <select
            aria-label="Filter by Physics unit"
            value={unitId}
            onChange={(e) => setUnitId(Number(e.target.value))}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1528] text-xs font-medium"
          >
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                Unit {u.unitNumber}: {u.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Leaderboard Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading leaderboard standings...</div>
        ) : entries.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No completed challenges recorded for this filter yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4 text-left font-medium">Rank</th>
                  <th className="py-3.5 px-4 text-left font-medium">Student Name</th>
                  <th className="py-3.5 px-4 text-left font-medium">Academic Year</th>
                  <th className="py-3.5 px-4 text-right font-medium">Completed</th>
                  <th className="py-3.5 px-4 text-right font-medium">Accuracy</th>
                  <th className="py-3.5 px-4 text-right font-medium">Total Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {entries.map((row) => (
                  <tr
                    key={row.userId}
                    className={
                      row.isCurrentUser
                        ? 'bg-cyan-500/10 font-semibold'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-900/40'
                    }
                  >
                    <td className="py-3 px-4 font-mono tabular-nums">#{row.rank}</td>
                    <td className="py-3 px-4">{row.studentName}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{row.academicYearName}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{row.completedChallenges}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{row.accuracyPct}%</td>
                    <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-cyan-600 dark:text-cyan-400">
                      {row.totalPoints.toLocaleString()}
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
