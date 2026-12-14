import { addDays, getLocalDateKey } from './dateUtils';

export const COMPLETION_FEEDBACK_OPTIONS = [
  { key: 'task', label: 'Task completion', description: 'Bounce the checkmark and animate today’s progress.' },
  { key: 'dayClear', label: 'Today’s list is clear', description: 'Celebrate finishing your last task scheduled for today, once per day.' },
  { key: 'milestone', label: 'Milestone reached', description: 'Show a message and pulse the milestone marker on the timeline.' },
  { key: 'welcomeBack', label: 'Welcome back', description: 'Show a small greeting when you finish your first task after a break.' },
  { key: 'goal', label: 'Goal finished', description: 'Celebrate with a recap of completed tasks and milestones.' },
] as const;

export type CompletionFeedbackKey = typeof COMPLETION_FEEDBACK_OPTIONS[number]['key'];
export type CompletionFeedbackPreferences = Record<CompletionFeedbackKey, boolean>;
export const DEFAULT_COMPLETION_FEEDBACK: CompletionFeedbackPreferences = {
  task: true, dayClear: true, milestone: true, welcomeBack: true, goal: true,
};

export type CompletionCelebrationKind = CompletionFeedbackKey | 'cycle';
export type CompletionCelebrationEmphasis = 'compact' | 'standard' | 'strong';

export type CompletionCelebrationDescriptor = {
  kind: CompletionCelebrationKind;
  symbol: string;
  eyebrow: string | null;
  title: string;
  detail: string | null;
  durationMs: number;
  emphasis: CompletionCelebrationEmphasis;
  confetti?: boolean;
};

type TaskCompletion = { id: number; completed: boolean; dueDate: string | null; completedAt: string | null };

export type TaskCompletionMoments = { dateKey: string; dayClear: boolean; welcomeBack: boolean };
export type GoalCompletionRecap = { tasksCompleted: number | null; milestonesCompleted: number | null };

export function getTaskCompletionMoments(
  task: TaskCompletion,
  previousTasks: readonly TaskCompletion[],
  now = new Date(),
): TaskCompletionMoments {
  const dateKey = getLocalDateKey(now);
  const yesterday = getLocalDateKey(addDays(now, -1));
  const completionTime = task.completedAt ? new Date(task.completedAt) : null;
  if (!task.completed || !completionTime || getLocalDateKey(completionTime) !== dateKey) {
    return { dateKey, dayClear: false, welcomeBack: false };
  }

  let anotherTaskDueToday = false;
  let lastCompletionDay = '';
  for (const previous of previousTasks) {
    if (previous.id === task.id) continue;
    if (!previous.completed && previous.dueDate === dateKey) anotherTaskDueToday = true;
    if (previous.completed && previous.completedAt) {
      const date = new Date(previous.completedAt);
      if (Number.isFinite(date.getTime())) {
        const day = getLocalDateKey(date);
        if (day <= dateKey && day > lastCompletionDay) lastCompletionDay = day;
      }
    }
  }
  return {
    dateKey,
    dayClear: task.dueDate === dateKey && !anotherTaskDueToday,
    welcomeBack: lastCompletionDay !== '' && lastCompletionDay < yesterday,
  };
}

const MAX_SUBJECT_LENGTH = 80;

function normalizeSubject(subject?: string | null) {
  const normalized = subject?.replace(/\s+/g, ' ').trim() ?? '';
  if (!normalized) return null;
  if (normalized.length <= MAX_SUBJECT_LENGTH) return normalized;
  return `${normalized.slice(0, MAX_SUBJECT_LENGTH - 1).trimEnd()}…`;
}

export function buildCompletionCelebration(
  kind: CompletionCelebrationKind,
  subject?: string | null,
  options: { recap?: GoalCompletionRecap; returning?: boolean } = {},
): CompletionCelebrationDescriptor {
  const label = normalizeSubject(subject);
  if (kind === 'task') {
    return { kind, symbol: '✓', eyebrow: null, title: 'Done', detail: label,
      durationMs: 1300, emphasis: 'compact' };
  }
  if (kind === 'dayClear') {
    return { kind, symbol: '✦', eyebrow: null, title: 'Today’s list is clear.',
      detail: options.returning ? 'Good to have you back.' : null,
      durationMs: 2600, emphasis: 'standard', confetti: true };
  }
  if (kind === 'welcomeBack') {
    return { kind, symbol: '✓', eyebrow: null, title: 'Good to have you back.',
      detail: label, durationMs: 2100, emphasis: 'compact' };
  }
  if (kind === 'milestone') {
    return { kind, symbol: '◆', eyebrow: null, title: 'Milestone reached',
      detail: label, durationMs: 2100, emphasis: 'standard' };
  }
  if (kind === 'goal') {
    const tasks = options.recap?.tasksCompleted;
    const milestones = options.recap?.milestonesCompleted;
    const recap = [
      tasks == null ? null : `${tasks} ${tasks === 1 ? 'task' : 'tasks'}`,
      milestones == null ? null : `${milestones} ${milestones === 1 ? 'milestone' : 'milestones'}`,
    ].filter(Boolean).join(' · ');
    return { kind, symbol: '★', eyebrow: 'GOAL COMPLETE', title: label ?? 'Goal finished',
      detail: recap ? `${recap} completed` : null,
      durationMs: 3100, emphasis: 'strong', confetti: true };
  }

  return {
    kind, symbol: '✦', eyebrow: '12 WEEKS COMPLETE', title: 'Cycle finished.',
    detail: label ? `${label} is officially in the books.` : 'Your completed cycle is officially in the books.',
    durationMs: 3200, emphasis: 'strong',
  };
}
