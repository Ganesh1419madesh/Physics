import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Text, TextInput, View } from 'react-native';
import Constants from 'expo-constants';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import NetInfo from '@react-native-community/netinfo';
import { StatusBar } from 'expo-status-bar';
import {
  allowScreenCaptureAsync,
  preventScreenCaptureAsync,
} from 'expo-screen-capture';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { createPhysicsArenaClient } from '../src/shared/apiClient';
import type { OfflineChallengeOutboxItem, OfflineLearningPack } from '../src/shared/offlineSync';
import { evaluateChallengeAnswer, getTimedAnswerPoints } from '../src/shared/physicsRules';
import type {
  AuthUser,
  ChallengeAnswerFeedback,
  ChallengeResultSummary,
  ChallengeSessionStartResponse,
  StudentDashboardData,
} from '../src/shared/types';
import {
  gradeAndQueueMobileOfflineChallenge,
  loadMobileOfflinePack,
  loadMobileOutbox,
  saveMobileOfflinePack,
  saveMobileOutbox,
  startMobileOfflineSession,
} from './src/services/offlineSyncMobile';
import { ChallengeScreen } from './src/screens/ChallengeScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { LoginScreen } from './src/screens/LoginScreen';

const plusJakartaSansDefaultProps = {
  style: { fontFamily: 'PlusJakartaSans_400Regular' },
};

(Text as unknown as { defaultProps?: typeof plusJakartaSansDefaultProps }).defaultProps = {
  ...plusJakartaSansDefaultProps,
};
(TextInput as unknown as { defaultProps?: typeof plusJakartaSansDefaultProps }).defaultProps = {
  ...plusJakartaSansDefaultProps,
};

