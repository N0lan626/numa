import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polygon } from 'react-native-svg';
import { useReducedMotion } from '../lib/motion';
import { colors, easeOut, mono } from '../theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Anneau de progression (niveau). */
export function Ring({ size = 92, stroke = 9, progress, children }: { size?: number; stroke?: number; progress: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    const to = Math.min(1, Math.max(0, progress));
    if (reduced) v.setValue(to);
    else Animated.timing(v, { toValue: to, duration: 600, easing: easeOut, useNativeDriver: false }).start();
  }, [progress, v, reduced]);
  const offset = v.interpolate({ inputRange: [0, 1], outputRange: [c, 0] });
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surface} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.lime}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={offset}
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      {children}
    </View>
  );
}

/** Progression circulaire d'un succès non débloqué. */
export function MiniRing({ size, stroke = 3, progress, color = colors.muted }: { size: number; stroke?: number; progress: number; color?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surface} strokeWidth={stroke} fill="none" />
      {progress > 0 && (
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c * Math.min(1, progress)} ${c}`}
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
        />
      )}
    </Svg>
  );
}

type Skill = number | null;
const SIZE = 170;
const C = SIZE / 2;
const RAD = 66;

/** Radar à 4 axes : Calcul (haut), Logique (droite), Mémoire (bas), Vitesse (gauche). */
export function Radar({ calcul, logique, memoire, vitesse }: { calcul: Skill; logique: Skill; memoire: Skill; vitesse: Skill }) {
  const pt = (angle: number, f: number) => `${C + Math.sin(angle) * RAD * f},${C - Math.cos(angle) * RAD * f}`;
  const axes = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
  const val = (s: Skill) => (s === null ? 0.04 : Math.max(0.04, s / 100));
  const data = [val(calcul), val(logique), val(memoire), val(vitesse)];
  const rings = [0.25, 0.5, 0.75, 1];
  const label = (name: string, s: Skill) => (
    <Text style={styles.axis}>
      {name} <Text style={{ color: s === null ? colors.faint : colors.lime, fontFamily: mono }}>{s === null ? '· ·' : s}</Text>
    </Text>
  );
  return (
    <View style={{ alignItems: 'center' }}>
      {label('Calcul', calcul)}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
        <View style={{ width: 84, alignItems: 'flex-end' }}>{label('Vitesse', vitesse)}</View>
        <Svg width={SIZE} height={SIZE}>
          {rings.map((f) => (
            <Polygon key={f} points={axes.map((a) => pt(a, f)).join(' ')} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth={1} />
          ))}
          {axes.map((a) => (
            <Line key={a} x1={C} y1={C} x2={C + Math.sin(a) * RAD} y2={C - Math.cos(a) * RAD} stroke="rgba(255,255,255,0.09)" strokeWidth={1} />
          ))}
          <Polygon points={axes.map((a, i) => pt(a, data[i] as number)).join(' ')} fill="rgba(200,244,90,0.22)" stroke={colors.lime} strokeWidth={2} strokeLinejoin="round" />
        </Svg>
        <View style={{ width: 84 }}>{label('Logique', logique)}</View>
      </View>
      {label('Mémoire', memoire)}
    </View>
  );
}

const dayLabel = (day: string): string => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
};

/** Histogramme sobre des 30 derniers jours. */
export function DailyBars({ data }: { data: { day: string; count: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const H = 120;
  return (
    <View>
      <View style={{ height: H, flexDirection: 'row', alignItems: 'flex-end', gap: 3, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        {data.map((d) => (
          <View
            key={d.day}
            style={{ flex: 1, height: d.count === 0 ? 2 : Math.max(4, (d.count / max) * H), borderRadius: 3, backgroundColor: d.count === 0 ? colors.surface : colors.lime }}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
        {[0, 14, 29].map((i) => (
          <Text key={i} style={styles.tick}>
            {dayLabel((data[i] as { day: string }).day)}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  axis: { color: colors.muted, fontSize: 13, fontWeight: '500', paddingVertical: 4 },
  tick: { color: colors.faint, fontFamily: mono, fontSize: 11 },
});
