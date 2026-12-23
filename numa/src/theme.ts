import { Easing, Platform } from 'react-native';

export const colors = {
  bg: '#08090C',
  card: '#151515',
  surface: '#1D1D20',
  lime: '#C8F45A',
  limeDim: '#3B4A1C',
  limeSoft: 'rgba(200,244,90,0.12)',
  limeLine: 'rgba(200,244,90,0.35)',
  text: '#F5F5F5',
  muted: '#929299',
  faint: '#5A5A61',
  error: '#FF6B6B',
  errorSoft: 'rgba(255,107,107,0.14)',
  border: 'rgba(255,255,255,0.07)',
  onLime: '#0B0D08',
};

export const radius = { card: 20, tile: 12, button: 18, pill: 999 };

export const mono = Platform.select({ ios: 'Menlo', default: 'monospace' }) as string;

/** Courbe ease-out forte (cubic-bezier 0.23, 1, 0.32, 1) pour les entrées et retours d'état. */
export const easeOut = Easing.bezier(0.23, 1, 0.32, 1);

export const type = {
  title: { fontSize: 30, fontWeight: '700', letterSpacing: -0.9, color: colors.text } as const,
  h2: { fontSize: 17, fontWeight: '600', letterSpacing: -0.3, color: colors.text } as const,
  body: { fontSize: 15, color: colors.text } as const,
  small: { fontSize: 13, color: colors.muted } as const,
  label: { fontFamily: mono, fontSize: 10, letterSpacing: 2, color: colors.muted, textTransform: 'uppercase' } as const,
  num: { fontVariant: ['tabular-nums'] } as const,
};
