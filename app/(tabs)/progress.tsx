import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { DailyBars, MiniRing, Radar, Ring } from '@/components/charts';
import { Bar, Card, PressableScale, Screen } from '@/components/ui';
import { loadProgress } from '@/db/stats';
import type { AchievementProgress } from '@/domain/achievements';
import { ALL_PAIRS, pairKey, type MasteryState, type PairStat } from '@/domain/mastery';
import { SKILL_LABEL, type SkillId } from '@/domain/skills';
import { fmtInt, fmtSeconds, plural } from '@/engine';
import { fx } from '@/lib/feedback';
import { useLoad } from '@/lib/useLoad';
import { colors, mono, radius, type } from '@/theme';

const STATE_LABEL: Record<MasteryState, string> = { unseen: 'Pas vu', learning: 'En cours', mastered: 'Maîtrisé', weak: 'Point faible' };
const NUMS = Array.from({ length: 11 }, (_, i) => i + 2);

export default function ProgressScreen() {
  const { data } = useLoad(loadProgress);
  if (!data) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  const { level, totals, daily, last7, prev7, skills, pairs, achievements, unlocked } = data;
  const calc30 = daily.reduce((s, d) => s + d.count, 0);
  const trend = last7 > prev7 ? 'up' : last7 < prev7 ? 'down' : 'flat';
  const skillEntries = (Object.keys(skills) as SkillId[]).filter((k) => skills[k] !== null);
  const best = skillEntries.sort((a, b) => (skills[b] as number) - (skills[a] as number))[0];

  return (
    <Screen>
      <Text style={[type.title, { fontSize: 34 }]}>Progrès</Text>

      {/* niveau et expérience */}
      <Card padded={false}>
        <View style={styles.levelTop}>
          <Ring progress={level.progress} size={80}>
            <Text style={styles.levelNum}>{level.level}</Text>
            <Text style={[type.label, { fontSize: 10 }]}>Niv.</Text>
          </Ring>
          <View style={{ flex: 1 }}>
            <Text style={styles.levelTitle}>{level.title}</Text>
            <Text style={type.small}>
              {level.xpInLevel} / {level.levelCost} XP vers le niveau {level.level + 1}
            </Text>
            <Text style={[type.label, { marginTop: 8, color: colors.faint }]}>{fmtInt(level.xp)} XP cumulés</Text>
          </View>
        </View>
        <View style={styles.cardFoot}>
          <Ionicons name="ribbon-outline" size={22} color={colors.lime} />
          <View>
            <Text style={styles.footTitle}>{level.next ? `Prochain titre : ${level.next.title}` : 'Titre maximal atteint'}</Text>
            {level.next ? <Text style={type.small}>Au niveau {level.next.level}</Text> : null}
          </View>
        </View>
      </Card>

      {/* activité */}
      <Card padded={false}>
        <View style={{ padding: 15 }}>
          <View style={styles.between}>
            <Text style={type.h2}>Activité</Text>
            <Text style={type.small}>30 derniers jours</Text>
          </View>
          <Text style={styles.big}>
            {calc30} <Text style={styles.bigUnit}>{plural(calc30, 'calcul', 'calculs')}</Text>
          </Text>
          <View style={{ marginTop: 14 }}>
            <DailyBars data={daily} />
          </View>
          <View style={styles.miniStats}>
            <Mini value={fmtInt(totals.calculs)} label="Calculs" />
            <Mini value={String(totals.sessions)} label="Sessions" />
            <Mini value={totals.accuracy === null ? '—' : `${Math.round(totals.accuracy * 100)} %`} label="Réussite" />
          </View>
        </View>
        <View style={styles.cardFoot}>
          <Ionicons name={trend === 'up' ? 'arrow-up-outline' : trend === 'down' ? 'arrow-down-outline' : 'remove-outline'} size={22} color={trend === 'down' ? colors.error : colors.lime} style={{ transform: [{ rotate: trend === 'up' ? '45deg' : trend === 'down' ? '-45deg' : '0deg' }] }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.footTitle}>{trend === 'up' ? 'En hausse cette semaine' : trend === 'down' ? 'En baisse cette semaine' : 'Stable cette semaine'}</Text>
            <Text style={type.small}>{prev7 === 0 ? 'Aucun calcul les 7 jours d’avant' : `${last7} calculs contre ${prev7} les 7 jours d’avant`}</Text>
          </View>
        </View>
      </Card>

      {/* compétences */}
      <Card padded={false}>
        <View style={{ padding: 15 }}>
          <View style={styles.between}>
            <Text style={type.h2}>Compétences</Text>
            <Text style={type.small}>Depuis le début</Text>
          </View>
          <View style={{ marginTop: 10 }}>
            <Radar {...skills} />
          </View>
        </View>
        <View style={styles.cardFoot}>
          <Ionicons name="arrow-up-outline" size={22} color={colors.lime} style={{ transform: [{ rotate: '45deg' }] }} />
          <Text style={styles.footTitle}>{best ? `Point fort : ${SKILL_LABEL[best]}` : 'Quelques sessions et le profil se dessine'}</Text>
        </View>
      </Card>

      <TablesCard pairs={pairs} />

      {/* succès */}
      <AchievementsCard items={achievements} unlocked={unlocked} />
    </Screen>
  );
}

