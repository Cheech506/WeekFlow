jest.mock('react-native', () => ({
  AccessibilityInfo: {
    isReduceMotionEnabled: jest.fn(async () => true),
    addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  },
}));
jest.mock('@/lib/appMetadataStorage', () => ({
  claimDayClearCelebration: jest.fn(),
  getCompletionCelebrationsEnabled: jest.fn(),
  getCompletionFeedbackPreferences: jest.fn(),
  setCompletionCelebrationsEnabled: jest.fn(),
  setCompletionFeedbackPreference: jest.fn(),
}));

import React, { act } from 'react';
import { createRoot } from 'test-renderer';

import { CelebrationProvider, useCelebrations } from '@/context/CelebrationContext';
import * as storage from '@/lib/appMetadataStorage';
import { DEFAULT_COMPLETION_FEEDBACK } from '@/lib/celebrationUtils';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let value: ReturnType<typeof useCelebrations>;
let root: ReturnType<typeof createRoot>;

function Probe() {
  value = useCelebrations();
  return null;
}

async function mount() {
  root = createRoot();
  await act(async () => {
    root.render(React.createElement(CelebrationProvider, { children: React.createElement(Probe) }));
  });
}

beforeEach(() => {
  jest.mocked(storage.getCompletionCelebrationsEnabled).mockResolvedValue(true);
  jest.mocked(storage.getCompletionFeedbackPreferences).mockResolvedValue({ ...DEFAULT_COMPLETION_FEEDBACK });
  jest.mocked(storage.setCompletionCelebrationsEnabled).mockResolvedValue(undefined);
  jest.mocked(storage.setCompletionFeedbackPreference).mockResolvedValue(undefined);
});

afterEach(async () => {
  await act(async () => { root.unmount(); });
});

test('honors the master switch, independent choices, and the device motion preference', async () => {
  jest.mocked(storage.getCompletionCelebrationsEnabled).mockResolvedValueOnce(false);
  await mount();
  expect(value.reduceMotion).toBe(true);
  await act(async () => { value.celebrate('goal', 'Build a lab'); });
  expect(value.activeCelebration).toBeNull();

  await act(async () => { await value.setCelebrationsEnabled(true); });
  await act(async () => { await value.setFeedbackPreference('milestone', false); });
  await act(async () => { value.celebrate('milestone', 'Backups', { milestoneId: 10 }); });
  expect(value.activeCelebration).toBeNull();

  await act(async () => { value.celebrate('goal', 'Build a lab'); });
  expect(value.activeCelebration).toMatchObject({ kind: 'goal', title: 'Build a lab' });
});

test('list-cleared and welcome-back celebrations still work when task feedback is off', async () => {
  jest.mocked(storage.getCompletionFeedbackPreferences).mockResolvedValueOnce({
    ...DEFAULT_COMPLETION_FEEDBACK, task: false,
  });
  jest.mocked(storage.claimDayClearCelebration).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  await mount();

  const dateKey = '2026-12-14';
  await act(async () => {
    value.celebrate('task', 'Review my plan', { taskMoments: { dateKey, dayClear: true, welcomeBack: true } });
  });
  expect(value.activeCelebration).toMatchObject({
    kind: 'dayClear', detail: 'Good to have you back.', confetti: true, taskCheckmark: false,
  });
  await act(async () => {
    value.dismissCelebration();
    value.celebrate('task', 'One more thing', { taskMoments: { dateKey, dayClear: true, welcomeBack: false } });
  });
  expect(value.activeCelebration).toBeNull();
});

test('previews sample celebrations with the master switch off and does not claim the real daily reward', async () => {
  jest.mocked(storage.getCompletionCelebrationsEnabled).mockResolvedValueOnce(false);
  await mount();
  await act(async () => { value.previewCelebration('dayClear'); });

  expect(value.activeCelebration).toMatchObject({
    kind: 'dayClear', eyebrow: 'PREVIEW', confetti: true, preview: true,
  });
  expect(storage.claimDayClearCelebration).not.toHaveBeenCalled();
  expect(storage.setCompletionCelebrationsEnabled).not.toHaveBeenCalled();
  expect(storage.setCompletionFeedbackPreference).not.toHaveBeenCalled();
  expect(value.celebrationsEnabled).toBe(false);
});
