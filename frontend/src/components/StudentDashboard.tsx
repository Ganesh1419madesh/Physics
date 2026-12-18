import { useState } from 'react';
import {
  Atom,
  Award,
  BookOpen,
  Calculator,
  CheckCircle2,
  Compass,
  Download,
  Flame,
  FunctionSquare,
  GitCompareArrows,
  HelpCircle,
  Moon,
  Play,
  RefreshCw,
  Sun,
  Sparkles,
  Trophy,
  Video,
  Megaphone,
} from 'lucide-react';
import { MathText } from './MathText';
import { GameFeedbackSettings } from './GameEffects';
import type { AppSection } from './TopNav';
import type { OfflineLearningPack } from '../shared/offlineSync';
import type {
  AcademicYear,
  ChallengeCategory,
  PhysicsUnit,
  StudentDashboardData,
} from '../shared/types';
import { CHALLENGE_CATEGORY_LABELS } from '../shared/physicsRules';

interface StudentDashboardProps {
  data: StudentDashboardData;
  years: AcademicYear[];
  units: PhysicsUnit[];
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onSelectCategory: (category: ChallengeCategory) => void;
  onStartDaily: (dailyType: 'question' | 'equation' | 'numerical' | 'five_quiz') => void;
  onOpenSimulation: (simId?: string) => void;
  onNavigate: (section: AppSection) => void;
  offlinePack?: OfflineLearningPack | null;
  pendingSyncCount?: number;
  offlineBusy?: boolean;
  isOnline?: boolean;
  onDownloadOfflinePack?: () => void;
  onSyncOfflineNow?: () => void;
}

const CHALLENGE_CARDS: Array<{
  category: ChallengeCategory;
  kicker: string;
  description: string;
  icon: typeof Atom;
}> = [
  {
    category: 'physics_quiz',
    kicker: '4-Option Conceptual Arena',
    description: 'Timed multiple-choice questions with randomized order and step-by-step solutions.',
    icon: HelpCircle,
  },
  {
    category: 'equation_challenge',
    kicker: 'Symbolic & Formula Mastery',
    description: 'Identify laws, rearrange variables, and solve symbolic KaTeX physics expressions.',
    icon: FunctionSquare,
  },
  {
    category: 'numerical_challenge',
    kicker: 'Tolerance & SI Unit Solver',
    description: 'Solve quantitative problems with scientific notation, unit selection, and calculator.',
    icon: Calculator,
  },
  {
    category: 'true_false',
    kicker: 'Rapid Concept Verification',
    description: 'Evaluate fundamental physical statements under countdown with instant theory review.',
    icon: CheckCircle2,
  },
  {
    category: 'match_formula',
    kicker: 'Drag-and-Drop Pairing',
    description: 'Connect physics formulas with their physical definitions via drag or tap matching.',
    icon: GitCompareArrows,
  },
  {
    category: 'abbreviation',
    kicker: 'Scientific Nomenclature',
    description: 'Master SI, LASER, LED, EMF, CRO, NMR, and essential physics laboratory acronyms.',
    icon: BookOpen,
  },
];