function Mini({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.miniValue}>{value}</Text>
      <Text style={type.label}>{label}</Text>
    </View>
  );
}

function TablesCard({ pairs }: { pairs: Map<string, PairStat> }) {
  const { width } = useWindowDimensions();
  const [sel, setSel] = useState<{ cell?: [number, number]; table?: number } | null>(null);
  const inner = width - 32 - 30;
  const LABEL = 32;
  const GAP = 3;
  const cell = Math.floor((inner - LABEL - GAP * 10) / 11);
  const mastered = [...pairs.values()].filter((s) => s.state === 'mastered').length;
  const stateOf = (a: number, b: number): MasteryState => pairs.get(pairKey(a, b))?.state ?? 'unseen';

  const bg = (s: MasteryState) => (s === 'mastered' ? colors.lime : s === 'learning' ? colors.limeDim : s === 'weak' ? colors.errorSoft : colors.surface);

  let info: string[] = ['Touchez une case ou une table.'];
  if (sel?.cell) {
    const [a, b] = sel.cell;
    const st = pairs.get(pairKey(a, b));
    info = [`${a} × ${b} = ${a * b}`, st && st.attempts > 0 ? `${STATE_LABEL[st.state]} · ${st.attempts} ${plural(st.attempts, 'réponse', 'réponses')} · ${Math.round(st.accuracy * 100)} % · ${fmtSeconds(st.avgMs)} en moyenne` : 'Pas encore vu'];
  } else if (sel?.table) {
    const states = NUMS.map((m) => stateOf(sel.table as number, m));
    info = [`Table de ${sel.table}`, `${states.filter((s) => s === 'mastered').length} maîtrisés · ${states.filter((s) => s === 'learning').length} en cours · ${states.filter((s) => s === 'weak').length} à revoir · ${states.filter((s) => s === 'unseen').length} pas vus`];
  }

  return (
    <Card>
      <View style={styles.between}>
        <Text style={type.h2}>Vos tables</Text>
        <Text style={type.small}>Touchez une case</Text>
      </View>
      <Text style={styles.big}>
        {mastered} <Text style={styles.bigUnit}>/ {ALL_PAIRS.length} calculs maîtrisés</Text>
      </Text>
      <View style={{ marginTop: 14 }}>
        <View style={{ flexDirection: 'row', marginLeft: LABEL, gap: GAP, marginBottom: GAP }}>
          {NUMS.map((n) => (
            <PressableScale key={n} onPress={() => { fx.key(); setSel({ table: n }); }} style={{ width: cell, alignItems: 'center', paddingVertical: 4 }} scaleTo={0.9}>
              <Text style={[styles.axis, sel?.table === n && { color: colors.lime }]}>{n}</Text>
            </PressableScale>
          ))}
        </View>
        {NUMS.map((r) => (
          <View key={r} style={{ flexDirection: 'row', alignItems: 'center', gap: GAP, marginBottom: GAP }}>
            <PressableScale onPress={() => { fx.key(); setSel({ table: r }); }} style={{ width: LABEL - GAP, alignItems: 'flex-end', paddingRight: 4 }} scaleTo={0.9}>
              <Text style={[styles.axis, sel?.table === r && { color: colors.lime }]}>×{r}</Text>
            </PressableScale>
            {NUMS.map((c) => {
              const s = stateOf(r, c);
              const active = sel?.cell && pairKey(sel.cell[0], sel.cell[1]) === pairKey(r, c);
              return (
                <PressableScale
                  key={c}
                  scaleTo={0.88}
                  onPress={() => { fx.key(); setSel({ cell: [r, c] }); }}
                  style={{ width: cell, height: cell, borderRadius: 7, backgroundColor: bg(s), borderWidth: active ? 2 : s === 'weak' ? 1.5 : 0, borderColor: active ? colors.text : colors.error }}
                >
                  <View />
                </PressableScale>
              );
            })}
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        {(['unseen', 'learning', 'mastered', 'weak'] as MasteryState[]).map((s) => (
          <View key={s} style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: bg(s), borderWidth: s === 'weak' ? 1.5 : 0, borderColor: colors.error }]} />
            <Text style={styles.legendText}>{STATE_LABEL[s]}</Text>
          </View>
        ))}
      </View>
      <View style={styles.info}>
        <Text style={[styles.infoMain, info.length === 1 && { color: colors.muted, fontFamily: mono, fontWeight: '400' }]}>{info[0]}</Text>
        {info[1] ? <Text style={styles.infoSub}>{info[1]}</Text> : null}
      </View>
    </Card>
  );
}

