import { useEffect, useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions } from 'react-native';

import { MilestonePulse } from '@/components/CompletionFeedbackMotion';
import { createAppearanceStyles } from '@/components/createAppearanceStyles';
import { Text, View } from '@/components/Themed';
import {
  differenceInCalendarDays,
  PLANNING_CYCLE_DAYS,
  PLANNING_CYCLE_WEEKS,
} from '@/lib/cycleUtils';
import type { DashboardGoalSummary } from '@/lib/dashboardUtils';
import { formatDateKey, parseLocalDateKey } from '@/lib/dateUtils';
import type { GoalMilestone } from '@/lib/goalMilestoneStorage';
import type { StoredGoal } from '@/lib/goalStorage';
import { getGoalDateKey } from '@/lib/goalUtils';

const GOALS_VIEW_KEY = 'weekflow.goalsOverview';
type GoalsView = 'Timeline' | 'Cards';

type Props = {
  cycleStartDate: string;
  cycleEndDate: string;
  goals: StoredGoal[];
  goalSummaries: DashboardGoalSummary[];
  tasks: readonly { goalId: number | null; completed: boolean }[];
  milestones: GoalMilestone[];
};

const weeks = Array.from({ length: PLANNING_CYCLE_WEEKS }, (_, index) => index + 1);

function percent(dayOffset: number): `${number}%` {
  return `${100 * dayOffset / PLANNING_CYCLE_DAYS}%`;
}

function dateOffset(dateKey: string, cycleStart: Date) {
  const date = parseLocalDateKey(dateKey);
  return date ? differenceInCalendarDays(date, cycleStart) : null;
}

function shortDate(dateKey: string) {
  return formatDateKey(dateKey, { month: 'short', day: 'numeric' });
}

function HealthBadge({ status, label }: { status: DashboardGoalSummary['healthStatus']; label: string }) {
  const [background, color] = healthStyles[status];
  return (
    <View style={[styles.healthBadge, background]}>
      <Text style={[styles.healthText, color]}>{label}</Text>
    </View>
  );
}

function linkedTaskLabel(done: number, total: number) {
  return total ? `${done} of ${total} linked tasks done` : 'No linked tasks';
}

function GoalOverviewCards({ goals, twoColumns }: { goals: DashboardGoalSummary[]; twoColumns: boolean }) {
  if (goals.length === 0) {
    return <Text style={styles.muted}>No active goals are assigned to this cycle yet.</Text>;
  }

  const columnCount = twoColumns ? 2 : 1;
  const cardRows = Array.from({ length: Math.ceil(goals.length / columnCount) }, (_, index) =>
    goals.slice(index * columnCount, (index + 1) * columnCount)
  );

  return (
    <View style={styles.cards}>
      {cardRows.map(row => (
        <View key={row[0].id} style={styles.cardRow}>
          {row.map(goal => (
            <View key={goal.id} style={styles.goalCard}>
              <View style={styles.header}>
                <Text style={styles.goalName}>{goal.title}</Text>
                <HealthBadge status={goal.healthStatus} label={goal.healthLabel} />
              </View>
              <Text style={styles.muted}>
                {linkedTaskLabel(goal.taskCompleted, goal.taskTotal)}
                {goal.milestoneTotal > 0
                  ? ` · ${goal.milestoneCompleted} of ${goal.milestoneTotal} milestones`
                  : ''}
              </Text>
              <Text style={styles.muted}>{goal.healthReason}</Text>
              {goal.taskTotal > 0 && (
                <View style={styles.cardProgress} accessibilityLabel={`${goal.taskProgress}% of linked tasks done`}>
                  <View style={[styles.barFill, { width: `${goal.taskProgress}%` }]} />
                </View>
              )}
            </View>
          ))}
          {twoColumns && row.length === 1 && <View style={styles.cardSpacer} />}
        </View>
      ))}
    </View>
  );
}

