import { router } from 'expo-router';
import Constants from 'expo-constants';
import { useState } from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';
import { BackButton, Card, Chip, PressableScale, Screen } from '@/components/ui';
import { getDb } from '@/db/client';
import { resetStats } from '@/db/repo';
import { fx } from '@/lib/feedback';
import { COUNT_PRESETS, TIME_PRESETS } from '@/session/config';
import { setLastResult } from '@/session/result';
import { updateSettings, useSettings } from '@/state/settings';
import { colors, radius, type } from '@/theme';

export default function SettingsScreen() {
  const s = useSettings();
  const [done, setDone] = useState(false);
  const set = async (patch: Parameters<typeof updateSettings>[1]) => updateSettings(await getDb(), patch);

  const confirmReset = () =>
    Alert.alert(
      'Réinitialiser les statistiques ?',
      'Sessions, réponses, XP, niveaux, séries, astuces et succès seront effacés. Vos réglages sont conservés. Cette action est irréversible.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Tout effacer',
          style: 'destructive',
          onPress: async () => {
            await resetStats(await getDb());
            setLastResult(null);
            fx.unlock();
            setDone(true);
          },
        },
      ],
    );

  return (
    <Screen bottom={50}>
      <BackButton onPress={() => router.back()} />
      <Text style={[type.title, { fontSize: 30 }]}>Paramètres</Text>

      <Card>
        <Text style={type.label}>Objectif quotidien</Text>
        <View style={styles.stepper}>
          <PressableScale style={styles.step} onPress={() => { fx.key(); void set({ dailyGoal: Math.max(1, s.dailyGoal - 1) }); }} accessibilityLabel="Moins">
            <Text style={styles.stepText}>−</Text>
          </PressableScale>
          <View style={{ alignItems: 'center' }}>
            <Text style={styles.goal}>{s.dailyGoal}</Text>
            <Text style={type.small}>{s.dailyGoal > 1 ? 'sessions par jour' : 'session par jour'}</Text>
          </View>
          <PressableScale style={styles.step} onPress={() => { fx.key(); void set({ dailyGoal: Math.min(10, s.dailyGoal + 1) }); }} accessibilityLabel="Plus">
            <Text style={styles.stepText}>+</Text>
          </PressableScale>
        </View>
      </Card>

      <Card>
        <Text style={[type.label, { marginBottom: 12 }]}>Durée préférée</Text>
        <View style={styles.chips}>
          {TIME_PRESETS.map((v) => (
            <Chip key={`t${v}`} label={`${v} s`} active={s.prefMode === 'time' && s.prefTarget === v} onPress={() => void set({ prefMode: 'time', prefTarget: v })} />
          ))}
          {COUNT_PRESETS.map((v) => (
            <Chip key={`c${v}`} label={`${v} q.`} active={s.prefMode === 'count' && s.prefTarget === v} onPress={() => void set({ prefMode: 'count', prefTarget: v })} />
          ))}
        </View>
      </Card>

      <Card padded={false}>
        <ToggleRow title="Sons" sub="Bonne et mauvaise réponse, fin de session" value={s.sounds} onChange={(v) => void set({ sounds: v })} border />
        <ToggleRow title="Vibrations" sub="Touches du clavier et erreurs" value={s.haptics} onChange={(v) => void set({ haptics: v })} />
      </Card>

      <Card>
        <Text style={type.label}>Données</Text>
        <PressableScale style={styles.danger} onPress={confirmReset}>
          <Text style={styles.dangerText}>Réinitialiser les statistiques</Text>
        </PressableScale>
        {done ? <Text style={[type.small, { color: colors.lime }]}>Statistiques réinitialisées.</Text> : null}
      </Card>

      <Card>
        <Text style={type.label}>À propos</Text>
        <Text style={[type.body, { marginTop: 10 }]}>Calcul Mental {Constants.expoConfig?.version ?? '1.0.0'}</Text>
        <Text style={[type.small, { marginTop: 6, lineHeight: 21 }]}>
          Entièrement gratuite : aucune publicité, aucun achat. Toutes vos données restent sur cet appareil, dans une base SQLite locale.
        </Text>
      </Card>
    </Screen>
  );
}

function ToggleRow({ title, sub, value, onChange, border }: { title: string; sub: string; value: boolean; onChange: (v: boolean) => void; border?: boolean }) {
  return (
    <View style={[styles.toggle, border && { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.toggleTitle}>{title}</Text>
        <Text style={type.small}>{sub}</Text>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ false: colors.surface, true: colors.lime }} thumbColor="#FFFFFF" ios_backgroundColor={colors.surface} />
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  step: { width: 48, height: 48, borderRadius: radius.tile + 2, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  stepText: { color: colors.text, fontSize: 24, fontWeight: '500', marginTop: -2 },
  goal: { color: colors.text, fontSize: 34, fontWeight: '700', letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15 },
  toggleTitle: { color: colors.text, fontSize: 15, fontWeight: '500', marginBottom: 2 },
  danger: { height: 46, borderRadius: radius.tile + 2, backgroundColor: colors.errorSoft, alignItems: 'center', justifyContent: 'center', marginVertical: 12 },
  dangerText: { color: colors.error, fontSize: 15, fontWeight: '600', fontFamily: undefined },
});
