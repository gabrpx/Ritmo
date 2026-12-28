import * as Haptics from 'expo-haptics';
import { Check, RotateCcw, Trash2 } from 'lucide-react-native';
import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SPRING_SNAPPY } from './motion';
import { theme } from './theme';

const SWIPE_THRESHOLD = 84;
const MAX_TRANSLATE = 128;

interface SwipeableRowProps {
  children: React.ReactNode;
  onSwipeRight?: () => void;
  onSwipeLeft?: () => void;
  rightLabel?: string;
  leftLabel?: string;
  rightDone?: boolean;
  disabled?: boolean;
}

function triggerRightHaptic() {
  if (Platform.OS === 'web') return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
}

function triggerLeftHaptic() {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
}

export function SwipeableRow({
  children,
  onSwipeRight,
  onSwipeLeft,
  rightLabel,
  leftLabel = 'Remover',
  rightDone = false,
  disabled = false,
}: SwipeableRowProps) {
  const translateX = useSharedValue(0);
  const crossedRight = useSharedValue(false);
  const crossedLeft = useSharedValue(false);

  const canSwipeRight = Boolean(onSwipeRight) && !disabled;
  const canSwipeLeft = Boolean(onSwipeLeft) && !disabled;

  const pan = Gesture.Pan()
    .enabled(canSwipeRight || canSwipeLeft)
    .activeOffsetX([-12, 12])
    .failOffsetY([-14, 14])
    .onUpdate((event) => {
      let next = event.translationX;
      if (!canSwipeRight && next > 0) next = 0;
      if (!canSwipeLeft && next < 0) next = 0;

      // Apply subtle rubber-band resistance beyond threshold
      if (next > MAX_TRANSLATE) {
        next = MAX_TRANSLATE + (next - MAX_TRANSLATE) * 0.25;
      } else if (next < -MAX_TRANSLATE) {
        next = -MAX_TRANSLATE + (next + MAX_TRANSLATE) * 0.25;
      }

      translateX.value = next;

      if (canSwipeRight && next >= SWIPE_THRESHOLD && !crossedRight.value) {
        crossedRight.value = true;
        runOnJS(triggerRightHaptic)();
      } else if (next < SWIPE_THRESHOLD && crossedRight.value) {
        crossedRight.value = false;
      }

      if (canSwipeLeft && next <= -SWIPE_THRESHOLD && !crossedLeft.value) {
        crossedLeft.value = true;
        runOnJS(triggerLeftHaptic)();
      } else if (next > -SWIPE_THRESHOLD && crossedLeft.value) {
        crossedLeft.value = false;
      }
    })
    .onEnd(() => {
      const current = translateX.value;

      if (canSwipeRight && current >= SWIPE_THRESHOLD && onSwipeRight) {
        if (!crossedRight.value) runOnJS(triggerRightHaptic)();
        translateX.value = withSpring(0, SPRING_SNAPPY);
        runOnJS(onSwipeRight)();
      } else if (canSwipeLeft && current <= -SWIPE_THRESHOLD && onSwipeLeft) {
        if (!crossedLeft.value) runOnJS(triggerLeftHaptic)();
        translateX.value = withTiming(-MAX_TRANSLATE, { duration: 150 }, () => {
          runOnJS(onSwipeLeft)();
        });
      } else {
        translateX.value = withSpring(0, SPRING_SNAPPY);
      }

      crossedRight.value = false;
      crossedLeft.value = false;
    })
    .onFinalize(() => {
      crossedRight.value = false;
      crossedLeft.value = false;
    });

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const rightActionStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [8, SWIPE_THRESHOLD], [0, 1], Extrapolation.CLAMP),
    transform: [
      {
        scale: interpolate(translateX.value, [16, SWIPE_THRESHOLD], [0.88, 1], Extrapolation.CLAMP),
      },
    ],
  }));

  const leftActionStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [-SWIPE_THRESHOLD, -8], [1, 0], Extrapolation.CLAMP),
    transform: [
      {
        scale: interpolate(translateX.value, [-SWIPE_THRESHOLD, -16], [1, 0.88], Extrapolation.CLAMP),
      },
    ],
  }));

  const resolvedRightLabel = rightLabel ?? (rightDone ? 'Reabrir' : 'Concluir');

  return (
    <View style={localStyles.container}>
      <View style={localStyles.actionsBackdrop} pointerEvents="none">
        {canSwipeRight ? (
          <Animated.View style={[localStyles.actionPill, localStyles.rightAction, rightActionStyle]}>
            {rightDone ? (
              <RotateCcw size={16} color={theme.graphite} strokeWidth={2.2} />
            ) : (
              <Check size={16} color={theme.graphite} strokeWidth={2.4} />
            )}
            <Text style={localStyles.rightText}>{resolvedRightLabel}</Text>
          </Animated.View>
        ) : (
          <View />
        )}

        {canSwipeLeft ? (
          <Animated.View style={[localStyles.actionPill, localStyles.leftAction, leftActionStyle]}>
            <Text style={localStyles.leftText}>{leftLabel}</Text>
            <Trash2 size={16} color={theme.red} strokeWidth={2.1} />
          </Animated.View>
        ) : (
          <View />
        )}
      </View>

      <GestureDetector gesture={pan}>
        <Animated.View style={[localStyles.foreground, rowStyle]}>
          {children}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const localStyles = StyleSheet.create({
  container: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 16,
  },
  actionsBackdrop: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    backgroundColor: theme.surfaceSoft,
    borderRadius: 16,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  rightAction: {
    backgroundColor: theme.sage,
  },
  leftAction: {
    backgroundColor: theme.redSoft,
  },
  rightText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.graphite,
    letterSpacing: -0.1,
  },
  leftText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: theme.red,
    letterSpacing: -0.1,
  },
  foreground: {
    backgroundColor: theme.surface,
  },
});
