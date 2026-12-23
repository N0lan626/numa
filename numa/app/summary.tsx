import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bar, Button, Card, PressableScale } from '@/components/ui';
import { TIP_BY_ID } from '@/data/tips';
import { loadSummary, loadTraining } from '@/db/stats';
import type { Db } from '@/db/types';
import { levelFromXp, levelInfo } from '@/domain/xp';
import { exerciseTitle, fmtInt, fmtSeconds, plural } from '@/engine';
import { fx } from '@/lib/feedback';
import { useReducedMotion } from '@/lib/motion';
import { useLoad } from '@/lib/useLoad';
import { presetLabel, sessionHref } from '@/session/config';
import { getLastResult } from '@/session/result';
import { colors, easeOut, mono, radius, type } from '@/theme';

function CountUp({ to, style }: { to: number; style?: object }) {
  const [v, setV] = useState(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced || to === 0) {
      setV(to);
      return;
    }
    const a = new Animated.Value(0);
    const id = a.addListener(({ value }) => setV(Math.round(value)));
    Animated.timing(a, { toValue: to, duration: 700, easing: easeOut, useNativeDriver: false }).start();
    return () => a.removeListener(id);
  }, [to, reduced]);
  return <Text style={style}>+{fmtInt(v)}</Text>;
}

