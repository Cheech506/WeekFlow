import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AccessibilityInfo } from 'react-native';

import {
  claimDayClearCelebration,
  getCompletionCelebrationsEnabled,
  getCompletionFeedbackPreferences,
  setCompletionCelebrationsEnabled,
  setCompletionFeedbackPreference,
} from '@/lib/appMetadataStorage';
import {
  buildCompletionCelebration,
  DEFAULT_COMPLETION_FEEDBACK,
  type CompletionCelebrationDescriptor,
  type CompletionCelebrationKind,
  type CompletionFeedbackKey,
  type CompletionFeedbackPreferences,
  type GoalCompletionRecap,
  type TaskCompletionMoments,
} from '@/lib/celebrationUtils';

export type ActiveCompletionCelebration = CompletionCelebrationDescriptor & {
  id: number;
  milestoneId?: number;
  taskCheckmark?: boolean;
  preview?: boolean;
};

type CelebrationDetails = {
  recap?: GoalCompletionRecap;
  milestoneId?: number;
  taskMoments?: TaskCompletionMoments;
};

type CelebrationContextValue = {
  celebrationsEnabled: boolean;
  feedbackPreferences: CompletionFeedbackPreferences;
  isLoadingCelebrationPreference: boolean;
  reduceMotion: boolean;
  activeCelebration: ActiveCompletionCelebration | null;
  celebrate: (kind: CompletionCelebrationKind, subject?: string | null, details?: CelebrationDetails) => void;
  previewCelebration: (kind: CompletionFeedbackKey) => void;
  dismissCelebration: () => void;
  setCelebrationsEnabled: (enabled: boolean) => Promise<void>;
  setFeedbackPreference: (key: CompletionFeedbackKey, enabled: boolean) => Promise<void>;
};

const previewSubjects: Partial<Record<CompletionFeedbackKey, string>> = {
  task: 'Plan next week',
  milestone: 'Finish the first draft',
  welcomeBack: 'Review my goals',
  goal: 'Build a home lab',
};

const CelebrationContext = createContext<CelebrationContextValue | null>(null);

export function CelebrationProvider({ children }: { children: ReactNode }) {
  const [celebrationsEnabled, setCelebrationsEnabledState] = useState(true);
  const [feedbackPreferences, setFeedbackPreferences] = useState(DEFAULT_COMPLETION_FEEDBACK);
  const [isLoadingCelebrationPreference, setIsLoadingCelebrationPreference] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(true);
  const [activeCelebration, setActiveCelebration] = useState<ActiveCompletionCelebration | null>(null);

  const mounted = useRef(false);
  const preferenceReady = useRef(false);
  const enabledRef = useRef(true);
  const feedbackRef = useRef(DEFAULT_COMPLETION_FEEDBACK);
  const nextId = useRef(1);

  useEffect(() => {
    mounted.current = true;
    let listening = true;
    let motionChanged = false;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      motionChanged = true;
      setReduceMotion(enabled);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (listening && !motionChanged) setReduceMotion(enabled);
    }).catch(() => undefined);

    void Promise.allSettled([
      getCompletionCelebrationsEnabled(),
      getCompletionFeedbackPreferences(),
    ] as const).then(([master, preferences]) => {
      if (!listening) return;
      if (master.status === 'fulfilled') {
        enabledRef.current = master.value;
        setCelebrationsEnabledState(master.value);
      }
      if (preferences.status === 'fulfilled') {
        feedbackRef.current = preferences.value;
        setFeedbackPreferences(preferences.value);
      }
      preferenceReady.current = true;
      setIsLoadingCelebrationPreference(false);
    });

    return () => {
      listening = false;
      mounted.current = false;
      subscription?.remove();
    };
  }, []);

  const isEnabled = useCallback((kind: CompletionCelebrationKind) =>
    mounted.current && preferenceReady.current && enabledRef.current &&
    (kind === 'cycle' || feedbackRef.current[kind]), []);

  const celebrate = useCallback((
    kind: CompletionCelebrationKind,
    subject?: string | null,
    details?: CelebrationDetails,
  ) => {
    const publish = (event: CompletionCelebrationKind, returning = false) => {
      if (!isEnabled(event)) return;
      setActiveCelebration({
        ...buildCompletionCelebration(event, subject, { recap: details?.recap, returning }),
        id: nextId.current++,
        milestoneId: details?.milestoneId,
        taskCheckmark: kind === 'task' && isEnabled('task'),
      });
    };

    const moments = kind === 'task' ? details?.taskMoments : undefined;
    const publishOrdinaryTaskFeedback = () => {
      publish(moments?.welcomeBack && isEnabled('welcomeBack') ? 'welcomeBack' : 'task');
    };
    if (moments?.dayClear && isEnabled('dayClear')) {
      void claimDayClearCelebration(moments.dateKey).then((claimed) => {
        if (claimed && isEnabled('dayClear')) {
          publish('dayClear', moments.welcomeBack && isEnabled('welcomeBack'));
        } else {
          publishOrdinaryTaskFeedback();
        }
      }).catch(publishOrdinaryTaskFeedback);
    } else if (kind === 'task') {
      publishOrdinaryTaskFeedback();
    } else {
      publish(kind);
    }
  }, [isEnabled]);

  const previewCelebration = useCallback((kind: CompletionFeedbackKey) => {
    const sample = buildCompletionCelebration(kind, previewSubjects[kind], {
      recap: kind === 'goal' ? { tasksCompleted: 8, milestonesCompleted: 2 } : undefined,
    });
    setActiveCelebration({
      ...sample,
      id: nextId.current++,
      eyebrow: sample.eyebrow ? `PREVIEW · ${sample.eyebrow}` : 'PREVIEW',
      taskCheckmark: kind === 'task',
      preview: true,
    });
  }, []);

  const dismissCelebration = useCallback(() => {
    setActiveCelebration(null);
  }, []);

  const setCelebrationsEnabled = useCallback(async (enabled: boolean) => {
    await setCompletionCelebrationsEnabled(enabled);
    enabledRef.current = enabled;
    setCelebrationsEnabledState(enabled);
    if (!enabled) dismissCelebration();
  }, [dismissCelebration]);

  const setFeedbackPreference = useCallback(async (key: CompletionFeedbackKey, enabled: boolean) => {
    await setCompletionFeedbackPreference(key, enabled);
    feedbackRef.current = { ...feedbackRef.current, [key]: enabled };
    setFeedbackPreferences(feedbackRef.current);
    if (!enabled) setActiveCelebration(current => current?.kind === key ? null : current);
  }, []);

  const value = useMemo(() => ({
    celebrationsEnabled, feedbackPreferences, isLoadingCelebrationPreference, reduceMotion,
    activeCelebration, celebrate, previewCelebration, dismissCelebration, setCelebrationsEnabled, setFeedbackPreference,
  }), [celebrationsEnabled, feedbackPreferences, isLoadingCelebrationPreference, reduceMotion,
    activeCelebration, celebrate, previewCelebration, dismissCelebration, setCelebrationsEnabled, setFeedbackPreference]);

  return <CelebrationContext.Provider value={value}>{children}</CelebrationContext.Provider>;
}

export function useCelebrationVisuals() {
  return useContext(CelebrationContext);
}

export function useCelebrations() {
  const context = useContext(CelebrationContext);
  if (!context) throw new Error('useCelebrations must be used inside CelebrationProvider');
  return context;
}