export default function App() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#050816' }}>
        <ActivityIndicator color="#67E8F9" />
      </View>
    );
  }

  const baseUrl =
    (Constants.expoConfig?.extra?.apiBaseUrl as string | undefined) ??
    'http://localhost:3000';

  const api = useMemo(
    () =>
      createPhysicsArenaClient({
        baseUrl,
        platform: Platform.OS === 'ios' ? 'ios' : 'android',
      }),
    [baseUrl]
  );

  const [user, setUser] = useState<AuthUser | null>(null);
  const [dashboard, setDashboard] = useState<StudentDashboardData | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [offlinePack, setOfflinePack] = useState<OfflineLearningPack | null>(null);
  const [outbox, setOutbox] = useState<OfflineChallengeOutboxItem[]>([]);
  const [session, setSession] = useState<ChallengeSessionStartResponse | null>(null);
  const [result, setResult] = useState<ChallengeResultSummary | null>(null);

  useEffect(() => {
    if (!session || result) return;

    void preventScreenCaptureAsync();
    return () => {
      void allowScreenCaptureAsync();
    };
  }, [session, result]);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      setIsOnline(Boolean(state.isConnected && state.isInternetReachable !== false));
    });
    return () => unsub();
  }, []);

  const syncOutbox = useCallback(
    async (activeUser: AuthUser) => {
      if (!isOnline) return;
      const pending = await loadMobileOutbox(activeUser.userCode);
      if (pending.length === 0) return;
      const res = await api.syncOfflineChallenges(pending);
      const done = new Set([
        ...res.synced.map((s) => s.clientSubmissionId),
        ...res.skippedDuplicates,
      ]);
      const remaining = pending.filter((p) => !done.has(p.clientSubmissionId));
      await saveMobileOutbox(activeUser.userCode, remaining);
      setOutbox(remaining);
      if (activeUser.role === 'student') {
        const dash = await api.getDashboard();
        setDashboard(dash);
      }
    },
    [api, isOnline]
  );

  useEffect(() => {
    if (user && isOnline && outbox.length > 0) {
      void syncOutbox(user);
    }
  }, [user, isOnline, outbox.length, syncOutbox]);

  const handleLogin = async (userCode: string, password: string) => {
    const res = await api.login(userCode, password);
    api.setToken(res.token);
    if (res.user.mustChangePassword) {
      return { requiresPasswordChange: true };
    }
    setUser(res.user);
    setOfflinePack(await loadMobileOfflinePack(res.user.userCode));
    setOutbox(await loadMobileOutbox(res.user.userCode));
    if (res.user.role === 'student') {
      setDashboard(await api.getDashboard());
    }
    return { requiresPasswordChange: false };
  };

  const handlePasswordChange = async (newPassword: string) => {
    const res = await api.changePassword(newPassword);
    setUser(res.user);
    if (res.user.role === 'student') {
      setDashboard(await api.getDashboard());
    }
  };

  const handleStartQuiz = async () => {
    if (!user) return;
    const cfg = {
      category: 'physics_quiz' as const,
      academicYearId: user.academicYearId ?? 1,
      unitId: 'all' as const,
      difficulty: 'mixed' as const,
      questionCount: 10 as const,
      timerSeconds: 15,
    };
    setResult(null);
    if (isOnline) {
      setSession(await api.startChallenge(cfg));
    } else if (offlinePack) {
      setSession(startMobileOfflineSession(offlinePack, cfg));
    }
  };

  const handleSubmit = async (
    answers: Array<{ questionId: number; selectedAnswer: string; timeSpentSeconds: number }>
  ) => {
    if (!session || !user) return;
    if (session.isOffline && offlinePack) {
      const graded = await gradeAndQueueMobileOfflineChallenge({
        userCode: user.userCode,
        session,
        pack: offlinePack,
        answers,
      });
      setOutbox(graded.outbox);
      setResult(graded.result);
      return;
    }
    const res = await api.submitChallenge(session.sessionId, answers);
    setResult(res);
    if (user.role === 'student') {
      setDashboard(await api.getDashboard());
    }
  };

  const handlePreviewAnswer = async (answer: {
    questionId: number;
    selectedAnswer: string;
    timeSpentSeconds?: number;
  }): Promise<ChallengeAnswerFeedback> => {
    if (!session) throw new Error('Challenge session is no longer active.');
    if (session.isOffline && offlinePack) {
      const question = offlinePack.questions.find((item) => item.id === answer.questionId);
      if (!question) throw new Error('This question is not available in the offline pack.');
      const answerStatus = evaluateChallengeAnswer({
        category: question.category,
        submittedAnswer: answer.selectedAnswer,
        correctAnswer: question.correctAnswer,
        expectedUnit: question.expectedUnit,
        numericalTolerance: question.numericalTolerance,
      });
      if (answerStatus === 'unanswered') throw new Error('Select an answer before checking it.');
      return {
        questionId: question.id,
        category: question.category,
        answerStatus,
        correctAnswer: question.correctAnswer,
        explanation: question.explanation,
        pointsEarned: getTimedAnswerPoints(
          answerStatus,
          answer.timeSpentSeconds ?? session?.timerSeconds ?? 15,
          session?.timerSeconds ?? 15
        ),
        formulaLatex: question.formulaLatex,
      };
    }
    return api.previewChallengeAnswer(session.sessionId, answer);
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#050816' }}>
        <StatusBar style="light" />
        {!user ? (
          <LoginScreen
            onLogin={handleLogin}
            onCompletePasswordChange={handlePasswordChange}
          />
        ) : session ? (
          <ChallengeScreen
            session={session}
            result={result}
            onCheckAnswer={handlePreviewAnswer}
            onSubmit={handleSubmit}
            onPlayAgain={() => void handleStartQuiz()}
            onDone={() => {
              setSession(null);
              setResult(null);
            }}
          />
        ) : (
          <DashboardScreen
            user={user}
            dashboard={dashboard}
            isOnline={isOnline}
            offlinePack={offlinePack}
            pendingSyncCount={outbox.length}
            onStartQuiz={() => void handleStartQuiz()}
            onDownloadPack={() => {
              void api.downloadOfflinePack().then(async (pack) => {
                await saveMobileOfflinePack(user.userCode, pack);
                setOfflinePack(pack);
              });
            }}
            onSyncNow={() => void syncOutbox(user)}
            onSignOut={() => {
              api.setToken(null);
              setUser(null);
              setDashboard(null);
            }}
          />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