export default function SummaryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sid = Number(id);
  const insets = useSafeAreaInsets();
  const loader = useCallback((db: Db) => Promise.all([loadSummary(db, sid), loadTraining(db)]), [sid]);
  const { data } = useLoad(loader);
  const reduced = useReducedMotion();
  const enter = useRef(new Animated.Value(0)).current;
  const last = getLastResult()?.sessionId === sid ? getLastResult() : null;

  useEffect(() => {
    if (!data) return;
    Animated.timing(enter, { toValue: 1, duration: reduced ? 1 : 260, easing: easeOut, useNativeDriver: true }).start();
    if (last && last.unlocked.length > 0) fx.unlock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!data]);

  if (!data || !data[0]) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  const [s, training] = data;
  const rate = s.total ? Math.round((100 * s.correct) / s.total) : 0;
  const record = s.previousBest !== null && s.correct > s.previousBest;
  const lvl = levelInfo(s.xpTotal);
  const leveledUp = last ? levelFromXp(last.xpBefore) < lvl.level : false;
  const title = s.session.exercise === 'tips' ? (TIP_BY_ID[s.session.tipId ?? '']?.title ?? 'Astuce') : exerciseTitle(s.session.exercise);
  const weak = training.weak.items.slice(0, 3);

  const again = () =>
    router.replace(sessionHref({ exercise: s.session.exercise, mode: s.session.mode, target: s.session.target, tip: s.session.tipId ?? undefined }));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: insets.bottom + 130, paddingHorizontal: 16, gap: 14 }} showsVerticalScrollIndicator={false}>
        <Animated.View style={{ gap: 14, opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [reduced ? 0 : 10, 0] }) }] }}>
          <Text style={type.label}>
            {title} · {presetLabel(s.session.mode, s.session.target)}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
            <Text style={styles.score}>{s.correct}</Text>
            <Text style={styles.scoreTotal}>/ {s.total}</Text>
          </View>
          <Text style={type.small}>{plural(s.correct, 'bonne réponse', 'bonnes réponses')}</Text>
          {record ? (
            <View style={styles.record}>
              <Ionicons name="trophy" size={16} color={colors.onLime} />
              <Text style={styles.recordText}>Nouveau record</Text>
            </View>
          ) : null}

          <View style={styles.grid}>
            <Stat label="Réussite" value={`${rate} %`} />
            <Stat label="Temps moyen" value={fmtSeconds(s.avgMs)} />
            <View style={styles.stat}>
              <Text style={type.label}>XP gagnés</Text>
              <CountUp to={s.xp} style={[styles.statValue, { color: colors.lime }]} />
            </View>
            <Stat label="Questions" value={String(s.total)} />
          </View>

          <Card>
            <View style={styles.between}>
              <Text style={type.h2}>Niveau {lvl.level}</Text>
              <Text style={type.small}>{lvl.title}</Text>
            </View>
            <View style={{ marginVertical: 12 }}>
              <Bar progress={lvl.progress} height={6} />
            </View>
            <Text style={[type.small, { fontFamily: mono, fontSize: 12 }]}>
              {lvl.xpInLevel} / {lvl.levelCost} XP vers le niveau {lvl.level + 1}
            </Text>
            {leveledUp ? <Banner icon="arrow-up-circle" text={`Niveau supérieur ! Vous êtes ${lvl.title}.`} /> : null}
          </Card>

          {last?.levelBefore != null && last.levelAfter != null && last.levelAfter !== last.levelBefore ? (
            <Banner
              icon={last.levelAfter > last.levelBefore ? 'trending-up' : 'trending-down'}
              text={last.levelAfter > last.levelBefore ? `Difficulté augmentée : niveau ${last.levelAfter} de l’exercice` : `Difficulté ajustée : niveau ${last.levelAfter} de l’exercice`}
              plain
            />
          ) : null}
          {last?.tipMastered ? <Banner icon="bulb" text="Astuce maîtrisée !" /> : null}

          {last?.unlocked.map((a) => (
            <View key={a.id} style={styles.unlock}>
              <View style={styles.unlockIcon}>
                <Ionicons name={a.icon as never} size={24} color={colors.lime} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={type.label}>Succès débloqué</Text>
                <Text style={styles.unlockTitle}>{a.title}</Text>
                <Text style={type.small}>{a.desc}</Text>
              </View>
            </View>
          ))}

          {s.wrong.length > 0 ? (
            <Card>
              <Text style={[type.label, { marginBottom: 10 }]}>À retravailler</Text>
              {s.wrong.map((w, i) => (
                <View key={i} style={[styles.wrongRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
                  <Text style={styles.wrongPrompt} numberOfLines={1}>
                    {w.prompt}
                  </Text>
                  <Text style={styles.wrongAnswer}>{w.expected}</Text>
                </View>
              ))}
            </Card>
          ) : null}

          {weak.length > 0 ? (
            <Card>
              <View style={styles.between}>
                <Text style={type.label}>Points faibles détectés</Text>
                <Text style={type.label}>{training.weak.items.length}</Text>
              </View>
              <View style={styles.chips}>
                {weak.map((w) => (
                  <View key={w.key} style={styles.chip}>
                    <Text style={styles.chipText} numberOfLines={1}>
                      {w.label}
                    </Text>
                  </View>
                ))}
              </View>
              <PressableScale style={styles.link} onPress={() => router.replace(sessionHref({ exercise: 'focus', mode: s.session.mode, target: s.session.target }))}>
                <Text style={styles.linkText}>S’entraîner sur ces points</Text>
                <Ionicons name="arrow-forward" size={18} color={colors.lime} />
              </PressableScale>
            </Card>
          ) : null}
        </Animated.View>
      </ScrollView>
      <View style={[styles.cta, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <Button label="Recommencer" icon="refresh" onPress={again} />
        <Button label="Terminer" variant="ghost" onPress={() => router.replace('/')} style={{ height: 48 }} />
      </View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={type.label}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function Banner({ icon, text, plain }: { icon: string; text: string; plain?: boolean }) {
  return (
    <View style={[styles.banner, plain && { backgroundColor: colors.surface }]}>
      <Ionicons name={icon as never} size={20} color={plain ? colors.muted : colors.lime} />
      <Text style={[styles.bannerText, plain && { color: colors.text }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  score: { color: colors.text, fontSize: 72, fontWeight: '700', letterSpacing: -3, lineHeight: 76, fontVariant: ['tabular-nums'] },
  scoreTotal: { color: colors.muted, fontSize: 26, fontWeight: '500', paddingBottom: 12, fontVariant: ['tabular-nums'] },
  record: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: colors.lime, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 7 },
  recordText: { color: colors.onLime, fontWeight: '700', fontSize: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: { width: '48.5%', backgroundColor: colors.card, borderRadius: radius.card - 6, borderWidth: 1, borderColor: colors.border, padding: 13, gap: 6 },
  statValue: { color: colors.text, fontSize: 24, fontWeight: '600', letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.limeSoft, borderRadius: 16, padding: 14, marginTop: 12 },
  bannerText: { color: colors.lime, fontSize: 14, fontWeight: '600', flex: 1 },
  unlock: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.limeSoft, borderWidth: 1, borderColor: colors.limeLine, borderRadius: radius.card, padding: 13 },
  unlockIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.limeDim, alignItems: 'center', justifyContent: 'center' },
  unlockTitle: { color: colors.text, fontSize: 16, fontWeight: '600', marginVertical: 2 },
  wrongRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 11, gap: 12 },
  wrongPrompt: { color: colors.muted, fontFamily: mono, fontSize: 13, flex: 1 },
  wrongAnswer: { color: colors.lime, fontFamily: mono, fontSize: 14, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 14 },
  chip: { backgroundColor: colors.surface, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 9, maxWidth: '100%' },
  chipText: { color: colors.text, fontFamily: mono, fontSize: 13 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  linkText: { color: colors.lime, fontSize: 15, fontWeight: '600' },
  cta: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, gap: 10, backgroundColor: 'rgba(8,9,12,0.94)' },
});
