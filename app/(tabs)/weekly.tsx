import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  useWindowDimensions,
} from 'react-native';

import { createAppearanceStyles } from '@/components/createAppearanceStyles';
import { ActiveTaskFilters } from '@/components/ActiveTaskFilters';
import { GuidedWeeklyReviewCard } from '@/components/GuidedWeeklyReviewCard';
import { ScreenIntro } from '@/components/ScreenIntro';
import { TaskCardActionsMenu } from '@/components/TaskCardActionsMenu';
import { TaskDatePicker } from '@/components/TaskDatePicker';
import { Text, View } from '@/components/Themed';
import { UnfinishedTaskDecisionsCard } from '@/components/UnfinishedTaskDecisionsCard';
import { WeeklyCommitmentsCard } from '@/components/WeeklyCommitmentsCard';
import { useBrainDumps } from '@/context/BrainDumpContext';
import { useCycle } from '@/context/CycleContext';
import { useGoals } from '@/context/GoalContext';
import { type Task, useTasks } from '@/context/TaskContext';
import { useWeeklyReviews } from '@/context/WeeklyReviewContext';
import {
  createDefaultActiveTaskFilters,
  filterActiveTasks,
} from '@/lib/activeTaskFilters';
import {
  formatDateKey,
  getLocalDateKey,
  getWeekDays,
  isDateKeyOverdue,
} from '@/lib/dateUtils';
import { calculateProgressStats } from '@/lib/progressStats';
import {
  applyWeeklyReviewSnapshot,
  calculateWeeklyReview,
  createWeeklyReviewSnapshot,
} from '@/lib/weeklyReview';

function getPriorityLabel(priority: number) {
  if (priority === 2) return 'High';
  if (priority === 1) return 'Medium';
  return 'Low';
}

function getColumnCount(width: number) {
  if (width >= 1320) return 7;
  if (width >= 980) return 4;
  if (width >= 700) return 2;
  return 1;
}

type DatePickerRequest = {
  task: Task;
  source: 'taskCard' | 'weeklyDecision';
  weekStart: string;
  originalDueDate: string | null;
};