export function StudentDashboard({
  data,
  years,
  units,
  theme,
  onToggleTheme,
  onSelectCategory,
  onStartDaily,
  onOpenSimulation,
  onNavigate,
  offlinePack,
  pendingSyncCount = 0,
  offlineBusy = false,
  isOnline = true,
  onDownloadOfflinePack,
  onSyncOfflineNow,
}: StudentDashboardProps) {
  const [lbTab, setLbTab] = useState<'weekly' | 'monthly'>('weekly');
  const [selectedUnitId, setSelectedUnitId] = useState<number | null>(null);
  const [activeVideoUrl, setActiveVideoUrl] = useState<string | null>(null);

  const studentUnits = units.filter((u) => u.academicYearId === data.profile.academicYearId);
  const activeUnit =
    studentUnits.find((u) => u.id === selectedUnitId) ?? studentUnits[0] ?? units[0];
  const studyMaterials =
    data.studyMaterials?.length ? data.studyMaterials : offlinePack?.studyMaterials ?? [];
  const leaderboardRows = lbTab === 'weekly' ? data.weeklyLeaderboard : data.monthlyLeaderboard;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-8">
      {/* Workspace Profile & Theme Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-4">
          <img
            src="/src/assets/images/badge_arena_crest_1797261443298.jpg"
            alt="Department of Physics Arena Crest"
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
          />
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {data.profile.userCode} · Reg {data.profile.registerNumber} · {data.profile.academicYearName}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {data.profile.name}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] hover:border-cyan-500/50 transition-colors whitespace-nowrap"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-cyan-400" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-blue-600" />
            )}
            <span>{theme === 'dark' ? 'Light Theme' : 'Dark Theme'}</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectCategory('physics_quiz')}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            New Challenge
          </button>
        </div>
      </div>

      <GameFeedbackSettings />

      {/* Primary KPI Strip */}
      <section aria-label="Performance Metrics" className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { label: 'Total Points', value: data.profile.totalPoints.toLocaleString(), accent: 'text-cyan-600 dark:text-cyan-400' },
          { label: 'Today Points', value: `+${data.profile.todayPoints}`, accent: 'text-blue-600 dark:text-blue-400' },
          { label: 'Weekly Points', value: data.profile.weeklyPoints.toLocaleString(), accent: '' },
          { label: 'Monthly Points', value: data.profile.monthlyPoints.toLocaleString(), accent: '' },
          { label: 'Completed', value: String(data.profile.completedChallenges), accent: '' },
          { label: 'Accuracy', value: `${data.profile.accuracyPct}%`, accent: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'Rank / Streak', value: `#${data.profile.leaderboardRank} · ${data.profile.currentStreak}d`, accent: 'text-violet-600 dark:text-violet-400' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-4"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</div>
            <div className={`font-mono text-xl font-bold tabular-nums mt-1 ${stat.accent}`}>
              {stat.value}
            </div>
          </div>
        ))}
      </section>

      {/* Main 6 Challenge Modes */}
      <section aria-labelledby="challenges-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 id="challenges-heading" className="font-display text-xl sm:text-2xl font-bold">
              Challenge Arena
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Select a challenge mode to configure academic year, Physics unit, difficulty, and timer.
            </p>
          </div>
          <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
            Scoring: +50 Correct · +10 Attempt · 0 Unanswered
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {CHALLENGE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.category}
                className="arena-challenge-card group rounded-2xl p-5 flex flex-col justify-between transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-cyan-600 dark:text-cyan-400">
                      {card.kicker}
                    </span>
                    <Icon className="w-5 h-5 text-blue-500 dark:text-cyan-400 shrink-0" />
                  </div>
                  <h3 className="font-display text-lg font-bold">
                    {CHALLENGE_CATEGORY_LABELS[card.category]}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {card.description}
                  </p>
                </div>

                <div className="pt-5">
                  <button
                    type="button"
                    onClick={() => onSelectCategory(card.category)}
                    className="arena-button-primary w-full py-2.5 px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    Configure {CHALLENGE_CATEGORY_LABELS[card.category]}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Daily Engagement Hub: Daily Challenges + Equation of the Day + Animation of the Day */}
      <section aria-labelledby="daily-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 id="daily-heading" className="font-display text-xl font-bold">
                Daily Engagement Challenges
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Asia/Kolkata Schedule · {data.daily.kolkataDate} · Current Streak {data.profile.currentStreak} days
              </p>
            </div>
            <Flame className="w-5 h-5 text-amber-500 shrink-0" />
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.daily.items.map((item) => (
              <div key={item.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-semibold text-sm">{item.title}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Bonus +{item.rewardBonus} pts · {item.completedToday ? 'Completed Today' : 'Available'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={item.completedToday}
                  onClick={() => onStartDaily(item.dailyType)}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    item.completedToday
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 cursor-default'
                      : 'bg-blue-600 hover:bg-blue-500 text-white'
                  }`}
                >
                  {item.completedToday ? 'Reward Claimed' : 'Attempt Now'}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Equation of the Day */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 space-y-3">
            <div className="text-xs font-medium text-violet-600 dark:text-violet-400">
              Equation of the Day · {data.daily.equationOfTheDay.unitName}
            </div>
            <div className="font-display text-lg font-bold">{data.daily.equationOfTheDay.title}</div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#060B18] border border-slate-200 dark:border-slate-800 text-center overflow-x-auto">
              <MathText latex={data.daily.equationOfTheDay.formulaLatex} block />
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {data.daily.equationOfTheDay.meaning}
            </p>
          </div>

          {/* Animation of the Day */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-900 overflow-hidden relative flex-1 min-h-[180px] flex flex-col justify-end p-6">
            <img
              src="/src/assets/images/sim_mechanics_banner_1797261441014.jpg"
              alt="Physics Simulation Apparatus"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#060B18] via-[#060B18]/75 to-[#060B18]/25" />
            <div className="relative z-10 space-y-2 text-white">
              <div className="text-xs font-medium text-cyan-300">Physics Animation of the Day</div>
              <div className="font-display text-lg font-bold">{data.daily.animationOfTheDay.title}</div>
              <p className="text-xs text-slate-300">{data.daily.animationOfTheDay.subtitle}</p>
              <button
                type="button"
                onClick={() => onOpenSimulation(data.daily.animationOfTheDay.simId)}
                className="inline-flex items-center gap-2 mt-1 px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold transition-colors"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Launch Interactive Simulation</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Syllabus Units & Learning Materials + Recent Challenges & Leaderboards */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Curriculum Units */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold">Academic Syllabus & Unit Notes</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {years.find((y) => y.id === data.profile.academicYearId)?.name ?? 'UG Physics'} · 5 Department Units
                {offlinePack ? ` · Offline Pack (${offlinePack.questions.length} Qs saved)` : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {pendingSyncCount > 0 && onSyncOfflineNow && (
                <button
                  type="button"
                  disabled={!isOnline || offlineBusy}
                  onClick={onSyncOfflineNow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${offlineBusy ? 'animate-spin' : ''}`} />
                  <span>Sync {pendingSyncCount} Offline</span>
                </button>
              )}
              {onDownloadOfflinePack && (
                <button
                  type="button"
                  disabled={!isOnline || offlineBusy}
                  onClick={onDownloadOfflinePack}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-cyan-500/60 disabled:opacity-50 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                  <span>{offlinePack ? 'Update Offline Pack' : 'Save for Offline'}</span>
                </button>
              )}
            </div>
          </div>

          <section className="space-y-3 rounded-xl border border-cyan-500/20 bg-cyan-500/[0.03] p-4">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-cyan-500" />
              <h3 className="font-display text-base font-bold">Approved Topic Materials</h3>
            </div>
            {studyMaterials.filter((material) => material.academicYearId === data.profile.academicYearId).length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 dark:border-slate-700">
                No approved topic materials are available for this academic year yet.
              </p>
            ) : (
              studyMaterials
                .filter((material) => material.academicYearId === data.profile.academicYearId)
                .map((material) => (
                  <article key={material.id} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#060B18]">
                    <div className="font-semibold text-sm">{material.topic}: {material.title}</div>
                    <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {material.unitName ? `${material.unitName} · ` : ''}
                      {material.semester ? `${material.semester} · ` : ''}
                      {material.sourceFilename}
                    </div>
                    {material.summary && <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">{material.summary}</p>}
                    <pre className="mt-3 whitespace-pre-wrap break-words text-xs leading-relaxed">{material.content}</pre>
                  </article>
                ))
            )}
          </section>

          <div className="flex flex-wrap gap-1.5">
            {studentUnits.map((u) => {
              const active = activeUnit?.id === u.id;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setSelectedUnitId(u.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Unit {u.unitNumber}
                </button>
              );
            })}
          </div>

          {activeUnit && (
            <div className="space-y-4 pt-2">
              <div>
                <h3 className="font-display text-lg font-bold">
                  Unit {activeUnit.unitNumber}: {activeUnit.name}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{activeUnit.description}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                  Syllabus Topics: {activeUnit.syllabus}
                </p>
              </div>

              {activeUnit.learningMaterials.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {activeUnit.learningMaterials.map((mat, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-[#060B18] border border-slate-200 dark:border-slate-800 space-y-2"
                    >
                      <div className="text-xs font-medium text-cyan-600 dark:text-cyan-400">
                        {mat.type === 'formula_sheet' ? 'Formula Digest' : 'Study Notes'} · {mat.title}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">{mat.summary}</p>
                      <div className="text-sm overflow-x-auto pt-1">
                        {mat.type === 'formula_sheet' ? (
                          <MathText latex={mat.content} />
                        ) : (
                          <MathText text={mat.content} className={mat.type === 'notes' ? 'whitespace-pre-line' : ''} />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {data.aiRecommendations
                ?.filter((recommendation) => recommendation.unitId === activeUnit.id)
                .map((recommendation) => (
                  <article
                    key={recommendation.id}
                    className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-4"
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                      <Sparkles className="h-4 w-4" />
                      Instructor-approved AI revision plan
                    </div>
                    <h4 className="mt-2 text-sm font-bold">{recommendation.focus}</h4>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{recommendation.reason}</p>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
                      {recommendation.activities.map((activity) => (
                        <li key={activity}>{activity}</li>
                      ))}
                    </ul>
                  </article>
                ))}
            </div>
          )}
        </div>

        {/* Leaderboard Preview */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              <h2 className="font-display text-xl font-bold">Leaderboard</h2>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setLbTab('weekly')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                  lbTab === 'weekly'
                    ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white'
                    : 'text-slate-500'
                }`}
              >
                Weekly
              </button>
              <button
                type="button"
                onClick={() => setLbTab('monthly')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                  lbTab === 'monthly'
                    ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white'
                    : 'text-slate-500'
                }`}
              >
                Monthly
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {leaderboardRows.map((entry) => (
              <div
                key={entry.userId}
                className={`py-3 flex items-center justify-between gap-3 ${
                  entry.isCurrentUser ? 'text-cyan-600 dark:text-cyan-400 font-semibold' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-sm w-6 text-slate-500 tabular-nums">#{entry.rank}</span>
                  <div className="min-w-0">
                    <div className="text-sm truncate">{entry.studentName}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {entry.academicYearName} · {entry.completedChallenges} challenges
                    </div>
                  </div>
                </div>
                <div className="font-mono text-sm font-bold tabular-nums shrink-0">
                  {entry.totalPoints.toLocaleString()} pts
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('leaderboards')}
            className="w-full py-2 text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline"
          >
            View Full College, Year & Unit Leaderboards
          </button>
        </div>
      </section>

      {/* Recently Attempted Challenges, Achievements, Videos & Announcements */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">Recently Attempted Challenges</h2>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
            >
              Detailed Reports
            </button>
          </div>
          {data.recentChallenges.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No challenges attempted yet. Launch your first challenge above to start earning points.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.recentChallenges.map((c) => (
                <div key={c.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">
                      {CHALLENGE_CATEGORY_LABELS[c.category]} · {c.unitName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {c.difficulty} · Marks {c.academicMarks}/{c.maxAcademicMarks} ({c.accuracyPct}%)
                    </div>
                  </div>
                  <div className="font-mono text-sm font-bold text-cyan-600 dark:text-cyan-400 tabular-nums shrink-0">
                    +{c.pointsAwarded} pts
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-cyan-500" />
            <h2 className="font-display text-lg font-bold">Achievements & Milestones</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {data.achievements.map((a) => (
              <div
                key={a.id}
                className={`p-3.5 rounded-xl border ${
                  a.unlocked
                    ? 'border-cyan-500/40 bg-cyan-500/5'
                    : 'border-slate-200 dark:border-slate-800 opacity-60'
                }`}
              >
                <div className="text-xs font-semibold text-cyan-600 dark:text-cyan-400">
                  {a.unlocked ? 'Unlocked' : 'Locked'}
                </div>
                <div className="text-sm font-bold mt-0.5">{a.title}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{a.description}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Learning Videos & Announcements */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Video className="w-5 h-5 text-blue-500" />
            <h2 className="font-display text-lg font-bold">Department Learning Videos</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {data.videos.map((v) => (
              <div
                key={v.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060B18] flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="text-xs text-cyan-600 dark:text-cyan-400">
                    {v.topicTag} · {v.durationLabel}
                  </div>
                  <div className="font-semibold text-sm mt-1">{v.title}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{v.description}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveVideoUrl(v.videoUrl)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Watch Lecture</span>
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-violet-500" />
            <h2 className="font-display text-lg font-bold">Department Announcements</h2>
          </div>
          <div className="space-y-3">
            {data.announcements.map((ann) => (
              <div
                key={ann.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060B18] space-y-1"
              >
                <div className="text-xs font-medium text-cyan-600 dark:text-cyan-400">
                  {ann.priority === 'important' ? 'Priority Notice' : 'Department Update'} · {ann.targetYearName}
                </div>
                <div className="font-semibold text-sm">{ann.title}</div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{ann.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {activeVideoUrl && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-3xl rounded-2xl bg-slate-900 border border-slate-700 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
              <span className="text-sm font-semibold text-white">Physics Department Lecture Video</span>
              <button
                type="button"
                onClick={() => setActiveVideoUrl(null)}
                className="px-3 py-1 rounded-lg bg-slate-800 text-xs text-slate-200 hover:bg-slate-700"
              >
                Close
              </button>
            </div>
            <div className="aspect-video bg-black">
              <iframe
                src={activeVideoUrl}
                title="Physics Lecture Video"
                className="w-full h-full"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