export function GoalTimelineOverview({
  cycleStartDate, cycleEndDate, goals, goalSummaries, tasks, milestones,
}: Props) {
  const { width, fontScale } = useWindowDimensions();
  const twoColumns = width / Math.max(1, fontScale) >= 740;
  const [mode, setMode] = useState<GoalsView>('Timeline');

  useEffect(() => {
    try {
      const saved = typeof window === 'undefined' ? null : window.localStorage?.getItem(GOALS_VIEW_KEY);
      if (saved === 'Cards' || saved === 'Timeline') setMode(saved);
    } catch {
      // Keep the default when browser storage is unavailable.
    }
  }, []);

  function selectMode(view: GoalsView) {
    setMode(view);
    try {
      if (typeof window !== 'undefined') window.localStorage?.setItem(GOALS_VIEW_KEY, view);
    } catch {
      // The choice still takes effect in the current view.
    }
  }
  const [selection, setSelection] = useState<{ date: string; goalId: number } | null>(null);
  const start = parseLocalDateKey(cycleStartDate);
  if (!start) return null;

  const today = differenceInCalendarDays(new Date(), start);
  const showToday = today >= 0 && today < PLANNING_CYCLE_DAYS;
  const byId = new Map(goals.map(goal => [goal.id, goal]));
  const summaryById = new Map(goalSummaries.map(summary => [summary.id, summary]));
  const activeGoals = goalSummaries.flatMap(({ id }) => {
    const goal = byId.get(id);
    return goal ? [goal] : [];
  });
  const orderedGoals = [...activeGoals, ...goals.filter(goal => goal.completed)];
  const rows = mode === 'Timeline' ? orderedGoals.map(goal => {
    const summary = summaryById.get(goal.id);
    const startKey = parseLocalDateKey(goal.startDate) ? goal.startDate : getGoalDateKey(goal.startDate);
    const endKey = parseLocalDateKey(goal.endDate) ? goal.endDate : getGoalDateKey(goal.endDate);
    const firstDay = dateOffset(startKey, start);
    const lastDay = dateOffset(endKey, start);
    const barStart = firstDay === null ? 0 : Math.max(0, firstDay);
    const barEnd = lastDay === null ? 0 : Math.min(PLANNING_CYCLE_DAYS, lastDay + 1);
    const visible = firstDay !== null && lastDay !== null && barEnd > barStart;
    const linkedTasks = summary ? [] : tasks.filter(task => task.goalId === goal.id);
    const total = summary?.taskTotal ?? linkedTasks.length;
    const done = summary?.taskCompleted ?? linkedTasks.filter(task => task.completed).length;
    const progress = summary?.taskProgress ?? (total ? Math.round(100 * done / total) : 0);
    const goalMilestones = milestones.filter(milestone => milestone.goalId === goal.id);
    const pins = goalMilestones.flatMap(milestone => {
      if (!milestone.targetDate) return [];
      const offset = dateOffset(milestone.targetDate, start);
      return offset !== null && offset >= 0 && offset < PLANNING_CYCLE_DAYS
        ? [{ milestone, offset }] : [];
    });
    const healthStatus = summary?.healthStatus ?? 'completed';
    const healthLabel = summary?.healthLabel ?? 'Completed';
    return { goal, startKey, endKey, barStart, barEnd, visible, total, done, progress,
      goalMilestones, pins, healthStatus, healthLabel, healthReason: summary?.healthReason };
  }) : [];
  const selectedRow = selection?.date === cycleStartDate
    ? rows.find(row => row.goal.id === selection.goalId)
    : undefined;

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text accessibilityRole="header" style={styles.title}>Active Goals</Text>
          <Text style={styles.muted}>
            {goalSummaries.length} active · {shortDate(cycleStartDate)} – {shortDate(cycleEndDate)}
          </Text>
        </View>
        <View style={styles.modeButtons}>
          {(['Timeline', 'Cards'] as const).map(view => (
            <Pressable
              key={view}
              accessibilityRole="button"
              accessibilityState={{ selected: mode === view }}
              onPress={() => selectMode(view)}
              style={[styles.modeButton, mode === view && styles.modeSelected]}
            >
              <Text style={[styles.modeLabel, mode === view && styles.modeLabelSelected]}>{view}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {mode === 'Cards' ? (
        <GoalOverviewCards goals={goalSummaries} twoColumns={twoColumns} />
      ) : rows.length === 0 ? (
        <Text style={styles.muted}>Add a goal to see it on the timeline.</Text>
      ) : (
        <>
          <Text style={styles.muted}>
            Fill shows linked-task progress · ◆ Dated milestone{showToday ? ' · Orange line is today' : ''}
          </Text>
          <ScrollView horizontal contentContainerStyle={styles.chartContent} showsHorizontalScrollIndicator>
            <View style={styles.chart}>
              <View style={styles.row}>
                <Text style={[styles.nameColumn, styles.muted]}>Goal</Text>
                <View style={styles.lane}>
                  <View style={styles.weeks}>
                    {weeks.map(week => (
                      <Text key={week} style={styles.weekLabel}>W{week}</Text>
                    ))}
                  </View>
                </View>
              </View>
              {rows.map(row => {
                const expanded = selectedRow?.goal.id === row.goal.id;
                const linkedTasks = linkedTaskLabel(row.done, row.total);

                return (
                  <Pressable
                    key={row.goal.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${row.goal.title}, ${shortDate(row.startKey)} to ${shortDate(row.endKey)}, ${linkedTasks}, ${row.healthLabel}`}
                    accessibilityState={{ expanded }}
                    onPress={() => setSelection(expanded ? null : { date: cycleStartDate, goalId: row.goal.id })}
                    style={[styles.row, styles.goalRow, expanded && styles.selectedRow]}
                  >
                    <View style={styles.nameColumn}>
                      <Text style={styles.goalName}>{row.goal.title}</Text>
                      <Text style={styles.muted}>{linkedTasks}{row.total > 0 ? ` · ${row.progress}%` : ''}</Text>
                      <HealthBadge status={row.healthStatus} label={row.healthLabel} />
                    </View>
                    <View style={styles.lane}>
                      <View style={styles.weeks} pointerEvents="none">
                        {weeks.map(week => <View key={week} style={styles.weekGrid} />)}
                      </View>
                      {row.visible && (
                        <View pointerEvents="none" style={[
                          styles.bar,
                          row.goal.completed && styles.completedBar,
                          { left: percent(row.barStart), width: percent(row.barEnd - row.barStart) },
                        ]}>
                          {(row.progress > 0) && (
                            <View style={[
                              styles.barFill,
                              row.goal.completed && styles.completedBarFill,
                              { width: `${row.progress}%` },
                            ]} />
                          )}
                        </View>
                      )}
                      {row.pins.map(({ milestone, offset }) => (
                        <View key={milestone.id} pointerEvents="none" style={[
                          styles.pin, { left: percent(offset + 0.5) },
                        ]}>
                          <MilestonePulse id={milestone.id} completed={milestone.completed}>
                            <View style={styles.pinGlyph}>
                              <View style={[styles.diamond, milestone.completed && styles.diamondCompleted]} />
                              {milestone.completed && <Text style={styles.pinCheck}>✓</Text>}
                            </View>
                          </MilestonePulse>
                        </View>
                      ))}
                      {showToday && <View pointerEvents="none" style={[styles.today, { left: percent(today + 0.5) }]} />}
                      {!row.visible && <Text style={styles.outside}>Outside this cycle</Text>}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
          {selectedRow && (
            <View accessibilityLiveRegion="polite" style={styles.details}>
              <Text style={styles.goalName}>{selectedRow.goal.title}</Text>
              <Text style={styles.muted}>
                {shortDate(selectedRow.startKey)} – {shortDate(selectedRow.endKey)}
                {' · '}{selectedRow.done} of {selectedRow.total} linked tasks done
              </Text>
              {selectedRow.healthReason && <Text style={styles.muted}>{selectedRow.healthReason}</Text>}
              {selectedRow.goalMilestones.map(milestone => (
                <Text key={milestone.id} style={styles.muted}>
                  {milestone.completed ? '✓' : '◆'} {milestone.title}
                  {milestone.targetDate ? ` · ${shortDate(milestone.targetDate)}` : ' · No target date'}
                </Text>
              ))}
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = createAppearanceStyles({
  panel: {
    width: '100%', padding: 16, borderRadius: 16, borderWidth: 1, borderColor: '#dbeafe',
    backgroundColor: '#ffffff', gap: 12,
  },
  header: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between',
    alignItems: 'center', gap: 8, backgroundColor: 'transparent',
  },
  headerText: { gap: 3, backgroundColor: 'transparent' },
  modeButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, backgroundColor: 'transparent' },
  modeButton: { minHeight: 42, justifyContent: 'center', borderRadius: 8, paddingHorizontal: 11 },
  modeSelected: { backgroundColor: '#2563eb' },
  modeLabel: { color: '#1d4ed8', fontSize: 13, fontWeight: '800' },
  modeLabelSelected: { color: '#ffffff' },
  cards: { gap: 10, backgroundColor: 'transparent' },
  cardRow: { flexDirection: 'row', gap: 10, backgroundColor: 'transparent' },
  goalCard: {
    flex: 1, minWidth: 0, gap: 6, padding: 12, borderRadius: 12,
    borderWidth: 1, borderColor: '#dbeafe', backgroundColor: '#f8fbff',
  },
  cardSpacer: { flex: 1, backgroundColor: 'transparent' },
  cardProgress: { height: 7, borderRadius: 6, overflow: 'hidden', backgroundColor: '#dbeafe' },
  healthBadge: { alignSelf: 'flex-start', paddingVertical: 3, paddingHorizontal: 7, borderRadius: 8 },
  healthText: { fontSize: 11, fontWeight: '800' },
  healthHealthy: { backgroundColor: '#dcfce7' },
  healthHealthyText: { color: '#166534' },
  healthAttention: { backgroundColor: '#fef3c7' },
  healthAttentionText: { color: '#92400e' },
  healthNoActivity: { backgroundColor: '#e5e7eb' },
  healthNoActivityText: { color: '#4b5563' },
  title: { color: '#111827', fontSize: 18, fontWeight: '800' },
  muted: { color: '#4b5563', fontSize: 12 },
  chartContent: { flexGrow: 1 },
  chart: { minWidth: 656, flexGrow: 1, backgroundColor: 'transparent' },
  row: { flexDirection: 'row', alignItems: 'stretch', minHeight: 24, backgroundColor: 'transparent' },
  goalRow: { minHeight: 53, borderTopWidth: 1, borderTopColor: '#e2e8f0' },
  selectedRow: { backgroundColor: '#f8fbff' },
  nameColumn: { width: 216, paddingVertical: 9, paddingRight: 10, gap: 4, backgroundColor: 'transparent' },
  goalName: { color: '#111827', fontSize: 14, fontWeight: '700' },
  lane: { flex: 1, justifyContent: 'center', backgroundColor: 'transparent' },
  weeks: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    flexDirection: 'row', backgroundColor: 'transparent' },
  weekLabel: { flex: 1, color: '#4b5563', textAlign: 'center', fontSize: 11, paddingTop: 5 },
  weekGrid: { flex: 1, borderLeftWidth: 1, borderLeftColor: '#e2e8f0', backgroundColor: 'transparent' },
  bar: { position: 'absolute', height: 16, borderRadius: 4, backgroundColor: '#dbeafe', overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: '#2563eb' },
  completedBar: { backgroundColor: '#dcfce7' },
  completedBarFill: { backgroundColor: '#15803d' },
  pin: { position: 'absolute', width: 12, marginLeft: -6, zIndex: 1, backgroundColor: 'transparent' },
  pinGlyph: { width: 12, height: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent' },
  diamond: {
    width: 10, height: 10, backgroundColor: '#fff',
    transform: [{ rotate: '45deg' }], borderWidth: 1, borderColor: '#000',
  },
  diamondCompleted: { width: 12, height: 12 },
  pinCheck: { position: 'absolute', fontSize: 10, lineHeight: 12, fontWeight: '900', color: '#000' },
  today: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: '#f97316' },
  outside: { color: '#4b5563', fontSize: 12, paddingLeft: 8 },
  details: { backgroundColor: '#eff6ff', borderRadius: 10, padding: 12, gap: 4 },
});

const healthStyles = {
  healthy: [styles.healthHealthy, styles.healthHealthyText],
  needsAttention: [styles.healthAttention, styles.healthAttentionText],
  noActivity: [styles.healthNoActivity, styles.healthNoActivityText],
  completed: [styles.healthHealthy, styles.healthHealthyText],
} as const;
