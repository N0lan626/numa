import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Button, Card, IconTile, PressableScale, Screen, SectionLabel } from '@/components/ui';
import { getDb } from '@/db/client';
import { loadToday } from '@/db/stats';
import { EXERCISE_BY_ID, exerciseTitle, plural, type ExerciseId } from '@/engine';
import { dateLabel, greeting, relativeTime } from '@/lib/time';
import { useLoad } from '@/lib/useLoad';
import { presetLabel, sessionHref } from '@/session/config';
import { updateSettings } from '@/state/settings';
import { colors, mono, type } from '@/theme';

export default function TodayScreen() {
  const { data } = useLoad(loadToday);
  if (!data) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  const { settings, streak, week, sessionsToday, xpToday, last, best, calc7, calcPrev7, weak } = data;
  const goal = settings.dailyGoal;
  const reached = sessionsToday >= goal;
  const duration = presetLabel(settings.prefMode, settings.prefTarget);

  const start = async (exercise: string) => {
    if (exercise in EXERCISE_BY_ID) {
      void getDb().then((db) => updateSettings(db, { lastExercise: exercise as ExerciseId }));
    }
    router.push(sessionHref({ exercise, mode: settings.prefMode, target: settings.prefTarget }));
  };

  const delta = calc7 - calcPrev7;
  const progression =
    calc7 === 0 && calcPrev7 === 0
      ? 'Pas encore d’activité'
      : `${calc7} ${plural(calc7, 'calcul', 'calculs')} · ${delta >= 0 ? '+' : '−'}${Math.abs(delta)} vs 7 jours d’avant`;

  return (
    <Screen>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={type.label}>{dateLabel()}</Text>
          <Text style={[type.title, { fontSize: 32, marginTop: 6 }]}>{greeting()}</Text>
        </View>
        <PressableScale onPress={() => router.push('/settings')} style={styles.gear} accessibilityLabel="Paramètres" hitSlop={8}>
          <Ionicons name="settings-outline" size={22} color={colors.muted} />
        </PressableScale>
      </View>

      {/* série quotidienne */}
      <Card>
        <View style={styles.streakTop}>
          <View style={styles.flameWrap}>
            <Ionicons name="flame" size={44} color={streak.current > 0 ? colors.lime : colors.faint} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.streakNum}>{streak.current}</Text>
            <Text style={type.small}>{plural(streak.current, 'jour d’affilée', 'jours d’affilée')}</Text>
          </View>
          <Text style={[type.label, { alignSelf: 'flex-start' }]}>Record {streak.best} j</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.week}>
          {week.map((d) => (
            <View key={d.day} style={styles.weekCol}>
              <Ionicons
                name={d.done ? 'flame' : d.isToday ? 'flame-outline' : 'ellipse-outline'}
                size={d.done || d.isToday ? 22 : 10}
                color={d.done ? colors.lime : d.isToday ? colors.muted : colors.faint}
                style={{ height: 24, textAlignVertical: 'center' }}
              />
              <Text style={[styles.weekLabel, d.isToday && { color: colors.text }]}>{d.label}</Text>
            </View>
          ))}
        </View>
      </Card>

      {/* entraînement du jour */}
      <Card>
        <View style={styles.rowBetween}>
          <Text style={type.label}>Entraînement du jour</Text>
          <Text style={[type.label, { color: colors.faint }]}>{exerciseTitle(settings.lastExercise)}</Text>
        </View>
        <View style={styles.segments}>
          {Array.from({ length: goal }, (_, i) => (
            <View key={i} style={[styles.segment, i < sessionsToday && { backgroundColor: colors.lime }]} />
          ))}
        </View>
        <View style={styles.goalRow}>
          <View style={[styles.goalIcon, reached && { backgroundColor: colors.lime }]}>
            <Ionicons name={reached ? 'checkmark' : 'barbell-outline'} size={22} color={reached ? colors.onLime : colors.muted} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.goalTitle}>{reached ? 'Objectif du jour atteint.' : `${sessionsToday} / ${goal} ${plural(goal, 'session', 'sessions')}`}</Text>
            <Text style={styles.goalSub}>
              {reached ? `+${xpToday} XP aujourd’hui` : xpToday > 0 ? `+${xpToday} XP aujourd’hui` : `Encore ${goal - sessionsToday} ${plural(goal - sessionsToday, 'session', 'sessions')}`}
            </Text>
          </View>
        </View>
        <Button
          label={`${sessionsToday === 0 ? 'Commencer' : 'Encore'} · ${duration}`}
          icon="play"
          variant={reached ? 'ghost' : 'lime'}
          onPress={() => start(settings.lastExercise)}
        />
      </Card>

      {/* aperçu compact */}
      <SectionLabel>Aperçu</SectionLabel>
      <Card padded={false}>
        <Row icon="time-outline" title="Dernière activité" value={last ? `${exerciseTitle(last.exercise)} · ${relativeTime(last.at)}` : 'Aucune session'} />
        <Row
          icon="trophy-outline"
          title="Meilleure performance"
          value={best ? `${best.correct} ${plural(best.correct, 'bonne réponse', 'bonnes réponses')} · ${exerciseTitle(best.exercise)} ${presetLabel(best.mode as 'time' | 'count', best.target)}` : '—'}
        />
        <Row icon="trending-up-outline" title="Progression récente" value={progression} last={!(weak.ready && weak.count > 0)} />
        {weak.ready && weak.count > 0 ? (
          <Row icon="locate-outline" title="Points faibles" value={`${weak.count} à travailler`} accent last onPress={() => start('focus')} />
        ) : null}
      </Card>
    </Screen>
  );
}

function Row({ icon, title, value, last, accent, onPress }: { icon: string; title: string; value: string; last?: boolean; accent?: boolean; onPress?: () => void }) {
  const body = (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <IconTile icon={icon} size={34} tone={accent ? 'danger' : 'plain'} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowValue} numberOfLines={2}>
          {value}
        </Text>
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={18} color={colors.muted} /> : null}
    </View>
  );
  return onPress ? <PressableScale onPress={onPress} scaleTo={0.985}>{body}</PressableScale> : body;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 4 },
  gear: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  streakTop: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  flameWrap: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', shadowColor: colors.lime, shadowOpacity: 0.45, shadowRadius: 18, shadowOffset: { width: 0, height: 0 },
    // Web : l'ombre iOS suit la forme de l'icône, box-shadow dessinerait un carré.
    ...(Platform.OS === 'web' ? ({ shadowOpacity: 0, filter: 'drop-shadow(0 0 18px rgba(200, 244, 90, 0.45))' } as object) : null) },
  streakNum: { color: colors.text, fontSize: 44, fontWeight: '700', letterSpacing: -1.5, lineHeight: 48, fontVariant: ['tabular-nums'] },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 14 },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  weekCol: { flex: 1, alignItems: 'center', gap: 6 },
  weekLabel: { color: colors.muted, fontFamily: mono, fontSize: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  segments: { flexDirection: 'row', gap: 6, marginTop: 14 },
  segment: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.surface },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 14 },
  goalIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  goalTitle: { color: colors.text, fontSize: 17, fontWeight: '600', letterSpacing: -0.3 },
  goalSub: { color: colors.lime, fontFamily: mono, fontSize: 12, marginTop: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 11 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  rowTitle: { color: colors.muted, fontSize: 12 },
  rowValue: { color: colors.text, fontSize: 14, fontWeight: '500', marginTop: 2 },
});
