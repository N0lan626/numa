import { Ionicons } from '@expo/vector-icons';
import { useKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Keypad, display } from '@/components/Keypad';
import { Bar, PressableScale } from '@/components/ui';
import { exerciseTitle, type Question } from '@/engine';
import type { Feedback } from '@/session/useSession';
import { fx } from '@/lib/feedback';
import { useReducedMotion } from '@/lib/motion';
import type { SessionParams } from '@/session/config';
import { useSession } from '@/session/useSession';
import { colors, easeOut, mono, radius } from '@/theme';

/** Barre qui se vide en continu, pilotée par le thread natif (aucun re-render par image). */
function Drain({ duration, from = 0, resetKey }: { duration: number; from?: number; resetKey: string | number }) {
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!w || duration <= 0) return;
    const elapsed = Math.min(duration, Math.max(0, from));
    x.setValue(-w * (elapsed / duration));
    Animated.timing(x, { toValue: -w, duration: duration - elapsed, easing: Easing.linear, useNativeDriver: true }).start();
    return () => x.stopAnimation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, duration, resetKey]);
  return (
    <View style={styles.track} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Animated.View style={[styles.fill, { transform: [{ translateX: x }] }]} />
    </View>
  );
}

function promptSize(q: Question): number {
  if (q.kind === 'choice' && q.exercise === 'comparaison') return 30;
  const n = q.prompt.length;
  return n <= 6 ? 72 : n <= 9 ? 60 : n <= 13 ? 48 : n <= 18 ? 38 : n <= 24 ? 31 : 26;
}

interface BoxProps {
  size: number;
  typed: string;
  feedback: Feedback | null;
  morph: Animated.Value;
}

