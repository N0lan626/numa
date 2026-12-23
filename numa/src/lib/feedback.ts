import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { getSettings } from '../state/settings';

type Sound = 'correct' | 'wrong' | 'done';
const players: Partial<Record<Sound, AudioPlayer>> = {};

export async function initFeedback(): Promise<void> {
  try {
    // Respecte le mode silencieux et ne coupe pas la musique de l'utilisateur.
    await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' });
    players.correct = createAudioPlayer(require('../../assets/sounds/correct.wav'));
    players.wrong = createAudioPlayer(require('../../assets/sounds/wrong.wav'));
    players.done = createAudioPlayer(require('../../assets/sounds/done.wav'));
  } catch {
    /* le son est un confort : on n'interrompt jamais l'app pour ça */
  }
}

function play(s: Sound): void {
  if (!getSettings().sounds) return;
  const p = players[s];
  if (!p) return;
  try {
    void p.seekTo(0);
    p.play();
  } catch {
    /* ignoré */
  }
}

const haptic = (fn: () => Promise<void>): void => {
  if (!getSettings().haptics) return;
  fn().catch(() => undefined);
};

/** Retour multimodal : on ne déclenche que sur les moments qui comptent (touche, erreur, fin, succès). */
export const fx = {
  key: () => haptic(() => Haptics.selectionAsync()),
  correct: () => play('correct'),
  wrong: () => {
    play('wrong');
    haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
  },
  done: () => {
    play('done');
    haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
  },
  unlock: () => haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  tap: () => haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
};
