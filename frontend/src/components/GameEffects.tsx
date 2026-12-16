import { useEffect, useState } from 'react';
import { Check, Volume2, VolumeX, X } from 'lucide-react';
import { formatChallengeAnswerForDisplay } from '../shared/physicsRules';
import type { ChallengeAnswerFeedback, ChallengeResultSummary } from '../shared/types';

type BurstKind = 'correct' | 'wrong' | 'victory';
type SoundKind = BurstKind;

let gameAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined' || !window.AudioContext) return null;
  gameAudioContext ??= new window.AudioContext();
  return gameAudioContext;
}

function isGameSoundEnabled(): boolean {
  try {
    return localStorage.getItem('physics_arena_game_sound') === 'on';
  } catch {
    return false;
  }
}

function setGameSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem('physics_arena_game_sound', enabled ? 'on' : 'off');
  } catch {
    return;
  }
}

export function playGameSound(kind: SoundKind): void {
  if (!isGameSoundEnabled() || document.visibilityState === 'hidden') return;
  const context = getAudioContext();
  if (!context) return;
  if (context.state === 'suspended') void context.resume();

  const notes =
    kind === 'wrong' ? [196, 146] : kind === 'victory' ? [523, 659, 784, 1047] : [659, 880];
  const now = context.currentTime;
  notes.forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = now + index * (kind === 'victory' ? 0.13 : 0.09);
    oscillator.type = kind === 'wrong' ? 'triangle' : 'sine';
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.12, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.19);
  });
}

export function GameSoundToggle() {
  const [enabled, setEnabled] = useState(isGameSoundEnabled);

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    setGameSoundEnabled(next);
    if (next) {
      const context = getAudioContext();
      if (context?.state === 'suspended') void context.resume();
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={enabled}
      aria-label={enabled ? 'Mute game sounds' : 'Enable game sounds'}
      className="arena-sound-toggle"
    >
      {enabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
      <span>{enabled ? 'Sound on' : 'Sound off'}</span>
    </button>
  );
}

function ParticleBurst({ kind, animate }: { kind: BurstKind; animate: boolean }) {
  useEffect(() => {
    if (!animate) return;
    const canvas = document.querySelector<HTMLCanvasElement>(`[data-burst="${kind}"]`);
    const context = canvas?.getContext('2d');
    if (!canvas || !context || document.hidden) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(bounds.width * pixelRatio));
      canvas.height = Math.max(1, Math.round(bounds.height * pixelRatio));
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const bounds = canvas.getBoundingClientRect();
    const palette =
      kind === 'wrong'
        ? ['#fb334f', '#ff6947', '#ff9c6e']
        : kind === 'victory'
        ? ['#facc15', '#4ade80', '#a3e635', '#67e8f9']
        : ['#4ade80', '#a3e635', '#bbf7d0', '#facc15'];
    const particles = Array.from({ length: kind === 'victory' ? 68 : 40 }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.8 + Math.random() * (kind === 'victory' ? 3.2 : 2.8);
      return {
        x: bounds.width / 2,
        y: bounds.height / 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (kind === 'victory' ? 0.7 : 0),
        size: 1.5 + Math.random() * 3.5,
        color: palette[Math.floor(Math.random() * palette.length)],
        life: 0.7 + Math.random() * 0.3,
      };
    });

    let frame = 0;
    let animationId = 0;
    const startedAt = performance.now();
    const draw = (timestamp: number) => {
      const elapsed = timestamp - startedAt;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      context.clearRect(0, 0, width, height);
      const waveProgress = Math.min(1, elapsed / 560);
      context.beginPath();
      context.arc(width / 2, height / 2, 8 + waveProgress * Math.max(width, height) * 0.36, 0, Math.PI * 2);
      context.strokeStyle =
        kind === 'wrong'
          ? `rgba(248, 70, 82, ${Math.max(0, 0.72 - waveProgress)})`
          : `rgba(74, 222, 128, ${Math.max(0, 0.62 - waveProgress)})`;
      context.lineWidth = 2.5;
      context.stroke();

      particles.forEach((particle) => {
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.vy += kind === 'victory' ? 0.018 : 0.025;
        particle.vx *= 0.986;
        particle.vy *= 0.986;
        particle.life -= 0.009;
        if (particle.life <= 0) return;
        context.globalAlpha = Math.min(1, particle.life);
        context.shadowBlur = 12;
        context.shadowColor = particle.color;
        context.fillStyle = particle.color;
        context.beginPath();
        context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        context.fill();
      });
      context.globalAlpha = 1;
      context.shadowBlur = 0;

      if (elapsed < 1050 && frame < 80) {
        frame += 1;
        animationId = requestAnimationFrame(draw);
      } else {
        context.clearRect(0, 0, width, height);
      }
    };
    animationId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', resize);
    };
  }, [kind, animate]);

  return animate
    ? <canvas data-burst={kind} aria-hidden="true" className="arena-particle-canvas" />
    : null;
}