/** Case de réponse : bordure olive quand on tape, rouge si faux puis correction en place vers le vert. */
function AnswerBox({ size, typed, feedback, morph }: BoxProps) {
  const wrong = !!feedback && !feedback.correct;
  const given = feedback ? display(feedback.given) : typed;
  const right = feedback?.label ?? '';
  const chars = Math.max(given.length, wrong ? right.length : 0, 1);
  const w = Math.max(size * 1.05, chars * size * 0.6 + 22);
  const r = size * 0.28;
  const txt = { fontSize: size, fontWeight: '600' as const, fontVariant: ['tabular-nums' as const] };
  const border = feedback ? (feedback.correct ? colors.lime : colors.error) : typed ? colors.limeLine : colors.border;
  return (
    <View style={{ width: w, height: size * 1.3, borderRadius: r, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', marginHorizontal: 4 }}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: r, borderWidth: 1.5, borderColor: border }]} />
      {wrong ? (
        <>
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: r, borderWidth: 1.5, borderColor: colors.lime, opacity: morph }]} />
          <Animated.Text style={[txt, { position: 'absolute', color: colors.error, opacity: morph.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>{given}</Animated.Text>
          <Animated.Text style={[txt, { position: 'absolute', color: colors.lime, opacity: morph }]}>{right}</Animated.Text>
        </>
      ) : (
        <Text style={[txt, { color: feedback ? colors.lime : typed ? colors.text : colors.muted, fontWeight: typed || feedback ? '600' : '700' }]}>{given || '?'}</Text>
      )}
    </View>
  );
}

/** « 13 × 23 = [?] » ou « [?] × 25 = 275 » : la réponse se tape dans la case, comme sur Quotient. */
function InlinePrompt({ q, typed, feedback, morph }: { q: Question; typed: string; feedback: Feedback | null; morph: Animated.Value }) {
  const [before, after] = q.kind === 'flash' ? ['', ''] : q.blank ? (q.prompt.split('?') as [string, string]) : [`${q.prompt} = `, ''];
  const len = before.length + after.length + Math.max(typed.length, 1);
  const size = len <= 10 ? 54 : len <= 13 ? 46 : len <= 17 ? 38 : len <= 24 ? 30 : 26;
  const txt = { color: colors.text, fontSize: size, fontWeight: '500' as const, fontVariant: ['tabular-nums' as const] };
  return (
    <View style={styles.blankRow}>
      {before ? <Text style={txt}>{before}</Text> : null}
      <AnswerBox size={size} typed={typed} feedback={feedback} morph={morph} />
      {after ? <Text style={txt}>{after}</Text> : null}
    </View>
  );
}

/** Équation juste, en petit sous la case : « 13 × 23 = 299 » avec la réponse en vert. */
function Correction({ q }: { q: Question }) {
  const [before, after] = q.blank ? (q.prompt.split('?') as [string, string]) : [`${q.prompt} = `, ''];
  return (
    <Text style={styles.correction}>
      {before}
      <Text style={{ color: colors.lime, fontWeight: '700' }}>{q.answerLabel}</Text>
      {after}
    </Text>
  );
}

export default function SessionScreen() {
  const raw = useLocalSearchParams<{ exercise?: string; mode?: string; target?: string; tip?: string }>();
  const p: SessionParams = useMemo(
    () => ({ exercise: raw.exercise ?? 'eclair', mode: raw.mode === 'count' ? 'count' : 'time', target: Number(raw.target) || 45, tip: raw.tip }),
    [raw.exercise, raw.mode, raw.target, raw.tip],
  );
  useKeepAwake();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { ui, actions } = useSession(p);
  const { q, phase, feedback } = ui;

  /* transition entre les questions : 140 ms, quasi imperceptible (action très répétée) */
  const enter = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!q) return;
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: 140, easing: easeOut, useNativeDriver: true }).start();
  }, [q, enter]);

  /* secousse sur erreur, pulsation sur bonne réponse, « +XP » qui s'envole */
  const morph = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(1)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const [popText, setPopText] = useState('');
  useEffect(() => {
    if (!feedback) return;
    if (!feedback.correct) {
      // rouge 0,5 s, puis le chiffre se corrige en place (rouge → vert)
      morph.setValue(0);
      Animated.sequence([Animated.delay(520), Animated.timing(morph, { toValue: 1, duration: reduced ? 1 : 260, easing: easeOut, useNativeDriver: true })]).start();
    } else {
      if (!reduced)
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1.05, duration: 70, easing: easeOut, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 1, duration: 90, easing: easeOut, useNativeDriver: true }),
        ]).start();
      if (feedback.xp > 0) {
        setPopText(`+${feedback.xp}`);
        pop.setValue(1);
        Animated.timing(pop, { toValue: 0, duration: 650, easing: easeOut, useNativeDriver: true }).start();
      }
    }
  }, [feedback, reduced, morph, pulse, pop]);

  const timeMode = p.mode === 'time';
  const showing = phase === 'show' && q?.flash;
  const choice = q?.kind === 'choice';
  const secs = Math.ceil(ui.remainingMs / 1000);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 12) }]}>
      {/* fermer · progression · temps restant */}
      <View style={styles.top}>
        <PressableScale onPress={() => { fx.tap(); actions.quit(); }} style={styles.close} hitSlop={8} accessibilityLabel="Terminer la session">
          <Ionicons name="close" size={20} color={colors.muted} />
        </PressableScale>
        <View style={{ flex: 1 }}>
          {timeMode ? (
            ui.startedAt > 0 ? <Drain duration={p.target * 1000} from={Date.now() - ui.startedAt} resetKey={ui.startedAt} /> : <View style={styles.track} />
          ) : (
            <Bar progress={ui.answered / p.target} height={5} />
          )}
        </View>
        <Text style={styles.secs}>{timeMode ? secs : `${ui.answered}/${p.target}`}</Text>
      </View>
      <View style={styles.meta}>
        <Text style={styles.exo} numberOfLines={1}>
          {p.exercise === 'tips' ? 'ASTUCE' : exerciseTitle(p.exercise).toUpperCase()}
        </Text>
        <View style={styles.score}>
          <Ionicons name="checkmark-circle" size={14} color={colors.lime} />
          <Text style={styles.scoreText}>{ui.correct}</Text>
          <Text style={[styles.scoreText, { color: colors.muted }]}>·</Text>
          <Text style={styles.scoreText}>{ui.xp} XP</Text>
          <Animated.Text style={[styles.pop, { opacity: pop, transform: [{ translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }) }] }]}>{popText}</Animated.Text>
        </View>
      </View>

      {/* calcul */}
      <View style={styles.stage}>
        {q ? (
          <Animated.View style={{ alignItems: 'center', maxWidth: '100%', opacity: enter, transform: [{ translateY: reduced ? 0 : enter.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }] }}>
            {q.caption ? <Text style={styles.caption}>{q.caption}</Text> : null}
            {showing ? (
              <Text style={[styles.prompt, { fontSize: 64, letterSpacing: 6 }]}>{q.prompt}</Text>
            ) : choice ? (
              <Text style={[styles.prompt, { fontSize: promptSize(q) }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
                {q.prompt}
              </Text>
            ) : (
              <Animated.View style={{ transform: [{ scale: pulse }], maxWidth: '100%' }}>
                <InlinePrompt q={q} typed={display(ui.typed)} feedback={feedback} morph={morph} />
              </Animated.View>
            )}
            {showing ? (
              <View style={{ width: 150, marginTop: 16 }}>
                <Drain duration={q.flash?.showMs ?? 1500} resetKey={ui.qIndex} />
              </View>
            ) : null}
          </Animated.View>
        ) : null}
        {q && feedback && !feedback.correct ? (
          choice ? <Text style={styles.correction}>Réponse : <Text style={{ color: colors.lime, fontWeight: '700' }}>{feedback.label}</Text></Text> : <Correction q={q} />
        ) : (
          <Text style={[styles.correction, { opacity: 0 }]}> </Text>
        )}
      </View>

      {/* réponse : choix ou clavier */}
      {choice && q ? (
        <View style={[styles.choices, q.exercise === 'comparaison' && { flexDirection: 'column' }]}>
          {(q.choices ?? []).map((c) => {
            const isAnswer = feedback && c.id === q.answer;
            const isWrongPick = feedback && !feedback.correct && c.id === feedback.given;
            return (
              <PressableScale
                key={c.id}
                disabled={phase !== 'input'}
                onPressIn={() => {
                  fx.key();
                  actions.choose(c.id);
                }}
                scaleTo={0.95}
                style={[styles.choice, q.exercise === 'comparaison' && { height: 76 }, isAnswer && styles.choiceOk, isWrongPick && styles.choiceKo]}
              >
                <Text style={[styles.choiceText, { fontSize: q.exercise === 'signe' ? 34 : q.exercise === 'comparaison' ? 28 : 24 }, isAnswer && { color: colors.lime }, isWrongPick && { color: colors.error }]}>
                  {c.label}
                </Text>
              </PressableScale>
            );
          })}
        </View>
      ) : (
        <Keypad
          allowNegative={q?.allowNegative ?? false}
          disabled={phase !== 'input'}
          canSubmit={ui.typed !== '' && ui.typed !== '-'}
          onDigit={actions.digit}
          onBack={actions.back}
          onClear={actions.clear}
          onNegate={actions.negate}
          onSubmit={actions.submitTyped}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 48, gap: 14 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  secs: { minWidth: 40, textAlign: 'right', color: colors.text, fontFamily: mono, fontSize: 18, fontWeight: '600', fontVariant: ['tabular-nums'] },
  track: { height: 5, borderRadius: 3, backgroundColor: colors.surface, overflow: 'hidden' },
  fill: { height: 5, width: '100%', backgroundColor: colors.lime, borderRadius: 3 },
  meta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginTop: 12 },
  exo: { color: colors.muted, fontFamily: mono, fontSize: 11, letterSpacing: 2, flex: 1 },
  score: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  scoreText: { color: colors.text, fontFamily: mono, fontSize: 13, fontVariant: ['tabular-nums'] },
  pop: { position: 'absolute', right: 0, top: -16, color: colors.lime, fontFamily: mono, fontSize: 13, fontWeight: '700' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, minHeight: 130 },
  caption: { color: colors.muted, fontSize: 14, marginBottom: 6 },
  prompt: { color: colors.text, fontWeight: '600', fontVariant: ['tabular-nums'], textAlign: 'center', maxWidth: '100%' },
  blankRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 2 },
  correction: { color: colors.muted, fontFamily: mono, fontSize: 14, marginTop: 14, textAlign: 'center' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16, paddingBottom: 8 },
  choice: { flex: 1, minWidth: 64, height: 84, borderRadius: radius.card, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  choiceOk: { borderColor: colors.lime, backgroundColor: colors.limeSoft },
  choiceKo: { borderColor: colors.error, backgroundColor: colors.errorSoft },
  choiceText: { color: colors.text, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
