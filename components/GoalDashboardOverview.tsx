import { Pressable, useWindowDimensions } from 'react-native';

import { CompletionProgressFill } from '@/components/CompletionFeedbackMotion';
import { createAppearanceStyles } from '@/components/createAppearanceStyles';

import { Text, View } from './Themed';
import type { GoalDashboardSnapshot } from '../lib/dashboardUtils';

type GoalDashboardOverviewProps = {
  snapshot: GoalDashboardSnapshot;
  onOpenDaily: () => void;
  onOpenWeekly: () => void;
};

export default function GoalDashboardOverview({
  snapshot,
  onOpenDaily,
  onOpenWeekly,
}: GoalDashboardOverviewProps) {
  const { width, fontScale } = useWindowDimensions();
  const useThreeColumns = width / Math.max(1, fontScale) >= 1050;
  const visibleCommitments = snapshot.commitments.slice(0, 3);

  return (
    <View style={styles.dashboard}>
      <View style={styles.dashboardHeader}>
        <View style={styles.dashboardHeaderText}>
          <Text style={styles.dashboardTitle}>Your Week at a Glance</Text>
          <Text style={styles.dashboardSubtitle}>
            Today’s tasks, weekly commitments, and streaks.
          </Text>
        </View>
      </View>

      <View style={[styles.summaryGrid, useThreeColumns && styles.summaryGridWide]}>
        <View
          style={[
            styles.summaryCard,
            useThreeColumns && styles.summaryCardColumn,
          ]}
        >
          <View style={styles.summaryHeadingRow}>
            <Text style={styles.summaryTitle}>Today</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open Daily"
              onPress={onOpenDaily}
              style={styles.openButton}
            >
              <Text style={styles.openButtonText}>Open Daily</Text>
            </Pressable>
          </View>

          <View style={styles.metricRow}>
            <View style={styles.metricBox}>
              <Text style={styles.metricValue}>{snapshot.completedToday}</Text>
              <Text style={styles.metricLabel}>Done Today</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricValue}>{snapshot.todayRemaining}</Text>
              <Text style={styles.metricLabel}>Scheduled Left</Text>
            </View>
            <View style={styles.metricBox}>
              <Text
                style={[
                  styles.metricValue,
                  snapshot.overdueCount > 0 && styles.metricValueWarning,
                ]}
              >
                {snapshot.overdueCount}
              </Text>
              <Text style={styles.metricLabel}>Overdue</Text>
            </View>
          </View>

          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>Today's progress</Text>
            <Text style={styles.progressValue}>
              {snapshot.todayCompletionRate}%
            </Text>
          </View>
          <View style={styles.progressTrack}>
            <CompletionProgressFill percentage={snapshot.todayCompletionRate} style={styles.progressFill} />
          </View>
        </View>

        <View
          style={[
            styles.summaryCard,
            useThreeColumns && styles.summaryCardColumn,
          ]}
        >
          <View style={styles.summaryHeadingRow}>
            <Text style={styles.summaryTitle}>Weekly Commitments</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open Weekly"
              onPress={onOpenWeekly}
              style={styles.openButton}
            >
              <Text style={styles.openButtonText}>Open Weekly</Text>
            </Pressable>
          </View>

          <Text style={styles.commitmentProgress}>
            {snapshot.commitmentCompleted} of {snapshot.commitmentTotal} complete
          </Text>

          {visibleCommitments.length === 0 ? (
            <Text style={styles.emptyText}>
              No commitments selected for this week yet.
            </Text>
          ) : (
            <View style={styles.commitmentList}>
              {visibleCommitments.map((commitment) => (
                <View key={commitment.id} style={styles.commitmentRow}>
                  <Text style={styles.commitmentCheck}>
                    {commitment.completed ? '✓' : '○'}
                  </Text>
                  <View style={styles.commitmentTextWrap}>
                    <Text
                      numberOfLines={2}
                      style={[
                        styles.commitmentTitle,
                        commitment.completed && styles.completedText,
                      ]}
                    >
                      {commitment.title}
                    </Text>
                    {commitment.linkedToTask ? (
                      <Text style={styles.commitmentSource}>Linked task</Text>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          )}

          {snapshot.commitmentTotal > visibleCommitments.length ? (
            <Text style={styles.moreText}>
              +{snapshot.commitmentTotal - visibleCommitments.length} more in Weekly
            </Text>
          ) : null}
        </View>

        <View style={[
          styles.summaryCard,
          styles.streakCard,
          useThreeColumns && styles.summaryCardColumn,
        ]}>
          <Text style={styles.streakTitle}>Current Streak</Text>
          <Text style={styles.streakValue}>
            {snapshot.currentStreak} {snapshot.currentStreak === 1 ? 'day' : 'days'}
          </Text>
          <Text style={styles.streakLabel}>Longest streak: {snapshot.longestStreak} days</Text>
        </View>
      </View>
    </View>
  );
}

const styles = createAppearanceStyles({
  dashboard: {
    gap: 12,
    backgroundColor: 'transparent',
  },
  dashboardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
  },
  dashboardHeaderText: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  dashboardTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#111827',
  },
  dashboardSubtitle: {
    marginTop: 3,
    fontSize: 12,
    lineHeight: 17,
    color: '#4b5563',
  },
  summaryGrid: {
    gap: 10,
    backgroundColor: 'transparent',
  },
  summaryGridWide: { flexDirection: 'row', alignItems: 'stretch' },
  summaryCard: {
    width: '100%',
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#dbeafe',
    backgroundColor: 'white',
  },
  summaryCardColumn: { flex: 1, minWidth: 0, width: 'auto' },
  summaryHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: 'transparent',
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#111827',
  },
  openButton: {
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 9,
    backgroundColor: '#dbeafe',
  },
  openButtonText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#1d4ed8',
  },
  metricRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    backgroundColor: 'transparent',
  },
  metricBox: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
  },
  metricValue: {
    fontSize: 20,
    fontWeight: '900',
    color: '#111827',
  },
  metricValueWarning: {
    color: '#b45309',
  },
  metricLabel: {
    marginTop: 2,
    fontSize: 9,
    fontWeight: '800',
    color: '#6b7280',
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    backgroundColor: 'transparent',
  },
  progressLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4b5563',
  },
  progressValue: {
    fontSize: 12,
    fontWeight: '900',
    color: '#2563eb',
  },
  progressTrack: {
    height: 9,
    marginTop: 6,
    borderRadius: 999,
    backgroundColor: '#dbeafe',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#2563eb',
  },
  commitmentProgress: {
    marginTop: 10,
    fontSize: 12,
    fontWeight: '800',
    color: '#6d28d9',
  },
  commitmentList: {
    marginTop: 9,
    gap: 7,
    backgroundColor: 'transparent',
  },
  commitmentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'transparent',
  },
  commitmentCheck: {
    width: 18,
    fontSize: 15,
    fontWeight: '900',
    color: '#7c3aed',
  },
  commitmentTextWrap: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  commitmentTitle: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
    color: '#1f2937',
  },
  commitmentSource: {
    marginTop: 1,
    fontSize: 9,
    color: '#7c3aed',
  },
  completedText: {
    textDecorationLine: 'line-through',
    color: '#6b7280',
  },
  emptyText: {
    marginTop: 10,
    fontSize: 12,
    lineHeight: 17,
    color: '#6b7280',
  },
  moreText: {
    marginTop: 8,
    fontSize: 10,
    fontWeight: '800',
    color: '#6d28d9',
  },
  streakCard: { borderColor: '#ddd6fe', backgroundColor: '#f5f3ff' },
  streakTitle: { color: '#111827', fontSize: 15, fontWeight: '900' },
  streakValue: { color: '#6d28d9', fontSize: 25, fontWeight: '900', marginTop: 8 },
  streakLabel: { color: '#5b21b6', fontSize: 12, fontWeight: '700', marginTop: 6 },
});
