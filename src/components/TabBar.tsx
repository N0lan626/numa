import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { BlurView } from 'expo-blur';
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fx } from '../lib/feedback';
import { useReducedMotion } from '../lib/motion';
import { colors } from '../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const TABS: Record<string, { label: string; icon: IconName; active: IconName }> = {
  index: { label: 'Aujourd’hui', icon: 'sunny-outline', active: 'sunny' },
  train: { label: 'Entraînement', icon: 'grid-outline', active: 'grid' },
  progress: { label: 'Progrès', icon: 'stats-chart-outline', active: 'stats-chart' },
};
const PAD = 6;

/** Barre d'onglets flottante, translucide ; l'indicateur glisse avec un ressort sans rebond. */
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const tabW = width > 0 ? (width - PAD * 2) / state.routes.length : 0;

  useEffect(() => {
    if (!tabW) return;
    const to = PAD + state.index * tabW;
    if (reduced) x.setValue(to);
    else Animated.spring(x, { toValue: to, damping: 24, stiffness: 320, mass: 1, useNativeDriver: true }).start();
  }, [state.index, tabW, reduced, x]);

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) }]}>
      <BlurView intensity={Platform.OS === 'ios' ? 45 : 0} tint="dark" style={styles.bar} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <View style={[StyleSheet.absoluteFill, styles.tint]} />
        {tabW > 0 && <Animated.View style={[styles.indicator, { width: tabW, transform: [{ translateX: x }] }]} />}
        {state.routes.map((route, i) => {
          const meta = TABS[route.name];
          if (!meta) return null;
          const focused = state.index === i;
          return (
            <Pressable
              key={route.key}
              style={styles.item}
              accessibilityRole="button"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={meta.label}
              onPressIn={() => {
                if (!focused) {
                  fx.key();
                  navigateToTab(route.key);
                }
              }}
            >
              <Ionicons name={focused ? meta.active : meta.icon} size={22} color={focused ? colors.lime : colors.text} />
              <Text style={[styles.label, { color: focused ? colors.lime : colors.text }]} numberOfLines={1}>
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </BlurView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16 },
  bar: { flexDirection: 'row', height: 66, borderRadius: 33, overflow: 'hidden', padding: PAD, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  tint: { backgroundColor: 'rgba(24,24,26,0.72)' },
  indicator: { position: 'absolute', top: PAD, bottom: PAD, left: 0, borderRadius: 27, backgroundColor: 'rgba(8,9,12,0.85)' },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { fontSize: 11, fontWeight: '600', letterSpacing: 0.1 },
});
