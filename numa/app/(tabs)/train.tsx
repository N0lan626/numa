import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Bar, Button, Card, Chip, IconTile, PressableScale, Screen, SectionLabel } from '@/components/ui';
import { getDb } from '@/db/client';
import { loadTraining } from '@/db/stats';
import { EXERCISES, OP_SYMBOL, ALL_OPS, type ExerciseId, type ExerciseMeta, type Op } from '@/engine';
import { TIPS, TIP_CATEGORIES, tipsOfCategory } from '@/data/tips';
import { fx } from '@/lib/feedback';
import { useLoad } from '@/lib/useLoad';
import { COUNT_PRESETS, TIME_PRESETS, sessionHref } from '@/session/config';
import { updateSettings, useSettings } from '@/state/settings';
import { colors, mono, radius, type } from '@/theme';

export default function TrainScreen() {
  const { data } = useLoad(loadTraining);
  const settings = useSettings();
  const { width } = useWindowDimensions();
  const [opsOpen, setOpsOpen] = useState(false);
  if (!data) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  const cardW = (width - 32 - 12) / 2;
  const { levels, weak, tips } = data;

  const pick = async (mode: 'time' | 'count', target: number) => updateSettings(await getDb(), { prefMode: mode, prefTarget: target });
  const launch = async (exercise: string) => {
    if (exercise !== 'focus') void getDb().then((db) => updateSettings(db, { lastExercise: exercise as ExerciseId }));
    router.push(sessionHref({ exercise, mode: settings.prefMode, target: settings.prefTarget }));
  };
  const masteredTotal = Object.values(tips).filter((t) => t.mastered).length;

  return (
    <Screen>
      <Text style={[type.title, { fontSize: 34 }]}>Entraînement</Text>

      <View style={styles.presets}>
        <View style={{ flex: 3 }}>
          <Text style={[type.label, { marginBottom: 8 }]}>Chrono</Text>
          <View style={styles.chipRow}>
            {TIME_PRESETS.map((v) => (
              <Chip key={v} flex label={`${v} s`} active={settings.prefMode === 'time' && settings.prefTarget === v} onPress={() => { fx.key(); void pick('time', v); }} />
            ))}
          </View>
        </View>
        <View style={{ flex: 2 }}>
          <Text style={[type.label, { marginBottom: 8 }]}>Questions</Text>
          <View style={styles.chipRow}>
            {COUNT_PRESETS.map((v) => (
              <Chip key={v} flex label={String(v)} active={settings.prefMode === 'count' && settings.prefTarget === v} onPress={() => { fx.key(); void pick('count', v); }} />
            ))}
          </View>
        </View>
      </View>

      <SectionLabel>Exercices</SectionLabel>
      <View style={styles.grid}>
        {EXERCISES.map((ex) => (
          <ExerciseCard key={ex.id} ex={ex} width={cardW} level={levels[ex.id] ?? 1} ops={settings.eclairOps} onOps={() => setOpsOpen(true)} onPress={() => launch(ex.id)} />
        ))}
      </View>

      <SectionLabel>Points faibles</SectionLabel>
      <Card>
        <View style={styles.weakHead}>
          <IconTile icon="locate" tone="danger" size={40} />
          <Text style={[type.h2, { flex: 1 }]}>Points faibles</Text>
          {weak.ready ? <Text style={styles.weakCount}>{weak.items.length}</Text> : null}
        </View>
        {!weak.ready ? (
          <Text style={[type.small, { marginTop: 14 }]}>Ils apparaissent après une vingtaine de réponses : continuez à vous entraîner.</Text>
        ) : weak.items.length === 0 ? (
          <Text style={[type.small, { marginTop: 14 }]}>Rien à signaler pour l’instant. Continuez ainsi.</Text>
        ) : (
          <>
            <View style={styles.weakChips}>
              {weak.items.slice(0, 3).map((w) => (
                <View key={w.key} style={styles.weakChip}>
                  <Text style={styles.weakChipText} numberOfLines={1}>
                    {w.label}
                  </Text>
                </View>
              ))}
            </View>
            <Button label="S’entraîner" icon="play" onPress={() => launch('focus')} />
          </>
        )}
      </Card>

      <SectionLabel right={<Text style={type.label}>{masteredTotal}/{TIPS.length}</Text>}>Astuces de calcul</SectionLabel>
      <View style={styles.grid}>
        {TIP_CATEGORIES.map((c) => {
          const list = tipsOfCategory(c.id);
          const done = list.filter((t) => tips[t.id]?.mastered).length;
          return (
            <PressableScale
              key={c.id}
              style={[styles.tipCard, { width: cardW }]}
              onPress={() => router.push({ pathname: '/tips/[category]', params: { category: c.id } })}
            >
              <View style={styles.cardTop}>
                <IconTile icon={c.icon} size={38} />
                <Text style={styles.count}>
                  {done}/{list.length}
                </Text>
              </View>
              <Text style={styles.cardTitle}>{c.title}</Text>
              <Text style={styles.sample} numberOfLines={1}>
                {c.sample}
              </Text>
              <View style={{ marginTop: 12 }}>
                <Bar progress={done / list.length} height={4} />
              </View>
            </PressableScale>
          );
        })}
      </View>

      <Modal visible={opsOpen} transparent animationType="fade" onRequestClose={() => setOpsOpen(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={type.h2}>Opérations du calcul éclair</Text>
            <Text style={[type.small, { marginTop: 4, marginBottom: 16 }]}>Choisissez celles à travailler (au moins une).</Text>
            <View style={styles.chipRow}>
              {ALL_OPS.map((o) => {
                const on = settings.eclairOps.includes(o);
                return (
                  <Chip
                    key={o}
                    flex
                    label={OP_SYMBOL[o]}
                    active={on}
                    onPress={async () => {
                      const next: Op[] = on ? settings.eclairOps.filter((x) => x !== o) : [...settings.eclairOps, o];
                      if (next.length === 0) return;
                      await updateSettings(await getDb(), { eclairOps: ALL_OPS.filter((x) => next.includes(x)) });
                    }}
                  />
                );
              })}
            </View>
            <Button label="OK" onPress={() => setOpsOpen(false)} style={{ marginTop: 18 }} />
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function ExerciseCard({ ex, width, level, ops, onOps, onPress }: { ex: ExerciseMeta; width: number; level: number; ops: Op[]; onOps: () => void; onPress: () => void }) {
  return (
    <PressableScale style={[styles.card, { width }]} onPress={onPress}>
      <View style={styles.cardTop}>
        <IconTile icon={ex.icon} size={38} />
        <Text style={styles.count}>NIV. {level}</Text>
      </View>
      <Text style={styles.cardTitle} numberOfLines={1} adjustsFontSizeToFit>
        {ex.title}
      </Text>
      {ex.id === 'eclair' ? (
        <PressableScale onPress={onOps} scaleTo={0.97} hitSlop={8} style={styles.opsRow} accessibilityLabel="Choisir les opérations">
          {ALL_OPS.map((o) => (
            <Text key={o} style={[styles.op, { color: ops.includes(o) ? colors.lime : colors.faint }]}>
              {OP_SYMBOL[o]}
            </Text>
          ))}
          <Ionicons name="options-outline" size={18} color={colors.muted} style={{ marginLeft: 'auto' }} />
        </PressableScale>
      ) : (
        <Text style={styles.sub} numberOfLines={2}>
          {ex.subtitle}
        </Text>
      )}
    </PressableScale>
  );
}


const styles = StyleSheet.create({
  presets: { flexDirection: 'row', gap: 16 },
  chipRow: { flexDirection: 'row', gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { minHeight: 124, backgroundColor: colors.card, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, padding: 13 },
  tipCard: { backgroundColor: colors.card, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, padding: 13 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  count: { color: colors.muted, fontFamily: mono, fontSize: 11, letterSpacing: 1 },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '600', letterSpacing: -0.3 },
  sub: { color: colors.muted, fontSize: 13, marginTop: 3, lineHeight: 17 },
  sample: { color: colors.muted, fontFamily: mono, fontSize: 12, marginTop: 4 },
  opsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, minHeight: 28 },
  op: { fontSize: 19, fontWeight: '700' },
  weakHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  weakCount: { color: colors.text, fontSize: 30, fontWeight: '600', fontVariant: ['tabular-nums'] },
  weakChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 16 },
  weakChip: { backgroundColor: colors.surface, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, maxWidth: '100%' },
  weakChipText: { color: colors.text, fontFamily: mono, fontSize: 13 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', padding: 24 },
  modalCard: { backgroundColor: colors.card, borderRadius: radius.card, padding: 22, borderWidth: 1, borderColor: colors.border },
});
