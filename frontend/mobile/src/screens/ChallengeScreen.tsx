import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type {
  ChallengeAnswerFeedback,
  ChallengeResultSummary,
  ChallengeSessionStartResponse,
} from '../../../src/shared/types';
import { formatChallengeAnswerForDisplay } from '../../../src/shared/physicsRules';
import {
  loadMobileGameFeedbackPreferences,
  playMobileGameSound,
  saveMobileGameFeedbackPreferences,
  stopMobileGameSound,
  vibrateForMobileGameFeedback,
} from '../services/gameFeedbackMobile';

interface ChallengeScreenProps {
  session: ChallengeSessionStartResponse;
  result: ChallengeResultSummary | null;
  onCheckAnswer: (answer: {
    questionId: number;
    selectedAnswer: string;
    timeSpentSeconds?: number;
  }) => Promise<ChallengeAnswerFeedback>;
  onSubmit: (
    answers: Array<{
      questionId: number;
      selectedAnswer: string;
      timeSpentSeconds: number;
    }>
  ) => Promise<void>;
  onPlayAgain: () => void;
  onDone: () => void;
}

function Burst({
  visible,
  wrong = false,
  victory = false,
  reducedMotion,
}: {
  visible: boolean;
  wrong?: boolean;
  victory?: boolean;
  reducedMotion: boolean;
}) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    progress.setValue(0);
    if (!visible || reducedMotion) return;
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: victory ? 1100 : 680,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [visible, reducedMotion, victory, progress]);

  if (!visible || reducedMotion) return null;
  const colors = wrong
    ? ['#fb334f', '#ff6947', '#fca5a5']
    : victory
    ? ['#facc15', '#4ade80', '#a3e635', '#67e8f9']
    : ['#4ade80', '#a3e635', '#bbf7d0'];

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: victory ? 26 : 18 }, (_, index) => {
        const angle = (Math.PI * 2 * index) / (victory ? 26 : 18);
        const distance = victory ? 100 : 76;
        const opacity = progress.interpolate({
          inputRange: [0, 0.12, 1],
          outputRange: [0, 1, 0],
        });
        return (
          <Animated.View
            key={index}
            style={[
              styles.spark,
              {
                backgroundColor: colors[index % colors.length],
                opacity,
                transform: [
                  { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(angle) * distance] }) },
                  { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(angle) * distance] }) },
                  { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) },
                ],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

