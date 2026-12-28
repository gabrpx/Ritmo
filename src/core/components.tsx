import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Apple, Croissant, CupSoda, Home, Leaf, Milk, Package, PawPrint, Pill as PillIcon,
  ShoppingBasket, Sparkles, SprayCan, Check, WifiOff, SearchX, TriangleAlert, CloudUpload,
} from 'lucide-react-native';
import React, { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, {
  Easing, FadeIn, FadeInDown, FadeOut, useAnimatedProps, useAnimatedStyle, useSharedValue,
  withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { categoryColors, theme } from './theme';
import { people, PersonId } from './types';

export const haptic = (kind: 'tap' | 'success' | 'select' = 'tap') => {
  if (Platform.OS === 'web') return;
  if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  else if (kind === 'select') Haptics.selectionAsync().catch(() => {});
  else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

/**
 * Subtle top sync indicator: stays completely hidden when online and synced,
 * appearing and gently pulsing only when offline, syncing, errored, or when
 * there are pending outbox items waiting to sync.
 */
export function SyncIndicator({
  online,
  pendingSync,
  syncStatus,
  householdId,
}: {
  online: boolean;
  pendingSync: number;
  syncStatus: 'local' | 'idle' | 'syncing' | 'error';
  householdId: string | null;
}) {
  const hasPending = pendingSync > 0 && (!online || Boolean(householdId));
  const visible = !online || hasPending || syncStatus === 'syncing' || syncStatus === 'error';
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (visible) {
      pulse.value = withRepeat(
        withSequence(
          withTiming(0.35, { duration: 900, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      );
    } else {
      pulse.value = 1;
    }
  }, [visible, pulse]);

  const dotAnim = useAnimatedStyle(() => ({ opacity: pulse.value }));

  if (!visible) return null;

  const isWarning = !online || syncStatus === 'error';
  const label = !online
    ? pendingSync > 0
      ? `Sem conexão · ${pendingSync} na fila`
      : 'Sem conexão · salvo no aparelho'
    : syncStatus === 'error'
      ? 'Falha na sincronia · tentando de novo'
      : syncStatus === 'syncing'
        ? 'Sincronizando…'
        : `${pendingSync} ${pendingSync === 1 ? 'item pendente' : 'itens pendentes'}`;

  return (
    <Animated.View
      entering={FadeIn.duration(220)}
      exiting={FadeOut.duration(180)}
      style={[
        styles.syncPill,
        isWarning ? styles.syncPillWarn : styles.syncPillNeutral,
      ]}
    >
      <Animated.View
        style={[
          styles.syncDot,
          { backgroundColor: isWarning ? theme.amber : theme.graphite },
          dotAnim,
        ]}
      />
      {!online ? (
        <WifiOff size={12.5} color={theme.amber} strokeWidth={2.2} />
      ) : hasPending ? (
        <CloudUpload size={12.5} color={isWarning ? theme.amber : theme.graphiteSoft} strokeWidth={2.1} />
      ) : null}
      <Text style={[styles.syncText, isWarning && { color: theme.amber }]}>{label}</Text>
    </Animated.View>
  );
}

/** Warm living gradient: sand glow top-left, sage top-right, slow breathing shift. */
export function LivingBackground() {
  const shift = useSharedValue(0);
  useEffect(() => {
    shift.value = withRepeat(withTiming(1, { duration: 9000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [shift]);
  const glow = useAnimatedStyle(() => ({
    opacity: 0.34 + shift.value * 0.16,
    transform: [{ translateX: shift.value * 18 }, { translateY: shift.value * 10 }],
  }));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={[theme.bg, '#F1EFE9']} style={StyleSheet.absoluteFill} />
      <Animated.View style={[styles.glowSand, glow]} />
      <View style={styles.glowSage} />
    </View>
  );
}

export function Press({
  children, onPress, style, containerStyle, accessibilityLabel,
}: {
  children: React.ReactNode; onPress?: () => void; style?: ViewStyle; containerStyle?: ViewStyle; accessibilityLabel?: string;
}) {
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable
      style={containerStyle}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => { haptic('tap'); onPress?.(); }}
      onPressIn={() => { scale.value = withSpring(0.97, { damping: 18, stiffness: 320 }); }}
      onPressOut={() => { scale.value = withSpring(1, { damping: 16, stiffness: 260 }); }}
    >
      <Animated.View style={[style, anim]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Card({ children, style, delay = 0 }: { children: React.ReactNode; style?: ViewStyle; delay?: number }) {
  return (
    <Animated.View entering={FadeInDown.delay(delay).duration(420).springify().damping(18)} style={[styles.card, style]}>
      {children}
    </Animated.View>
  );
}

export function Avatar({ person, size = 30 }: { person: PersonId; size?: number }) {
  const p = people[person];
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: p.color }]}>
      <Text style={{ color: '#fff', fontWeight: '700', fontSize: size * 0.4 }}>{p.initial}</Text>
    </View>
  );
}

export function AvatarPair({ size = 38 }: { size?: number }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      <Avatar person="gabriel" size={size} />
      <View style={{ marginLeft: -size * 0.32, borderWidth: 3, borderColor: theme.bg, borderRadius: size / 2 }}>
        <Avatar person="ana" size={size} />
      </View>
    </View>
  );
}

export function CheckCircle({ done, size = 27, onPress }: { done: boolean; size?: number; onPress?: () => void }) {
  const pop = useSharedValue(1);
  useEffect(() => {
    if (done) pop.value = withSequence(withSpring(1.25, { damping: 10, stiffness: 300 }), withSpring(1, { damping: 14 }));
  }, [done, pop]);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      hitSlop={10}
      onPress={() => { haptic(done ? 'tap' : 'success'); onPress?.(); }}
    >
      <Animated.View
        style={[
          styles.check,
          { width: size, height: size, borderRadius: size / 2 },
          done ? styles.checkDone : styles.checkOpen,
          anim,
        ]}
      >
        {done ? <Check size={size * 0.55} color="#fff" strokeWidth={3.2} /> : null}
      </Animated.View>
    </Pressable>
  );
}

export function Pill({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'green' | 'red' | 'amber' | 'graphite' }) {
  const tones = {
    neutral: { bg: theme.surfaceSoft, fg: theme.graphiteSoft },
    green: { bg: theme.greenSoft, fg: theme.green },
    red: { bg: theme.redSoft, fg: theme.red },
    amber: { bg: theme.amberSoft, fg: theme.amber },
    graphite: { bg: theme.graphite, fg: '#fff' },
  } as const;
  const t = tones[tone];
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      <Text numberOfLines={1} style={{ color: t.fg, fontSize: 11.5, fontWeight: '700', flexShrink: 1 }}>{label}</Text>
    </View>
  );
}

export function SectionLabel({ children, color }: { children: string; color?: string }) {
  return <Text style={[styles.section, color ? { color } : null]}>{children}</Text>;
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function DayRing({ progress, size = 82 }: { progress: number; size?: number }) {
  const stroke = 9;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const value = useSharedValue(0);
  useEffect(() => {
    value.value = withSpring(progress, { damping: 20, stiffness: 90 });
  }, [progress, value]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - value.value) }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="#E7E3DA" strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2} cy={size / 2} r={r} stroke={theme.graphite} strokeWidth={stroke} fill="none"
          strokeLinecap="round" strokeDasharray={c} animatedProps={props}
        />
      </Svg>
      <Text style={{ fontSize: 19, fontWeight: '800', letterSpacing: -0.5, color: theme.text }}>
        {Math.round(progress * 100)}%
      </Text>
      <Text style={{ fontSize: 9, fontWeight: '800', letterSpacing: 1, color: theme.muted }}>DO DIA</Text>
    </View>
  );
}