function AchievementsCard({ items, unlocked }: { items: AchievementProgress[]; unlocked: Record<string, number> }) {
  const [sel, setSel] = useState<string | null>(null);
  const done = items.filter((i) => i.done).length;
  const selected = items.find((i) => i.def.id === sel);
  const next = items.filter((i) => !i.done).sort((a, b) => b.current / b.def.target - a.current / a.def.target)[0];
  const shown = selected ?? next;
  return (
    <Card>
      <View style={styles.between}>
        <Text style={type.h2}>Succès</Text>
        <Text style={type.small}>
          {done} / {items.length}
        </Text>
      </View>
      <View style={styles.badges}>
        {items.map((i) => (
          <PressableScale key={i.def.id} scaleTo={0.9} onPress={() => { fx.key(); setSel(i.def.id); }} style={[styles.badge, i.done && { backgroundColor: colors.limeDim }]}>
            {!i.done && <MiniRing size={42} progress={i.current / i.def.target} />}
            <Ionicons name={i.def.icon as never} size={22} color={i.done ? colors.lime : colors.faint} />
          </PressableScale>
        ))}
      </View>
      {shown ? (
        <View style={styles.next}>
          <Text style={type.label}>{selected ? (selected.done ? 'Débloqué' : 'À débloquer') : 'Prochain'}</Text>
          <View style={styles.between}>
            <Text style={styles.nextTitle}>{shown.def.title}</Text>
            <Text style={[type.small, { fontFamily: mono }]}>
              {shown.done ? '✓' : `${fmtInt(shown.current)}/${fmtInt(shown.def.target)}`}
            </Text>
          </View>
          <Text style={type.small}>
            {shown.done && unlocked[shown.def.id] ? `${shown.def.desc} · ${new Date(unlocked[shown.def.id] as number).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}` : shown.def.desc}
          </Text>
          {!shown.done ? (
            <View style={{ marginTop: 10 }}>
              <Bar progress={shown.current / shown.def.target} height={4} />
            </View>
          ) : null}
        </View>
      ) : (
        <Text style={[type.small, { marginTop: 14 }]}>Tous les succès sont débloqués. Bravo !</Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  levelTop: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 15 },
  levelNum: { color: colors.text, fontSize: 28, fontWeight: '700', letterSpacing: -1, lineHeight: 32 },
  levelTitle: { color: colors.text, fontSize: 24, fontWeight: '700', letterSpacing: -0.8, marginBottom: 2 },
  cardFoot: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 15, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border },
  footTitle: { color: colors.text, fontSize: 14, fontWeight: '500' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  big: { color: colors.text, fontSize: 32, fontWeight: '700', letterSpacing: -1, marginTop: 6, fontVariant: ['tabular-nums'] },
  bigUnit: { fontSize: 15, fontWeight: '400', color: colors.muted, letterSpacing: 0 },
  miniStats: { flexDirection: 'row', marginTop: 18, gap: 12 },
  miniValue: { color: colors.text, fontSize: 18, fontWeight: '600', fontVariant: ['tabular-nums'], marginBottom: 2 },
  axis: { color: colors.muted, fontFamily: mono, fontSize: 12 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 12, height: 12, borderRadius: 4 },
  legendText: { color: colors.muted, fontSize: 12 },
  info: { backgroundColor: colors.surface, borderRadius: radius.tile + 2, padding: 12, marginTop: 12, minHeight: 56, justifyContent: 'center', gap: 4 },
  infoMain: { color: colors.text, fontSize: 15, fontWeight: '600' },
  infoSub: { color: colors.muted, fontSize: 13 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16, justifyContent: 'space-between' },
  badge: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  next: { backgroundColor: colors.surface, borderRadius: radius.tile + 2, padding: 14, marginTop: 16, gap: 4 },
  nextTitle: { color: colors.text, fontSize: 17, fontWeight: '600' },
});
