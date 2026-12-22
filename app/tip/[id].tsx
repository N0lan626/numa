import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { Animated, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton, Bar, Button, IconTile, PressableScale } from '@/components/ui';
import { TIP_BY_ID, TIP_CATEGORIES, TIP_PRACTICE_COUNT } from '@/data/tips';
import { getTipProgress } from '@/db/repo';
import type { Db } from '@/db/types';
import { fmtInt } from '@/engine';
import { fx } from '@/lib/feedback';
import { useReducedMotion } from '@/lib/motion';
import { useLoad } from '@/lib/useLoad';
import { sessionHref } from '@/session/config';
import { colors, easeOut, mono, radius, type } from '@/theme';

const loader = (db: Db) => getTipProgress(db);

export default function TipScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tip = id ? TIP_BY_ID[id] : undefined;
  const { data } = useLoad(loader);
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const anims = useRef([0, 1, 2, 3].map(() => new Animated.Value(0))).current; // résultat + 3 étapes

  const play = useCallback(() => {
    anims.forEach((a) => a.setValue(0));
    Animated.stagger(
      reduced ? 0 : 90,
      anims.map((a) => Animated.timing(a, { toValue: 1, duration: reduced ? 1 : 220, easing: easeOut, useNativeDriver: true })),
    ).start();
  }, [anims, reduced]);
  useEffect(play, [play]);

  if (!tip) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  const cat = TIP_CATEGORIES.find((c) => c.id === tip.category);
  const prog = data?.[tip.id];
  const appear = (a: Animated.Value) => ({
    opacity: a,
    transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [reduced ? 0 : 8, 0] }) }],
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 110, paddingHorizontal: 16, gap: 16 }} showsVerticalScrollIndicator={false}>
        <BackButton onPress={() => router.back()} />
        <View>
          <View style={styles.kicker}>
            <IconTile icon={cat?.icon ?? 'bulb-outline'} size={30} />
            <Text style={type.label}>Astuce · {cat?.title}</Text>
          </View>
          <Text style={[type.title, { fontSize: 30, marginTop: 12 }]}>{tip.title}</Text>
          <Text style={[type.small, { fontSize: 16, marginTop: 8, lineHeight: 22 }]}>{tip.summary}</Text>
        </View>

        <View style={styles.result}>
          <PressableScale style={styles.replay} onPress={() => { fx.tap(); play(); }} hitSlop={10} accessibilityLabel="Rejouer">
            <Ionicons name="refresh" size={20} color={colors.muted} />
          </PressableScale>
          <Text style={styles.expr}>{tip.example.expr}</Text>
          <Animated.Text style={[styles.value, appear(anims[0] as Animated.Value)]}>{fmtInt(tip.example.value)}</Animated.Text>
        </View>

        <View style={{ gap: 18, marginTop: 4 }}>
          {tip.steps.map((s, i) => (
            <Animated.View key={s} style={[styles.step, appear(anims[i + 1] as Animated.Value)]}>
              <View style={styles.stepNum}>
                <Text style={styles.stepNumText}>{i + 1}</Text>
              </View>
              <Text style={styles.stepText}>{s}</Text>
            </Animated.View>
          ))}
        </View>

        {tip.special.map((s) => (
          <View key={s} style={styles.special}>
            <View style={styles.specialHead}>
              <Ionicons name="sparkles-outline" size={14} color={colors.muted} />
              <Text style={type.label}>Cas particulier</Text>
            </View>
            <Text style={styles.specialText}>{s}</Text>
          </View>
        ))}

        <View style={styles.mastery}>
          <View style={styles.between}>
            <View style={styles.specialHead}>
              <Ionicons name={prog?.mastered ? 'ribbon' : 'ribbon-outline'} size={18} color={prog?.mastered ? colors.lime : colors.muted} />
              <Text style={styles.masteryTitle}>{prog?.mastered ? 'Astuce maîtrisée' : 'Maîtrise'}</Text>
            </View>
            <Text style={styles.masteryVal}>{prog?.best ? `Meilleur : ${prog.best}/${TIP_PRACTICE_COUNT}` : 'Pas encore pratiquée'}</Text>
          </View>
          <Bar progress={(prog?.best ?? 0) / TIP_PRACTICE_COUNT} height={5} color={prog?.mastered ? colors.lime : colors.muted} />
          <Text style={type.small}>Validée à 6 bonnes réponses sur {TIP_PRACTICE_COUNT}.</Text>
        </View>
      </ScrollView>
      <View style={[styles.cta, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <Button label={`S’entraîner · ${TIP_PRACTICE_COUNT} calculs`} icon="play" onPress={() => router.push(sessionHref({ exercise: 'tips', mode: 'count', target: TIP_PRACTICE_COUNT, tip: tip.id }))} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  specialHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  result: { backgroundColor: colors.card, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, paddingVertical: 24, alignItems: 'center' },
  replay: { position: 'absolute', top: 14, right: 14, width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  expr: { color: colors.muted, fontFamily: mono, fontSize: 14, marginBottom: 4 },
  value: { color: colors.lime, fontSize: 60, fontWeight: '700', letterSpacing: -2, fontVariant: ['tabular-nums'] },
  step: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  stepNum: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { color: colors.onLime, fontSize: 16, fontWeight: '700' },
  stepText: { flex: 1, color: colors.text, fontSize: 16, lineHeight: 22 },
  special: { borderLeftWidth: 3, borderLeftColor: colors.surface, paddingLeft: 14, gap: 6, marginTop: 4 },
  specialText: { color: colors.muted, fontSize: 15, lineHeight: 21 },
  mastery: { backgroundColor: colors.card, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 10 },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  masteryTitle: { color: colors.text, fontSize: 15, fontWeight: '600' },
  masteryVal: { color: colors.muted, fontFamily: mono, fontSize: 12 },
  cta: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(8,9,12,0.92)' },
});