export function ProgressBar({ value, height = 7 }: { value: number; height?: number }) {
  const w = useSharedValue(0);
  useEffect(() => { w.value = withSpring(value, { damping: 22, stiffness: 120 }); }, [value, w]);
  const anim = useAnimatedStyle(() => ({ width: `${Math.min(100, Math.max(0, w.value * 100))}%` }));
  return (
    <View style={{ height, borderRadius: 99, backgroundColor: theme.surfaceSoft, overflow: 'hidden' }}>
      <Animated.View style={[{ height: '100%', borderRadius: 99, backgroundColor: theme.graphite }, anim]} />
    </View>
  );
}

const categoryIcons: Record<string, React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>> = {
  Hortifruti: Leaf,
  Mercearia: Package,
  'Frios e laticínios': Milk,
  Padaria: Croissant,
  Bebidas: CupSoda,
  Limpeza: SprayCan,
  'Higiene e beleza': Sparkles,
  'Casa e utilidades': Home,
  Pet: PawPrint,
  Farmácia: PillIcon,
};

export function CategoryTile({ category, size = 42 }: { category: string; size?: number }) {
  const colors = categoryColors[category] ?? { bg: theme.surfaceSoft, fg: theme.graphiteSoft };
  const Icon = categoryIcons[category] ?? ShoppingBasket;
  return (
    <View style={{ width: size, height: size, borderRadius: theme.radius.tile, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon size={size * 0.5} color={colors.fg} strokeWidth={1.9} />
    </View>
  );
}

export function EmptyState({ kind = 'empty', title, subtitle, actionLabel, onAction }: {
  kind?: 'empty' | 'offline' | 'error' | 'search';
  title: string; subtitle: string; actionLabel?: string; onAction?: () => void;
}) {
  const Icon = kind === 'offline' ? WifiOff : kind === 'error' ? TriangleAlert : kind === 'search' ? SearchX : Apple;
  return (
    <Animated.View entering={FadeIn.duration(350)} style={styles.empty}>
      <View style={styles.emptyTile}>
        <Icon size={26} color={theme.graphiteSoft} strokeWidth={1.8} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptySub}>{subtitle}</Text>
      {actionLabel && onAction ? (
        <Press onPress={onAction} style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>{actionLabel}</Text>
        </Press>
      ) : null}
    </Animated.View>
  );
}

export function PrimaryButton({ label, onPress, secondary }: { label: string; onPress: () => void; secondary?: boolean }) {
  return (
    <Press onPress={onPress} style={secondary ? styles.secondaryBtn : styles.primaryBtn}>
      <Text style={secondary ? styles.secondaryBtnText : styles.primaryBtnText}>{label}</Text>
    </Press>
  );
}

/** Spring bottom sheet with backdrop. Content scrolls internally if long. */
export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: React.ReactNode }) {
  const y = useSharedValue(600);
  const opacity = useSharedValue(0);
  useEffect(() => {
    if (visible) {
      y.value = withSpring(0, { damping: 24, stiffness: 220 });
      opacity.value = withTiming(1, { duration: 220 });
    } else {
      y.value = withTiming(600, { duration: 240 });
      opacity.value = withTiming(0, { duration: 200 });
    }
  }, [visible, y, opacity]);
  const sheetAnim = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const backAnim = useAnimatedStyle(() => ({ opacity: opacity.value }));
  if (!visible) return null;
  return (
    <View style={styles.sheetRoot} pointerEvents="box-none">
      <Animated.View style={[styles.backdrop, backAnim]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Fechar" />
      </Animated.View>
      <Animated.View style={[styles.sheet, sheetAnim]}>
        <View style={styles.grabber} />
        {children}
      </Animated.View>
    </View>
  );
}

export const styles = StyleSheet.create({
  glowSand: {
    position: 'absolute', top: -140, left: -120, width: 340, height: 340, borderRadius: 170,
    backgroundColor: theme.sand,
  },
  glowSage: {
    position: 'absolute', top: -110, right: -130, width: 320, height: 320, borderRadius: 160,
    backgroundColor: theme.sage, opacity: 0.42,
  },
  card: {
    backgroundColor: theme.surface, borderRadius: theme.radius.card, padding: 16, ...theme.shadow,
  },
  syncPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  syncPillNeutral: {
    backgroundColor: 'rgba(236,233,226,0.9)',
  },
  syncPillWarn: {
    backgroundColor: theme.amberSoft,
  },
  syncDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  syncText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.graphiteSoft,
    letterSpacing: -0.1,
  },
  hairline: {
    borderTopWidth: 0.5,
    borderTopColor: 'rgba(58,58,60,0.12)',
  },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  check: { alignItems: 'center', justifyContent: 'center' },
  checkOpen: { borderWidth: 2, borderColor: '#D8D4CB', backgroundColor: 'transparent' },
  checkDone: { backgroundColor: theme.graphite, borderWidth: 2, borderColor: theme.graphite },
  pill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: theme.radius.pill, alignSelf: 'flex-start', maxWidth: '100%' },
  section: {
    fontSize: 11, fontWeight: '800', letterSpacing: 1.1, color: theme.muted,
    textTransform: 'uppercase', marginBottom: 8,
  },
  empty: { alignItems: 'center', paddingVertical: 30, paddingHorizontal: 22, gap: 6 },
  emptyTile: {
    width: 58, height: 58, borderRadius: 20, backgroundColor: theme.surfaceSoft,
    alignItems: 'center', justifyContent: 'center', marginBottom: 6,
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: theme.text, textAlign: 'center' },
  emptySub: { fontSize: 13.5, color: theme.muted, textAlign: 'center', lineHeight: 19 },
  primaryBtn: {
    backgroundColor: theme.graphite, borderRadius: theme.radius.pill,
    paddingVertical: 15, paddingHorizontal: 22, alignItems: 'center', marginTop: 10,
  },
  primaryBtnText: { color: '#fff', fontSize: 15.5, fontWeight: '700' },
  secondaryBtn: {
    backgroundColor: theme.surfaceSoft, borderRadius: theme.radius.pill,
    paddingVertical: 15, paddingHorizontal: 22, alignItems: 'center', marginTop: 10,
  },
  secondaryBtnText: { color: theme.graphite, fontSize: 15.5, fontWeight: '700' },
  sheetRoot: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', zIndex: 50 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(28,27,24,0.38)' },
  sheet: {
    backgroundColor: '#FCFBF8', borderTopLeftRadius: theme.radius.sheet, borderTopRightRadius: theme.radius.sheet,
    paddingHorizontal: 20, paddingTop: 10, paddingBottom: 28, maxHeight: '88%',
    alignSelf: 'center', width: '100%', maxWidth: 560,
  },
  grabber: {
    width: 40, height: 5, borderRadius: 99, backgroundColor: theme.warmGray,
    alignSelf: 'center', marginBottom: 14,
  },
  h1: { fontSize: 32, fontWeight: '800', letterSpacing: -0.9, color: theme.text },
  dateLabel: { fontSize: 12, fontWeight: '800', letterSpacing: 1.2, color: theme.muted, textTransform: 'uppercase' },
  title: { fontSize: 15.5, fontWeight: '600', color: theme.text, letterSpacing: -0.2 },
  sub: { fontSize: 12.5, color: theme.muted, marginTop: 2, lineHeight: 17 },
  strike: { color: theme.faint, textDecorationLine: 'line-through' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grow: { flex: 1, minWidth: 0 },
  input: {
    backgroundColor: theme.surface, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 15.5, color: theme.text, ...theme.shadow,
  },
});

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const x = useSharedValue(value ? 1 : 0);
  useEffect(() => { x.value = withSpring(value ? 1 : 0, { damping: 20, stiffness: 280 }); }, [value, x]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * 22 }] }));
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={label}
      onPress={() => { haptic('select'); onChange(!value); }} hitSlop={8}>
      <View style={{
        width: 52, height: 31, borderRadius: 999, padding: 3,
        backgroundColor: value ? theme.graphite : theme.warmGray,
      }}>
        <Animated.View style={[{
          width: 25, height: 25, borderRadius: 13, backgroundColor: '#fff',
          shadowColor: '#282622', shadowOpacity: 0.18, shadowRadius: 4, shadowOffset: { width: 0, height: 2 },
        }, knob]} />
      </View>
    </Pressable>
  );
}