export default function WeeklyScreen() {
  const { width } = useWindowDimensions();
  const [weekOffset, setWeekOffset] = useState(0);
  const [isReviewExpanded, setIsReviewExpanded] = useState(true);
  const [taskFilters, setTaskFilters] = useState(
    createDefaultActiveTaskFilters()
  );
  const [datePickerRequest, setDatePickerRequest] =
    useState<DatePickerRequest | null>(null);

  const [weekGridWidth, setWeekGridWidth] = useState<number | null>(null);
  const gridGap = 12;
  const pageHorizontalPadding = width < 700 ? 24 : 40;
  // Measure the calendar itself so scrollbars do not push Sunday onto a
  // second row. Seven days share the full available width on wide screens.
  const availableGridWidth = Math.max(0, weekGridWidth ?? width - pageHorizontalPadding);
  const columnCount = getColumnCount(availableGridWidth + pageHorizontalPadding);
  const isDesktopWeek = columnCount === 7;
  const isCompactTaskCard = columnCount >= 4;
  const dayColumnWidth = Math.max(0, Math.floor(
    (availableGridWidth - gridGap * (columnCount - 1)) / columnCount
  ));

  const {
    tasks,
    completeTask,
    deleteTask,
    scheduleTask,
    moveTaskToInbox,
    getActiveTasksByDate,
  } = useTasks();

  const { goals } = useGoals();
  const { brainDumps } = useBrainDumps();
  const { cycles } = useCycle();
  const {
    reviews,
    commitments,
    taskDecisions,
    saveReview,
    addCommitment,
    addTaskCommitment,
    toggleCommitment,
    deleteCommitment,
    recordTaskDecision,
    deleteTaskDecision,
  } = useWeeklyReviews();
  const todayDateKey = getLocalDateKey(new Date());

  /*
   * Week navigation is based on real Monday-through-Sunday date ranges.
   * This lets users inspect next week's tasks before that week begins.
   */
  const weekDays = useMemo(
    () => getWeekDays(new Date(), weekOffset),
    [weekOffset]
  );

  const calculatedWeeklyReview = useMemo(
    () =>
      calculateWeeklyReview(
        tasks,
        goals,
        brainDumps,
        new Date(),
        weekOffset
      ),
    [tasks, goals, brainDumps, weekOffset]
  );

  /*
   * Streaks describe the user's current overall consistency, so they are
   * displayed only while reviewing the current week.
   */
  const currentProgressStats = useMemo(
    () => calculateProgressStats(tasks),
    [tasks]
  );

  /*
   * Wide desktop layouts start with the review collapsed so the full week
   * stays visible. Narrow layouts keep the current-week summary expanded.
   * Resizing the browser automatically switches between those defaults.
   */
  useEffect(() => {
    setIsReviewExpanded(weekOffset === 0 && !isDesktopWeek);
  }, [weekOffset, isDesktopWeek]);

  const firstDate = weekDays[0].dateKey;
  const lastDate = weekDays[6].dateKey;
  const weekLabel = `${formatDateKey(firstDate, {
    month: 'short',
    day: 'numeric',
  })} – ${formatDateKey(lastDate, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`;

  const selectedCycle = useMemo(
    () =>
      cycles.find(
        (cycle) =>
          cycle.startDate <= lastDate && cycle.endDate >= firstDate
      ) ?? null,
    [cycles, firstDate, lastDate]
  );
  const storedWeeklyReview =
    reviews.find((review) => review.weekStart === firstDate) ?? null;
  const weeklyReview = storedWeeklyReview
    ? applyWeeklyReviewSnapshot(
        calculatedWeeklyReview,
        storedWeeklyReview
      )
    : calculatedWeeklyReview;
  const weekCommitments = commitments.filter(
    (commitment) => commitment.weekStart === firstDate
  );
  const weekTaskDecisions = taskDecisions.filter(
    (decision) => decision.weekStart === firstDate
  );

  const reviewGoalCount =
    weeklyReview.status === 'future'
      ? weeklyReview.scheduledGoalCount
      : weeklyReview.goalsProgressedCount;

  const weekTasks = useMemo(
    () =>
      tasks.filter(
        (task) =>
          !task.completed &&
          task.dueDate !== null &&
          task.dueDate >= firstDate &&
          task.dueDate <= lastDate
      ),
    [tasks, firstDate, lastDate]
  );
  const commitmentTaskOptions = useMemo(
    () =>
      tasks.filter(
        (task) =>
          !task.completed &&
          (task.dueDate === null ||
            (task.dueDate >= firstDate && task.dueDate <= lastDate))
      ),
    [tasks, firstDate, lastDate]
  );
  const decisionTasks = useMemo(
    () =>
      weeklyReview.status === 'current'
        ? weekTasks.filter(
            (task) =>
              task.dueDate !== null && task.dueDate <= todayDateKey
          )
        : weekTasks,
    [weekTasks, weeklyReview.status, todayDateKey]
  );
  const filteredWeekTasks = useMemo(
    () => filterActiveTasks(weekTasks, taskFilters),
    [weekTasks, taskFilters]
  );

  async function handleScheduleDate(dateKey: string) {
    if (!datePickerRequest) return;

    const { task, source, weekStart, originalDueDate } = datePickerRequest;

    try {
      if (source === 'weeklyDecision') {
        if (!originalDueDate) {
          throw new Error('The task needs its original scheduled date for this decision.');
        }
        // The backend moves the task and records its history together.
        // Keep the review week captured when the date picker was opened.
        await recordTaskDecision({
          weekStart,
          taskId: task.id,
          taskTitle: task.title,
          originalDueDate,
          action: 'reschedule',
          resolvedDueDate: dateKey,
          recurringRuleId: task.recurringRuleId,
          recurrenceOccurrenceDate: task.recurrenceOccurrenceDate,
        });
      } else {
        // Ordinary task-card rescheduling does not create a weekly decision.
        await scheduleTask(task.id, dateKey);
      }

      setDatePickerRequest(null);
    } catch (error) {
      Alert.alert(
        'Could Not Schedule Task',
        error instanceof Error
          ? error.message
          : 'WeekFlow could not update that task.'
      );
    }
  }

  async function handleSaveWeeklyReview(reflection: {
    whatWentWell?: string;
    whatCausedProblems?: string;
    whatLearned?: string;
    whatChangeNextWeek?: string;
    nextWeekFocus?: string;
  }) {
    await saveReview(
      firstDate,
      selectedCycle?.id ?? null,
      reflection,
      createWeeklyReviewSnapshot(calculatedWeeklyReview)
    );
  }

  async function handleUnfinishedTaskDecision(
    task: Task,
    action: 'nextWeek' | 'inbox' | 'keep' | 'delete'
  ) {
    if (!task.dueDate) return;

    const originalDueDate = task.dueDate;

    try {
      // Send the live task ID even for delete. Python reads the task's current
      // title and recurring identity, applies the action, and saves its history
      // in one transaction. The API client calculates nextWeek as +7 days.
      await recordTaskDecision({
        weekStart: firstDate,
        taskId: task.id,
        taskTitle: task.title,
        originalDueDate,
        action,
        resolvedDueDate: null,
        recurringRuleId: task.recurringRuleId,
        recurrenceOccurrenceDate: task.recurrenceOccurrenceDate,
      });
    } catch (error) {
      Alert.alert(
        'Could Not Apply Decision',
        error instanceof Error
          ? error.message
          : 'WeekFlow could not apply that unfinished-task decision.'
      );
    }
  }

  return (
    <>
      <TaskDatePicker
        visible={datePickerRequest !== null}
        taskTitle={datePickerRequest?.task.title}
        initialDateKey={datePickerRequest?.task.dueDate}
        minimumDateKey={todayDateKey}
        onCancel={() => setDatePickerRequest(null)}
        onSelectDate={handleScheduleDate}
      />

      <ScrollView
        style={styles.page}
        contentContainerStyle={[
          styles.content,
          width < 700 && styles.contentNarrow,
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
      <ScreenIntro
        title="Weekly Tasks"
        subtitle="View scheduled tasks by their real calendar dates."
      />

      <View style={styles.weekNavigationCard}>
        <Text style={styles.weekLabel}>{weekLabel}</Text>

        <View
          style={[
            styles.weekNavigationRow,
            width < 520 && styles.weekNavigationRowNarrow,
          ]}
        >
          <Pressable
            style={styles.navigationButton}
            onPress={() => setWeekOffset((current) => current - 1)}
          >
            <Text style={styles.navigationButtonText}>Previous</Text>
          </Pressable>

          <Pressable
            style={[
              styles.navigationButton,
              weekOffset === 0 && styles.navigationButtonSelected,
            ]}
            onPress={() => setWeekOffset(0)}
          >
            <Text
              style={[
                styles.navigationButtonText,
                weekOffset === 0 && styles.navigationButtonTextSelected,
              ]}
            >
              This Week
            </Text>
          </Pressable>

          <Pressable
            style={styles.navigationButton}
            onPress={() => setWeekOffset((current) => current + 1)}
          >
            <Text style={styles.navigationButtonText}>Next</Text>
          </Pressable>
        </View>
      </View>

      <View
        style={[
          styles.reviewCard,
          weeklyReview.status === 'past' && styles.pastReviewCard,
          weeklyReview.status === 'future' && styles.futureReviewCard,
        ]}
      >
        <Pressable
          style={styles.reviewHeader}
          onPress={() =>
            setIsReviewExpanded((current) => !current)
          }
          accessibilityRole="button"
          accessibilityState={{ expanded: isReviewExpanded }}
          accessibilityLabel={`${weeklyReview.title}. ${
            isReviewExpanded ? 'Collapse' : 'Expand'
          } weekly summary.`}
        >
          <View style={styles.reviewHeaderText}>
            <Text style={styles.reviewTitle}>
              {weeklyReview.title}
            </Text>

            <Text style={styles.reviewCollapsedSummary}>
              {weeklyReview.collapsedSummary}
            </Text>
          </View>

          <Text style={styles.reviewChevron}>
            {isReviewExpanded ? '▼' : '▶'}
          </Text>
        </Pressable>

        {isReviewExpanded ? (
          <View style={styles.reviewBody}>
            <View style={styles.summaryList}>
              {weeklyReview.summaryLines.map((line, index) => (
                <Text
                  key={`${line}-${index}`}
                  style={styles.summaryLine}
                >
                  • {line}
                </Text>
              ))}
            </View>

            <View style={styles.reviewMetrics}>
              <View style={styles.metricCard}>
                <Text style={styles.metricValue}>
                  {weeklyReview.status === 'future'
                    ? weeklyReview.unfinishedCount
                    : weeklyReview.completedCount}
                </Text>
                <Text style={styles.metricLabel}>
                  {weeklyReview.status === 'future'
                    ? 'Scheduled'
                    : 'Completed'}
                </Text>
              </View>

              <View style={styles.metricCard}>
                <Text style={styles.metricValue}>
                  {weeklyReview.unfinishedCount}
                </Text>
                <Text style={styles.metricLabel}>
                  {weeklyReview.status === 'future'
                    ? 'Planned'
                    : 'Remaining'}
                </Text>
              </View>

              <View style={styles.metricCard}>
                <Text style={styles.metricValue}>
                  {weeklyReview.status === 'future'
                    ? reviewGoalCount
                    : `${weeklyReview.completionRate}%`}
                </Text>
                <Text style={styles.metricLabel}>
                  {weeklyReview.status === 'future'
                    ? 'Linked Goals'
                    : 'Completion'}
                </Text>
              </View>

              <View style={styles.metricCard}>
                <Text style={styles.metricValue}>
                  {reviewGoalCount}
                </Text>
                <Text style={styles.metricLabel}>
                  {weeklyReview.status === 'future'
                    ? 'Goals'
                    : 'Goals Progressed'}
                </Text>
              </View>
            </View>

            {weeklyReview.status === 'current' ? (
              <View style={styles.streakRow}>
                <View style={styles.streakBadge}>
                  <Text style={styles.streakIcon}>🔥</Text>
                  <View style={styles.transparentView}>
                    <Text style={styles.streakValue}>
                      {currentProgressStats.currentStreak}
                    </Text>
                    <Text style={styles.streakLabel}>
                      Current Streak
                    </Text>
                  </View>
                </View>

                <View style={styles.streakBadge}>
                  <Text style={styles.streakIcon}>🏆</Text>
                  <View style={styles.transparentView}>
                    <Text style={styles.streakValue}>
                      {currentProgressStats.longestStreak}
                    </Text>
                    <Text style={styles.streakLabel}>
                      Longest Streak
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>

      <GuidedWeeklyReviewCard
        weekLabel={weekLabel}
        status={weeklyReview.status}
        review={weeklyReview}
        storedReview={storedWeeklyReview}
        onSave={handleSaveWeeklyReview}
      />

      <WeeklyCommitmentsCard
        weekLabel={weekLabel}
        status={weeklyReview.status}
        commitments={weekCommitments}
        tasks={tasks}
        taskOptions={commitmentTaskOptions}
        onAdd={(title) =>
          addCommitment(firstDate, selectedCycle?.id ?? null, title)
        }
        onAddTask={(taskId) =>
          addTaskCommitment(firstDate, selectedCycle?.id ?? null, taskId)
        }
        onToggle={toggleCommitment}
        onDelete={deleteCommitment}
      />

      <UnfinishedTaskDecisionsCard
        status={weeklyReview.status}
        weekLabel={weekLabel}
        tasks={decisionTasks}
        decisions={weekTaskDecisions}
        onChooseDate={(task) =>
          setDatePickerRequest({
            task,
            source: 'weeklyDecision',
            weekStart: firstDate,
            originalDueDate: task.dueDate,
          })
        }
        onDecision={handleUnfinishedTaskDecision}
        onUndoKeep={deleteTaskDecision}
      />

      <ActiveTaskFilters
        goals={goals}
        filters={taskFilters}
        onChange={setTaskFilters}
        totalCount={weekTasks.length}
        resultCount={filteredWeekTasks.length}
        scheduleChoices={['all', 'overdue', 'today', 'upcoming']}
      />

      <View
        onLayout={event => setWeekGridWidth(event.nativeEvent.layout.width)}
        style={[styles.weekGrid, { width: '100%', gap: gridGap }]}
      >
        {weekDays.map((calendarDay) => {
          const unfilteredDayTasks = getActiveTasksByDate(
            calendarDay.dateKey
          );
          const dayTasks = filteredWeekTasks.filter(
            (task) => task.dueDate === calendarDay.dateKey
          );

          return (
            <View
              key={calendarDay.dateKey}
              style={[
                styles.daySection,
                { width: dayColumnWidth },
                calendarDay.isToday && styles.todaySection,
              ]}
            >
              <View style={styles.dayHeaderRow}>
                <View style={styles.transparentView}>
                  <Text
                    style={[
                      styles.dayTitle,
                      isDesktopWeek && styles.dayTitleDesktop,
                    ]}
                  >
                    {calendarDay.dayName}
                  </Text>
                  <Text
                    style={[
                      styles.dayDate,
                      isDesktopWeek && styles.dayDateDesktop,
                    ]}
                  >
                    {formatDateKey(calendarDay.dateKey, {
                      month: isDesktopWeek ? 'short' : 'long',
                      day: 'numeric',
                    })}
                  </Text>
                </View>

                {calendarDay.isToday ? (
                  <Text
                    style={[
                      styles.todayBadge,
                      isDesktopWeek && styles.todayBadgeDesktop,
                    ]}
                  >
                    Today
                  </Text>
                ) : null}
              </View>

              <View style={styles.dayCountRow}>
                <Text style={styles.dayCountText}>
                  {dayTasks.length}{' '}
                  {dayTasks.length === 1 ? 'task' : 'tasks'}
                </Text>
              </View>

              {dayTasks.length === 0 ? (
                <View style={styles.emptyDayCard}>
                  <Text style={styles.emptyDayText}>
                    {unfilteredDayTasks.length > 0
                      ? 'No matches for current filters.'
                      : 'Nothing scheduled.'}
                  </Text>
                </View>
              ) : (
                <View style={styles.taskList}>
                  {dayTasks.map((task) => {
                    const linkedGoal = goals.find(
                      (goal) => goal.id === task.goalId
                    );
                    const isOverdue = isDateKeyOverdue(task.dueDate);

                    return (
                      <View
                        key={task.id}
                        style={[
                          styles.taskCard,
                          isCompactTaskCard && styles.taskCardCompact,
                          isOverdue && styles.overdueTaskCard,
                        ]}
                      >
                        <View style={styles.taskTextWrap}>
                          <View style={styles.taskTitleRow}>
                            <Text
                              style={[
                                styles.taskTitle,
                                isCompactTaskCard &&
                                  styles.taskTitleCompact,
                              ]}
                            >
                              {task.title}
                            </Text>

                            {isOverdue ? (
                              <Text style={styles.overdueBadge}>
                                Overdue
                              </Text>
                            ) : null}
                          </View>

                          <Text
                            style={[
                              styles.taskMeta,
                              isOverdue && styles.overdueText,
                            ]}
                          >
                            Due:{' '}
                            {task.dueDate
                              ? formatDateKey(task.dueDate)
                              : task.day}
                          </Text>

                          <Text style={styles.taskMeta}>
                            {getPriorityLabel(task.priority)} priority
                          </Text>

                          {linkedGoal ? (
                            <Text
                              style={styles.taskMeta}
                              numberOfLines={isCompactTaskCard ? 1 : undefined}
                            >
                              Goal: {linkedGoal.title}
                            </Text>
                          ) : null}

                          {task.notes ? (
                            <Text
                              style={styles.taskNotes}
                              numberOfLines={isCompactTaskCard ? 2 : undefined}
                            >
                              {task.notes}
                            </Text>
                          ) : null}
                        </View>

                        <TaskCardActionsMenu
                          task={task}
                          weekStart={firstDate}
                          commitmentDisabled={
                            weeklyReview.status === 'past'
                          }
                          compact={isCompactTaskCard}
                          showMoveToToday={isOverdue}
                          onMoveToToday={() =>
                            scheduleTask(task.id, todayDateKey)
                          }
                          onReschedule={() =>
                            setDatePickerRequest({
                              task,
                              source: 'taskCard',
                              weekStart: firstDate,
                              originalDueDate: task.dueDate,
                            })
                          }
                          onMoveToInbox={() => moveTaskToInbox(task.id)}
                          onComplete={() => completeTask(task.id)}
                          onDelete={() => deleteTask(task.id)}
                        />
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          );
        })}
        </View>
      </ScrollView>
    </>
  );
}

const styles = createAppearanceStyles({
  page: { flex: 1 },
  content: {
    width: '100%',
    alignSelf: 'center',
    padding: 20,
    paddingBottom: 40,
  },
  contentNarrow: {
    paddingHorizontal: 12,
  },
  weekNavigationCard: {
    padding: 16,
    borderRadius: 14,
    backgroundColor: '#eff6ff',
    marginBottom: 18,
  },
  weekLabel: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
    textAlign: 'center',
  },
  weekNavigationRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    backgroundColor: 'transparent',
  },
  weekNavigationRowNarrow: {
    flexDirection: 'column',
  },
  navigationButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    backgroundColor: 'white',
    alignItems: 'center',
  },
  navigationButtonSelected: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  navigationButtonText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2563eb',
  },
  navigationButtonTextSelected: { color: 'white' },
  reviewCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    backgroundColor: '#eff6ff',
    marginBottom: 18,
    overflow: 'hidden',
  },
  pastReviewCard: {
    borderColor: '#bbf7d0',
    backgroundColor: '#f0fdf4',
  },
  futureReviewCard: {
    borderColor: '#ddd6fe',
    backgroundColor: '#f5f3ff',
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 16,
    backgroundColor: 'transparent',
  },
  reviewHeaderText: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  reviewTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#111827',
    marginBottom: 3,
  },
  reviewCollapsedSummary: {
    fontSize: 13,
    color: '#4b5563',
  },
  reviewChevron: {
    fontSize: 18,
    fontWeight: '900',
    color: '#2563eb',
  },
  reviewBody: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    backgroundColor: 'transparent',
  },
  summaryList: {
    gap: 7,
    marginBottom: 14,
    backgroundColor: 'transparent',
  },
  summaryLine: {
    fontSize: 14,
    lineHeight: 20,
    color: '#374151',
  },
  reviewMetrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    backgroundColor: 'transparent',
  },
  metricCard: {
    flexGrow: 1,
    flexBasis: 220,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: 'white',
    alignItems: 'center',
  },
  metricValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#111827',
  },
  metricLabel: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: '700',
    color: '#6b7280',
    textAlign: 'center',
  },
  streakRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 12,
    backgroundColor: 'transparent',
  },
  streakBadge: {
    flexGrow: 1,
    flexBasis: 220,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  streakIcon: {
    fontSize: 24,
  },
  streakValue: {
    fontSize: 18,
    fontWeight: '900',
    color: '#111827',
  },
  streakLabel: {
    fontSize: 11,
    color: '#6b7280',
    fontWeight: '700',
  },
  weekGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    backgroundColor: 'transparent',
  },
  daySection: {
    minHeight: 220,
    alignSelf: 'flex-start',
    backgroundColor: 'white',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  todaySection: {
    borderWidth: 3,
    borderColor: '#2563eb',
  },
  dayHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 6,
    marginBottom: 8,
    backgroundColor: 'transparent',
  },
  transparentView: { backgroundColor: 'transparent' },
  dayTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#111827',
  },
  dayTitleDesktop: {
    fontSize: 16,
  },
  dayDate: {
    marginTop: 2,
    fontSize: 14,
    color: '#6b7280',
  },
  dayDateDesktop: {
    fontSize: 12,
  },
  todayBadge: {
    color: '#2563eb',
    backgroundColor: '#dbeafe',
    fontWeight: '800',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
    overflow: 'hidden',
  },
  todayBadgeDesktop: {
    fontSize: 10,
    paddingVertical: 3,
    paddingHorizontal: 6,
  },
  dayCountRow: {
    paddingVertical: 7,
    paddingHorizontal: 9,
    marginBottom: 9,
    borderRadius: 9,
    backgroundColor: '#f3f4f6',
  },
  dayCountText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4b5563',
  },
  emptyDayCard: {
    minHeight: 100,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#d1d5db',
    backgroundColor: '#f9fafb',
  },
  emptyDayText: {
    fontSize: 13,
    color: '#6b7280',
    textAlign: 'center',
  },
  taskList: { gap: 8, backgroundColor: 'transparent' },
  taskCard: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: 'white',
    gap: 12,
  },
  taskCardCompact: {
    padding: 10,
    gap: 9,
  },
  overdueTaskCard: {
    borderColor: '#f87171',
    backgroundColor: '#fef2f2',
  },
  taskTextWrap: { backgroundColor: 'transparent' },
  taskTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    backgroundColor: 'transparent',
  },
  taskTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },
  taskTitleCompact: {
    fontSize: 14,
  },
  overdueBadge: {
    fontSize: 9,
    fontWeight: '900',
    color: '#991b1b',
    backgroundColor: '#fee2e2',
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  taskMeta: { marginTop: 4, fontSize: 11, color: '#6b7280' },
  overdueText: { color: '#b91c1c', fontWeight: '800' },
  taskNotes: {
    marginTop: 6,
    fontSize: 12,
    color: '#374151',
    lineHeight: 17,
  },
});
