import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { AuthUser, StudentDashboardData } from '../../../src/shared/types';
import type { OfflineLearningPack } from '../../../src/shared/offlineSync';
import {
  loadMobileGameFeedbackPreferences,
  playMobileGameSound,
  saveMobileGameFeedbackPreferences,
  vibrateForMobileGameFeedback,
  type MobileGameFeedbackPreferences,
} from '../services/gameFeedbackMobile';

interface DashboardScreenProps {
  user: AuthUser;
  dashboard: StudentDashboardData | null;
  isOnline: boolean;
  offlinePack: OfflineLearningPack | null;
  pendingSyncCount: number;
  onStartQuiz: () => void;
  onDownloadPack: () => void;
  onSyncNow: () => void;
  onSignOut: () => void;
}

export function DashboardScreen({
  user,
  dashboard,
  isOnline,
  offlinePack,
  pendingSyncCount,
  onStartQuiz,
  onDownloadPack,
  onSyncNow,
  onSignOut,
}: DashboardScreenProps) {
  const [feedbackSettingsOpen, setFeedbackSettingsOpen] = useState(false);
  const [feedbackPreferences, setFeedbackPreferences] = useState<MobileGameFeedbackPreferences>({
    soundEnabled: true,
    vibrationEnabled: true,
    masterVolume: 70,
  });
  const [feedbackSettingsLoaded, setFeedbackSettingsLoaded] = useState(false);
  const [feedbackSettingsError, setFeedbackSettingsError] = useState('');
  const [vibrationTested, setVibrationTested] = useState(false);

  useEffect(() => {
    let active = true;
    void loadMobileGameFeedbackPreferences()
      .then((preferences) => {
        if (active) setFeedbackPreferences(preferences);
      })
      .catch((error: unknown) => {
        if (active) {
          setFeedbackSettingsError(
            error instanceof Error ? error.message : 'Unable to load feedback settings.'
          );
        }
      })
      .finally(() => {
        if (active) setFeedbackSettingsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const updateFeedbackPreference = async (key: 'soundEnabled' | 'vibrationEnabled') => {
    const next = { ...feedbackPreferences, [key]: !feedbackPreferences[key] };
    try {
      await saveMobileGameFeedbackPreferences(next);
      setFeedbackPreferences(next);
      setFeedbackSettingsError('');
    } catch (error) {
      setFeedbackSettingsError(
        error instanceof Error ? error.message : 'Unable to save feedback settings.'
      );
    }
  };

  const testSound = async (kind: 'correct' | 'wrong') => {
    try {
      await playMobileGameSound(kind);
      setFeedbackSettingsError('');
    } catch (error) {
      setFeedbackSettingsError(
        error instanceof Error ? error.message : 'Unable to play the sound effect.'
      );
    }
  };

  const studyMaterials =
    dashboard?.studyMaterials?.length
      ? dashboard.studyMaterials
      : offlinePack?.studyMaterials?.filter((material) => material.academicYearId === user.academicYearId) ?? [];

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>{user.name}</Text>
          <Text style={styles.subtitle}>
            {user.userCode} · {user.academicYearName ?? user.role.toUpperCase()}
          </Text>
        </View>
        <Pressable onPress={onSignOut} style={styles.outlineBtn}>
          <Text style={styles.outlineBtnText}>Sign Out</Text>
        </Pressable>
      </View>

      <View style={styles.statusBanner}>
        <Text style={styles.statusText}>
          {isOnline ? 'Connected to Centralized API' : 'Offline Mode · Practice Ready'}
        </Text>
      </View>

      {user.role === 'student' ? (
        <View style={styles.feedbackCard}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: feedbackSettingsOpen }}
            onPress={() => setFeedbackSettingsOpen((open) => !open)}
            style={styles.settingsHeader}
          >
            <Text style={styles.feedbackTitle}>Sound & Vibration Settings</Text>
            <Text style={styles.settingsAction}>{feedbackSettingsOpen ? 'Hide' : 'Manage'}</Text>
          </Pressable>
          {feedbackSettingsOpen ? (
            <View style={styles.feedbackControls}>
              <View style={styles.feedbackToggleRow}>
                <Text style={styles.feedbackLabel}>Sound effects</Text>
                <Pressable
                  accessibilityRole="switch"
                  accessibilityState={{ checked: feedbackPreferences.soundEnabled }}
                  disabled={!feedbackSettingsLoaded}
                  onPress={() => void updateFeedbackPreference('soundEnabled')}
                  style={styles.feedbackButton}
                >
                  <Text style={styles.feedbackButtonText}>
                    {feedbackPreferences.soundEnabled ? 'ON' : 'OFF'}
                  </Text>
                </Pressable>
              </View>
              <View style={styles.feedbackToggleRow}>
                <Text style={styles.feedbackLabel}>Vibration</Text>
                <Pressable
                  accessibilityRole="switch"
                  accessibilityState={{ checked: feedbackPreferences.vibrationEnabled }}
                  disabled={!feedbackSettingsLoaded}
                  onPress={() => void updateFeedbackPreference('vibrationEnabled')}
                  style={styles.feedbackButton}
                >
                  <Text style={styles.feedbackButtonText}>
                    {feedbackPreferences.vibrationEnabled ? 'ON' : 'OFF'}
                  </Text>
                </Pressable>
              </View>
              <View style={styles.feedbackToggleRow}>
                <Text style={styles.feedbackLabel}>Master volume</Text>
                <View style={styles.feedbackTestRow}>
                  <Pressable
                    disabled={!feedbackSettingsLoaded || feedbackPreferences.masterVolume <= 0}
                    onPress={() => {
                      const masterVolume = Math.max(0, feedbackPreferences.masterVolume - 10);
                      const next = { ...feedbackPreferences, masterVolume };
                      void saveMobileGameFeedbackPreferences(next).then(() => setFeedbackPreferences(next));
                    }}
                    style={styles.feedbackTestButton}
                  >
                    <Text style={styles.feedbackTestText}>-10</Text>
                  </Pressable>
                  <Text style={styles.feedbackLabel}>{feedbackPreferences.masterVolume}%</Text>
                  <Pressable
                    disabled={!feedbackSettingsLoaded || feedbackPreferences.masterVolume >= 100}
                    onPress={() => {
                      const masterVolume = Math.min(100, feedbackPreferences.masterVolume + 10);
                      const next = { ...feedbackPreferences, masterVolume };
                      void saveMobileGameFeedbackPreferences(next).then(() => setFeedbackPreferences(next));
                    }}
                    style={styles.feedbackTestButton}
                  >
                    <Text style={styles.feedbackTestText}>+10</Text>
                  </Pressable>
                </View>
              </View>
              <View style={styles.feedbackTestRow}>
                <Pressable disabled={!feedbackSettingsLoaded} onPress={() => void testSound('correct')} style={styles.feedbackTestButton}>
                  <Text style={styles.feedbackTestText}>Test correct sound</Text>
                </Pressable>
                <Pressable disabled={!feedbackSettingsLoaded} onPress={() => void testSound('wrong')} style={styles.feedbackTestButton}>
                  <Text style={styles.feedbackTestText}>Test wrong sound</Text>
                </Pressable>
                <Pressable
                  disabled={!feedbackSettingsLoaded}
                  onPress={() => {
                    vibrateForMobileGameFeedback('correct', feedbackPreferences.vibrationEnabled);
                    setVibrationTested(true);
                  }}
                  style={styles.feedbackTestButton}
                >
                  <Text style={styles.feedbackTestText}>Test vibration</Text>
                </Pressable>
              </View>
              {vibrationTested ? (
                <Text accessibilityRole="text" style={styles.feedbackHint}>
                  Vibration availability depends on your device and system settings.
                </Text>
              ) : null}
              {feedbackSettingsError ? (
                <Text accessibilityRole="alert" style={styles.feedbackError}>
                  {feedbackSettingsError}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}

      {dashboard ? (
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Total Points</Text>
            <Text style={styles.kpiValue}>{dashboard.profile.totalPoints}</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Accuracy</Text>
            <Text style={styles.kpiValue}>{dashboard.profile.accuracyPct}%</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Rank</Text>
            <Text style={styles.kpiValue}>#{dashboard.profile.leaderboardRank}</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Streak</Text>
            <Text style={styles.kpiValue}>{dashboard.profile.currentStreak} days</Text>
          </View>
        </View>
      ) : null}

      {dashboard?.categoryStreaks?.length ? (
        <View style={styles.actionsCard}>
          <Text style={styles.recommendationsTitle}>Challenge Answer Streaks</Text>
          {dashboard.categoryStreaks
            .filter((item) => item.category === 'physics_quiz' || item.category === 'equation_challenge' || item.category === 'numerical_challenge')
            .map((item) => (
              <View key={item.category} style={styles.recommendationItem}>
                <Text style={styles.recommendationFocus}>
                  {item.category.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())}
                </Text>
                <Text style={styles.recommendationReason}>
                  Current: {item.currentStreak} · Best: {item.longestStreak}
                </Text>
              </View>
            ))}
        </View>
      ) : null}

      <View style={styles.actionsCard}>
        <Pressable onPress={onStartQuiz} style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>Start Physics Quiz (10 Questions)</Text>
        </Pressable>

        {isOnline ? (
          <Pressable onPress={onDownloadPack} style={styles.secondaryBtn}>
            <Text style={styles.secondaryBtnText}>
              {offlinePack
                ? `Update Offline Pack (${offlinePack.questions.length} Qs)`
                : 'Download Offline Practice Pack'}
            </Text>
          </Pressable>
        ) : null}

        {pendingSyncCount > 0 ? (
          <Pressable onPress={onSyncNow} style={styles.syncBtn}>
            <Text style={styles.syncBtnText}>
              Sync {pendingSyncCount} Pending Offline Attempt(s)
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.materialsCard}>
        <Text style={styles.materialsTitle}>Approved Topic Materials</Text>
        {studyMaterials.length === 0 ? (
          <Text style={styles.emptyMaterials}>No approved topic materials are available for this academic year yet.</Text>
        ) : (
          studyMaterials.map((material) => (
            <View key={material.id} style={styles.materialItem}>
              <Text style={styles.materialTopic}>{material.topic}: {material.title}</Text>
              <Text style={styles.materialMeta}>
                {[material.unitName, material.semester, material.sourceFilename].filter(Boolean).join(' · ')}
              </Text>
              {material.summary ? <Text style={styles.materialSummary}>{material.summary}</Text> : null}
              <Text style={styles.materialContent}>{material.content}</Text>
            </View>
          ))
        )}
      </View>

      {dashboard?.aiRecommendations?.length ? (
        <View style={styles.recommendationsCard}>
          <Text style={styles.recommendationsTitle}>Instructor-approved revision plans</Text>
          {dashboard.aiRecommendations.map((recommendation) => (
            <View key={recommendation.id} style={styles.recommendationItem}>
              <Text style={styles.recommendationUnit}>{recommendation.unitName}</Text>
              <Text style={styles.recommendationFocus}>{recommendation.focus}</Text>
              <Text style={styles.recommendationReason}>{recommendation.reason}</Text>
              {recommendation.activities.map((activity) => (
                <Text key={activity} style={styles.recommendationActivity}>
                  - {activity}
                </Text>
              ))}
            </View>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#060B18' },
  content: { padding: 20, gap: 16 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 20,
  },
  title: { color: '#F8FAFC', fontSize: 20, fontWeight: '700' },
  subtitle: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  outlineBtn: {
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  outlineBtnText: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  statusBanner: {
    borderRadius: 12,
    padding: 12,
    backgroundColor: 'rgba(14, 165, 233, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(14, 165, 233, 0.3)',
  },
  statusText: { color: '#38BDF8', fontSize: 12, fontWeight: '600' },
  feedbackCard: {
    backgroundColor: '#0D1528',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
    gap: 12,
  },
  settingsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  feedbackTitle: { color: '#F8FAFC', fontSize: 13, fontWeight: '700' },
  settingsAction: { color: '#38BDF8', fontSize: 12, fontWeight: '700' },
  feedbackControls: { gap: 10 },
  feedbackToggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  feedbackLabel: { color: '#CBD5E1', fontSize: 12 },
  feedbackButton: {
    minWidth: 56,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  feedbackButtonText: { color: '#A5F3FC', fontSize: 11, fontWeight: '800' },
  feedbackTestRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  feedbackTestButton: {
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 8,
  },
  feedbackTestText: { color: '#CBD5E1', fontSize: 10, fontWeight: '600' },
  feedbackHint: { color: '#94A3B8', fontSize: 10 },
  feedbackError: { color: '#FDA4AF', fontSize: 11 },
  kpiRow: { flexDirection: 'row', gap: 10 },
  kpiCard: {
    flex: 1,
    backgroundColor: '#0D1528',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  kpiLabel: { color: '#94A3B8', fontSize: 11 },
  kpiValue: { color: '#F8FAFC', fontSize: 20, fontWeight: '800', marginTop: 4 },
  actionsCard: {
    backgroundColor: '#0D1528',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1E293B',
    gap: 12,
  },
  primaryBtn: {
    backgroundColor: '#0284C7',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  secondaryBtn: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#0EA5E9',
  },
  secondaryBtnText: { color: '#38BDF8', fontWeight: '600', fontSize: 13 },
  syncBtn: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
  },
  syncBtnText: { color: '#FBBF24', fontWeight: '700', fontSize: 13 },
  recommendationsCard: {
    backgroundColor: '#0D1528',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(34, 211, 238, 0.3)',
    gap: 12,
  },
  recommendationsTitle: { color: '#67E8F9', fontSize: 14, fontWeight: '700' },
  recommendationItem: {
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    paddingTop: 12,
    gap: 4,
  },
  recommendationUnit: { color: '#94A3B8', fontSize: 11 },
  recommendationFocus: { color: '#F8FAFC', fontSize: 14, fontWeight: '700' },
  recommendationReason: { color: '#CBD5E1', fontSize: 12, lineHeight: 18 },
  recommendationActivity: { color: '#A5F3FC', fontSize: 12, lineHeight: 18 },
  materialsCard: {
    backgroundColor: '#0D1528',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(34, 211, 238, 0.3)',
    gap: 12,
  },
  materialsTitle: { color: '#67E8F9', fontSize: 14, fontWeight: '700' },
  materialItem: { borderTopWidth: 1, borderTopColor: '#1E293B', paddingTop: 12, gap: 5 },
  materialTopic: { color: '#F8FAFC', fontSize: 14, fontWeight: '700' },
  materialMeta: { color: '#94A3B8', fontSize: 10 },
  materialSummary: { color: '#CBD5E1', fontSize: 12, lineHeight: 18 },
  materialContent: { color: '#E2E8F0', fontSize: 12, lineHeight: 19 },
  emptyMaterials: { color: '#94A3B8', fontSize: 12, lineHeight: 18 },
});