export function ChallengeScreen({
  session,
  result,
  onCheckAnswer,
  onSubmit,
  onPlayAgain,
  onDone,
}: ChallengeScreenProps) {
  const [index, setIndex] = useState(0);
  const [selectedMap, setSelectedMap] = useState<Record<number, string>>({});
  const [feedbackMap, setFeedbackMap] = useState<Record<number, ChallengeAnswerFeedback>>({});
  const [timeSpentMap, setTimeSpentMap] = useState<Record<number, number>>({});
  const [timeLeft, setTimeLeft] = useState(session.timerSeconds);
  const [checking, setChecking] = useState(false);
  const [answerStreak, setAnswerStreak] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [checkError, setCheckError] = useState('');
  const [showResults, setShowResults] = useState(false);
  const [victoryAnimationDone, setVictoryAnimationDone] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [vibrationEnabled, setVibrationEnabled] = useState(true);
  const [masterVolume, setMasterVolume] = useState(70);
  const [soundPreferenceLoaded, setSoundPreferenceLoaded] = useState(false);
  const [audioError, setAudioError] = useState('');
  const [feedbackAnimationQuestionId, setFeedbackAnimationQuestionId] = useState<number | null>(null);
  const [feedbackOverlay, setFeedbackOverlay] = useState<{ kind: 'correct' | 'wrong'; id: number } | null>(null);
  const pendingRef = useRef(new Set<number>());
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const feedbackOverlayIdRef = useRef(0);
  const currentQuestionIdRef = useRef<number | null>(null);
  const feedbackScale = useRef(new Animated.Value(0.82)).current;
  const feedbackBorderOpacity = useRef(new Animated.Value(0)).current;
  const current = session.questions[index];
  currentQuestionIdRef.current = current?.id ?? null;

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReducedMotion);
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReducedMotion
    );
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    void loadMobileGameFeedbackPreferences()
      .then((preferences) => {
        setSoundEnabled(preferences.soundEnabled);
        setVibrationEnabled(preferences.vibrationEnabled);
        setMasterVolume(preferences.masterVolume);
      })
      .catch((error: unknown) => {
        setAudioError(error instanceof Error ? error.message : 'Unable to load feedback settings.');
      })
      .finally(() => setSoundPreferenceLoaded(true));
    return () => {
      void stopMobileGameSound().catch(() => undefined);
    };
  }, []);

  const playSound = async (kind: 'correct' | 'wrong' | 'victory') => {
    if (!soundEnabled || !soundPreferenceLoaded) return;
    try {
      await playMobileGameSound(kind);
    } catch (error) {
      setAudioError(error instanceof Error ? error.message : 'Unable to play the sound effect.');
    }
  };

  const toggleSound = async () => {
    const next = !soundEnabled;
    try {
      await saveMobileGameFeedbackPreferences({
        soundEnabled: next,
        vibrationEnabled,
        masterVolume,
      });
      setSoundEnabled(next);
      setAudioError('');
    } catch (error) {
      setAudioError(error instanceof Error ? error.message : 'Unable to update sound preferences.');
    }
  };

  const toggleVibration = async () => {
    const next = !vibrationEnabled;
    try {
      await saveMobileGameFeedbackPreferences({
        soundEnabled,
        vibrationEnabled: next,
        masterVolume,
      });
      setVibrationEnabled(next);
      setAudioError('');
    } catch (error) {
      setAudioError(error instanceof Error ? error.message : 'Unable to update vibration preferences.');
    }
  };

  useEffect(() => {
    setTimeLeft(session.timerSeconds);
    setCheckError('');
    setFeedbackAnimationQuestionId(null);
  }, [index, session.timerSeconds]);

  useEffect(() => {
    setAnswerStreak(0);
  }, [session.sessionId]);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (result || !current || feedbackMap[current.id] || checking || timeLeft <= 0) return;
    const tick = setTimeout(() => setTimeLeft((value) => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(tick);
  }, [current, checking, feedbackMap, result, timeLeft]);

  useEffect(() => {
    if (result || timeLeft !== 0 || !current || feedbackMap[current.id]) return;
    setAnswerStreak(0);
    if (index >= session.questions.length - 1) return;
    const advance = setTimeout(() => setIndex((value) => Math.min(value + 1, session.questions.length - 1)), 850);
    return () => clearTimeout(advance);
  }, [timeLeft, current, index, session.questions.length, feedbackMap, result]);

  useEffect(() => {
    const feedback = current ? feedbackMap[current.id] : undefined;
    if (!feedback || feedbackAnimationQuestionId !== current?.id || reducedMotion) {
      feedbackScale.setValue(1);
      return;
    }
    feedbackScale.setValue(0.82);
    Animated.spring(feedbackScale, {
      toValue: 1,
      friction: 4,
      tension: 90,
      useNativeDriver: true,
    }).start();
  }, [current, feedbackMap, feedbackAnimationQuestionId, reducedMotion, feedbackScale]);

  useEffect(() => {
    if (result && soundPreferenceLoaded) void playSound('victory');
  }, [result?.sessionId, soundPreferenceLoaded]);

  useEffect(() => {
    if (!feedbackOverlay) return;
    feedbackBorderOpacity.setValue(reducedMotion ? 1 : 0);
    const animation = reducedMotion
      ? null
      : Animated.sequence([
          Animated.timing(feedbackBorderOpacity, {
            toValue: 1,
            duration: 120,
            useNativeDriver: true,
          }),
          Animated.timing(feedbackBorderOpacity, {
            toValue: 0,
            duration: 780,
            useNativeDriver: true,
          }),
        ]);
    animation?.start();
    const timeout = setTimeout(() => setFeedbackOverlay(null), 900);
    return () => {
      clearTimeout(timeout);
      animation?.stop();
    };
  }, [feedbackOverlay, feedbackBorderOpacity, reducedMotion]);

  if (result) {
    return (
      <View style={styles.screenContainer}>
      <ScrollView style={styles.root} contentContainerStyle={styles.content}>
        <View style={styles.victoryCard}>
          <Burst
            visible={!showResults && !victoryAnimationDone}
            victory
            reducedMotion={reducedMotion}
          />
          <Text style={styles.trophy}>🏆</Text>
          <Text style={styles.victoryKicker}>MISSION COMPLETE</Text>
          <Text style={styles.heading}>CHALLENGE COMPLETED!</Text>
          <Pressable disabled={!soundPreferenceLoaded} onPress={() => void toggleSound()} style={styles.soundToggle}>
            <Text style={styles.soundToggleText}>{soundEnabled ? '♫ Sound on' : '♫ Sound off'}</Text>
          </Pressable>
          <Pressable disabled={!soundPreferenceLoaded} onPress={() => void toggleVibration()} style={styles.soundToggle}>
            <Text style={styles.soundToggleText}>{vibrationEnabled ? 'Vibration on' : 'Vibration off'}</Text>
          </Pressable>
          {audioError ? <Text accessibilityRole="alert" style={styles.errorText}>{audioError}</Text> : null}
          <View style={styles.summaryCard}>
            <Text style={styles.metric}>Final score: {result.academicMarks} / {result.maxAcademicMarks}</Text>
            <Text style={styles.metric}>Correct: {result.correctCount} · Wrong: {result.wrongCount}</Text>
            <Text style={styles.metric}>Unanswered: {result.unansweredCount}</Text>
            <Text style={styles.pointsMetric}>Points earned: +{result.pointsAwarded}</Text>
          </View>
          {result.syncStatus === 'pending_sync' ? (
            <View style={styles.pendingBanner}>
              <Text style={styles.pendingText}>
                Saved offline. Points and leaderboard status will sync when you reconnect.
              </Text>
            </View>
          ) : null}
          <Pressable
            onPress={() => {
              setShowResults((value) => !value);
              setVictoryAnimationDone(true);
            }}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>{showResults ? 'Hide Results' : 'View Results'}</Text>
          </Pressable>
          <Pressable onPress={onPlayAgain} style={styles.secondaryBtn}>
            <Text style={styles.secondaryBtnText}>Play Again</Text>
          </Pressable>
          <Pressable onPress={onDone} style={styles.secondaryBtn}>
            <Text style={styles.secondaryBtnText}>Back to Dashboard</Text>
          </Pressable>
        </View>
        {showResults ? (
          <View style={styles.reviewList}>
            {result.answers.map((answer, answerIndex) => (
              <View key={answer.questionId} style={styles.reviewCard}>
                <Text style={styles.reviewStatus}>
                  {answer.answerStatus === 'correct'
                    ? '✓ CORRECT'
                    : answer.answerStatus === 'wrong'
                    ? '× WRONG'
                    : '— UNANSWERED'}{' '}
                  · QUESTION {answerIndex + 1}
                </Text>
                <Text style={styles.prompt}>{answer.prompt}</Text>
                <Text style={styles.reviewLine}>
                  Your answer: {formatChallengeAnswerForDisplay(answer.category, answer.selectedAnswer)}
                </Text>
                <Text style={styles.correctLine}>
                  Correct answer: {formatChallengeAnswerForDisplay(answer.category, answer.correctAnswer)}
                </Text>
                <Text style={styles.explanation}>{answer.explanation}</Text>
                <Text style={styles.reviewPoints}>+{answer.pointsEarned} points</Text>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
      </View>
    );
  }

  if (!current) return null;
  const feedback = feedbackMap[current.id];
  const isLocked = Boolean(feedback || checking || timeLeft === 0);

  const checkAnswer = async (option: string) => {
    if (pendingRef.current.has(current.id) || feedbackMap[current.id] || timeLeft === 0) return;
    pendingRef.current.add(current.id);
    setSelectedMap((previous) => ({ ...previous, [current.id]: option }));
    setChecking(true);
    setCheckError('');
    try {
      const answerFeedback = await onCheckAnswer({
        questionId: current.id,
        selectedAnswer: option,
        timeSpentSeconds: Math.max(0, session.timerSeconds - timeLeft),
      });
      setTimeSpentMap((previous) => ({
        ...previous,
        [current.id]: Math.max(0, session.timerSeconds - timeLeft),
      }));
      setFeedbackMap((previous) => ({ ...previous, [current.id]: answerFeedback }));
      setAnswerStreak((streak) => answerFeedback.answerStatus === 'correct' ? streak + 1 : 0);
      feedbackOverlayIdRef.current += 1;
      setFeedbackOverlay({ kind: answerFeedback.answerStatus, id: feedbackOverlayIdRef.current });
      if (currentQuestionIdRef.current === current.id) {
        setFeedbackAnimationQuestionId(current.id);
      }
      void playSound(answerFeedback.answerStatus);
      vibrateForMobileGameFeedback(
        answerFeedback.answerStatus,
        soundPreferenceLoaded && vibrationEnabled
      );
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      if (index < session.questions.length - 1) {
        advanceTimerRef.current = setTimeout(
          () => setIndex((value) => Math.min(value + 1, session.questions.length - 1)),
          answerFeedback.answerStatus === 'wrong' ? 3000 : 1000
        );
      }
    } catch (error) {
      setCheckError(error instanceof Error ? error.message : 'Unable to check this answer.');
    } finally {
      pendingRef.current.delete(current.id);
      setChecking(false);
    }
  };

  const finish = async () => {
    if (submitting) return;
    const payload = session.questions.map((question) => ({
      questionId: question.id,
      selectedAnswer: selectedMap[question.id] ?? '',
      timeSpentSeconds: timeSpentMap[question.id] ?? 0,
    }));
    setSubmitting(true);
    setCheckError('');
    try {
      await onSubmit(payload);
    } catch (error) {
      setCheckError(error instanceof Error ? error.message : 'Unable to submit this challenge.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.screenContainer}>
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>{session.category.replace(/_/g, ' ').toUpperCase()}</Text>
          <Text style={styles.progress}>Question {index + 1} / {session.questions.length}</Text>
        </View>
        <View style={[styles.timerBadge, timeLeft <= 5 && styles.timerBadgeLow]}>
          <Text style={[styles.timer, timeLeft <= 5 && styles.timerLow]}>{timeLeft}s</Text>
        </View>
      </View>
      <View style={styles.answerStreakBadge}>
        <Text style={styles.answerStreakText}>🔥 Answer streak: {answerStreak}</Text>
      </View>
      <View style={styles.gameUtilityRow}>
        <Pressable disabled={!soundPreferenceLoaded} onPress={() => void toggleSound()} style={styles.soundToggle}>
          <Text style={styles.soundToggleText}>{soundEnabled ? '♫ Sound on' : '♫ Sound off'}</Text>
        </Pressable>
        <Pressable disabled={!soundPreferenceLoaded} onPress={() => void toggleVibration()} style={styles.soundToggle}>
          <Text style={styles.soundToggleText}>{vibrationEnabled ? 'Vibration on' : 'Vibration off'}</Text>
        </Pressable>
        {audioError ? <Text accessibilityRole="alert" style={styles.errorText}>{audioError}</Text> : null}
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${((index + 1) / session.questions.length) * 100}%` }]} />
      </View>

      <View style={styles.questionCard}>
        <Text style={styles.questionLabel}>{current.difficulty.toUpperCase()} · PHYSICS CHALLENGE</Text>
        <Text style={styles.prompt}>{current.prompt}</Text>
        {current.formulaLatex ? <Text style={styles.formula}>{current.formulaLatex}</Text> : null}

        <View style={styles.options}>
          {current.options.map((option, optionIndex) => {
            const selected = selectedMap[current.id] === option;
            const correct = feedback?.answerStatus === 'correct'
              ? selected
              : feedback?.correctAnswer.toLowerCase() === option.toLowerCase();
            const wrong = feedback?.answerStatus === 'wrong' && selected;
            return (
              <View key={`${current.id}-${optionIndex}`} style={styles.optionFeedbackGroup}>
                <Pressable
                  disabled={isLocked}
                  onPress={() => void checkAnswer(option)}
                  style={({ pressed }) => [
                    styles.optionBtn,
                    pressed && !isLocked && styles.optionPressed,
                    selected && !feedback && styles.optionActive,
                    correct && styles.optionCorrect,
                    wrong && styles.optionWrong,
                  ]}
                >
                  <Text style={styles.optionLetter}>{String.fromCharCode(65 + optionIndex)}</Text>
                  <Text style={styles.optionText}>{option}</Text>
                  {correct ? <Text style={styles.optionMark}>✓</Text> : null}
                  {wrong ? <Text style={styles.optionMark}>×</Text> : null}
                </Pressable>
                {wrong && feedback ? (
                  <Text accessibilityRole="text" style={styles.inlineCorrectAnswer}>
                    Correct answer: {formatChallengeAnswerForDisplay(feedback.category, feedback.correctAnswer)}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </View>

        {checking ? <Text style={styles.checkingText}>Checking with the challenge server…</Text> : null}
        {checkError ? <Text accessibilityRole="alert" style={styles.errorText}>{checkError}</Text> : null}
        {feedback ? (
          <Animated.View
            style={[
              styles.feedbackCard,
              feedback.answerStatus === 'correct' ? styles.feedbackCorrect : styles.feedbackWrong,
              { transform: [{ scale: feedbackScale }] },
            ]}
          >
            <Burst
              visible={feedbackAnimationQuestionId === current.id}
              wrong={feedback.answerStatus === 'wrong'}
              reducedMotion={reducedMotion}
            />
            <Text style={[
              styles.feedbackTitle,
              feedback.answerStatus === 'wrong' && styles.feedbackWrongTitle,
            ]}>
              {feedback.answerStatus === 'correct' ? '✓ CORRECT ANSWER!' : '× WRONG ANSWER!'}
            </Text>
            {feedback.answerStatus === 'correct' ? (
              <Text style={styles.pointsEarned}>+{feedback.pointsEarned} POINTS</Text>
            ) : (
              <>
                <Text style={styles.feedbackWrongExplanation}>{feedback.explanation}</Text>
                <Text style={styles.pointsEarned}>+{feedback.pointsEarned} POINTS</Text>
              </>
            )}
          </Animated.View>
        ) : null}
        {timeLeft === 0 ? (
          <Text style={styles.timeoutText}>TIME EXPIRED · This question will be unanswered.</Text>
        ) : null}
      </View>

      <View style={styles.actions}>
        <Pressable
          disabled={index === 0 || checking || Boolean(feedback)}
          onPress={() => {
            if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
            advanceTimerRef.current = setTimeout(() => {
              setIndex((value) => Math.min(value + 1, session.questions.length - 1));
              advanceTimerRef.current = null;
            }, 2000);
          }}
          style={[styles.secondaryBtn, (index === 0 || checking || Boolean(feedback)) && styles.disabledBtn]}
        >
          <Text style={styles.secondaryBtnText}>Previous</Text>
        </Pressable>
        {index + 1 >= session.questions.length && (
          <Pressable
            disabled={checking || submitting}
            onPress={() => void finish()}
            style={[styles.primaryBtn, (checking || submitting) && styles.disabledBtn]}
          >
            <Text style={styles.primaryBtnText}>{submitting ? 'Grading challenge…' : 'Submit Challenge'}</Text>
          </Pressable>
        )}
      </View>
    </ScrollView>
    {feedbackOverlay ? (
      <Animated.View
        key={feedbackOverlay.id}
        pointerEvents="none"
        accessible
        accessibilityLiveRegion={feedbackOverlay.kind === 'correct' ? 'polite' : 'assertive'}
        accessibilityLabel={feedbackOverlay.kind === 'correct' ? 'Correct answer!' : 'Incorrect answer'}
        style={[
          styles.feedbackOverlay,
          feedbackOverlay.kind === 'correct'
            ? styles.feedbackOverlayCorrect
            : styles.feedbackOverlayWrong,
          { opacity: feedbackBorderOpacity },
        ]}
      >
        <Text style={styles.feedbackOverlayText}>
          {feedbackOverlay.kind === 'correct' ? 'Correct answer!' : 'Incorrect answer'}
        </Text>
      </Animated.View>
    ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screenContainer: { flex: 1, position: 'relative', backgroundColor: '#050816' },
  root: { flex: 1, backgroundColor: '#050816' },
  feedbackOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 7,
    alignItems: 'center',
    paddingTop: 70,
    zIndex: 99,
  },
  feedbackOverlayCorrect: { borderColor: '#4ADE80' },
  feedbackOverlayWrong: { borderColor: '#FB5365' },
  feedbackOverlayText: {
    overflow: 'hidden',
    color: '#F8FAFC',
    backgroundColor: '#08131D',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 22,
    paddingHorizontal: 15,
    paddingVertical: 8,
    fontSize: 12,
    fontWeight: '800',
  },
  content: { padding: 18, gap: 16, paddingTop: 28, paddingBottom: 36 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  kicker: { color: '#67E8F9', fontSize: 10, fontWeight: '800', letterSpacing: 1.8 },
  progress: { color: '#F8FAFC', fontSize: 18, fontWeight: '800', marginTop: 4 },
  answerStreakBadge: {
    alignSelf: 'flex-start',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(251, 146, 60, 0.35)',
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  answerStreakText: { color: '#FDBA74', fontSize: 12, fontWeight: '800' },
  timerBadge: {
    minWidth: 58,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(34, 211, 238, 0.36)',
    backgroundColor: 'rgba(8, 145, 178, 0.12)',
  },
  timerBadgeLow: { borderColor: 'rgba(251, 146, 60, 0.68)', backgroundColor: 'rgba(154, 52, 18, 0.24)' },
  timer: { color: '#67E8F9', fontSize: 15, fontWeight: '900' },
  timerLow: { color: '#FDBA74' },
  progressTrack: { height: 5, borderRadius: 8, backgroundColor: '#1E293B', overflow: 'hidden' },
  progressFill: { height: 5, borderRadius: 8, backgroundColor: '#22D3EE' },
  questionCard: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#0B1426',
    borderWidth: 1,
    borderColor: 'rgba(103, 232, 249, 0.2)',
    borderRadius: 18,
    padding: 18,
    gap: 16,
  },
  questionLabel: { color: '#94A3B8', fontSize: 10, fontWeight: '700', letterSpacing: 1.3 },
  prompt: { color: '#F8FAFC', fontSize: 18, fontWeight: '700', lineHeight: 27 },
  formula: {
    color: '#A5F3FC',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#07101F',
  },
  options: { gap: 10 },
  optionFeedbackGroup: { gap: 6 },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#080F1D',
    borderWidth: 1,
    borderColor: '#26354B',
    borderRadius: 13,
    padding: 14,
  },
  optionPressed: { transform: [{ scale: 0.985 }], borderColor: '#22D3EE' },
  optionActive: { borderColor: '#22D3EE', backgroundColor: 'rgba(34, 211, 238, 0.1)' },
  optionCorrect: { borderColor: '#4ADE80', backgroundColor: 'rgba(22, 101, 52, 0.34)' },
  optionWrong: { borderColor: '#FB7185', backgroundColor: 'rgba(127, 29, 29, 0.32)' },
  optionLetter: {
    color: '#A5F3FC',
    fontSize: 12,
    fontWeight: '900',
    textAlign: 'center',
    overflow: 'hidden',
    width: 25,
    height: 25,
    lineHeight: 25,
    borderRadius: 8,
    backgroundColor: 'rgba(8, 145, 178, 0.18)',
  },
  optionText: { flex: 1, color: '#E2E8F0', fontSize: 14, lineHeight: 20 },
  optionMark: { color: '#BBF7D0', fontSize: 18, fontWeight: '900' },
  inlineCorrectAnswer: {
    alignSelf: 'flex-start',
    color: '#A7F3D0',
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '700',
    paddingHorizontal: 12,
  },
  checkingText: { color: '#67E8F9', fontSize: 12, fontWeight: '700' },
  errorText: { color: '#FCA5A5', fontSize: 12 },
  feedbackCard: {
    position: 'relative',
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 7,
  },
  feedbackCorrect: { borderColor: 'rgba(74, 222, 128, 0.75)', backgroundColor: 'rgba(20, 83, 45, 0.32)' },
  feedbackWrong: {
    minHeight: 112,
    padding: 18,
    borderColor: 'rgba(248, 113, 113, 0.7)',
    backgroundColor: 'rgba(127, 29, 29, 0.3)',
  },
  feedbackTitle: { color: '#F0FDF4', fontSize: 13, fontWeight: '900', letterSpacing: 1 },
  feedbackWrongTitle: { fontSize: 16, letterSpacing: 1.8, lineHeight: 24 },
  pointsEarned: { color: '#BBF7D0', fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  correctLine: { color: '#A7F3D0', fontSize: 13, fontWeight: '700' },
  explanation: { color: '#CBD5E1', fontSize: 12, lineHeight: 18 },
  feedbackWrongExplanation: { color: '#FEE2E2', fontSize: 15, lineHeight: 22 },
  timeoutText: { color: '#FDA4AF', fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  primaryBtn: {
    flex: 1,
    backgroundColor: '#22D3EE',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#04111D', fontWeight: '900', fontSize: 13 },
  secondaryBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#334155',
    backgroundColor: '#0B1426',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryBtnText: { color: '#CBD5E1', fontWeight: '800', fontSize: 13 },
  disabledBtn: { opacity: 0.5 },
  victoryCard: {
    position: 'relative',
    overflow: 'hidden',
    alignItems: 'center',
    gap: 13,
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.26)',
    borderRadius: 20,
    padding: 20,
    backgroundColor: '#08131D',
  },
  trophy: { fontSize: 54 },
  victoryKicker: { color: '#86EFAC', fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  heading: { color: '#F0FDF4', fontSize: 22, fontWeight: '900', textAlign: 'center' },
  summaryCard: {
    width: '100%',
    backgroundColor: '#0D1A27',
    borderRadius: 14,
    padding: 15,
    gap: 9,
    borderWidth: 1,
    borderColor: '#1E3A3A',
  },
  metric: { color: '#E2E8F0', fontSize: 14, fontWeight: '700' },
  pointsMetric: { color: '#67E8F9', fontSize: 15, fontWeight: '900' },
  pendingBanner: {
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderRadius: 12,
    padding: 12,
  },
  pendingText: { color: '#FBBF24', fontSize: 12, fontWeight: '600', textAlign: 'center' },
  reviewList: { gap: 10 },
  reviewCard: {
    backgroundColor: '#0B1426',
    borderWidth: 1,
    borderColor: '#24344A',
    borderRadius: 14,
    padding: 14,
    gap: 8,
  },
  reviewStatus: { color: '#67E8F9', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  reviewLine: { color: '#CBD5E1', fontSize: 12 },
  reviewPoints: { color: '#A5F3FC', fontSize: 11, fontWeight: '900' },
  gameUtilityRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  soundToggle: {
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: 'rgba(103, 232, 249, 0.3)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: 'rgba(8, 145, 178, 0.1)',
  },
  soundToggleText: { color: '#A5F3FC', fontSize: 11, fontWeight: '800' },
  spark: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: 5,
    height: 5,
    borderRadius: 4,
  },
});
