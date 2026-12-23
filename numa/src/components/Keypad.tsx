import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { fx } from '../lib/feedback';
import { MINUS } from '../engine/format';
import { colors } from '../theme';
import { PressableScale } from './ui';

interface Props {
  allowNegative: boolean;
  disabled?: boolean;
  canSubmit: boolean;
  onDigit: (d: string) => void;
  onBack: () => void;
  onClear: () => void;
  onNegate: () => void;
  onSubmit: () => void;
}

type KeyKind = 'digit' | 'soft' | 'ok';

/** Clavier numérique intégré : réagit dès le toucher, jamais le clavier iOS. */
export function Keypad({ allowNegative, disabled, canSubmit, onDigit, onBack, onClear, onNegate, onSubmit }: Props) {
  const key = (id: string, content: React.ReactNode, onIn: () => void, kind: KeyKind = 'digit', onLong?: () => void, off = false) => (
    <PressableScale
      key={id}
      style={[styles.key, kind === 'soft' && styles.soft, kind === 'ok' && styles.ok, off && { opacity: 0.35 }]}
      scaleTo={0.94}
      disabled={disabled || off}
      delayLongPress={380}
      onPressIn={() => {
        fx.key();
        onIn();
      }}
      onLongPress={onLong}
      accessibilityLabel={id}
    >
      {content}
    </PressableScale>
  );
  const digit = (d: string) => key(d, <Text style={styles.digit}>{d}</Text>, () => onDigit(d));
  const back = key('Effacer', <Ionicons name="backspace-outline" size={26} color={colors.muted} />, onBack, 'soft', onClear);
  const ok = key('Valider', <Ionicons name="checkmark" size={28} color={colors.onLime} />, onSubmit, 'ok', undefined, !canSubmit);
  const neg = key('Signe', <Text style={[styles.digit, { color: colors.muted }]}>{`+${MINUS}`}</Text>, onNegate, 'soft');

  return (
    <View style={[styles.wrap, disabled && { opacity: 0.5 }]}>
      <View style={styles.row}>{['1', '2', '3'].map(digit)}</View>
      <View style={styles.row}>{['4', '5', '6'].map(digit)}</View>
      <View style={styles.row}>{['7', '8', '9'].map(digit)}</View>
      <View style={styles.row}>
        {allowNegative ? (
          <>
            {neg}
            {digit('0')}
            {back}
            {ok}
          </>
        ) : (
          <>
            {ok}
            {digit('0')}
            {back}
          </>
        )}
      </View>
    </View>
  );
}

export const display = (typed: string): string => typed.replace('-', MINUS);

const styles = StyleSheet.create({
  wrap: { gap: 10, paddingHorizontal: 16 },
  row: { flexDirection: 'row', gap: 10 },
  key: { flex: 1, height: 60, borderRadius: 20, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  soft: { backgroundColor: 'transparent', borderColor: 'transparent' },
  ok: { backgroundColor: colors.lime, borderColor: colors.lime },
  digit: { color: colors.text, fontSize: 30, fontWeight: '300', fontVariant: ['tabular-nums'] },
});
