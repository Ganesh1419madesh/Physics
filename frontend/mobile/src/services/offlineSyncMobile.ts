import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  buildOfflineChallengeSession,
  enqueueOutboxUnique,
  gradeOfflineChallenge,
  type OfflineChallengeOutboxItem,
  type OfflineLearningPack,
} from '../../../src/shared/offlineSync';
import type {
  ChallengeConfig,
  ChallengeResultSummary,
  ChallengeSessionStartResponse,
} from '../../../src/shared/types';

const MOBILE_PACK_PREFIX = 'pa_mobile_pack_';
const MOBILE_OUTBOX_PREFIX = 'pa_mobile_outbox_';

export async function saveMobileOfflinePack(
  userCode: string,
  pack: OfflineLearningPack
): Promise<void> {
  await AsyncStorage.setItem(
    `${MOBILE_PACK_PREFIX}${userCode.toUpperCase()}`,
    JSON.stringify(pack)
  );
}

export async function loadMobileOfflinePack(
  userCode: string
): Promise<OfflineLearningPack | null> {
  const raw = await AsyncStorage.getItem(`${MOBILE_PACK_PREFIX}${userCode.toUpperCase()}`);
  return raw ? (JSON.parse(raw) as OfflineLearningPack) : null;
}

export async function loadMobileOutbox(
  userCode: string
): Promise<OfflineChallengeOutboxItem[]> {
  const raw = await AsyncStorage.getItem(`${MOBILE_OUTBOX_PREFIX}${userCode.toUpperCase()}`);
  return raw ? (JSON.parse(raw) as OfflineChallengeOutboxItem[]) : [];
}

export async function saveMobileOutbox(
  userCode: string,
  items: OfflineChallengeOutboxItem[]
): Promise<void> {
  await AsyncStorage.setItem(
    `${MOBILE_OUTBOX_PREFIX}${userCode.toUpperCase()}`,
    JSON.stringify(items)
  );
}

export function startMobileOfflineSession(
  pack: OfflineLearningPack,
  config: ChallengeConfig
): ChallengeSessionStartResponse {
  return buildOfflineChallengeSession(pack, config);
}

export async function gradeAndQueueMobileOfflineChallenge(params: {
  userCode: string;
  session: ChallengeSessionStartResponse;
  pack: OfflineLearningPack;
  answers: Array<{
    questionId: number;
    selectedAnswer: string;
    selectedUnit?: string;
    timeSpentSeconds: number;
  }>;
}): Promise<{ result: ChallengeResultSummary; outbox: OfflineChallengeOutboxItem[] }> {
  const clientSubmissionId = `mob-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const { result, outboxItem } = gradeOfflineChallenge({
    session: params.session,
    pack: params.pack,
    answers: params.answers,
    clientSubmissionId,
  });

  const existing = await loadMobileOutbox(params.userCode);
  const updated = enqueueOutboxUnique(existing, outboxItem);
  await saveMobileOutbox(params.userCode, updated);
  return { result, outbox: updated };
}
