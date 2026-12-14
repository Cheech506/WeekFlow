import { type ReactNode, useEffect, useState } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';

import { View } from '@/components/Themed';
import { useCelebrationVisuals } from '@/context/CelebrationContext';

type ProgressProps = { percentage: number; style: StyleProp<ViewStyle> };

export function CompletionProgressFill({ percentage, style }: ProgressProps) {
  const feedback = useCelebrationVisuals();
  const width = Math.min(100, Math.max(0, percentage));
  if (feedback?.celebrationsEnabled && !feedback.reduceMotion && feedback.feedbackPreferences.task) {
    return <AnimatedProgressFill percentage={width} style={style} />;
  }
  return <View style={[style, { width: `${width}%` }]} />;
}

function AnimatedProgressFill({ percentage, style }: ProgressProps) {
  const [value] = useState(() => new Animated.Value(percentage));

  useEffect(() => {
    const animation = Animated.timing(value, {
      toValue: percentage, duration: 280, useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [percentage, value]);

  return <Animated.View style={[style, {
    width: value.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }),
  }]} />;
}

export function MilestonePulse({ id, completed, children }: {
  id: number; completed: boolean; children: ReactNode;
}) {
  const feedback = useCelebrationVisuals();
  const event = feedback?.activeCelebration;
  if (completed && !feedback?.reduceMotion && event?.kind === 'milestone' && event.milestoneId === id) {
    return <Pulse key={event.id}>{children}</Pulse>;
  }
  return <>{children}</>;
}

function Pulse({ children }: { children: ReactNode }) {
  const [scale] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const animation = Animated.sequence([
      Animated.timing(scale, { toValue: 1.45, duration: 130, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: 230, useNativeDriver: true }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [scale]);

  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>;
}
