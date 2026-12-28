import { FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';

/**
 * Apple-style spring physics & layout presets shared across Ritmo.
 */
export const SPRING_SNAPPY = {
  damping: 20,
  stiffness: 280,
  mass: 0.85,
} as const;

export const SPRING_GENTLE = {
  damping: 22,
  stiffness: 180,
  mass: 1,
} as const;

export const LIST_LAYOUT = LinearTransition.springify().damping(20).stiffness(240);

export const ITEM_ENTERING = FadeInDown.duration(260).springify().damping(20);

export const ITEM_EXITING = FadeOut.duration(180);
