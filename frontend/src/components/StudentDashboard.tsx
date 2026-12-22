import { useMemo, useState } from 'react';
import {
  Activity,
  Atom,
  Award,
  BellRing,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Flame,
  FunctionSquare,
  Gauge,
  Gamepad2,
  GraduationCap,
  Layers3,
  Play,
  Settings,
  ShieldCheck,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { MathText } from './MathText';
import { GameFeedbackSettings } from './GameEffects';
import type { AppSection } from './TopNav';
import type { OfflineLearningPack } from '../shared/offlineSync';
import type {
  ChallengeCategory,
  StudentDashboardData,
  AcademicYear,
  PhysicsUnit,
} from '../shared/types';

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

const ARENAS: Array<{
  title: string;
  subtitle: string;
  category: ChallengeCategory;
  icon: typeof Atom;
  accent: 'violet' | 'cyan' | 'amber';
}> = [
  { title: 'Quiz Battle', subtitle: 'Fast concept combat', category: 'physics_quiz', icon: Gamepad2, accent: 'violet' },
  { title: 'Formula Quest', subtitle: 'Master laws & symbols', category: 'equation_challenge', icon: FunctionSquare, accent: 'cyan' },
  { title: 'Time Attack', subtitle: 'Beat the countdown', category: 'numerical_challenge', icon: Gauge, accent: 'amber' },
  { title: 'Daily Challenge', subtitle: 'Complete today\'s mission', category: 'physics_quiz', icon: Target, accent: 'violet' },
];

export function StudentDashboard({
  data,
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
  const [revisionFilter, setRevisionFilter] = useState<'all' | '2_mark' | '5_mark'>('all');
  const [revealedAnswers, setRevealedAnswers] = useState<Set<number>>(new Set());

  const level = Math.max(1, Math.floor(data.profile.totalPoints / 500) + 1);
  const xpInLevel = data.profile.totalPoints % 500;
  const xpPercent = Math.min(100, Math.round((xpInLevel / 500) * 100));
  const studentUnits = units.filter((unit) => unit.academicYearId === data.profile.academicYearId);
  const studyMaterials = data.studyMaterials?.length
    ? data.studyMaterials
    : offlinePack?.studyMaterials ?? [];
  const leaderboardRows = lbTab === 'weekly' ? data.weeklyLeaderboard : data.monthlyLeaderboard;
  const revisionCards = useMemo(
    () => data.railQuestions?.filter((card) => revisionFilter === 'all' || card.subtype === revisionFilter) ?? [],
    [data.railQuestions, revisionFilter]
  );

  const missionItems = data.daily.items.slice(0, 3);
  const completedMissionCount = missionItems.filter((item) => item.completedToday).length;
  const missionPercent = missionItems.length
    ? Math.round((completedMissionCount / missionItems.length) * 100)
    : 0;

  const stats = [
    { label: 'Total XP', value: data.profile.totalPoints.toLocaleString(), icon: Zap, accent: 'text-violet-400', glow: 'violet' },
    { label: 'Quizzes completed', value: String(data.profile.completedChallenges), icon: CheckCircle2, accent: 'text-cyan-400', glow: 'cyan' },
    { label: 'Accuracy', value: `${data.profile.accuracyPct}%`, icon: Target, accent: 'text-emerald-400', glow: 'green' },
    { label: 'Current rank', value: `#${data.profile.leaderboardRank}`, icon: Trophy, accent: 'text-amber-300', glow: 'amber' },
    { label: 'Activity streak', value: `${data.profile.currentStreak} days`, icon: Flame, accent: 'text-orange-300', glow: 'amber' },
  ];

  return (
    <div className="esports-dashboard min-h-screen bg-[#08080D] pb-24 text-white lg:pb-10">
      <main className="mx-auto max-w-[1380px] px-4 py-6 sm:px-6 lg:px-8">
        <section className="mb-6 grid items-stretch gap-4 xl:grid-cols-[minmax(0,1fr)_360px]" aria-label="Welcome">
          <div className="welcome-panel relative overflow-hidden rounded-[24px] border border-violet-500/20 bg-[#171421] p-5 sm:p-7">
            <div className="absolute -right-16 -top-24 h-64 w-64 rounded-full bg-violet-600/10 blur-3xl" />
            <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
              <div>
                <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-cyan-300">
                  <Activity className="h-4 w-4" />
                  Player online
                </div>
                <h1 className="font-display text-2xl font-black sm:text-4xl">
                  Welcome back, <span className="text-violet-400">{data.profile.name}</span>
                </h1>
                <p className="mt-2 text-sm text-[#A99ABF]">
                  {data.profile.academicYearName} · Level {level} Physics Challenger
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectCategory('physics_quiz')}
                className="arena-button-primary inline-flex h-12 items-center justify-center gap-2 rounded-xl px-5 text-sm font-black"
              >
                <Gamepad2 className="h-4 w-4" />
                Quick battle
              </button>
            </div>
          </div>

          <div className="rounded-[24px] border border-white/[0.07] bg-[#171421] p-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-[#A99ABF]">Player level</div>
                <div className="mt-1 font-display text-3xl font-black">LVL {level}</div>
              </div>
              <div className="grid h-14 w-14 place-items-center rounded-2xl border border-violet-400/30 bg-violet-500/10">
                <ShieldCheck className="h-7 w-7 text-violet-400" />
              </div>
            </div>
            <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-white/[0.07]">
              <div className="xp-bar h-full rounded-full bg-gradient-to-r from-violet-600 to-cyan-400" style={{ width: `${xpPercent}%` }} />
            </div>
            <div className="mt-2 flex justify-between font-mono text-[10px] text-[#A99ABF]">
              <span>{xpInLevel} XP</span>
              <span>500 XP</span>
            </div>
          </div>
        </section>

        <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Student statistics">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <article key={stat.label} className="stat-card rounded-[20px] border border-white/[0.07] bg-[#171421] p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#A99ABF] sm:text-xs">{stat.label}</div>
                    <div className={`mt-2 font-mono text-xl font-black sm:text-3xl ${stat.accent}`}>{stat.value}</div>
                  </div>
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/[0.07] bg-white/[0.03]">
                    <Icon className={`h-4 w-4 ${stat.accent}`} />
                  </div>
                </div>
              </article>
            );
          })}
        </section>

        <section className="mb-6" aria-labelledby="arena-heading">
          <div className="mb-3 flex items-end justify-between">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-violet-400">Choose your mode</div>
              <h2 id="arena-heading" className="mt-1 font-display text-xl font-black sm:text-2xl">Gaming Arena</h2>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {ARENAS.map((arena) => {
              const Icon = arena.icon;
              const challengeStreak = data.categoryStreaks?.find((item) => item.category === arena.category);
              const accentClass =
                arena.accent === 'cyan'
                  ? 'text-cyan-300 border-cyan-400/20 from-cyan-500/10'
                  : arena.accent === 'amber'
                  ? 'text-amber-300 border-amber-400/20 from-amber-500/10'
                  : 'text-violet-300 border-violet-400/20 from-violet-500/10';
              return (
                <button
                  key={arena.title}
                  type="button"
                  onClick={() => {
                    if (arena.title === 'Daily Challenge' && data.daily.items[0]) {
                      onStartDaily(data.daily.items[0].dailyType);
                    } else {
                      onSelectCategory(arena.category);
                    }
                  }}
                  className={`arena-card group min-h-36 rounded-[20px] border bg-gradient-to-br ${accentClass} to-[#171421] p-5 text-left transition duration-300 hover:-translate-y-1`}
                >
                  <div className="flex items-start justify-between">
                    <div className="grid h-11 w-11 place-items-center rounded-[14px] border border-white/[0.08] bg-[#08080D]/50">
                      <Icon className={`h-5 w-5 ${accentClass.split(' ')[0]}`} />
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#A99ABF] transition group-hover:translate-x-1 group-hover:text-white" />
                  </div>
                  <div className="mt-5 font-display text-base font-black">{arena.title}</div>
                  <div className="mt-1 text-xs text-[#A99ABF]">{arena.subtitle}</div>
                  <div className="mt-3 flex items-center gap-1.5 text-xs font-bold text-orange-300">
                    <Flame className="h-3.5 w-3.5" />
                    <span>{challengeStreak?.currentStreak ?? 0} answer streak</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="mb-6 grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,.55fr)]">
          <div id="daily-missions" className="rounded-[22px] border border-white/[0.07] bg-[#171421] p-5 sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <div className="text-xs text-[#A99ABF]">Daily mission</div>
                <h2 className="mt-1 font-display text-xl font-black">Complete today&apos;s training</h2>
              </div>
              <div className="grid h-11 w-11 place-items-center rounded-full border border-amber-400/20 bg-amber-400/10">
                <Flame className="h-5 w-5 text-amber-300" />
              </div>
            </div>
            {missionItems.length ? (
              <div className="space-y-3">
                {missionItems.map((mission) => (
                  <button
                    key={mission.id}
                    type="button"
                    onClick={() => onStartDaily(mission.dailyType)}
                    disabled={mission.completedToday}
                    className="flex w-full items-center gap-3 rounded-[14px] border border-white/[0.06] bg-white/[0.025] p-3 text-left disabled:opacity-60"
                  >
                    <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${mission.completedToday ? 'bg-emerald-500/15 text-emerald-400' : 'bg-violet-500/15 text-violet-400'}`}>
                      {mission.completedToday ? <CheckCircle2 className="h-4 w-4" /> : <Zap className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold">{mission.title}</div>
                      <div className="mt-1 text-[11px] text-[#A99ABF]">+{mission.rewardBonus} XP reward</div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#A99ABF]" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-white/[0.08] py-8 text-center text-sm text-[#A99ABF]">
                No missions available today.
              </div>
            )}
            {missionItems.length > 0 && (
              <div className="mt-5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#A99ABF]">Mission progress</span>
                  <span className="font-mono text-cyan-300">{completedMissionCount}/{missionItems.length}</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.07]">
                  <div className="h-full rounded-full bg-gradient-to-r from-violet-600 to-cyan-400 transition-all" style={{ width: `${missionPercent}%` }} />
                </div>
              </div>
            )}
          </div>

          <div className="relative overflow-hidden rounded-[22px] border border-cyan-400/15 bg-[#171421] p-5">
            <div className="absolute right-0 top-0 h-32 w-32 rounded-full bg-cyan-400/[0.07] blur-2xl" />
            <div className="relative">
              <div className="flex items-center gap-2 text-xs font-bold text-cyan-300">
                <Atom className="h-4 w-4" />
                Continue learning
              </div>
              <h2 className="mt-3 font-display text-lg font-black">{data.daily.equationOfTheDay.title}</h2>
              <div className="mt-5 rounded-xl border border-white/[0.06] bg-[#08080D]/60 p-4">
                <MathText latex={data.daily.equationOfTheDay.formulaLatex} block className="text-center text-white" />
              </div>
              <p className="mt-4 min-h-10 text-xs leading-relaxed text-[#A99ABF]">{data.daily.equationOfTheDay.meaning}</p>
              <button type="button" onClick={() => onOpenSimulation('projectile')} className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/20 bg-cyan-400/[0.08] text-xs font-bold text-cyan-300">
                <Play className="h-4 w-4" />
                Open physics lab
              </button>
            </div>
          </div>
        </section>

        <section className="mb-6 grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(320px,.75fr)]">
          <div className="rounded-[22px] border border-white/[0.07] bg-[#171421] p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-[#A99ABF]">Performance log</div>
                <h2 className="mt-1 font-display text-xl font-black">Recent activity</h2>
              </div>
              <button type="button" onClick={() => onNavigate('reports')} className="text-xs font-bold text-violet-400">View all</button>
            </div>
            {data.recentChallenges.length ? (
              <div className="divide-y divide-white/[0.06]">
                {data.recentChallenges.slice(0, 5).map((activity) => (
                  <div key={activity.id} className="flex items-center gap-3 py-3">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-500/10 text-violet-400">
                      <Zap className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold">{activity.category.replaceAll('_', ' ')}</div>
                      <div className="mt-0.5 text-[11px] text-[#A99ABF]">{activity.academicYearName} · {activity.academicMarks}/{activity.maxAcademicMarks} marks</div>
                    </div>
                    <div className="font-mono text-sm font-black text-cyan-300">+{activity.pointsAwarded} XP</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-white/[0.08] py-10 text-center text-sm text-[#A99ABF]">
                No quizzes completed yet. Start your first battle.
              </div>
            )}
          </div>

          <div className="rounded-[22px] border border-white/[0.07] bg-[#171421] p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-[#A99ABF]">College arena</div>
                <h2 className="mt-1 font-display text-xl font-black">Top players</h2>
              </div>
              <button type="button" onClick={() => setLbTab((tab) => tab === 'weekly' ? 'monthly' : 'weekly')} className="rounded-lg border border-white/[0.08] px-3 py-1.5 text-[10px] font-bold text-[#A99ABF]">
                {lbTab}
              </button>
            </div>
            {leaderboardRows.length ? (
              <div className="space-y-2">
                {leaderboardRows.slice(0, 5).map((player) => (
                  <div key={player.userId} className="flex items-center gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2.5">
                    <div className={`grid h-8 w-8 place-items-center rounded-lg font-mono text-xs font-black ${player.rank === 1 ? 'bg-amber-400/15 text-amber-300' : 'bg-violet-500/10 text-violet-300'}`}>
                      {player.rank}
                    </div>
                    <div className="min-w-0 flex-1 truncate text-sm font-bold">{player.studentName}</div>
                    <div className="font-mono text-xs text-cyan-300">{player.totalPoints.toLocaleString()} XP</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-white/[0.08] py-8 text-center text-sm text-[#A99ABF]">
                Leaderboard standings are not available.
              </div>
            )}
          </div>
        </section>

        <section id="achievements" className="mb-6 rounded-[22px] border border-white/[0.07] bg-[#171421] p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-[#A99ABF]">Collection</div>
              <h2 className="mt-1 font-display text-xl font-black">Achievement showcase</h2>
            </div>
            <Award className="h-6 w-6 text-amber-300" />
          </div>
          {data.achievements.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {data.achievements.slice(0, 8).map((achievement) => (
                <div key={achievement.id} className={`rounded-[16px] border p-4 ${achievement.unlocked ? 'border-violet-400/30 bg-violet-500/[0.07]' : 'border-white/[0.06] bg-white/[0.02] opacity-60'}`}>
                  <div className="mb-3 flex items-center justify-between">
                    <Trophy className={`h-5 w-5 ${achievement.unlocked ? 'text-amber-300' : 'text-[#A99ABF]'}`} />
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#A99ABF]">{achievement.unlocked ? 'Unlocked' : 'Locked'}</span>
                  </div>
                  <div className="text-sm font-black">{achievement.title}</div>
                  <div className="mt-1 text-[11px] leading-relaxed text-[#A99ABF]">{achievement.description}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-white/[0.08] py-8 text-center text-sm text-[#A99ABF]">No achievements configured.</div>
          )}
        </section>

        <section className="mb-6 rounded-[22px] border border-white/[0.07] bg-[#171421] p-5 sm:p-6">
          <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <div className="text-xs text-violet-400">Admin study room</div>
              <h2 className="mt-1 font-display text-xl font-black">2 &amp; 5-mark question deck</h2>
            </div>
            <div className="flex rounded-xl border border-white/[0.07] p-1">
              {(['all', '2_mark', '5_mark'] as const).map((filter) => (
                <button key={filter} type="button" onClick={() => setRevisionFilter(filter)} className={`rounded-lg px-3 py-1.5 text-[10px] font-bold ${revisionFilter === filter ? 'bg-violet-600 text-white' : 'text-[#A99ABF]'}`}>
                  {filter === 'all' ? 'All' : filter.replace('_mark', '-mark')}
                </button>
              ))}
            </div>
          </div>
          {revisionCards.length ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {revisionCards.slice(0, 9).map((card) => {
                const revealed = revealedAnswers.has(card.id);
                return (
                  <article key={card.id} className="rounded-[16px] border border-white/[0.07] bg-[#08080D]/55 p-4">
                    <div className="flex items-center justify-between border-b border-dashed border-white/[0.08] pb-3">
                      <span className="rounded-full bg-cyan-400/[0.08] px-2.5 py-1 text-[9px] font-black text-cyan-300">{card.subtype === '2_mark' ? '2-MARK' : '5-MARK'}</span>
                      <span className="max-w-32 truncate text-[10px] text-[#A99ABF]">{card.unitName}</span>
                    </div>
                    <div className="mt-3">
                      <div className="text-[9px] font-bold uppercase tracking-wider text-[#A99ABF]">Question</div>
                      <MathText text={card.prompt} className="mt-1 block text-sm font-bold leading-relaxed" />
                    </div>
                    {revealed && (
                      <div className="mt-3 border-t border-dashed border-emerald-400/30 pt-3">
                        <div className="text-[9px] font-bold uppercase tracking-wider text-emerald-400">Answer</div>
                        <MathText text={card.correctAnswer} className="mt-1 block text-sm font-mono" />
                        {card.explanation && <p className="mt-2 text-[11px] leading-relaxed text-[#A99ABF]">{card.explanation}</p>}
                      </div>
                    )}
                    <button type="button" onClick={() => setRevealedAnswers((previous) => {
                      const next = new Set(previous);
                      if (next.has(card.id)) next.delete(card.id);
                      else next.add(card.id);
                      return next;
                    })} className="mt-4 h-9 w-full rounded-lg border border-violet-400/20 bg-violet-500/[0.08] text-[10px] font-bold text-violet-300">
                      {revealed ? 'Hide answer' : 'Reveal answer'}
                    </button>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-white/[0.08] py-10 text-center text-sm text-[#A99ABF]">
              No 2-mark or 5-mark questions have been published.
            </div>
          )}
        </section>

        <section id="sound-settings" className="grid gap-4 xl:grid-cols-[1fr_1fr]">
          <GameFeedbackSettings />
          <div className="rounded-[22px] border border-white/[0.07] bg-[#171421] p-5">
            <div className="flex items-center gap-3">
              <Settings className="h-5 w-5 text-cyan-400" />
              <div>
                <div className="text-sm font-black">Dashboard status</div>
                <div className="mt-1 text-xs text-[#A99ABF]">{isOnline ? 'Connected to the Physics Arena network' : 'Offline mode active'}</div>
              </div>
            </div>
            {pendingSyncCount > 0 && (
              <button type="button" onClick={onSyncOfflineNow} disabled={offlineBusy} className="mt-4 h-10 w-full rounded-xl border border-cyan-400/20 text-xs font-bold text-cyan-300">
                {offlineBusy ? 'Syncing...' : `Sync ${pendingSyncCount} offline result(s)`}
              </button>
            )}
            {offlinePack && (
              <button type="button" onClick={onDownloadOfflinePack} className="mt-3 h-10 w-full rounded-xl border border-violet-400/20 text-xs font-bold text-violet-300">
                Refresh offline study pack
              </button>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
