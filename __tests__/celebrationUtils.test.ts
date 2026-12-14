import { buildCompletionCelebration, getTaskCompletionMoments } from '../lib/celebrationUtils';

describe('completion celebration helpers', () => {
  test('keeps task feedback compact and includes the task title', () => {
    expect(buildCompletionCelebration('task', '  Finish   lab notes  ')).toEqual({
      kind: 'task',
      symbol: '✓',
      eyebrow: null,
      title: 'Done',
      detail: 'Finish lab notes',
      durationMs: 1300,
      emphasis: 'compact',
    });
  });

  test('uses stronger feedback for a completed goal', () => {
    expect(buildCompletionCelebration('goal', 'Ship WeekFlow', {
      recap: { tasksCompleted: 5, milestonesCompleted: 1 },
    })).toMatchObject({
      kind: 'goal',
      eyebrow: 'GOAL COMPLETE',
      title: 'Ship WeekFlow',
      detail: '5 tasks · 1 milestone completed',
      emphasis: 'strong',
    });
  });

  test('uses the strongest feedback for a finalized cycle', () => {
    expect(buildCompletionCelebration('cycle', 'Fall Build')).toMatchObject({
      kind: 'cycle',
      eyebrow: '12 WEEKS COMPLETE',
      detail: 'Fall Build is officially in the books.',
      emphasis: 'strong',
    });
  });

  test('drops empty subjects and safely shortens very long labels', () => {
    expect(buildCompletionCelebration('task', '   ').detail).toBeNull();

    const detail = buildCompletionCelebration('goal', 'x'.repeat(120)).title;
    expect(detail?.endsWith('…')).toBe(true);
    expect(detail?.length).toBe(80);
  });
});

describe('task completion moments', () => {
  const today = new Date(2026, 11, 14, 12);
  const task = { id: 1, completed: true, completedAt: today.toISOString(), dueDate: '2026-12-14' };
  const earlier = { id: 2, completed: true, completedAt: new Date(2026, 11, 11, 12).toISOString(), dueDate: '2026-12-11' };

  test('detects the final scheduled task and the first completion after a break', () => {
    const previous = [{ ...task, completed: false, completedAt: null }, earlier];
    expect(getTaskCompletionMoments(task, previous, today)).toEqual({
      dateKey: '2026-12-14', dayClear: true, welcomeBack: true,
    });
    expect(getTaskCompletionMoments({ ...task, dueDate: null }, previous, today).dayClear).toBe(false);
  });

  test('uses all scheduled tasks and distinguishes a streak from a comeback', () => {
    const previous = [
      { ...task, id: 3, completed: false, completedAt: null },
      { ...earlier, completedAt: new Date(2026, 11, 13, 12).toISOString() },
    ];
    expect(getTaskCompletionMoments(task, previous, today)).toMatchObject({ dayClear: false, welcomeBack: false });
    expect(getTaskCompletionMoments(task, [], today).welcomeBack).toBe(false);
  });
});
