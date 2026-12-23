import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  type LayoutChangeEvent,
  Platform,
  Pressable,
  type PressableProps,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from '../lib/motion';
import { colors, easeOut, mono, radius, type } from '../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Icône Ionicons, ou glyphe texte quand le nom commence par "t:". */
export function Glyph({ name, size = 22, color = colors.text }: { name: string; size?: number; color?: string }) {
  if (name.startsWith('t:')) {
    return <Text style={{ color, fontSize: size * 0.82, fontWeight: '700', letterSpacing: -0.5 }}>{name.slice(2)}</Text>;
  }
  return <Ionicons name={name as IconName} size={size} color={color} />;
}

const OUTER = new Set([
  'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'width', 'minWidth', 'maxWidth', 'margin', 'marginTop', 'marginBottom',
  'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical', 'alignSelf', 'position', 'top', 'left', 'right', 'bottom', 'zIndex',
]);

/** Sépare le style : placement (flex, largeur, position…) sur le Pressable, apparence sur la vue animée. */
function splitStyle(style: StyleProp<ViewStyle>): { outer: ViewStyle; inner: ViewStyle } {
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>;
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = {};
  for (const k of Object.keys(flat)) (OUTER.has(k) ? outer : inner)[k] = flat[k];
  return { outer: outer as ViewStyle, inner: inner as ViewStyle };
}

/** Retour immédiat au toucher (dès le pointer-down), relâchement sans rebond. */
export function PressableScale({
  children,
  style,
  scaleTo = 0.97,
  onPressIn,
  onPressOut,
  ...rest
}: PressableProps & { children: ReactNode; style?: StyleProp<ViewStyle>; scaleTo?: number }) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number, ms: number) =>
    Animated.timing(scale, { toValue: v, duration: ms, easing: easeOut, useNativeDriver: true }).start();
  const { outer, inner } = splitStyle(style);
  return (
    <Pressable
      {...rest}
      // Web : sans délai nul, un tap de moins de 50 ms n'appelle jamais onPressIn (clavier numérique).
      {...(Platform.OS === 'web' ? ({ delayPressIn: 0 } as object) : null)}
      style={outer}
      onPressIn={(e) => {
        to(scaleTo, 90);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        to(1, 140);
        onPressOut?.(e);
      }}
    >
      <Animated.View style={[inner, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Screen({ children, bottom = 120 }: { children: ReactNode; bottom?: number }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + bottom, paddingHorizontal: 16, gap: 12 }}
      showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never"
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, style, padded = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) {
  return <View style={[styles.card, padded && { padding: 15 }, style]}>{children}</View>;
}

export function SectionLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={type.label}>{children}</Text>
      {right}
    </View>
  );
}

export function IconTile({ icon, size = 38, tone = 'lime' }: { icon: string; size?: number; tone?: 'lime' | 'plain' | 'danger' }) {
  const bg = tone === 'lime' ? colors.limeDim : tone === 'danger' ? colors.errorSoft : colors.surface;
  const fg = tone === 'lime' ? colors.lime : tone === 'danger' ? colors.error : colors.muted;
  return (
    <View style={{ width: size, height: size, borderRadius: radius.tile, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Glyph name={icon} size={size * 0.5} color={fg} />
    </View>
  );
}

export function Button({
  label,
  onPress,
  icon,
  variant = 'lime',
  style,
  disabled,
}: {
  label: string;
  onPress: () => void;
  icon?: string;
  variant?: 'lime' | 'ghost';
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}) {
  const lime = variant === 'lime';
  return (
    <PressableScale onPress={onPress} disabled={disabled} style={[styles.button, lime ? styles.buttonLime : styles.buttonGhost, disabled && { opacity: 0.4 }, style]}>
      {icon ? <Ionicons name={icon as IconName} size={20} color={lime ? colors.onLime : colors.text} /> : null}
      <Text style={[styles.buttonText, { color: lime ? colors.onLime : colors.text }]} numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  );
}

export function Chip({ label, active, onPress, flex }: { label: string; active?: boolean; onPress: () => void; flex?: boolean }) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.96} style={[styles.chip, active && styles.chipActive, flex && { flex: 1 }]}>
      <Text style={[styles.chipText, active && { color: colors.onLime }]}>{label}</Text>
    </PressableScale>
  );
}

export function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} style={styles.back} hitSlop={8}>
      <Ionicons name="chevron-back" size={22} color={colors.text} />
    </PressableScale>
  );
}

/** Barre de progression : translation native (pas de recalcul de layout). */
export function Bar({
  progress,
  color = colors.lime,
  height = 6,
  track = colors.surface,
}: {
  progress: number;
  color?: string;
  height?: number;
  track?: string;
}) {
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    const target = (Math.min(1, Math.max(0, progress)) - 1) * w;
    if (reduced || w === 0) x.setValue(target);
    else Animated.timing(x, { toValue: target, duration: 320, easing: easeOut, useNativeDriver: true }).start();
  }, [progress, w, x, reduced]);
  return (
    <View style={{ height, borderRadius: height, backgroundColor: track, overflow: 'hidden' }} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      <Animated.View style={{ height, width: '100%', borderRadius: height, backgroundColor: color, transform: [{ translateX: x }] }} />
    </View>
  );
}

export const Mono = ({ children, style }: { children: ReactNode; style?: object }) => (
  <Text style={[{ fontFamily: mono, color: colors.muted, fontSize: 12, letterSpacing: 1 }, style]}>{children}</Text>
);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { backgroundColor: colors.card, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, paddingHorizontal: 4 },
  button: { height: 50, borderRadius: radius.button, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 20 },
  buttonLime: { backgroundColor: colors.lime },
  buttonGhost: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  buttonText: { fontSize: 16, fontWeight: '600', letterSpacing: -0.2 },
  chip: { height: 44, minWidth: 60, borderRadius: radius.tile, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  chipActive: { backgroundColor: colors.lime },
  chipText: { fontSize: 16, fontWeight: '500', color: colors.muted },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
});
