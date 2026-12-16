import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { AuthUser, StudentDashboardData } from '../../../src/shared/types';
import type { OfflineLearningPack } from '../../../src/shared/offlineSync';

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
});
