jest.mock('react-native', () => ({
  Pressable: 'Button', ScrollView: 'ScrollView',
  useWindowDimensions: () => ({ width: 1250, fontScale: 1 }),
  StyleSheet: { create: (styles: unknown) => styles },
}));
jest.mock('@/components/Themed', () => ({ Text: 'Text', View: 'View' }));

import React, { act } from 'react';
import { createRoot } from 'test-renderer';

import { makeGoal, makeGoalMilestone, makeTask } from '@/__tests__/testFactories';
import { GoalTimelineOverview } from '@/components/GoalTimelineOverview';
import { calculateGoalDashboardSnapshot } from '@/lib/dashboardUtils';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

test('shows a goal spanning the cycle, clips its bar, and opens the related milestone', async () => {
  let root = createRoot();
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const storage = new Map<string, string>();
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {
    localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: storage.set.bind(storage) },
  } });
  const goal = makeGoal({ id: 9, cycleId: 1, title: 'Build a home lab', startDate: '2026-10-01', endDate: '2026-12-31' });
  const tasks = [
    makeTask({ id: 11, goalId: 9, completed: true, completedAt: '2026-10-10T17:00:00Z' }),
    makeTask({ id: 12, goalId: 9, completed: false }),
  ];
  const completed = makeGoal({ id: 10, cycleId: 1, title: 'Setup Linux', completed: true });
  const milestone = makeGoalMilestone({ goalId: 9, title: 'Test backups', targetDate: '2026-11-09' });

  const snapshot = calculateGoalDashboardSnapshot(tasks, [goal, completed], [milestone], [], 1, new Date('2026-10-12T17:00:00Z'));

  const overview = () => React.createElement(GoalTimelineOverview, {
    cycleStartDate: '2026-10-05', cycleEndDate: '2026-12-27',
    goals: [goal, completed], goalSummaries: snapshot.goals, tasks, milestones: [milestone],
  });
  try {
    await act(async () => { root.render(overview()); });
    const displayed = () => JSON.stringify(root.container.toJSON());
    expect(displayed()).toContain('1 of 2 linked tasks done');
    expect(displayed()).toContain('Healthy');
    expect(displayed()).toContain('Setup Linux');
    expect(displayed()).toContain('"left":"0%","width":"100%"');
    expect(displayed()).not.toContain('Test backups');

    const buttons = () => root.container.queryAll(node => node.type === 'Button');
    const button = buttons().find(node => node.props.accessibilityLabel?.startsWith('Build a home lab'))!.props;
    await act(async () => { button.onPress(); });
    expect(displayed()).toContain('Test backups');
    expect(displayed()).toContain('linked tasks done');

    const cards = buttons().find(node => node.props.children.props.children === 'Cards')!.props;
    await act(async () => { cards.onPress(); });
    expect(displayed()).toContain('1 of 2 linked tasks done');
    expect(displayed()).toContain('Healthy');
    expect(displayed()).not.toContain('Setup Linux');
    expect(displayed()).not.toContain('W12');

    await act(async () => { root.unmount(); });
    root = createRoot();
    await act(async () => { root.render(overview()); });
    expect(displayed()).toContain('1 of 2 linked tasks done');
    expect(displayed()).not.toContain('W12');
  } finally {
    await act(async () => { root.unmount(); });
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