export function PointsEarnedAnimation({
  points,
  animate = true,
}: {
  points: number;
  animate?: boolean;
}) {
  return (
    <span key={points} className={`arena-points-earned ${animate ? '' : 'arena-animation-static'}`}>
      +{points} POINTS
    </span>
  );
}

export function CorrectAnswerAnimation({
  feedback,
  animate = true,
}: {
  feedback: ChallengeAnswerFeedback;
  animate?: boolean;
}) {
  return (
    <div role="status" className={`arena-feedback-panel arena-feedback-correct ${animate ? '' : 'arena-animation-static'}`}>
      <ParticleBurst kind="correct" animate={animate} />
      <span className="arena-feedback-icon"><Check className="w-5 h-5" /></span>
      <div className="min-w-0">
        <div className="arena-feedback-title">CORRECT ANSWER!</div>
        <div className="arena-feedback-detail">Your answer is right.</div>
      </div>
      <PointsEarnedAnimation points={feedback.pointsEarned} animate={animate} />
    </div>
  );
}

export function WrongAnswerAnimation({
  feedback,
  animate = true,
  showCorrectAnswer = true,
}: {
  feedback: ChallengeAnswerFeedback;
  animate?: boolean;
  showCorrectAnswer?: boolean;
}) {
  return (
    <div role="status" className={`arena-feedback-panel arena-feedback-wrong ${animate ? '' : 'arena-animation-static'}`}>
      <ParticleBurst kind="wrong" animate={animate} />
      <span className="arena-feedback-icon"><X className="w-5 h-5" /></span>
      <div className="min-w-0 flex-1">
        <div className="arena-feedback-title">WRONG ANSWER!</div>
        {showCorrectAnswer && (
          <div className="arena-feedback-detail">
            Correct answer:{' '}
            <strong>
              {formatChallengeAnswerForDisplay(feedback.category, feedback.correctAnswer)}
            </strong>
          </div>
        )}
        {feedback.explanation && <p className="arena-feedback-explanation">{feedback.explanation}</p>}
      </div>
      <PointsEarnedAnimation points={feedback.pointsEarned} animate={animate} />
    </div>
  );
}

export function TimerWarningAnimation({ expired = false }: { expired?: boolean }) {
  return (
    <span className={`arena-timer-warning ${expired ? 'arena-timer-expired' : ''}`}>
      {expired ? 'TIME EXPIRED' : 'HURRY'}
    </span>
  );
}

export function ChallengeVictoryAnimation({
  result,
  onViewResults,
  onPlayAgain,
  onBackToDashboard,
  animate = true,
}: {
  result: ChallengeResultSummary;
  onViewResults: () => void;
  onPlayAgain: () => void;
  onBackToDashboard: () => void;
  animate?: boolean;
}) {
  return (
    <section className="arena-victory-screen">
      <ParticleBurst kind="victory" animate={animate} />
      <div className="arena-victory-content">
        <div className="arena-victory-trophy" aria-hidden="true">🏆</div>
        <div className="arena-victory-kicker">MISSION COMPLETE · {result.accuracyPct}% ACCURACY</div>
        <h1 className="arena-victory-heading">CHALLENGE COMPLETED!</h1>
        <p className="arena-victory-subtitle">
          {result.correctCount === result.questionCount
            ? 'A flawless run. Your physics mastery is shining.'
            : 'Every challenge is another step toward mastery.'}
        </p>

        <div className="arena-victory-stats">
          <div><strong>{result.academicMarks}/{result.maxAcademicMarks}</strong><span>Final score</span></div>
          <div><strong>{result.correctCount}</strong><span>Correct</span></div>
          <div><strong>{result.wrongCount}</strong><span>Wrong</span></div>
          <div><strong>{result.unansweredCount}</strong><span>Unanswered</span></div>
          <div><strong>+{result.pointsAwarded}</strong><span>Points earned</span></div>
        </div>
        {result.dailyBonusPoints > 0 && (
          <div className="arena-victory-bonus">Includes +{result.dailyBonusPoints} daily bonus points</div>
        )}
        {result.syncStatus === 'pending_sync' && (
          <div className="arena-victory-pending" role="status">
            Saved offline. Points and leaderboard status will sync when you reconnect.
          </div>
        )}

        <div className="arena-victory-actions">
          <button type="button" className="arena-button-primary" onClick={onViewResults}>View Results</button>
          <button type="button" className="arena-button-secondary" onClick={onPlayAgain}>Play Again</button>
          <button type="button" className="arena-button-secondary" onClick={onBackToDashboard}>
            Back to Dashboard
          </button>
        </div>
      </div>
    </section>
  );
}
